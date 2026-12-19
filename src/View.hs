{-# LANGUAGE OverloadedStrings #-}

module View (drawBoard, theme, bigRows, stopsAway, problemLine, emptySide, trainTitle, marquee, memoShown) where

import Arrival (Remaining (..), Train (..))
import Board (Board (..), LogLine (..), minutesSince, nextTrain, remainText)
import Brick
  ( AttrMap,
    AttrName,
    Context (..),
    Padding (..),
    Size (..),
    Widget (..),
    attrMap,
    attrName,
    fg,
    getContext,
    hBox,
    on,
    overrideAttr,
    padAll,
    padBottom,
    padLeft,
    padTop,
    render,
    str,
    txt,
    vBox,
    withAttr,
  )
import Brick.Widgets.Border (border, borderAttr, hBorder)
import Brick.Widgets.Center (centerLayer)
import Config (lineName)
import Data.Char (isDigit)
import Data.Maybe (isJust, maybeToList)
import Data.Text (Text)
import Data.Text qualified as T
import Data.Time (LocalTime, defaultTimeLocale, formatTime)
import Graphics.Vty qualified as V
import Text.Read (readMaybe)

-- 판 → 화면. 앞 칸이 위에 겹친다 (겹창 먼저)
drawBoard :: Board -> [Widget ()]
drawBoard b = [helpLayer | helpOpen b] <> [mainLayer b]

mainLayer :: Board -> Widget ()
mainLayer b =
  vBox
    [ header b,
      txt " ",
      bigLine b,
      txt " ",
      memoLine b,
      overrideAttr borderAttr ruleA hBorder, -- hBorder는 제 색 이름(borderAttr)만 본다
      padBottom Max (logBox b), -- 남는 줄만 받는다 ─ 창이 낮으면 기록 아래부터 잘린다
      keyLine b
    ]

-- 머리 줄: 왼쪽 제목, 오른쪽 갱신 시각. 금일 호출 횟수
header :: Board -> Widget ()
header b =
  hBox
    [ txt "출근 · 하나만 크게",
      padLeft Max (withAttr dimA (txt (updated <> today <> busy)))
    ]
  where
    updated = maybe "아직 없음" (\t -> clock t <> " 갱신") (lastOk b)
    today = " · 금일 " <> T.pack (show (calls b)) <> "회"
    busy = if fetching b then " · 받는 중" else ""

-- 큰 분 + 옆에 노선 · 방면 · 남은 시간
bigLine :: Board -> Widget ()
bigLine b = case nextTrain b of
  Nothing -> big faintA "--" "분" (emptySide b)
  Just (t, r) -> case r of
    Here -> big a "0" "분" (info t "도착")
    Seconds s -> big a (show (s `div` 60)) "분" (info t (remainText r))
    Stops msg -> case stopsAway msg of
      Just n -> big a (show n) "정거장 전" (info t msg)
      Nothing -> padLeft (Pad 2) (txt (info t msg))
  where
    -- 마지막 받기가 실패했으면 큰 분(minutes)을 흐리게 (지난 값)
    a = if isJust (problem b) then dimA else textA
    info t rest = trainTitle t <> "\n" <> rest

-- 큰 분 옆 첫 줄: 노선 · 방향 · 방면 · 열차 번호 ─ 모르는 노선 · 번호 없음은 제외
trainTitle :: Train -> Text
trainTitle t =
  T.intercalate " · " (maybeToList (lineName (trainLine t)) <> [updown t, heading t] <> ["열차 " <> trainNo t | trainNo t /= ""])

-- 보여 줄 열차가 없을 때 큰 분 옆 설명
emptySide :: Board -> Text
emptySide b = case (lastOk b, frozenAt b) of
  (Nothing, _) -> "" -- 한 번도 받지 못했으면 존재여부를 알 수 없다
  (_, Just _) -> "실시간 멈춤"
  _ -> "열차 없음"

-- 큰 숫자, 그 옆에 단위, 그 옆에 설명
big :: AttrName -> String -> Text -> Text -> Widget ()
big a s unit side =
  padLeft (Pad 2) $
    hBox
      [ withAttr a (vBox (map str (bigRows s))),
        padLeft (Pad 2) (padTop (Pad 4) (txt unit)),
        padLeft (Pad 4) (padTop (Pad 1) (withAttr dimA (txt side)))
      ]

-- 메모 한 줄. 실패 · 실시간 멈춤이면 분홍으로 흐른다
memoLine :: Board -> Widget ()
memoLine b = padLeft (Pad 2) $ Widget Greedy Fixed $ do
  c <- getContext -- 지금 쓸 수 있는 칸 수
  let (alert, s) = memoText b
      shown = memoShown alert (availWidth c - 2) (frame b) s -- 오른쪽 2칸 여백
  render ((if alert then withAttr pinkA else id) (txt shown))

-- 메모 글자와 경고인지 (경고면 분홍 · 흐름)
memoText :: Board -> (Bool, Text)
memoText b = case (problemLine b, frozenAt b) of
  (Just line, _) -> (True, line)
  (Nothing, Just at) ->
    (True, "실시간이 " <> T.pack (show (minutesSince (now b) at)) <> "분째 안 바뀜 · 시간표 · 공지 확인")
  (Nothing, Nothing) -> (False, memo b)

-- 메모를 w칸에: 경고이거나 칸보다 길면 ▸ 뒤로 흐르고, 아니면 그대로 (DESIGN 5장)
memoShown :: Bool -> Int -> Int -> Text -> Text
memoShown alert w step s
  | alert || V.wctwidth s > w = "▸ " <> marquee (w - 2) step (s <> "  ·  ")
  | otherwise = s

-- 흐르는 글자: s를 되풀이해 step칸 왼쪽으로 민 뒤 w칸만 잘라 낸다
marquee :: Int -> Int -> Text -> Text
marquee w step s
  | n <= 0 || w <= 0 = ""
  | otherwise = T.pack (keep w (skip (step `mod` n) (cycle (T.unpack s))))
  where
    n = V.safeWctwidth s -- 한 바퀴의 칸 수
    cw = V.safeWcwidth -- 글자 하나의 칸 수 (한글 2)
    -- 앞에서 k칸 버린다
    skip k cs | k <= 0 = cs
    skip k (c : cs)
      | cw c > k = replicate (cw c - k) ' ' <> cs -- 반만 걸린 넓은 글자는 빈칸
      | otherwise = skip (k - cw c) cs
    skip _ [] = []
    -- 앞에서 k칸만 담는다
    keep k _ | k <= 0 = []
    keep k (c : cs)
      | cw c > k = replicate k ' ' -- 끝에 반만 들어갈 넓은 글자는 빈칸
      | otherwise = c : keep (k - cw c) cs
    keep k [] = replicate k ' '

-- 실패한 이유 + 보이는 값이 언제 것인지 ─ 실패가 아닌 경우에는 Nothing
problemLine :: Board -> Maybe Text
problemLine b = fmap withBasis (problem b)
  where
    withBasis why = case (myTrains b, lastOk b) of
      (_ : _, Just t) -> why <> " · " <> clock t <> " 기준"
      _ -> why -- 보여 줄 지난 값이 없으면 이유만

memo :: Board -> Text
memo b = case nextTrain b of
  Nothing | null (logLines b) -> "첫 응답 기다리는 중"
  Nothing -> "지금 오는 열차 없음"
  Just (_, r)
    | soon r -> "지금 나가도 늦음 · 다음 차"
    | otherwise -> "지금 나가면 됨"
  where
    -- 1분 이하이거나 한 정거장 이내
    soon Here = True
    soon (Seconds s) = s < 120
    soon (Stops msg) = maybe False (<= 1) (stopsAway msg)

-- 기록: 맨 위가 최신, 그 아래는 흐리게
logBox :: Board -> Widget ()
logBox b = case logLines b of
  [] -> padLeft (Pad 2) (withAttr dimA (txt "기록 아직 없음"))
  l : ls -> vBox (row textA l : map (row dimA) ls)
  where
    row a (LogLine t s) = padLeft (Pad 2) (withAttr a (txt (clock t <> "  " <> s)))

-- 키 줄: q를 한 번 눌렀으면 확인 문구
keyLine :: Board -> Widget ()
keyLine b
  | quitArmed b = withAttr pinkA (txt "q 한 번 더 누르면 끝 · 다른 키는 취소")
  | otherwise = withAttr dimA (txt "r 다시 받기 · ? 도움말 · q 끝내기")

-- ? 겹창
helpLayer :: Widget ()
helpLayer =
  centerLayer . border . padAll 1 . vBox $
    map
      txt
      [ "r    지금 다시 받기 (30초마다 저절로)",
        "?    이 창 열고 닫기",
        "Esc  이 창 닫기",
        "q    끝내기 (두 번)"
      ]

-- "08:12:30"
clock :: LocalTime -> Text
clock = T.pack . formatTime defaultTimeLocale "%H:%M:%S"

-- 큰 숫자: 3 × 5 점, 켜진 점 = "██", 꺼진 점 = 빈칸, 글자 사이 2칸
bigRows :: String -> [String]
bigRows s = [joinRow r | r <- [0 .. 4]]
  where
    joinRow r = concat (intersperseGap [concatMap dot (glyph c !! r) | c <- s])
    dot '1' = "██"
    dot _ = "  "
    intersperseGap = foldr (\x acc -> if null acc then [x] else x : "  " : acc) []

-- 글자 하나의 점 모양 (DESIGN 3장 · 목업 shared.js BIG)
glyph :: Char -> [String]
glyph c = case c of
  '0' -> ["111", "101", "101", "101", "111"]
  '1' -> ["010", "110", "010", "010", "111"]
  '2' -> ["111", "001", "111", "100", "111"]
  '3' -> ["111", "001", "111", "001", "111"]
  '4' -> ["101", "101", "111", "001", "001"]
  '5' -> ["111", "100", "111", "001", "111"]
  '6' -> ["111", "100", "111", "101", "111"]
  '7' -> ["111", "001", "001", "001", "001"]
  '8' -> ["111", "101", "111", "101", "111"]
  '9' -> ["111", "101", "111", "001", "111"]
  '-' -> ["000", "000", "111", "000", "000"]
  _ -> replicate 5 "000"

-- "[3]번째 전역 (노량진)" → 3, "전역 진입" → 1, 그 밖은 Nothing
stopsAway :: Text -> Maybe Int
stopsAway msg
  | "[" `T.isPrefixOf` msg = readMaybe (T.unpack (T.takeWhile isDigit (T.drop 1 msg)))
  | "전역" `T.isPrefixOf` msg = Just 1
  | otherwise = Nothing

-- 색 (DESIGN 6장)
textA, dimA, faintA, ruleA, pinkA :: AttrName
textA = attrName "text"
dimA = attrName "dim"
faintA = attrName "faint"
ruleA = attrName "rule"
pinkA = attrName "pink"

theme :: AttrMap
theme =
  attrMap
    (hex 0xDD 0xE2 0xE7 `on` base)
    [ (textA, fg (hex 0xDD 0xE2 0xE7)),
      (dimA, fg (hex 0x82 0x8C 0x96)),
      (faintA, fg (hex 0x3A 0x42 0x4B)),
      (ruleA, fg (hex 0x23 0x29 0x30)),
      (pinkA, fg (hex 0xFF 0x4F 0x9A))
    ]
  where
    base = hex 0x0F 0x12 0x15 -- 바탕

-- 적은 값 그대로 24비트 색으로 (rgbColor는 240색으로 바뀐다)
hex :: Int -> Int -> Int -> V.Color
hex = V.linearColor
