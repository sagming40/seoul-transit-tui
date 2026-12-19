{-# LANGUAGE OverloadedStrings #-}

module Config (parseEnv, lookupKey, Route (..), parseRoute, lineName) where

import Control.Monad (unless, when)
import Data.Aeson (FromJSON (..), eitherDecodeStrictText, withObject, (.:))
import Data.Maybe
import Data.Text (Text)
import Data.Text qualified as T

-- .env 글자 전체 → (이름, 값) 목록
parseEnv :: Text -> [(Text, Text)]
parseEnv = mapMaybe parseLine . T.lines . T.dropWhile (== '\xFEFF')

-- 주석 · 빈 줄 · = 없는 줄은 Nothing
parseLine :: Text -> Maybe (Text, Text)
parseLine line
  | T.null name || T.null rest || "#" `T.isPrefixOf` name = Nothing
  | otherwise = Just (name, unquote (T.strip (T.drop 1 rest)))
  where
    (before, rest) = T.breakOn "=" line
    name = T.strip before

-- 양 끝 따옴표 떼기
unquote :: Text -> Text
unquote = T.dropAround (`elem` ['"', '\''])

-- 값이 비어 있으면 없는 것으로 본다
lookupKey :: Text -> [(Text, Text)] -> Maybe Text
lookupKey name env = case lookup name env of
  Just v | not (T.null v) -> Just v
  _ -> Nothing

-- 내 길 하나: 역 · 노선 번호 · 방향
data Route = Route
  { station :: Text,
    lineId :: Text,
    direction :: Text
  }
  deriving (Eq, Show)

instance FromJSON Route where
  parseJSON = withObject "route" $ \o -> do
    st <- o .: "station"
    ln <- o .: "line"
    dir <- o .: "direction"
    -- 틀린 값은 여기서 막는다
    when (T.null (T.strip st)) (fail "station이 비어 있음")
    unless (dir `elem` directions) (fail "direction은 상행 · 하행 · 내선 · 외선 중 하나")
    case lookup ln lineIds of
      Nothing -> fail ("모르는 노선: " <> T.unpack ln)
      Just i -> pure (Route (T.strip st) i dir)

directions :: [Text]
directions = ["상행", "하행", "내선", "외선"]

-- 노선 이름 → 실시간 API의 subwayId
lineIds :: [(Text, Text)]
lineIds =
  [ ("1호선", "1001"),
    ("2호선", "1002"),
    ("3호선", "1003"),
    ("4호선", "1004"),
    ("5호선", "1005"),
    ("6호선", "1006"),
    ("7호선", "1007"),
    ("8호선", "1008"),
    ("9호선", "1009"),
    ("경의중앙선", "1063"),
    ("공항철도", "1065"),
    ("경춘선", "1067"),
    ("수인분당선", "1075"),
    ("신분당선", "1077"),
    ("신림선", "1094")
  ]

-- subwayId → 노선 이름 (표에 없으면 Nothing)
lineName :: Text -> Maybe Text
lineName i = lookup i [(v, k) | (k, v) <- lineIds]

-- 실패하면 Left 이유, 되면 Right 값
parseRoute :: Text -> Either String Route
parseRoute = eitherDecodeStrictText
