{-# LANGUAGE OverloadedStrings #-}

module Main (main) where

import Arrival (Reply)
import Board (Board (..), applyFetch, applyNoKey, applySpent, applyStart, applyTick, canRefresh, emptyBoard)
import Brick (App (..), BrickEvent (..), EventM, customMain, halt, neverShowCursor)
import Brick.BChan (BChan, newBChan, writeBChan)
import Config (Commute (..), Route (..), Subway (..), lookupKey, parseCommute, parseEnv)
import Control.Concurrent (forkIO, threadDelay)
import Control.Concurrent.MVar (MVar, newEmptyMVar, takeMVar, tryPutMVar)
import Control.Exception (IOException, try)
import Control.Monad (forever, void)
import Control.Monad.IO.Class (liftIO)
import Control.Monad.State (get, modify, put)
import Data.ByteString qualified as BS
import Data.Text (Text)
import Data.Text.Encoding qualified as TE
import Data.Time (Day, LocalTime (..), getCurrentTime, hoursToTimeZone, utcToLocalTime)
import Fetch (FetchError, fetchArrivals, newClient)
import Graphics.Vty qualified as V
import Quota (Quota (..), fromFile, renderQuota, spend)
import System.Exit (die)
import System.Timeout (timeout)
import View (drawBoard, theme)

-- 일꾼이 화면에 보내는 일
data Event
  = Tick LocalTime -- 0.25초마다 지금 시각 (흐르는 메모가 초당 4칸)
  | Started Int -- 받기 시작, 금일 호출 횟수
  | Spent LocalTime Int -- 한도에 닿아 호출하지 않음, 그 시각과 금일 호출 횟수
  | Got LocalTime (Either FetchError Reply) -- 받기 끝, 그 시각과 결과

main :: IO ()
main = do
  envText <- try @IOException (readUtf8 ".env") -- 파일이 없으면 Left
  let key = lookupKey "SEOUL_SUBWAY_KEY" (either (const []) parseEnv envText)
  routeText <- readUtf8 "route.local.json"
  commute <- either (die . ("route.local.json: " <>)) pure (parseCommute routeText)
  route <- case subways commute of
    s : _ -> pure (subRoute s)
    [] -> die "route.local.json: subways 가 비어 있음"
  chan <- newBChan 10 -- 일꾼 → 화면 우편함
  poke <- newEmptyMVar -- 화면 → 받기 일꾼, r 신호
  t0 <- koreaNow
  q0 <- loadQuota (localDay t0)
  let board0 = (emptyBoard route t0) {calls = used q0} -- 켜자마자 금일 횟수
  board <- case key of
    Nothing -> pure (applyNoKey board0) -- 받기 일꾼을 띄우지 않는다
    Just k -> do
      mgr <- newClient
      _ <- forkIO (fetchLoop chan poke (fetchArrivals mgr k (station route)))
      pure board0
  _ <- forkIO (forever (threadDelay 250000 >> koreaNow >>= writeBChan chan . Tick))
  void (customMain Nothing (Just chan) (app poke) board)

-- 받기 일꾼: 호출 수를 세고 → 결과 보내고 → 30초 또는 r 신호까지 기다린다
fetchLoop :: BChan Event -> MVar () -> IO (Either FetchError Reply) -> IO ()
fetchLoop chan poke fetch = forever $ do
  t <- koreaNow
  q <- loadQuota (localDay t) -- 매번 파일에서 읽는다 (다른 창에서 사용한 것까지)
  case spend (localDay t) q of
    Nothing -> writeBChan chan (Spent t (used q))
    Just q' -> do
      saveQuota q' -- 부르기 전에 올린다
      writeBChan chan (Started (used q'))
      result <- fetch
      t' <- koreaNow
      writeBChan chan (Got t' result)
  void (timeout 30000000 (takeMVar poke))

-- 호출 수 파일 ─ *.local.* 이라 commit 되지 않는다
quotaFile :: FilePath
quotaFile = "quota.local.txt"

-- 파일이 없거나 읽지 못하면 오늘 0부터
loadQuota :: Day -> IO Quota
loadQuota d = do
  r <- try @IOException (readUtf8 quotaFile) -- 예외 → Left
  pure (fromFile d (either (const Nothing) Just r))

-- 파일에 쓰지 못해도 넘어간다 (예외로 일꾼이 죽으면 화면이 멈춘다)
saveQuota :: Quota -> IO ()
saveQuota q = void (try @IOException (BS.writeFile quotaFile (TE.encodeUtf8 (renderQuota q))))

app :: MVar () -> App Board Event ()
app poke =
  App
    { appDraw = drawBoard,
      appChooseCursor = neverShowCursor,
      appHandleEvent = handle poke,
      appStartEvent = pure (),
      appAttrMap = const theme
    }

-- 이벤트 → 판 바꾸기. 계산은 Board 함수가 한다
handle :: MVar () -> BrickEvent () Event -> EventM () Board ()
handle _ (AppEvent (Tick t)) = modify (applyTick t)
handle _ (AppEvent (Started n)) = modify (applyStart n)
handle _ (AppEvent (Spent t n)) = modify (applySpent t n)
handle _ (AppEvent (Got t r)) = modify (applyFetch t r)
handle poke (VtyEvent (V.EvKey k _)) = do
  b <- get
  -- 어떤 키든 누르면 q 확인은 풀린다 (q 두 번만 끝)
  let b' = b {quitArmed = False}
  case k of
    V.KChar 'q' | quitArmed b -> halt
    V.KChar 'q' -> put b' {quitArmed = True}
    V.KChar 'r' | canRefresh b -> do
      put b' {fetching = True} -- 일꾼이 답하기 전에 또 눌러도 막힌다
      liftIO (void (tryPutMVar poke ()))
    V.KChar '?' -> put b' {helpOpen = not (helpOpen b)}
    V.KEsc -> put b' {helpOpen = False}
    _ -> put b'
handle _ _ = pure ()

-- 지금 한국 시각 (PC 시간대와 상관없이 UTC+9)
koreaNow :: IO LocalTime
koreaNow = utcToLocalTime (hoursToTimeZone 9) <$> getCurrentTime

-- 파일을 UTF-8로 읽는다 (readFile은 Windows에서 CP949로 읽는다)
readUtf8 :: FilePath -> IO Text
readUtf8 path = TE.decodeUtf8Lenient <$> BS.readFile path
