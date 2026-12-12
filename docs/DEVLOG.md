# 개발 일지

> 겪은 일 · 막힌 일 · 그때 배운 것을 적는다. **최신이 위.**
> 진행 상황은 [PLAN.md](PLAN.md), 결정의 이유는 [decisions/](decisions/README.md).

## 현재 상태
| 항목 | 내용 |
|---|---|
| 단계 | M1 · 화면 방향 · 목업 (진행 중) |
| 진행 중 | 폰트 D2Coding 확정(DESIGN 1장). 목업 시안 아홉 개(1차 A · B · C, 2차 D · E · F · B2 · B3 · M)가 `mockups/`에 있다. 아직 고르지 않았다 |
| 다음에 할 일 | `mockups/Directions.html?set=all`로 아홉 개를 비교해 방향 하나 고르기(Claude 추천은 M, 그다음 B2) → DESIGN에 방향 · 화면 · 색 · 키 · 상태 문구 옮기기 |
| 기기별로 할 일 | 집 PC: Windows Terminal 글꼴이 D2Coding인지 확인. 회사 PC · 노트북: GHCup(cabal 설정 MSYS2 경로 먼저, README "실행") · D2Coding 설치 |

---

## 2026-12-12 (5) · M1 디자인 방향 후보 · Duet 목업 1차 · 2차 (집 PC)

### 한 일
- 디자인 방향 후보 A 승강장 전광판 · B 노선 띠 · C 관제실을 냈다. design-taste.md를 터미널에 맞게 옮겨 읽었다(폰 · PC 대신 120 × 36 · 60 × 36, hover 대신 키 · 클릭, 포인트 글꼴 대신 블록 문자 큰 숫자).
- Claude Duet용 요청서 [mockups/BRIEF.md](mockups/BRIEF.md)를 썼다. Duet이 그린 1차 시안을 로컬 서버(python http.server)로 띄워 봤다. 넓은 · 좁은 창, 상태 여섯, 오류 셋이 다 있고 콘솔 오류 0건, 외부 호출 0건이었다.
- 1차를 보고 2차 요청서 [mockups/BRIEF2.md](mockups/BRIEF2.md)를 썼다(사용자가 새 방향 · B 변형 · 섞기를 다 시키기로). 2차 D 종이 시각표 · E 동네 지도 · F 승차권 · B2 자국 · B3 세로 · M 섞기를 받아 봤다. 1차 B 늦음 화면은 그대로였다(Duet은 공통 함수만 고쳤다).
- 방향은 아직 고르지 않았다(사용자: 오늘은 시안까지). Claude 추천은 M(큰 남은 분 + B 갈림길 + 흐린 기록), 그다음 B2.
- 확인 못 한 것: 움직임(새로고침 장면)은 `still=1` 멈춘 프레임만 봤다. 넓은 · 좁은 × 방향 × 상태 조합은 일부만 눈으로 봤다.

### [설계]
- 1차에서 살릴 것: B 늦음 갈림길(대안이 그림으로 읽힘), B 빈 화면, A 한도 오류(주제 안에서 상태를 말함). 피할 것: 큰 숫자가 작게 보면 안 읽힘(A 도트, C 7세그먼트의 꺼진 칸), B 넓은 창 아래 빈 곳, C의 빽빽함. 2차 요청서에 그대로 넣었다.
- Duet 작업 방식을 CLAUDE.md "작업 방식"에 적었다(사용자): Duet은 전용 크레딧을 쓰려고 "채널"에서 일해서 이 폴더에 직접 못 쓴다. 사용자가 내려받아 넣고 커밋은 Claude Code가 한다. Duet이 저장소에 직접 push하면 `git pull`해야 보인다.
- `.claude/`(로컬 미리보기 서버 설정 `launch.json`)는 `.gitignore`에 넣었다.

### 막힌 것
- 증상: 앱 내장 브라우저가 `file://` 목업 탭을 읽지 못했다("Page tools can't act on this tab"). 원인: 내장 브라우저 도구는 로컬 파일 탭에 붙지 못한다. 해결: `.claude/launch.json`으로 `python -m http.server 8765`를 띄워 `localhost`로 열었다. 배운 것: 목업을 볼 때는 처음부터 로컬 서버로 연다.

### 이번 세션 커밋
- `32b5188` docs: 터미널 폰트를 D2Coding으로 고침
- `d48cd6d` docs: M1 시안 요청서 mockups/BRIEF.md (방향 A · B · C)
- `759c875` docs: M1 목업 1차 시안 A 전광판 · B 노선 띠 · C 관제실 (Claude Duet)
- `7ee0442` docs: M1 목업 2차 요청서 mockups/BRIEF2.md
- `14fc615` docs: M1 목업 2차 시안 D · E · F · B2 · B3 · M (Claude Duet), Duet 작업 방식

### 다음에 할 일
- 아홉 개 비교해 방향 고르기 → DESIGN.md에 방향 한 문장 · 화면 목록 · 키 · 색 · 상태 문구, `mockups/README.md` 채택 칸 채우기

---

## 2026-12-12 (4) · cabal 확정 · 단계안 · M1 터미널 폰트 (집 PC)

### 한 일
- 빌드 도구를 cabal로 확정했다([decisions/0003](decisions/0003-cabal.md), 사용자). CLAUDE.md 맨 위에 남아 있던 초안 표시 주석(`<!-- 초안이다 … -->`)을 지웠다. 주석이라 화면에 안 보여 첫 문서 검토 때 놓쳤다.
- PLAN 2장에 M1 ~ M7 단계안을 제안으로 넣었다. seoul-transit decisions/0002 범위를 끝까지 그린 것이다.
- M1 첫 조각으로 터미널 폰트를 골랐다. D2Coding 1.4.0과 Sarasa Term K 1.0.44를 사용자가 깔고, Windows Terminal에서 `app/Main.hs` 화면으로 비교했다. 둘 다 한글 사이 틈이 없어졌고, 사용자가 **D2Coding**을 골랐다([DESIGN.md](DESIGN.md) 1장). 처음에 Sarasa Term K를 눌렀다가 잘못 누른 것이라 바로 고쳤다(`772b2ee` → 다음 커밋).

### [설계]
- 폰트는 앱이 아니라 기기 설정이라 DESIGN에 "기기마다 깐다"로 적었다. 코드로 강제할 방법은 없다 *(판단)*.
- M1 작업 목록을 PLAN 3장에 채웠다(제안). 완료 기준은 DESIGN 항목과 mockups 채택안.

### 이번 세션 커밋
- `5cc99d4` docs: decisions/0003 빌드 도구 cabal 확정
- `435d9f4` docs: PLAN 단계안 M1 ~ M7 (제안)
- `772b2ee` docs: M1 시작 — DESIGN.md 터미널 폰트 Sarasa Term K (잘못 고른 것, 다음 커밋에서 D2Coding으로)

### 다음에 할 일
- 사용자: Windows Terminal 글꼴과 VS Code `terminal.integrated.fontFamily`를 D2Coding으로
- M1: 디자인 방향 한 문장 → 화면 목록 · 키 → 색 → 목업

---

## 지난 단계
- **M0 · 툴체인 · brick이 Windows Terminal에서 도는지** (2026-12-12, 준비 기간 포함) — 집 PC에 GHCup 툴체인을 깔고, cabal 설정 MSYS2 경로와 `-threaded`를 고쳐 두 터미널에서 brick · 한글 폭을 확인했다. 닫기 전 점검은 구현됨 6 · 다름 1 · 빠짐 0 · 미룸 1. → [archive/DEVLOG_M0.md](archive/DEVLOG_M0.md)
