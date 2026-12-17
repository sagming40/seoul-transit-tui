module Quota (Quota (..), dailyLimit, rollOver, isSpent, spend, parseQuota, renderQuota, fromFile) where

import Data.Maybe (fromMaybe)
import Data.Text (Text)
import Data.Text qualified as T
import Data.Time (Day)
import Text.Read (readMaybe)

-- 하루 호출 수: 어느 날 · 몇 번
data Quota = Quota
  { day :: Day,
    used :: Int
  }
  deriving (Eq, Show)

-- 지하철 실시간 키 하루 한도
dailyLimit :: Int
dailyLimit = 1000

-- 날짜가 바뀌었으면 0부터
rollOver :: Day -> Quota -> Quota
rollOver d q
  | day q == d = q
  | otherwise = Quota d 0

isSpent :: Quota -> Bool
isSpent q = used q >= dailyLimit

-- 부르기 전에 한 번 센다. 한도에 닿았으면 Nothing(부르지 않는다)
spend :: Day -> Quota -> Maybe Quota
spend d q
  | isSpent q' = Nothing
  | otherwise = Just q' {used = used q' + 1}
  where
    q' = rollOver d q

-- 파일 글자 "2026-12-16 37" → 값. 틀리면 Nothing
parseQuota :: Text -> Maybe Quota
parseQuota s = case T.words s of
  [d, n] -> do
    day' <- readMaybe (T.unpack d) -- 하나라도 실패하면 전체가 Nothing
    n' <- readMaybe (T.unpack n)
    if n' < 0 then Nothing else Just (Quota day' n')
  _ -> Nothing

-- 값 → 파일 글자
renderQuota :: Quota -> Text
renderQuota q = T.pack (show (day q) <> " " <> show (used q))

-- 파일 글자(파일이 없으면 Nothing) → 오늘 값. 없거나 틀리면 0부터
fromFile :: Day -> Maybe Text -> Quota
fromFile d s = rollOver d (fromMaybe (Quota d 0) (s >>= parseQuota))
