{-# LANGUAGE OverloadedStrings #-}

module Main (main) where

import Arrival (Reply)
import Board (Board (..), applyFetch, emptyBoard)
import Brick (App (..), BrickEvent (..), EventM, customMainWithDefaultVty, halt, neverShowCursor)
import Brick.BChan (BChan, newBChan, writeBChan)
import Config (Route (..), lookupKey, parseEnv, parseRoute)
import Control.Concurrent (forkIO, threadDelay)
import Control.Concurrent.MVar (MVar, newEmptyMVar, takeMVar, tryPutMVar)
import Control.Monad (forever, void)
import Control.Monad.IO.Class (liftIO)
import Control.Monad.State (get, modify, put)
import Data.ByteString qualified as BS
import Data.Text (Text)
import Data.Text.Encoding qualified as TE
import Data.Time (LocalTime, getCurrentTime, hoursToTimeZone, utcToLocalTime)
import Fetch (FetchError, fetchArrivals, newClient)
import Graphics.Vty qualified as V
import System.Exit (die)
import System.Timeout (timeout)
import View (drawBoard, theme)

-- 일꾼이 화면에 보내는 일
data Event
  = Tick LocalTime -- 1초마다 지금 시각
  | Started -- 받기 시작
  | Got LocalTime (Either FetchError Reply) -- 받기 끝, 그 시각과 결과

main :: IO ()
main = do
  env <- parseEnv <$> readUtf8 ".env"
  key <- maybe (die "SEOUL_SUBWAY_KEY가 비어 있음") pure (lookupKey "SEOUL_SUBWAY_KEY" env)
  routeText <- readUtf8 "route.local.json"
  route <- either (die . ("route.local.json: " <>)) pure (parseRoute routeText)
  chan <- newBChan 10 -- 일꾼 → 화면 우편함
  poke <- newEmptyMVar -- 화면 → 받기 일꾼, r 신호
  mgr <- newClient
  t0 <- koreaNow
  _ <- forkIO (fetchLoop chan poke (fetchArrivals mgr key (station route)))
  _ <- forkIO (forever (threadDelay 1000000 >> koreaNow >>= writeBChan chan . Tick))
  void (customMainWithDefaultVty (Just chan) (app poke) (emptyBoard route t0))

-- 받기 일꾼: 부르고 → 결과 보내고 → 30초 또는 r 신호까지 기다린다
fetchLoop :: BChan Event -> MVar () -> IO (Either FetchError Reply) -> IO ()
fetchLoop chan poke fetch = forever $ do
  writeBChan chan Started
  result <- fetch
  t <- koreaNow
  writeBChan chan (Got t result)
  void (timeout 30000000 (takeMVar poke))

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
handle _ (AppEvent (Tick t)) = modify (\b -> b {now = t})
handle _ (AppEvent Started) = modify (\b -> b {fetching = True})
handle _ (AppEvent (Got t r)) = modify (applyFetch t r)
handle poke (VtyEvent (V.EvKey k _)) = do
  b <- get
  -- 어떤 키든 누르면 q 확인은 풀린다 (q 두 번만 끝)
  let b' = b {quitArmed = False}
  case k of
    V.KChar 'q' | quitArmed b -> halt
    V.KChar 'q' -> put b' {quitArmed = True}
    V.KChar 'r' | not (fetching b) -> do
      put b'
      liftIO (void (tryPutMVar poke ())) -- 받는 중이면 무시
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
