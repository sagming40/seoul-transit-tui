# 개발 계획

> **무엇을 어떤 순서로 만들고, 어디까지 왔는지** 적는 문서다. 진행 상황은 여기에만 둔다.
> 겪은 일은 [DEVLOG.md](DEVLOG.md), 왜 Haskell + brick인지는 [decisions/](decisions/README.md).

## 1. 목표

seoul-transit의 "출퇴근 판 + 대안"([seoul-transit decisions/0002](https://github.com/sagming40/seoul-transit/blob/main/docs/decisions/0002-commute-board.md))을 터미널 화면(TUI)으로 만든다. 쓰는 사람은 사용자 한 명이다.
내 출퇴근 경로의 열차 · 버스가 지금 어디 있고 언제 오는지 보고, 늦거나 끊기면 다른 역 · 정류장 · 노선을 띄운다.
스택은 Haskell + brick이다([decisions/0001](decisions/0001-haskell-brick.md)). 써 본 적 없는 순수 함수형 스타일을 익히는 것도 목적이다.

첫 목표는 **brick이 Windows Terminal에서 도는지 확인**하는 것이다. 작성자가 Windows를 직접 시험하지 않는 라이브러리라서다. 안 되면 Rust + Ratatui로 간다.

## 2. 진행 현황

| 단계 | 내용 | 상태 |
|---|---|---|
| 준비 | GitHub 저장소 만들고 문서 세트 첫 커밋(`8110c4d`) *(계획에 없던 작업)* | ✅ 2026-12-12 |
| M0 | 툴체인 설치 · brick이 Windows Terminal에서 도는지 | ✅ 2026-12-12 |
| M1 | 화면 방향 · 목업 — 터미널 폰트부터, DESIGN.md · mockups 채택안 *(제안)* | 🔄 |
| M2 | 최소 판 — 역 하나의 지하철 실시간 도착. `.env` 읽기 · API 호출 · 30초 갱신 · 오류 · 한도 표시 *(제안)* | ⬜ |
| M3 | 내 경로 + 버스 실시간 — 로컬 설정 파일(커밋 안 함)의 역 · 정류장 여럿을 한 화면에 *(제안)* | ⬜ |
| M4 | 대안 찾기 — seoul-transit 정적 파일로 근처 300m 다른 역 · 정류장 · 노선 *(제안)* | ⬜ |
| M5 | 늦음 판단 — 단순 기준("도착까지 n분 넘음")으로 늦으면 대안을 앞에. 시간표 대조 연착 계산은 그 뒤 *(제안)* | ⬜ |
| M6 | 이력 곁들이기 — 내 구간 시간대별 버스 혼잡 · 도로 속도 *(제안)* | ⬜ |
| M7 | 매일 쓰기 — exe 빌드 · 실행 바로가기 · 하루 호출 수 지키기 · 오류에 안 죽기, 일주일 실제 출퇴근에 씀 *(제안)* | ⬜ |

표기: ⬜ 시작 전 / 🔄 진행 중 / ✅ 완료 + 날짜. 계획에 없던 작업은 `*(계획에 없던 작업)*`.
M1 ~ M7의 내용과 순서는 아직 제안이다(2026-12-12, seoul-transit [decisions/0002](https://github.com/sagming40/seoul-transit/blob/main/docs/decisions/0002-commute-board.md) 범위에서 그림). M2 ~ M3은 실시간 API만으로 되고, M4부터 seoul-transit 정적 데이터가 필요하다(정적 파일 형식은 M4 시작 때, [decisions/0002](decisions/0002-separate-repo.md) "아직 안 정한 것"). 3장 작업 목록은 그 단계에 들어갈 때 채운다.

## 3. 단계별 작업과 완료 기준

완료 기준은 속을 수 없는 형태로만 쓴다: 명령 출력, 실제 기기 화면에서 한 동작.

### M0 · 툴체인 설치 · brick이 Windows Terminal에서 도는지
- [x] 어느 기기에서 할지 정하기(집 PC · 회사 PC · 노트북) — 집 PC(2026-12-12)
- [x] GHCup으로 GHC · cabal · HLS 받기 — 사용자가 직접 친다. 판은 [decisions/0001](decisions/0001-haskell-brick.md) "결정"
- [x] VS Code Haskell 확장 붙이고 HLS가 오류를 띄우는지 보기 — `strr`에 "Variable not in scope" 밑줄(2026-12-12)
- [x] brick 데모 하나를 Windows Terminal에서 띄우기 — 타이머 이벤트를 쓰는 `brick-custom-event-demo`가 M2 구조(30초 ~ 1분 갱신)와 가깝다 *(판단)*. Windows Terminal · VS Code 터미널 둘 다 카운터 · 키 · Esc 복귀 확인(2026-12-12)
- [x] 한글 몇 글자를 brick 화면에 그려 칸이 어긋나는지 보기 — 역 이름이 한글이라서다 *(판단)*. `app/Main.hs`, 두 터미널 모두 오른쪽 테두리가 한 열(2026-12-12)
- 안 되면: 명령 프롬프트 · PowerShell 창에서도 해 본다(vty-windows가 시험한 터미널). 그래도 안 되면 Rust + Ratatui로 갈지 사용자가 정한다 — 해당 없음(위에서 됐다)
- **완료 기준**:
  - `ghc --version`이 `9.10.3`, `cabal --version`이 `3.16.1.0`을 찍는다(설치 기기에서)
  - Windows Terminal에서 brick 데모가 뜨고, 키를 눌러 화면이 바뀌고, 끝내는 키로 터미널이 원래대로 돌아온다(사용자가 본 것)
  - 한글이 섞인 줄의 오른쪽 테두리가 다른 줄과 같은 열에 선다(스크린샷 또는 사용자가 본 것)
  - 안 됐으면 무엇이 깨졌는지 증상과 함께 DEVLOG에 있고, 다음 스택이 `decisions/`에 있다

### M1 · 화면 방향 · 목업 *(작업 목록은 제안)*
- [x] 터미널 폰트 — D2Coding([DESIGN.md](DESIGN.md) 1장, 2026-12-12)
- [x] 디자인 방향 한 문장 — M "내 길만 오려 낸 노선 띠 위에, 지금 탈 것 하나의 남은 분을 크게"([DESIGN.md](DESIGN.md) 2장, 2026-12-14)
- [x] 화면 목록 · 이동 · 키 조작 — 화면 하나 + 겹창, 넓게 · 좁게 두 배치(DESIGN 3 · 4장, 2026-12-14)
- [x] 색 — 값은 DESIGN 6장. 두 터미널에서 24비트 색이 그대로 나온다(`app/Main.hs` 색 화면, 스크린샷 픽셀로 대조, 2026-12-14)
- [x] 빈 상태 · 로딩 · 오류(키 없음 · 한도 초과 · 네트워크) · 문구 말투 — DESIGN 7장, 움직임은 5장(2026-12-14)
- [x] `mockups/` 시안 여럿 → 비교해서 하나 고르기 — 1차 A 전광판 · B 노선 띠 · C 관제실(Claude Duet, [mockups/BRIEF.md](mockups/BRIEF.md)) 받음. 2차 D 종이 시각표 · E 동네 지도 · F 승차권 · B2 · B3 · M 섞기([mockups/BRIEF2.md](mockups/BRIEF2.md)) 받음. M 채택, 메모 줄에 A의 흐르는 글자를 붙임(2026-12-14)
- **완료 기준**: DESIGN.md에 방향 · 화면 목록 · 색 · 키 · 상태별 문구가 있고, `mockups/`에 사용자가 고른 채택안이 있다
- **미룬 것**(닫기 전 점검, 2026-12-14): 마우스 클릭 · 화면 타이머 · 기호 `○ ▼ ╍` 모양 확인 → M2, "지금 나가면 됨"에 역까지 걷는 시간 → M3, 대안을 세우는 순서 → M4
