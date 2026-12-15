{-# LANGUAGE OverloadedStrings #-}

module Main (main) where

import Arrival (Remaining (..), Reply (..), Train (..), pickTrains, remaining)
import Config (Route (..), lookupKey, parseEnv, parseRoute)
import Data.ByteString qualified as BS
import Data.Text (Text)
import Data.Text qualified as T
import Data.Text.Encoding qualified as TE
import Data.Text.IO qualified as TIO
import Data.Time (LocalTime, getCurrentTime, hoursToTimeZone, utcToLocalTime)
import Fetch (fetchArrivals, newClient)
import System.Exit (die)
import System.IO (hSetEncoding, stderr, stdout, utf8)

-- 화면 없이 한 번 불러 한 줄씩 찍는다 (M2 Fetch 확인용)
main :: IO ()
main = do
  -- 콘솔 글자를 UTF-8로. 안 하면 Windows에서 CP949로 나간다
  hSetEncoding stdout utf8
  hSetEncoding stderr utf8
  env <- parseEnv <$> readUtf8 ".env"
  key <- maybe (die "SEOUL_SUBWAY_KEY가 비어 있음") pure (lookupKey "SEOUL_SUBWAY_KEY" env)
  routeText <- readUtf8 "route.local.json"
  route <- either (die . ("route.local.json: " <>)) pure (parseRoute routeText)
  mgr <- newClient
  result <- fetchArrivals mgr key (station route)
  now <- utcToLocalTime (hoursToTimeZone 9) <$> getCurrentTime -- 한국 시각
  case result of
    Left err -> die ("받기 실패: " <> show err)
    Right (ApiError code msg) -> die (T.unpack (code <> " " <> msg))
    Right (Trains ts) -> case pickTrains route ts of
      [] -> TIO.putStrLn "열차 없음"
      mine -> mapM_ (TIO.putStrLn . describeTrain now) mine

-- 파일을 UTF-8로 읽는다 (readFile은 Windows에서 CP949로 읽는다)
readUtf8 :: FilePath -> IO Text
readUtf8 path = TE.decodeUtf8Lenient <$> BS.readFile path

-- 열차 한 대 → "성수행 - 미르방면 · 2분 10초"
describeTrain :: LocalTime -> Train -> Text
describeTrain now t = heading t <> " · " <> showRemaining (remaining now t)

showRemaining :: Remaining -> Text
showRemaining Here = "여기"
showRemaining (Seconds s) = T.pack (show (s `div` 60)) <> "분 " <> T.pack (show (s `mod` 60)) <> "초"
showRemaining (Stops msg) = msg
