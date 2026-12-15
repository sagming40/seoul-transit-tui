{-# LANGUAGE OverloadedStrings #-}

module Fetch (FetchError (..), newClient, arrivalUrl, classify, fetchArrivals) where

import Arrival (Reply, parseReply)
import Control.Exception (try)
import Data.ByteString.Char8 qualified as BC
import Data.ByteString.Lazy qualified as LBS
import Data.Text (Text)
import Data.Text.Encoding qualified as TE
import Network.HTTP.Client
import Network.HTTP.Types (statusCode, urlEncode)

-- 받기가 실패한 까닭. 글자를 품지 않는다 (예외 글자에 키가 섞여 있다)
data FetchError
  = Timeout -- 10초 안에 답이 없음
  | NoConnection -- 연결 못 함 (네트워크 끊김 등)
  | BadStatus Int -- HTTP 상태가 200이 아님
  | NotJson -- 응답이 JSON이 아니거나 모양이 다름
  | OtherHttp -- 그 밖의 HTTP 오류
  deriving (Eq, Show)

-- 연결 관리자. 앱에서 하나 만들어 계속 쓴다
newClient :: IO Manager
newClient =
  newManager
    defaultManagerSettings {managerResponseTimeout = responseTimeoutMicro 10000000}

-- 키 · 역 이름 → 요청 주소. 역 이름은 UTF-8로 %인코딩
arrivalUrl :: Text -> Text -> String
arrivalUrl key st =
  "http://swopenapi.seoul.go.kr/api/subway/"
    <> enc key
    <> "/json/realtimeStationArrival/0/40/"
    <> enc st
  where
    enc = BC.unpack . urlEncode False . TE.encodeUtf8

-- http-client 예외 → 우리 종류. 예외 내용은 버린다
classify :: HttpException -> FetchError
classify (HttpExceptionRequest _ content) = case content of
  ResponseTimeout -> Timeout
  ConnectionTimeout -> Timeout
  ConnectionFailure _ -> NoConnection
  _ -> OtherHttp
classify (InvalidUrlException _ _) = OtherHttp

-- 한 번 부르기. 예외는 여기서 잡아 Left로 바꾼다
fetchArrivals :: Manager -> Text -> Text -> IO (Either FetchError Reply)
fetchArrivals mgr key st =
  -- Maybe로 받으면 틀린 주소도 예외(키가 든 글자) 대신 Nothing
  case parseRequest (arrivalUrl key st) of
    Nothing -> pure (Left OtherHttp)
    Just req -> do
      result <- try @HttpException (httpLbs req mgr)
      pure (either (Left . classify) readResponse result)

-- 응답 → Reply. 200이 아니거나 JSON이 아니면 Left
readResponse :: Response LBS.ByteString -> Either FetchError Reply
readResponse res
  | code /= 200 = Left (BadStatus code)
  | otherwise = case parseReply body of
      Left _ -> Left NotJson
      Right reply -> Right reply
  where
    code = statusCode (responseStatus res)
    body = TE.decodeUtf8Lenient (LBS.toStrict (responseBody res))
