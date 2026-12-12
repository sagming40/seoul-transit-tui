# 개발 일지

> 겪은 일 · 막힌 일 · 그때 배운 것을 적는다. **최신이 위.**
> 진행 상황은 [PLAN.md](PLAN.md), 결정의 이유는 [decisions/](decisions/README.md).

## 현재 상태
| 항목 | 내용 |
|---|---|
| 단계 | M0 · 작업 다 끝남, 닫기 전 점검 결과를 사용자가 보는 중 |
| 진행 중 | 집 PC에서 brick이 Windows Terminal · VS Code 터미널 모두 돌고 한글 폭이 맞는다. 점검 결과는 아래 (3) |
| 다음에 할 일 | 사용자 OK → M0 ✅ · archive. 그다음 M1 화면 방향(터미널 폰트부터) |
| 기기별로 할 일 | 회사 PC · 노트북은 GHCup이 없다. 깔면 cabal 설정 MSYS2 경로를 먼저 본다(README "실행") |

---

## 2026-12-12 (3) · M0 툴체인 · brick 확인, M0 닫기 전 점검 (집 PC)

### 한 일
- M0를 집 PC에서 하기로 했다. 코드는 기본이 타이핑 학습 모드로 정했다(CLAUDE.md "작업 방식", 사용자).
- 사용자가 GHCup 공식 bootstrap(`-Interactive`)으로 설치했다. HLS 예 · stack 아니오 · MSYS2 예. VS Code `haskell.haskell` 확장은 "Manually via PATH"로 붙였다(판을 고정해 둬서).
- `brick-custom-event-demo`(brick 3.1 소스, `-f demos`)와 우리 한글 폭 화면(`app/Main.hs`, 사용자가 침)을 두 터미널에서 띄웠다.
- 작은 손질: `.editorconfig` 한 줄, `.env.example` 추가, CLAUDE.md 기기 표.

### 막힌 것
- **`time-1.16.0.1` 빌드 실패** — 증상: `Cabal-8011 ... requires a Unix compatibility toolchain`. 원인: `C:\cabal\config`에 `extra-prog-path` 등 MSYS2 경로가 비어 있었다. bootstrap의 `adjust_cabal_config`가 넣었어야 하는데 왜 빠졌는지는 확인 못 했다. 해결: 같은 값(`clang64` 환경)을 `cabal user-config -a ... -f init`로 넣었다. 옛 파일은 `config.bak-20261212`. 배운 것: Windows에서 GHCup을 깐 뒤 cabal 설정부터 본다(README "실행").
- **`RTS doesn't support multiple OS threads`** — 증상: 빌드는 되는데 실행하자마자 멈춤. 원인: vty-windows는 `-threaded` 런타임이 필요하다. brick 데모는 `.cabal`에 이미 있었다. 해결: `ghc-options: -Wall -threaded`. 옵션만 바꾸면 다시 링크되지 않은 일이 있어 `cabal clean` 뒤 빌드했다(겪음). 사전 검증에서 빌드만 하고 실행을 안 해서 놓쳤다.

### M0 닫기 전 점검

**1. 문서 ↔ 코드 대조** — REQUIREMENTS · DESIGN · mockups는 아직 없다(M1부터).

| 문서 · 항목 | 결과 | 근거 |
|---|---|---|
| PLAN M0 완료 기준 · GHC 9.10.3 | 구현됨 | `ghc --version` → 9.10.3 |
| PLAN M0 완료 기준 · cabal 3.16.1.0 | 구현됨 | `cabal --version` → 3.16.1.0 |
| PLAN M0 · HLS가 오류를 띄움 | 구현됨 | `strr`에 "Variable not in scope" 밑줄(사용자 스크린샷) |
| PLAN M0 완료 기준 · Windows Terminal 데모 · 키 · 복귀 | 구현됨 | 카운터 1초 증가 · `Last event` · Esc 복귀, VS Code 터미널도 같음(사용자가 봄) |
| PLAN M0 완료 기준 · 한글 줄 오른쪽 테두리 | 구현됨 | 두 터미널 스크린샷에서 네 줄 모두 한 열 |
| decisions/0001 · 라이브러리 판 | 구현됨 | `plan.json`: brick 3.1 · vty 6.7 · vty-crossplatform 0.5.0.0 · vty-windows 0.3.0.0 |
| decisions/0001 · GHC 9.10.3의 base 4.20.1.0 | 다름 | 실제 `ghc-pkg field base version` → 4.20.2.0. 0001은 GHCup 태그(`base-4.20.1.0`)를 옮긴 것이라 결정은 그대로 둔다 |
| CLAUDE.md · 빌드 도구 cabal | 일부러 미룸 | 아직 제안. `cabal init`으로 쓰기 시작했으니 사용자 OK를 받으면 decisions에 적는다 |

요약: 구현됨 6 · 다름 1 · 빠짐 0 · 미룸 1

**2. 전체 검증**

| 검사 | 명령 | 관찰값 |
|---|---|---|
| 테스트 | — | 테스트 없음(시험 화면 하나뿐) |
| 린트 · 타입 검사 | `-Wall` 빌드 | 경고 0. hlint는 없어서 못 돌림 |
| 빌드 | `cabal clean; cabal build` | 컴파일 · 링크 성공 |
| 주요 흐름 | `cabal run` | 사용자가 두 터미널에서 봄. Claude 셸은 콘솔이 없어 화면을 못 띄운다 |
| 운영 | — | 운영 전 |

**3. 문서끼리 맞추기**
- README "실행"을 `cabal run`과 cabal 설정 MSYS2 경로 안내로 고쳤다.

**4. 안전 점검**
- 비밀값: `git log -p --all`에서 키 · 토큰 모양 값 0건. `.env` 없음, `.env.example`만 커밋.
- 의존성 경고: Haskell audit 도구(cabal-audit 등)가 없어 확인 못 함.
- 남의 데이터 · 비로그인: 해당 없음(혼자 쓰는 로컬 앱, 데이터 없음).

**5. 빠진 것 처리**
- 이번 단계에서 끝냄: README "실행".
- 미룸: 빌드 도구 cabal 확정(사용자 OK 대기).

**확인하지 못한 것**
- bootstrap이 cabal 설정을 왜 안 고쳤는지.
- 의존성 보안 경고.

### [설계]
- 두 터미널 모두 한글 칸 계산은 맞지만, 한글 글자가 2칸보다 좁게 그려져 사이가 벌어져 보인다. 터미널 폰트에 한글이 없어 대체 폰트로 그리는 것으로 보인다 *(판단)*. M1 화면 방향에서 폰트(D2Coding · Sarasa Mono K 등)부터 정한다.

### 이번 세션 커밋
- `c331061` docs: M0 집 PC에서 시작, GHCup 툴체인 설치 확인
- `1893423` chore: .editorconfig 공백 정리 기본값, .env.example 추가
- `b7905e6` docs: 코드는 기본이 타이핑 학습 모드 (전역 작업 방식과 다르게)
- `96ace54` feat: M0 한글 폭 시험 화면 (brick simpleMain)

### 다음에 할 일
- 사용자: 점검 결과 보고 M0 닫기 OK, 빌드 도구 cabal 확정 여부
- M1: 터미널 폰트 → 화면 방향 · 목업
- 바깥: stack-research CLAUDE.md "이 조사로 고른 것" 다섯 번째 줄 갱신(그쪽 세션)

---

## 2026-12-12 (2) · GitHub 저장소 만들고 첫 커밋 (Claude Duet 클라우드 세션)

### 한 일
- 사용자가 GitHub에 공개 저장소 `sagming40/seoul-transit-tui`를 만들고 첫 커밋 `8110c4d`를 push했다. 파일 10개: docs 5개 · CLAUDE.md · README · `.gitignore` · `.gitattributes` · `.editorconfig`.
- 넘긴 초안과 비교했다(`cmp`): `docs/` 5개와 CLAUDE.md가 초안과 바이트까지 같다. CLAUDE.md는 초안을 그대로 쓰기로 한 것으로 본다.
- `git ls-files --eol`로 10개 모두 인덱스 · 작업 트리가 LF인 것을 봤다. `.gitattributes`(`* text=auto eol=lf`)가 먹었다.
- CLAUDE.md "끝날 때"에 "브랜치를 따로 파지 않고 `main`에 바로 커밋"이 들어갔다(사용자, 2026-12-12).

### 남은 것 (사전 검증에서 발견, 고치지 않았다)
- `.editorconfig`의 `[*]` 아래에 `trim_trailing_whitespace = true`가 없다. 그래서 `[*.md]`의 `false`가 아무 뜻이 없다. `insert_final_newline = true` 다음 줄에 넣으면 된다.
- README가 `.env.example`을 가리키는데 파일이 없다(`.gitignore`도 "`.env.example`은 commit 한다"고 적었다). 지금 만들지 M2에서 넣을지 사용자가 아직 안 정했다.

### 아직 안 정한 것
- M0를 할 기기(집 PC · 회사 PC · 노트북)
- 작업 방식 — stack-research처럼 "코드는 기본이 타이핑 학습 모드"로 할지
- 정적 데이터를 어떤 파일 형식으로 내보내고 내보내기 스크립트를 어디(seoul-transit · 이 저장소)에 둘지

### 바깥 저장소
- stack-research CLAUDE.md "이 조사로 고른 것" 다섯 번째 줄이 아직 "어디에 둘지 안 정했다"다. 따로 저장소(이 저장소)로 정해졌다([decisions/0002](decisions/0002-separate-repo.md)). 이 세션에서는 고치지 않았다.

### 이번 세션 커밋
- `8110c4d` init: seoul-transit TUI 버전 초기 문서 작업 (사용자가 push)

### 다음에 할 일
- 사용자: M0 기기 정하기, 작업 방식 정하기, `.env.example` 시점 정하기
- 이후 작업은 Claude Code에서 한다(사용자, 2026-12-12)

---

## 2026-12-12 (1) · 문서 세트 시작 (Claude Duet 클라우드 세션)

### 한 일
- `docs-setup` 스킬 new로 첫 문서를 만들었다: PLAN · DEVLOG · decisions(0001 스택, 0002 저장소를 따로 둔 것).
- 사실은 seoul-transit(`eed18bc`)과 stack-research(`7604623`) 문서에서 가져왔다. 스택 비교 원본은 stack-research `stacks/cli.md`다.
- 판 번호를 공식 자료로 다시 확인했다(2026-12-12): GHCup 메타데이터 `ghcup-0.0.9.yaml`, Hackage, HLS ChangeLog · GHC 지원 표, brick · vty-windows README. 값은 [decisions/0001](decisions/0001-haskell-brick.md).
- 이 세션은 사용자 PC에 붙지 못한다. 그래서 저장소를 만들지 않고 파일만 넘겼다.

### [설계]
- DESIGN.md · mockups/는 아직 만들지 않았다. M0에는 우리 화면이 없다. M0에서 터미널이 색 · 마우스 · 한글 폭을 어떻게 보여 주는지 알아야 방향을 그릴 수 있다 *(판단)*. M1에서 만든다.
- 실시간 도착은 역 이름으로 부를 수 있어서 M2 최소 판은 정적 데이터 없이 된다 *(판단)*. 정적 파일 내보내기 형식은 대안 찾기를 할 때 정한다.

### 이번 세션 커밋
- 없음(저장소가 아직 없다)

### 다음에 할 일
- 사용자: 저장소 만들기, 할 기기 정하기, 작업 방식(타이핑 학습 모드인지) 정하기
- M0: GHCup 설치 → brick 데모 → 한글 폭 확인
