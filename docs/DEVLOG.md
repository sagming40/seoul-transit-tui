# 개발 일지

> 겪은 일 · 막힌 일 · 그때 배운 것을 적는다. **최신이 위.**
> 진행 상황은 [PLAN.md](PLAN.md), 결정의 이유는 [decisions/](decisions/README.md).

## 현재 상태
| 항목 | 내용 |
|---|---|
| 단계 | M2 · 최소 판 (설계 확정, 2026-12-14) |
| 진행 중 | `Config` — `.env` 읽기까지 됐다(테스트 6건). 다음은 `route.local.json` 읽기(`parseRoute`) |
| 다음에 할 일 | 아래 (4) "다음에 칠 코드"를 사용자가 친다 → `Arrival`(응답 해석) → `Fetch` |
| 기기별로 할 일 | 집 PC: `git pull` → `parseRoute` 치기. 첫 `cabal test`는 패키지 빌드로 몇 분 걸린다. `.env` 넣기(`Fetch` 전), Windows Terminal 글꼴 D2Coding 확인. 노트북: GHCup(README "실행") · D2Coding 설치 |

---

## 2026-12-14 (4) · M2 첫 조각 — `.env` 읽기와 테스트 (회사 PC)

### 한 일
- 사용자가 `.cabal`을 library(`src/`) · executable(`app/`) · test-suite(`test/`)로 나누고 의존성을 넣었다.
- 사용자가 `src/Config.hs`(`parseEnv` · `lookupKey`)와 `test/Spec.hs`를 쳤다. `cabal test` 6건 통과, `-Wall` 경고 0.
- 회사 PC에 `.env`를 넣었다(사용자). 키 셋 모두 값이 있다(길이만 봤다).
- 다음 조각 `parseRoute`는 Claude가 임시 폴더에서 돌려 봤다. 11건 통과. 저장소에는 아직 없다. 집 PC에서 이어 친다(사용자).

### 막힌 것
- 증상: VS Code Problems에 `src\Spec.hs` "Loading the module failed"가 남았다. 그 파일은 `src/`에 없다.
- 원인: HLS가 옛 파일 위치를 기억한 것으로 본다 *(판단)*.
- 해결: `Haskell: Restart Haskell LSP server`를 안내했다. 사라졌는지는 확인 못 했다.

### 다음에 칠 코드 — `parseRoute` (집 PC)
`route.local.json`을 읽는 함수다. 다 치면 "코드 검수!"로 부른다. 커밋되면 이 절의 코드는 지운다(원본은 코드).

새로 나오는 것은 둘이다.
- `Either`: `Maybe`에 실패 이유를 붙인 상자. 되면 `Right 값`, 안 되면 `Left 이유`다.
- `instance FromJSON Route`: "Route는 JSON에서 이렇게 만든다"는 설명서. 중간에 `fail`이 나오면 전체가 `Left`가 된다.

**1.** `src/Config.hs` 윗부분. 지금 코드:
```haskell
module Config (parseEnv, lookupKey) where

import Data.Maybe
```
바꿀 코드:
```haskell
module Config (parseEnv, lookupKey, Route (..), parseRoute) where

import Control.Monad (unless, when)
import Data.Aeson (FromJSON (..), eitherDecodeStrictText, withObject, (.:))
import Data.Maybe (mapMaybe)
```

**2.** `src/Config.hs` 맨 끝에 더한다. 경강선(`1081`) · 우이신설선(`1092`) · 서해선(`1093`) · 신림선(`1094`) · GTX-A(`1032`)는 뺐다. 필요하면 한 줄 더 넣는다.
```haskell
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
    when (T.null (T.strip st)) (fail "station 이 비어 있음")
    unless (dir `elem` directions) (fail "direction 은 상행 · 하행 · 내선 · 외선 중 하나")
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
    ("신분당선", "1077")
  ]

-- 실패하면 Left 이유, 되면 Right 값
parseRoute :: Text -> Either String Route
parseRoute = eitherDecodeStrictText
```

**3.** `test/Spec.hs`. 지금 코드:
```haskell
import Config (lookupKey, parseEnv)
```
바꿀 코드:
```haskell
import Config (Route (..), lookupKey, parseEnv, parseRoute)
import Data.Either (isLeft)
```
맨 끝에 더한다. `describe`는 위의 `describe`와 같은 칸에 맞춘다.
```haskell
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
```

**4.** 돌린다. `11 examples, 0 failures`가 나오면 된다.
```powershell
chcp 65001
cabal test --test-show-details=direct
```

### 이번 세션 커밋
- `474d90d` docs: M1 닫음
- `85e7fbc` docs: M2 설계 제안, 실시간 도착 데이터 확인
- `f41e56a` · `36f0034` docs: M2 설계 확정(decisions/0004, PLAN · DESIGN · CLAUDE.md)
- `f77a1a5` feat: .env 읽기와 첫 테스트

### 다음에 할 일
- `parseRoute`(위) → `Arrival`(응답 해석) → `Fetch`
- seoul-transit `data-inventory` 5장에 (3)에서 알게 된 것(노선별 남은 초 유무 · 미래 수신 시각)을 옮긴다. 아직 안 했다.

---

## 2026-12-14 (3) · M2 설계 — 실시간 도착 데이터 확인 (회사 PC)

### 한 일
- 도착 API를 실제로 불러 봤다(13:43쯤). 실시간 키로 2회(`ALL` 999행, 없는 역 이름), 공개 `sample` 키로 몇 회. 키는 이 PC의 seoul-transit `.env`를 그 저장소 모듈로 읽었다.
- 임시 폴더 시험 앱(GHC 9.10.3 · brick 3.1)에서 `aeson` 2.3.3.0 · `http-client` 0.7.19로 응답을 해석했다(겪음). 999행 모두 읽혔다. 빌드 4분 20초.

- `[설계]` 사용자가 M2 설계와 추천 셋(초 없으면 정거장 수 · `http-client` · `route.local.json`)을 확정했다 → [decisions/0004](decisions/0004-http-client-aeson.md), DESIGN 3장.

### 알게 된 것
- **남은 초는 노선에 따라 온다.** 2 · 6 · 7 · 9호선은 모든 행에 있다. 1호선은 224행 중 10행뿐이다. 8호선 · 경의중앙 · 공항철도 · 수인분당 · 신분당 등은 0행이다.
- 초가 없을 때 `barvlDt`는 빈 값이 아니라 `0`이다. 그대로 쓰면 모두 "0분"이 된다.
- 이미 도착한 열차(코드 1)에도 초가 온다. 177행 중 31행이고 5 · 7호선은 60이었다.
- 8호선 6행은 수신 시각이 23:58:49로 미래였다.
- 정상 응답은 `errorMessage` 안에, 오류 응답은 맨 위에 코드가 있다. HTTP 상태는 본 것 모두 200이다.
- `http-client` 예외를 글자로 바꾸면 요청 주소가 그대로 나온다. 키 자리에 가짜 값을 넣어 확인했다.
- 패키지 수: `req`를 쓰면 새로 빌드할 것이 134개, `http-client`면 `hspec`까지 넣어 99개다.

### 확인 못 한 것
- 한도를 넘겼을 때 오는 코드. 공식 검색에서 못 찾았다. 모르는 코드는 코드째 보여 주게 한다.
- 시험 앱의 화면 모드(받기와 화면 타이머를 같이 돌리기)는 빌드만 했다.
- `barvlDt`가 `recptnDt` 기준이라는 공식 설명.
- 표본은 월요일 낮 한 장이다. 출퇴근 시간 · 심야는 안 봤다.

---

## 지난 단계
- **M1 · 화면 방향 · 목업** (2026-12-12 ~ 12-14) — 폰트 D2Coding, 시안 아홉 개 중 M(큰 분 + 노선 띠 · 갈림길 + 기록)을 골라 DESIGN 1 ~ 7장을 채웠다. 회사 PC에 툴체인을 깔고 두 터미널에서 24비트 색을 확인했다. 닫기 전 점검은 구현됨 8 · 다름 5 · 빠짐 1 · 미룸 4. → [archive/DEVLOG_M1.md](archive/DEVLOG_M1.md)
- **M0 · 툴체인 · brick이 Windows Terminal에서 도는지** (2026-12-12, 준비 기간 포함) — 집 PC에 GHCup 툴체인을 깔고, cabal 설정 MSYS2 경로와 `-threaded`를 고쳐 두 터미널에서 brick · 한글 폭을 확인했다. 닫기 전 점검은 구현됨 6 · 다름 1 · 빠짐 0 · 미룸 1. → [archive/DEVLOG_M0.md](archive/DEVLOG_M0.md)
