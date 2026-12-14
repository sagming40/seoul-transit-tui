{-# LANGUAGE OverloadedStrings #-}

module Main (main) where

import Config (Route (..), lookupKey, parseEnv, parseRoute)
import Data.Either (isLeft)
import Test.Hspec

main :: IO ()
main = hspec $ do
  describe "parseEnv" $ do
    it "이름과 값을 읽는다" $
      parseEnv "A=1\nB=2" `shouldBe` [("A", "1"), ("B", "2")]
    it "주석 · 빈 줄 · = 없는 줄은 건너뛴다" $
      parseEnv "# A=1\n\n메모\nB=2" `shouldBe` [("B", "2")]
    -- \& 는 앞 문자 코드가 끝났다는 표시
    it "BOM · CRLF · 따옴표를 떼어낸다" $
      parseEnv "\xFEFF\&A=\"1\"\r\nB = '2'\r\n" `shouldBe` [("A", "1"), ("B", "2")]
    it "값 안의 = 는 그대로 둔다" $
      parseEnv "A=x=y==" `shouldBe` [("A", "x=y==")]
  describe "lookupKey" $ do
    it "값이 비어 있으면 Nothing" $
      lookupKey "A" (parseEnv "A=") `shouldBe` Nothing
    it "값이 있으면 Just" $
      lookupKey "A" (parseEnv "A=1") `shouldBe` Just "1"
  describe "parseRoute" $ do
    it "노선 이름을 API 번호로 바꾼다" $
      parseRoute "{\"station\":\"미르\",\"line\":\"2호선\",\"direction\":\"내선\"}"
        `shouldBe` Right (Route "미르" "1002" "내선")
    it "모르는 노선은 Left" $
      parseRoute "{\"station\":\"미르\",\"line\":\"99호선\",\"direction\":\"상행\"}"
        `shouldSatisfy` isLeft
    it "틀린 방향은 Left" $
      parseRoute "{\"station\":\"미르\",\"line\":\"2호선\",\"direction\":\"왼쪽\"}"
        `shouldSatisfy` isLeft
    it "빠진 칸은 Left" $
      parseRoute "{\"station\":\"미르\"}" `shouldSatisfy` isLeft
    it "JSON이 아니면 Left" $
      parseRoute "역: 미르" `shouldSatisfy` isLeft
