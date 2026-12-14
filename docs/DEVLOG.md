# 개발 일지

> 겪은 일 · 막힌 일 · 그때 배운 것을 적는다. **최신이 위.**
> 진행 상황은 [PLAN.md](PLAN.md), 결정의 이유는 [decisions/](decisions/README.md).

## 현재 상태
| 항목 | 내용 |
|---|---|
| 단계 | M2 · 최소 판 (설계 확정, 2026-12-14) |
| 진행 중 | `Config` 끝(`.env` · `route.local.json` 읽기, 테스트 11건). 다음은 `Arrival` |
| 다음에 할 일 | `Arrival`을 두 조각으로 친다 *(제안)*: A 해석 · 고르기 → B 남은 시간. Claude가 임시 폴더에서 먼저 돌려 본 뒤 칠 코드를 준다 → `Fetch` |
| 기기별로 할 일 | 집 PC: `.env` 있음(2026-12-14, 키 셋 모두 값 있음). Windows Terminal 글꼴 D2Coding 확인. 노트북: GHCup(README "실행") · D2Coding 설치 |

---

## 2026-12-14 (5) · `parseRoute` — 경로 파일 읽기 (집 PC)

### 한 일
- 사용자가 (4)의 `parseRoute`를 쳤다. 노선 표에 신림선(`1094`)을 더했다. `cabal test` 11건 통과, 검수에서 버그 없음.
- 첫 `cabal test`가 이 기기에서 라이브러리 · 테스트를 처음 빌드했다.
- 이 기기 `.env`에 키 셋 모두 값이 있다(길이만 봤다).

### 막힌 것
- 증상: VS Code 터미널(pwsh)에서 hspec 출력의 한글과 `✔`가 깨졌다. `chcp 65001`을 쳐서 "Active code page: 65001"이 나온 뒤에도 같았다.
- 원인: 깨진 모양이 UTF-8 글자를 CP949로 읽은 꼴이다. `chcp`만으로는 터미널이 읽는 쪽이 안 바뀐 것으로 본다 *(판단)*. 출력을 파일로 돌리면 GHC는 CP949로 낸다(바이트로 봤다).
- 해결: `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8` 뒤에 돌리니 한글 · `✔` 모두 제대로 나왔다(겪음). README "실행"에 적었다.
- 배운 것: 화면 깨짐은 테스트 결과와 상관없다. 결과 줄(`11 examples, 0 failures`)은 ASCII라 늘 읽힌다.

### [설계]
- `Arrival`은 `parseRoute`의 2 ~ 3배라 두 조각으로 나누자고 제안했다 *(제안)*.
  - A 해석 · 고르기: 코드 약 50 ~ 60줄, 테스트 4 ~ 5건. 새로 나오는 것은 `readMaybe` · `filter`.
  - B 남은 시간: 코드 약 40 ~ 50줄, 테스트 5 ~ 6건. 새로 나오는 것은 값을 품은 갈래 타입 · `time` 계산(PLAN M2 "규칙").

### 이번 세션 커밋
- `65c7f1f` feat: route.local.json 읽기(parseRoute)와 테스트
- `75eb727` docs: DEVLOG 2026-12-14 (5) parseRoute, 한글 깨짐 해결법

### 다음에 할 일
- `Arrival` A(해석 · 고르기) → B(남은 시간) → `Fetch`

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

### 다음에 칠 코드
`parseRoute`였다. 집 PC에서 쳤다(아래 (5)).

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
