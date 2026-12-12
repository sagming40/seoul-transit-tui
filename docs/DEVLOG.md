# 개발 일지

> 겪은 일 · 막힌 일 · 그때 배운 것을 적는다. **최신이 위.**
> 진행 상황은 [PLAN.md](PLAN.md), 결정의 이유는 [decisions/](decisions/README.md).

## 현재 상태
| 항목 | 내용 |
|---|---|
| 단계 | M0 · 툴체인 설치 · brick이 Windows Terminal에서 도는지 (시작 전) |
| 진행 중 | 저장소 · 문서 세트만 있다(`8110c4d`). 코드 없음. 이후 작업은 Claude Code에서 한다 |
| 다음에 할 일 | M0 기기 정하기 → GHCup 설치(사용자) → brick 데모를 Windows Terminal에서. 남은 손질: `.editorconfig` 한 줄 · `.env.example`(지금 할지 M2에서 할지 미정) |
| 기기별로 할 일 | 정해진 기기 없음. 회사 PC는 C: 여유가 약 9GB(DEVTOOLS 2026-12-01)라 GHC 설치 전에 크기를 본다 |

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
