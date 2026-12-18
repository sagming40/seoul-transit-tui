{-# LANGUAGE OverloadedStrings #-}

module Arrival (Train (..), Reply (..), Remaining (..), parseReply, pickTrains, remaining, isStale, parseStamp) where

import Config (Route (..))
import Data.Aeson (FromJSON (..), eitherDecodeStrictText, withObject, (.:), (.:?))
import Data.Maybe (fromMaybe)
import Data.Text (Text)
import Data.Text qualified as T
import Data.Time (LocalTime, defaultTimeLocale, diffLocalTime, parseTimeM)
import Text.Read (readMaybe)

-- 열차 1대: 응답 한 행에서 사용할 칸만
data Train = Train
  { trainLine :: Text, -- subwayId (예: "1002")
    updown :: Text, -- updnLine (상행 · 하행 · 내선 · 외선)
    heading :: Text, -- trainLineNm (예: "성수행 - 미르방면")
    arrivalCode :: Int, -- arvlCd (0 진입 · 1 도착 · 2 출발 · 99 운행 중 …)
    seconds :: Int, -- barvlDt, 0이면 초 없음
    message :: Text, -- arvlMsg2 (예: "2분 후", "[3]번째 전역")
    receivedAt :: Text, -- recptnDt, 시각 계산은 B에서
    order :: Text, -- ordkey, 방향 안 순번 (앞이 먼저 옴)
    trainNo :: Text -- btrainNo (예: "0134" · "A3027"), 없으면 빈 글자
  }
  deriving (Eq, Show)

instance FromJSON Train where
  parseJSON = withObject "열차" $ \o -> do
    ln <- o .: "subwayId"
    ud <- o .: "updnLine"
    hd <- o .: "trainLineNm"
    cdText <- o .: "arvlCd"
    secText <- o .: "barvlDt"
    msg <- o .: "arvlMsg2"
    at <- o .: "recptnDt"
    -- 없거나 null이면 빈 글자
    od <- fromMaybe "" <$> o .:? "ordkey"
    no <- fromMaybe "" <$> o .:? "btrainNo"
    -- 숫자도 글자로 온다. 코드가 숫자가 아니면 해석 실패
    cd <- case readInt cdText of
      Nothing -> fail ("arvlCd가 숫자가 아님: " <> T.unpack cdText)
      Just n -> pure n
    -- 초는 숫자가 아니면 "초 없음"(0)으로 본다
    let sec = fromMaybe 0 (readInt secText)
    pure (Train ln ud hd cd sec msg at od no)

-- "120" → Just 120, "" · "abc" → Nothing
readInt :: Text -> Maybe Int
readInt = readMaybe . T.unpack

-- 응답 전체: 열차 목록이거나, API가 돌려준 오류
data Reply
  = Trains [Train]
  | ApiError Text Text -- 코드, 메시지
  deriving (Eq, Show)

instance FromJSON Reply where
  parseJSON = withObject "응답" $ \o -> do
    inner <- o .:? "errorMessage"
    -- 정상 응답은 errorMessage 안에, 오류 응답은 맨 위에 코드가 있다
    let box = fromMaybe o inner
    code <- box .: "code"
    msg <- box .: "message"
    case code of
      "INFO-000" -> Trains <$> o .: "realtimeArrivalList"
      "INFO-200" -> pure (Trains []) -- 열차 0대 (없는 역 이름도 같은 코드)
      _ -> pure (ApiError code msg)

-- 응답 글자 → Reply. JSON이 아니면 Left
parseReply :: Text -> Either String Reply
parseReply = eitherDecodeStrictText

-- 내 노선 · 방향만, 이미 떠난 열차(코드 2)는 뺀다
pickTrains :: Route -> [Train] -> [Train]
pickTrains route = filter mine
  where
    mine t =
      trainLine t == lineId route
        && updown t == direction route
        && arrivalCode t /= 2

-- 남은 시간: 셋 중 하나
data Remaining
  = Here -- 진입(0) · 도착(1)
  | Seconds Int -- 남은 초, 받은 뒤 지난 만큼 뺀 값
  | Stops Text -- 초가 없을 때 API 문구 (예: "[3]번째 전역")
  deriving (Eq, Show)

-- 지금 시각(한국) 기준 남은 시간. 코드를 초보다 먼저 본다
remaining :: LocalTime -> Train -> Remaining
remaining now t
  | arrivalCode t `elem` [0, 1] = Here
  | seconds t > 0 = Seconds (max 0 (seconds t - passed))
  | otherwise = Stops (message t)
  where
    -- 받은 뒤 지난 초. 수신 시각이 미래이거나 못 읽으면 0
    passed = case parseStamp (receivedAt t) of
      Just at -> max 0 (floor (diffLocalTime now at))
      Nothing -> 0

-- "2026-12-15 08:00:00" → LocalTime
parseStamp :: Text -> Maybe LocalTime
parseStamp = parseTimeM False defaultTimeLocale "%Y-%m-%d %H:%M:%S" . T.unpack

-- 받은 시각보다 수신 시각이 3분(180초) 넘게 앞서면 낡은 정보
-- (1호선은 떠난 열차가 "도착"으로 남아 온다)
isStale :: LocalTime -> Train -> Bool
isStale t train = case parseStamp (receivedAt train) of
  Just at -> diffLocalTime t at > 180
  Nothing -> False
