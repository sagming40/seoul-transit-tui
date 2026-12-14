{-# LANGUAGE OverloadedStrings #-}

module Config (parseEnv, lookupKey) where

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
