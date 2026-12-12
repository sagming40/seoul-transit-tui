# 개발 일지

> 겪은 일 · 막힌 일 · 그때 배운 것을 적는다. **최신이 위.**
> 진행 상황은 [PLAN.md](PLAN.md), 결정의 이유는 [decisions/](decisions/README.md).

## 현재 상태
| 항목 | 내용 |
|---|---|
| 단계 | M1 · 화면 방향 · 목업 (진행 중) |
| 진행 중 | 터미널 폰트는 D2Coding으로 정했다(DESIGN 1장). 나머지 M1 작업은 시작 전 |
| 다음에 할 일 | 1차 시안 A · B · C 받음(`759c875`). Claude Duet이 2차 D · E · F · B2 · B3 · M을 그림(mockups/BRIEF2.md) → 아홉 개 비교해 고름 → DESIGN에 옮김 |
| 기기별로 할 일 | 집 PC: Windows Terminal · VS Code 터미널 폰트를 D2Coding으로. 회사 PC · 노트북: GHCup(cabal 설정 MSYS2 경로 먼저, README "실행") · D2Coding 설치 |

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
