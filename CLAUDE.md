# CLAUDE.md

이 저장소에서 일하는 Claude가 지키는 공통 규칙이다.
세션끼리는 기억을 공유하지 않고 기기 · 계정도 여럿이라서 **저장소가 공용 노트**다. 이 파일과 `docs/`가 기억 역할을 한다. 기기와 상관없이 지킬 규칙은 Claude 메모리가 아니라 전부 이 파일에 적는다.
전역 설정은 모든 기기 `~/.claude/CLAUDE.md`. 여기에는 이 프로젝트에만 해당하는 세부만 적는다.

**seoul-transit-tui**: seoul-transit "출퇴근 판 + 대안"([seoul-transit decisions/0002](https://github.com/sagming40/seoul-transit/blob/main/docs/decisions/0002-commute-board.md))의 터미널판(TUI)이다. 사용자 혼자 쓴다. 데이터 정제는 seoul-transit이 하고, 이 저장소는 화면과 실시간 호출만 한다 — [decisions/0002](docs/decisions/0002-separate-repo.md).

## 확정된 것
- 스택은 Haskell + brick, 툴체인은 GHCup(GHC 9.10.3 · cabal 3.16.1.0 · HLS 2.14.0.0) — [decisions/0001](docs/decisions/0001-haskell-brick.md). brick은 Windows Terminal · VS Code 터미널에서 돈다(M0 ✅).
- 빌드 도구는 cabal — [decisions/0003](docs/decisions/0003-cabal.md).
- 스택 비교 원본은 stack-research `stacks/cli.md`다. 새로 조사한 칸은 거기로 돌려보낸다(전역 "스택 고를 때").

- **제안을 확정으로 적지 않는다.** Claude가 추천한 것은 사용자가 OK할 때까지 decisions에 적지 않는다. PLAN에 적을 땐 "제안"으로 표시한다.
- HTTP `http-client` · JSON `aeson` · 경로 파일 `route.local.json` — [decisions/0004](docs/decisions/0004-http-client-aeson.md).
- 지금 제안인 것: 명령줄 인자 `optparse-applicative`(decisions/0001 "아직 제안인 것").

## 데이터 다루는 규칙
- **출퇴근 경로(역 · 정류장 · 노선)는 개인 정보라 커밋하지 않는다.** 로컬 설정 파일에만 두고 `.gitignore`에 넣는다. 파일은 `route.local.json`이다.
- **키는 `.env`에만** 둔다. 이름은 seoul-transit과 같게 `SEOUL_SUBWAY_KEY`(지하철 실시간) · `SEOUL_KEY`(일반) · `DATA_GO_KR_KEY`(버스) *(제안)*. **키 값을 화면 · 파일 · 커밋 · 로그에 찍지 않는다.** 확인은 길이만 본다. `.env`는 기기마다 사용자가 직접 넣는다.
- 서울 API는 `http://`다(`openapi.seoul.go.kr:8088` · `swopenapi.seoul.go.kr`, seoul-transit `scripts/seoulapi.py`). 키가 주소에 들어가므로 요청 주소를 그대로 로그에 남기지 않는다.
- 지하철 실시간 키는 **하루 1,000회**이고 seoul-transit과 같은 키를 쓰면 한도를 나눠 쓴다. 실시간을 여러 번 부르는 작업 전에 몇 회 쓸지 먼저 말한다(30초 갱신이면 1시간에 120회).
- 서울 API 함정은 seoul-transit [data-inventory 5장](https://github.com/sagming40/seoul-transit/blob/main/docs/research/data-inventory.md)이 원본이다. 여기서 새로 겪으면 DEVLOG에 적고 그쪽에도 알린다.

## 문서 지도 (질문 하나 = 문서 하나)
| 질문 | 문서 |
|---|---|
| 지금 어디까지 왔고 바로 다음에 뭘 해? | [`docs/DEVLOG.md`](docs/DEVLOG.md) "현재 상태" |
| 무엇을 어떤 순서로? 완료 기준은? | [`docs/PLAN.md`](docs/PLAN.md) |
| 왜 Haskell + brick이야? 왜 저장소를 따로 뒀어? | [`docs/decisions/`](docs/decisions/README.md) |
| 데이터가 무엇이고 어떻게 이어져? | seoul-transit `docs/research/data-inventory.md` |
| 다른 CLI · TUI 스택과 비교하면? | stack-research `stacks/cli.md` |

**문서 규칙** — 기본은 전역 설정의 "문서 체계" 절이다. 이 저장소에서 전역과 다르게 둔 것은 없다.

## 작업 방식
기본은 전역 설정의 "작업 방식" 절이다.
- **전역 작업 방식과 다르게: 코드는 기본이 타이핑 학습 모드다**(사용자, 2026-12-12). Haskell은 처음 쓰는 언어이고, 순수 함수형 스타일을 익히는 것도 이 프로젝트의 목적이라서다(PLAN 1장). Claude는 `.hs` · `.cabal` 같은 코드 파일에 쓰지 않고, 짧은 주석을 단 코드를 보여 준다. 사용자가 치고 "코드 검수!"(줄여서 "코검!")로 보여 주면 리뷰한다(형식은 전역 "타이핑 학습 모드"). 문서(`docs/` · CLAUDE.md · README)는 지금처럼 Claude가 쓴다.
- 도구 설치(GHCup · GHC · cabal · HLS)와 `.cabal`의 `build-depends`에 줄 넣기는 사용자가 직접 한다(전역 "작업 방식"). Claude는 목록 · 명령 · 왜 필요한지를 먼저 보여 준다.
- **Claude Duet에 맡기는 일(목업 등)** (사용자, 2026-12-12):
  - Duet은 전용 크레딧을 쓰려고 "채널"에서 일한다. 채널은 이 폴더에 직접 쓰지 못한다. 그래서 Duet이 만든 파일은 사용자가 내려받아 이 폴더에 넣는다. 넣은 뒤 커밋은 Claude Code가 한다.
  - 요청서는 저장소 안 문서(`docs/mockups/BRIEF*.md`)로 쓴다. 채널이 이 저장소를 모른다고 보고 필요한 기준은 요청서 안에 적는다.
  - Duet에 저장소 링크를 주면 직접 커밋 · push도 한다. 그때는 이 폴더에서 `git pull`을 해야 보인다.

## 시작할 때
```powershell
git status              # 커밋 안 된 변경이 있으면 먼저 사용자에게 알린다
git pull --ff-only      # 다른 기기에서 push한 것 받기. 실패하면 멈추고 원인 보고
```
그다음 DEVLOG "현재 상태"를 읽는다. `ghc --version` · `cabal --version`이 decisions/0001의 판과 같은지 본다. `.env`가 없거나 키가 비어 있으면 사용자에게 넣어 달라고 한다. 이 기기가 아래 "기기" 표에서 비어 있으면 경로 · 도구를 물어 채운다.

## 끝날 때
- DEVLOG: 맨 위에 날짜 블록을 더하고 "현재 상태"를 고친다(형식은 전역 "PLAN · DEVLOG").
- PLAN: 끝낸 항목에 체크하고 2장 진행 현황 표를 고친다.
- 커밋하고 **push까지** 한다. 원격은 GitHub `sagming40/seoul-transit-tui`, **브랜치를 따로 파지 않고 `main`에 바로** 커밋한다(사용자, 2026-12-12).

## 기기
| 기기 | 계정 | 경로 | 메모 |
|---|---|---|---|
| 집 PC | 개인(Pro) | `D:\_dev\seoul-transit-tui` | M0를 여기서 한다(사용자, 2026-12-12). GHCup은 `C:\ghcup` |
| 회사 PC | 회사(Ultra) | `C:\_dev\seoul-transit-tui` | GHCup은 `C:\ghcup`, D2Coding도 깔았다(2026-12-14). `.env` 넣었다(2026-12-14). C: 여유 14.4GB(설치 뒤). 목업 서버는 Miniconda Python 경로로 `.claude/launch.json` |
| 노트북 | 개인(Pro) | `C:\_dev\seoul-transit-tui` | GHCup은 `C:\ghcup`(2026-12-19, `cabal test` 56건 통과). D2Coding은 이미 있었다. `.env` 넣었다(2026-12-19). `route.local.json`은 아직 없다. C: 여유 약 180GB · RAM 16GB(DEVTOOLS 2026-11-22) |

기기별 도구 현황은 `~/.claude/DEVTOOLS.md`. GHCup을 깔면 그 파일을 고친다.

## 말투
대화 말투는 전역 설정을 따른다. 문서 · 주석은 "~한다" 평서문. 화면 문구는 짧은 메모체다(DESIGN 7장).
