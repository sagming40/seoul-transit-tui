{-# LANGUAGE OverloadedStrings #-}

module Main (main) where

import Arrival (Remaining (..), Reply (..), Train (..), isStale, parseReply, pickTrains, remaining)
import Board (Board (..), LogLine (..), applyFetch, applyNoKey, applySpent, applyStart, applyTick, canRefresh, emptyBoard, maxLog, nextTrain)
import Config (Bus (..), Commute (..), Route (..), Subway (..), lineName, lookupKey, parseCommute, parseEnv, parseRoute)
import Control.Exception (toException)
import Data.Either (isLeft)
import Data.Text (Text)
import Data.Text qualified as T
import Data.Time (LocalTime, defaultTimeLocale, fromGregorian, parseTimeOrError)
import Fetch (FetchError (..), arrivalUrl, classify)
import Network.HTTP.Client (HttpException (..), HttpExceptionContent (..), defaultRequest)
import Quota (Quota (..), dailyLimit, fromFile, isSpent, parseQuota, renderQuota, rollOver, spend)
import Test.Hspec
import View (bigRows, emptySide, marquee, memoShown, problemLine, stopsAway, trainTitle)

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
    it "API 번호를 노선 이름으로 되돌린다, 모르면 Nothing" $
      map lineName ["1002", "1063", "9999"] `shouldBe` [Just "2호선", Just "경의중앙선", Nothing]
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
  describe "parseCommute" $ do
    let mirRoute = Route "미르" "1002" "내선"
    it "지하철 · 버스 항목을 읽는다" $
      parseCommute (commuteJson [subJson ",\"band\":[\"가람\",\"미르\"],\"walkMin\":6"] [busJson ",\"ord\":12,\"walkMin\":3"])
        `shouldBe` Right (Commute [Subway mirRoute ["가람", "미르"] 6] [Bus "740" "100000001" "100100001" 12 3])
    it "band · walkMin이 없으면 빈 띠 · 0분" $
      parseCommute (commuteJson [subJson ""] []) `shouldBe` Right (Commute [Subway mirRoute [] 0] [])
    it "빈 글자 · 공백 · BOM만 · {} 는 빈 길" $
      map parseCommute ["", "  \r\n", "\xFEFF", "{}"] `shouldBe` replicate 4 (Right (Commute [] []))
    it "BOM이 붙은 파일도 읽는다" $
      parseCommute ("\xFEFF" <> commuteJson [subJson ""] []) `shouldBe` Right (Commute [Subway mirRoute [] 0] [])
    it "옛 모양(M2)은 Left" $
      parseCommute (subJson "") `shouldSatisfy` isLeft
    it "band에 내 역이 없으면 Left" $
      parseCommute (commuteJson [subJson ",\"band\":[\"가람\",\"누리\"]"] []) `shouldSatisfy` isLeft
    it "walkMin이 음수면 Left" $
      parseCommute (commuteJson [subJson ",\"walkMin\":-1"] []) `shouldSatisfy` isLeft
    it "버스 ord가 0이면 Left" $
      parseCommute (commuteJson [] [busJson ",\"ord\":0"]) `shouldSatisfy` isLeft
    it "버스 ID에 숫자 아닌 글자가 있으면 Left" $
      parseCommute (commuteJson [] ["{\"name\":\"740\",\"stId\":\"미르역\",\"busRouteId\":\"100100001\",\"ord\":1}"])
        `shouldSatisfy` isLeft
  describe "parseReply" $ do
    it "정상 응답에서 열차를 읽고 숫자 글자를 Int로 바꾼다" $
      parseReply okReply `shouldBe` Right (Trains [mir 99 120])
    it "열차 번호(btrainNo)를 글자 그대로 읽는다" $
      parseReply (T.replace "\"arvlCd\"" "\"btrainNo\":\"0134\",\"arvlCd\"" okReply)
        `shouldBe` Right (Trains [(mir 99 120) {trainNo = "0134"}])
    it "INFO-200은 열차 0대" $
      parseReply "{\"status\":500,\"code\":\"INFO-200\",\"message\":\"없음\"}"
        `shouldBe` Right (Trains [])
    it "틀린 키(INFO-100)는 코드와 메시지를 그대로" $
      parseReply "{\"status\":500,\"code\":\"INFO-100\",\"message\":\"인증키 오류\"}"
        `shouldBe` Right (ApiError "INFO-100" "인증키 오류")
    it "JSON이 아니면 Left" $
      parseReply "<html>점검 중</html>" `shouldSatisfy` isLeft
  describe "pickTrains" $
    it "내 노선 · 방향만 남기고 출발(2)은 뺀다" $
      pickTrains (Route "미르" "1002" "내선") trains `shouldBe` [mir 99 120, mir 1 60]
  describe "remaining" $ do
    -- mir의 수신 시각은 08:00:00
    it "도착(1)이면 초가 와도 여기" $
      remaining (clock "2026-12-15 08:00:00") (mir 1 60) `shouldBe` Here
    it "받은 뒤 지난 초만큼 뺀다" $
      remaining (clock "2026-12-15 08:00:30") (mir 99 120) `shouldBe` Seconds 90
    it "다 지나면 0초에서 멈춘다" $
      remaining (clock "2026-12-15 08:05:00") (mir 99 120) `shouldBe` Seconds 0
    it "초가 없으면 API 문구" $
      remaining (clock "2026-12-15 08:00:30") ((mir 99 0) {message = "[3]번째 전역"})
        `shouldBe` Stops "[3]번째 전역"
    it "수신 시각이 미래면 빼지 않는다" $
      remaining (clock "2026-12-15 07:59:00") (mir 99 120) `shouldBe` Seconds 120
    it "자정을 넘겨도 지난 초를 센다" $
      remaining (clock "2026-12-16 00:00:20") ((mir 99 120) {receivedAt = "2026-12-15 23:59:50"})
        `shouldBe` Seconds 90
  describe "arrivalUrl" $
    it "역 이름을 UTF-8 %인코딩해 주소 끝에 붙인다" $
      arrivalUrl "KEY" "서울"
        `shouldBe` "http://swopenapi.seoul.go.kr/api/subway/KEY/json/realtimeStationArrival/0/40/%EC%84%9C%EC%9A%B8"
  describe "classify" $ do
    it "응답 시간 초과는 Timeout" $
      classify (HttpExceptionRequest defaultRequest ResponseTimeout) `shouldBe` Timeout
    it "연결 실패는 NoConnection" $
      classify (HttpExceptionRequest defaultRequest (ConnectionFailure (toException (userError "끊김"))))
        `shouldBe` NoConnection
  describe "Board" $ do
    let t0 = clock "2026-12-15 08:00:00"
        board0 = emptyBoard (Route "미르" "1002" "내선") t0
        -- 순서를 뒤섞고 다른 노선 하나를 끼운 응답
        got = Right (Trains [second, (mir 99 90) {trainLine = "1007"}, first])
        first = (mir 99 60) {order = "01001성수0"}
        second = (mir 99 300) {order = "02005성수0"}
        b1 = applyFetch t0 got board0
    it "받으면 내 열차만 먼저 오는 순으로" $
      myTrains b1 `shouldBe` [first, second]
    it "기록 맨 위에 앞 두 대 요약" $
      logLines b1 `shouldBe` [LogLine t0 "1분 0초 · 5분 0초"]
    it "실패해도 마지막 열차를 두고 까닭을 남긴다" $ do
      let b2 = applyFetch t0 (Left Timeout) b1 {fetching = True}
      (myTrains b2, problem b2, fetching b2) `shouldBe` ([first, second], Just "응답 없음 · 다시 시도", False)
    it "다시 되면 까닭을 지운다" $
      problem (applyFetch t0 got (applyFetch t0 (Left Timeout) b1)) `shouldBe` Nothing
    it "기록은 최대 줄 수까지만" $
      length (logLines (iterate (applyFetch t0 got) board0 !! 25)) `shouldBe` maxLog
    it "크게 볼 것은 첫 열차, 지금 시각 기준" $
      nextTrain b1 {now = clock "2026-12-15 08:00:20"} `shouldBe` Just (first, Seconds 40)
    it "실패하면 메모에 이유와 언제 기준인지" $
      problemLine (applyFetch (clock "2026-12-15 08:00:30") (Left Timeout) b1)
        `shouldBe` Just "응답 없음 · 다시 시도 · 08:00:00 기준"
    it "지난 값이 없으면 이유만, 실패가 아니면 Nothing" $
      (problemLine (applyFetch t0 (Left Timeout) board0), problemLine b1)
        `shouldBe` (Just "응답 없음 · 다시 시도", Nothing)
    it "r은 마지막 기록에서 5초 지나야, 받는 중이면 안 받음" $ do
      let at s = b1 {now = clock s}
          later = at "2026-12-15 08:00:05"
      map canRefresh [board0, at "2026-12-15 08:00:04", later, later {fetching = True}]
        `shouldBe` [False, False, True, False]
    it "한도 · 실패 뒤에도 5초는 쉰다" $
      map (canRefresh . (\f -> f board0)) [applySpent t0 1000, applyFetch t0 (Left Timeout)]
        `shouldBe` [False, False]
    it "키가 없으면 이유만, 금일 횟수는 그대로, r도 받지 않음" $ do
      let b = applyNoKey board0 {calls = 4, now = clock "2026-12-15 08:01:00"}
      (problemLine b, calls b, logLines b, canRefresh b)
        `shouldBe` (Just "키 없음 · .env 에 SEOUL_SUBWAY_KEY", 4, [], False)
  describe "View" $ do
    it "큰 숫자는 켜진 점만 채우고 글자 사이는 2칸" $
      take 2 (bigRows "12") `shouldBe` ["  ██    ██████", "████        ██"]
    it "정거장 문구에서 숫자를 뽑는다" $
      map stopsAway ["[3]번째 전역 (노량진)", "전역 진입", "미르 도착"] `shouldBe` [Just 3, Just 1, Nothing]
    it "한 번도 받지 못했으면 빈칸, 받았는데 없으면 열차 없음" $ do
      let t0 = clock "2026-12-15 08:00:00"
          board0 = emptyBoard (Route "미르" "1002" "내선") t0
      map emptySide [board0, applySpent t0 1000 board0, applyFetch t0 (Left Timeout) board0, applyFetch t0 (Right (Trains [])) board0]
        `shouldBe` ["", "", "", "열차 없음"]
    it "열차 번호가 있으면 붙이고 없으면 뺀다" $
      map trainTitle [(mir 99 60) {trainNo = "A3027"}, mir 99 60]
        `shouldBe` ["2호선 · 내선 · 성수행 - 미르방면 · 열차 A3027", "2호선 · 내선 · 성수행 - 미르방면"]
  describe "흐르는 메모" $ do
    it "되풀이해 민 뒤 w칸만" $
      map (\k -> marquee 3 k "ab") [0, 1, 5] `shouldBe` ["aba", "bab", "bab"]
    it "넓은 글자가 왼쪽에 반만 걸리면 빈칸" $
      marquee 4 1 "가b" `shouldBe` " b가"
    it "넓은 글자가 오른쪽에 반만 들어가면 빈칸" $
      marquee 3 0 "가" `shouldBe` "가 "
    it "어느 칸에서 잘라도 너비는 w" $
      map (\k -> cols (marquee 7 k "가나 다")) [0 .. 9] `shouldSatisfy` all (== 7)
    it "빈 글자 · 0칸이면 빈 글자" $
      (marquee 5 3 "", marquee 0 3 "ab") `shouldBe` ("", "")
    it "평소 짧은 메모는 멈춰 있다" $
      memoShown False 20 7 "지금 나가면 됨" `shouldBe` "지금 나가면 됨"
    it "평소라도 칸보다 길면 화살표 뒤로 흐른다" $
      memoShown False 10 0 "지금 나가면 됨" `shouldBe` "▸ 지금 나 "
    it "경고는 짧아도 흐른다" $
      memoShown True 20 0 "연결 끊김" `shouldBe` "▸ 연결 끊김  ·  연결"
    it "화면 타이머가 울리면 시각을 바꾸고 한 칸 민다" $ do
      let t0 = clock "2026-12-15 08:00:00"
          t1 = clock "2026-12-15 08:00:01"
          b = applyTick t1 (emptyBoard (Route "미르" "1002" "내선") t0)
      (now b, frame b) `shouldBe` (t1, 1)
  describe "낡은 정보" $ do
    let t0 = clock "2026-12-15 08:00:00"
        board0 = emptyBoard (Route "미르" "1002" "내선") t0
        fresh = (mir 99 60) {receivedAt = "2026-12-15 07:58:30"} -- 1분 30초 전
        old = (mir 1 0) {receivedAt = "2026-12-15 07:47:00"} -- 13분 전
        older = (mir 1 0) {receivedAt = "2026-12-15 07:40:00"}
    it "수신 시각이 3분 넘게 지나면 낡음" $
      map (isStale t0) [fresh, (mir 1 0) {receivedAt = "2026-12-15 07:57:00"}, old]
        `shouldBe` [False, False, True]
    it "낡은 열차는 빼고 남은 것만" $ do
      let b = applyFetch t0 (Right (Trains [old, fresh])) board0
      (myTrains b, frozenAt b) `shouldBe` ([fresh], Nothing)
    it "내 열차가 다 낡았으면 가장 새 수신 시각을 남긴다" $ do
      let b = applyFetch t0 (Right (Trains [older, old])) board0
      (myTrains b, frozenAt b, logLines b)
        `shouldBe` ([], Just (clock "2026-12-15 07:47:00"), [LogLine t0 "실시간 멈춤 · 13분 전 정보뿐"])
    it "새 정보가 오면 멈춤을 지운다" $ do
      let b = applyFetch t0 (Right (Trains [fresh])) (applyFetch t0 (Right (Trains [old])) board0)
      frozenAt b `shouldBe` Nothing
  describe "Quota" $ do
    let d1 = fromGregorian 2026 12 16 -- 년 월 일 → Day
        d2 = fromGregorian 2026 12 17
    it "같은 날이면 그대로, 날짜가 바뀌면 0부터" $
      map (\d -> rollOver d (Quota d1 37)) [d1, d2] `shouldBe` [Quota d1 37, Quota d2 0]
    it "부를 때마다 하나씩 오른다" $
      spend d1 (Quota d1 0) `shouldBe` Just (Quota d1 1)
    it "999번째까지 쓰면 1000, 그다음은 막는다" $
      (spend d1 (Quota d1 999), spend d1 (Quota d1 dailyLimit)) `shouldBe` (Just (Quota d1 1000), Nothing)
    it "어제 다 썼어도 오늘은 새로 센다" $
      spend d2 (Quota d1 dailyLimit) `shouldBe` Just (Quota d2 1)
    it "한도에 닿았는지" $
      map (isSpent . Quota d1) [999, 1000, 1200] `shouldBe` [False, True, True]
    it "파일 글자로 갔다 와도 같다 · CRLF 괜찮음" $
      (parseQuota (renderQuota (Quota d1 37)), parseQuota "2026-12-16 37\r\n") `shouldBe` (Just (Quota d1 37), Just (Quota d1 37))
    it "틀린 글자 · 음수 · 빈 파일은 Nothing" $
      map parseQuota ["2026-13-40 3", "2026-12-16 -1", "", "2026-12-16", "어제 3"] `shouldBe` replicate 5 Nothing
    it "파일이 없거나 망가졌으면 오늘 0부터" $
      map (fromFile d2) [Nothing, Just "망가짐"] `shouldBe` [Quota d2 0, Quota d2 0]
    it "파일이 어제 것이면 0, 오늘 것이면 그대로" $
      map (fromFile d2 . Just) ["2026-12-16 999", "2026-12-17 37"] `shouldBe` [Quota d2 0, Quota d2 37]
  describe "Board 호출 수" $ do
    let t0 = clock "2026-12-15 08:00:00"
        board0 = emptyBoard (Route "미르" "1002" "내선") t0
        b1 = applyFetch t0 (Right (Trains [mir 99 60])) board0
    it "받기 시작하면 받는 중과 오늘 부른 수" $
      (fetching (applyStart 37 board0), calls (applyStart 37 board0)) `shouldBe` (True, 37)
    it "한도면 열차는 두고 까닭 · 기록을 남긴다" $ do
      let b2 = applySpent t0 1000 b1
      (myTrains b2, problem b2, take 1 (logLines b2), fetching b2)
        `shouldBe` (myTrains b1, Just "금일 1000/1000 호출 한도 초과 · 금일 자정 갱신", [LogLine t0 "금일 1000/1000 호출 한도 초과 · 금일 자정 갱신"], False)

-- "2026-12-15 08:00:30" → LocalTime. 틀린 글자면 테스트가 바로 멈춘다
clock :: String -> LocalTime
clock = parseTimeOrError False defaultTimeLocale "%Y-%m-%d %H:%M:%S"

-- 화면 칸 수 (한글 2칸, 나머지 1칸) ─ 테스트에서만 쓴다
cols :: Text -> Int
cols = sum . map (\c -> if c >= '가' && c <= '힣' then 2 else 1) . T.unpack

-- 지어낸 열차. 코드와 초만 바꿔 쓴다
mir :: Int -> Int -> Train
mir cd sec = Train "1002" "내선" "성수행 - 미르방면" cd sec "미르 진입" "2026-12-15 08:00:00" "" ""

trains :: [Train]
trains =
  [ mir 99 120,
    mir 2 0, -- 떠난 열차
    (mir 99 90) {updown = "외선"}, -- 반대 방향
    (mir 99 90) {trainLine = "1007"}, -- 다른 노선
    mir 1 60
  ]

okReply :: Text
okReply =
  "{\"errorMessage\":{\"status\":200,\"code\":\"INFO-000\",\"message\":\"정상\",\"total\":1},\
  \\"realtimeArrivalList\":[{\"subwayId\":\"1002\",\"updnLine\":\"내선\",\
  \\"trainLineNm\":\"성수행 - 미르방면\",\"statnNm\":\"미르\",\"arvlCd\":\"99\",\
  \\"barvlDt\":\"120\",\"arvlMsg2\":\"미르 진입\",\"recptnDt\":\"2026-12-15 08:00:00\"}]}"

-- 지하철 항목 하나, more에 칸을 더 붙인다
subJson :: Text -> Text
subJson more = "{\"station\":\"미르\",\"line\":\"2호선\",\"direction\":\"내선\"" <> more <> "}"

-- 버스 항목 하나 (ord는 more로)
busJson :: Text -> Text
busJson more = "{\"name\":\"740\",\"stId\":\"100000001\",\"busRouteId\":\"100100001\"" <> more <> "}"

-- 경로 파일 전체
commuteJson :: [Text] -> [Text] -> Text
commuteJson ss bs = "{\"subways\":[" <> T.intercalate "," ss <> "],\"buses\":[" <> T.intercalate "," bs <> "]}"
