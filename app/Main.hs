module Main (main) where

import Brick (Widget, raw, simpleMain, str, vBox, (<+>))
import qualified Graphics.Vty as V -- V.를 붙여 쓴다

-- 적은 값 그대로 24Bit 색으로
hex :: Int -> Int -> Int -> V.Color
hex = V.linearColor

bg :: V.Color
bg = hex 0x0F 0x12 0x15

-- (이름, 색) 쌍의 목록
colors :: [(String, V.Color)]
colors =
  [ ("bg     ", bg)
  , ("text   ", hex 0xDD 0xE2 0xE7)
  , ("dim    ", hex 0x82 0x8C 0x96)
  , ("faint  ", hex 0x3A 0x42 0x4B)
  , ("rule   ", hex 0x23 0x29 0x30)
  , ("pink   ", hex 0xFF 0x4F 0x9A)
  , ("line2  ", hex 0x00 0xA8 0x4D)
  , ("bus    ", hex 0x00 0x68 0xB7)
  , ("pink240", V.rgbColor (0xFF :: Int) 0x4F 0x9A) -- 비교용
  ]

-- 한 줄 = 이름 + 색 칸 + 그 색 글자
row :: (String, V.Color) -> Widget ()
row (name, c) =
  str (name ++ " ")
    <+> raw (V.string (V.defAttr `V.withBackColor` c) (replicate 12 ' '))
    <+> raw (V.string (V.defAttr `V.withForeColor` c `V.withBackColor` bg) " 3분 · 한빛 ◉ ━━▶ ")

main :: IO ()
main = simpleMain (vBox (map row colors)) -- 쌍마다 row를 적용
