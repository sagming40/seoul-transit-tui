{-# LANGUAGE OverloadedStrings #-}

module Board
  ( Board (..),
    LogLine (..),
    emptyBoard,
    applyFetch,
    nextTrain,
    remainText,
    maxLog,
  )
where

import Arrival (Remaining (..), Reply (..), Train (..), pickTrains, remaining)
import Config (Route)
import Data.List (sortOn)
import Data.Text (Text)
import Data.Text qualified as T
import Data.Time (LocalTime)
import Fetch (FetchError (..))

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
    logLines :: [LogLine], -- 최신이 앞
    fetching :: Bool, -- 받는 중이면 r을 무시한다
    helpOpen :: Bool, -- ? 겹창
    quitArmed :: Bool -- q를 한 번 눌렀음
  }
  deriving (Eq, Show)

-- 기록은 이만큼만 들고 있는다
maxLog :: Int
maxLog = 20

-- 켠 직후: 받은 것 없음
emptyBoard :: Route -> LocalTime -> Board
emptyBoard r t = Board r t [] Nothing Nothing [] False False False

-- 받기 결과 반영. 실패하면 열차는 그대로 두고 까닭만 남긴다
applyFetch :: LocalTime -> Either FetchError Reply -> Board -> Board
applyFetch t result b = case result of
  Right (Trains ts) ->
    let mine = sortOn order (pickTrains (route b) ts)
     in record (summary mine) b {myTrains = mine, lastOk = Just t, problem = Nothing}
  Right (ApiError code msg) -> failed (code <> " " <> msg)
  Left err -> failed (errorText err)
  where
    failed why = record why b {problem = Just why}
    -- 기록 맨 앞에 한 줄 더하고, 받기가 끝났음을 표시
    record line b' =
      b' {logLines = take maxLog (LogLine t line : logLines b'), fetching = False}
    -- 앞 두 대의 남은 시간
    summary [] = "열차 없음"
    summary ts = T.intercalate " · " (map (remainText . remaining t) (take 2 ts))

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

-- 실패 까닭 → 메모체 문구 (키 · 주소는 들어 있지 않다)
errorText :: FetchError -> Text
errorText Timeout = "응답 없음 · 다시 시도"
errorText NoConnection = "연결 끊김 · 다시 붙는 중"
errorText (BadStatus n) = "HTTP " <> tshow n <> " · 다시 시도"
errorText NotJson = "응답 모양이 낯섦 · 다시 시도"
errorText OtherHttp = "받기 실패 · 다시 시도"

tshow :: Int -> Text
tshow = T.pack . show
