{-# LANGUAGE OverloadedStrings #-}

module Board
  ( Board (..),
    LogLine (..),
    emptyBoard,
    applyFetch,
    applyStart,
    applySpent,
    applyNoKey,
    applyTick,
    canRefresh,
    nextTrain,
    remainText,
    minutesSince,
    maxLog,
  )
where

import Arrival (Remaining (..), Reply (..), Train (..), isStale, parseStamp, pickTrains, remaining)
import Config (Route)
import Data.List (partition, sortOn)
import Data.Maybe (mapMaybe)
import Data.Text (Text)
import Data.Text qualified as T
import Data.Time (LocalTime, diffLocalTime)
import Fetch (FetchError (..))
import Quota (dailyLimit)

-- 기록 한 줄: 받은 시각과 요약
data LogLine = LogLine LocalTime Text
  deriving (Eq, Show)

-- 판 전체 상태. 화면은 이것만 보고 그린다
data Board = Board
  { route :: Route,
    now :: LocalTime, -- 지금 시각(한국), 1초마다 바뀐다
    myTrains :: [Train], -- 마지막으로 받은 내 열차, 먼저 오는 순
    lastOk :: Maybe LocalTime, -- 마지막으로 받기가 된 시각
    problem :: Maybe Text, -- 마지막 받기가 실패했으면 그 까닭
    frozenAt :: Maybe LocalTime, -- 내 열차가 다 낡았으면 그중 가장 새 수신 시각
    logLines :: [LogLine], -- 최신이 앞
    fetching :: Bool, -- 받는 중이면 r을 무시한다
    helpOpen :: Bool, -- ? 겹창
    quitArmed :: Bool, -- q를 한 번 눌렀음
    calls :: Int, -- 금일 호출 횟수 (this App · this Devices)
    frame :: Int -- 화면 타이머가 울린 횟수. 메모가 이만큼 밀린다
  }
  deriving (Eq, Show)

-- 기록은 이만큼만 들고 있는다
maxLog :: Int
maxLog = 20

-- 켠 직후: 받은 것 없음
emptyBoard :: Route -> LocalTime -> Board
emptyBoard r t = Board r t [] Nothing Nothing Nothing [] False False False 0 0

-- 화면 타이머(0.25초): 시각을 바꾸고 한 칸 민다
applyTick :: LocalTime -> Board -> Board
applyTick t b = b {now = t, frame = frame b + 1}

-- r을 받아 줄지: 받는 중이 아닌, 마지막 기록에서 5초가 지났을 경우에만
canRefresh :: Board -> Bool
canRefresh b = case logLines b of
  [] -> False -- 켜자마자 첫 받기가 이미 나갔다
  LogLine t _ : _ -> not (fetching b) && diffLocalTime (now b) t >= 5

-- 받기 시작: 받는 중 표시와 금일 호출 횟수
applyStart :: Int -> Board -> Board
applyStart n b = b {fetching = True, calls = n}

-- 호출 한도에 닿아 부르지 않았다. 열차는 그대로 두고 까닭만 남긴다
applySpent :: LocalTime -> Int -> Board -> Board
applySpent t n b =
  b {problem = Just why, logLines = take maxLog (LogLine t why : logLines b), fetching = False, calls = n}
  where
    why = "금일 " <> tshow n <> "/" <> tshow dailyLimit <> " 호출 한도 초과 · 금일 자정 갱신"

-- Key가 없다. 호출을 하지 않으니 기록은 비워둔다 (r도 듣지 않는다)
applyNoKey :: Board -> Board
applyNoKey b = b {problem = Just "키 없음 · .env 에 SEOUL_SUBWAY_KEY"}

-- 받기 결과 반영. 실패하면 열차는 그대로 두고 까닭만 남긴다
applyFetch :: LocalTime -> Either FetchError Reply -> Board -> Board
applyFetch t result b = case result of
  Right (Trains ts) ->
    -- 낡은 열차는 버린다. 다 낡았으면 "멈춤"으로 남긴다
    let (old, fresh) = partition (isStale t) (pickTrains (route b) ts)
        mine = sortOn order fresh
        frozen = if null fresh then newest old else Nothing
     in record
          (summary mine frozen)
          b {myTrains = mine, lastOk = Just t, problem = Nothing, frozenAt = frozen}
  Right (ApiError code msg) -> failed (code <> " " <> msg)
  Left err -> failed (errorText err)
  where
    failed why = record why b {problem = Just why}
    -- 기록 맨 앞에 한 줄 더하고, 받기가 끝났음을 표시
    record line b' =
      b' {logLines = take maxLog (LogLine t line : logLines b'), fetching = False}
    -- 가장 새 수신 시각. 없으면 Nothing
    newest old = case mapMaybe (parseStamp . receivedAt) old of
      [] -> Nothing
      ats -> Just (maximum ats)
    -- 기록 요약: 멈춤 · 열차 없음 · 앞 두 대의 남은 시간
    summary _ (Just at) = "실시간 멈춤 · " <> tshow (minutesSince t at) <> "분 전 정보뿐"
    summary [] Nothing = "열차 없음"
    summary ts Nothing = T.intercalate " · " (map (remainText . remaining t) (take 2 ts))

-- 크게 볼 것: 가장 먼저 오는 열차와 지금 기준 남은 시간
nextTrain :: Board -> Maybe (Train, Remaining)
nextTrain b = case myTrains b of
  [] -> Nothing
  t : _ -> Just (t, remaining (now b) t)

-- 남은 시간 → 짧은 글자
remainText :: Remaining -> Text
remainText Here = "도착"
remainText (Seconds s) = tshow (s `div` 60) <> "분 " <> tshow (s `mod` 60) <> "초"
remainText (Stops msg) = msg

-- at부터 t까지 지난 분 (내림)
minutesSince :: LocalTime -> LocalTime -> Int
minutesSince t at = floor (diffLocalTime t at / 60)

-- 실패 까닭 → 메모체 문구 (키 · 주소는 들어 있지 않다)
errorText :: FetchError -> Text
errorText Timeout = "응답 없음 · 다시 시도"
errorText NoConnection = "연결 끊김 · 다시 연결 중"
errorText (BadStatus n) = "HTTP " <> tshow n <> " · 다시 시도"
errorText NotJson = "응답 모양이 낯섦 · 다시 시도"
errorText OtherHttp = "받기 실패 · 다시 시도"

tshow :: Int -> Text
tshow = T.pack . show
