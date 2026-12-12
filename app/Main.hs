module Main (main) where

import Brick (Widget, simpleMain, str, vBox)
import Brick.Widgets.Border (borderWithLabel)  -- 테두리 상자

-- () = CLICK 같은 걸 구분할 이름이 필요 없다는 뜻
ui :: Widget ()
ui = borderWithLabel (str " 한글 폭 ") $ vBox -- $ 뒤 전체를 괄호로 감싼 것
  [str "abcdefghijklmnopqrst" -- 영어 20칸 (기준)
  , str "가나다라마바사아자차"     -- 한글 10칸 = 20칸이어야 함
  , str "강남역 2호선 3분 후"
  , str "Gangnam 강남 mixed"
  ]

main :: IO ()
main = simpleMain ui
