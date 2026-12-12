# 개발 일지

> 겪은 일 · 막힌 일 · 그때 배운 것을 적는다. **최신이 위.**
> 진행 상황은 [PLAN.md](PLAN.md), 결정의 이유는 [decisions/](decisions/README.md).

## 현재 상태
| 항목 | 내용 |
|---|---|
| 단계 | M1 · 화면 방향 · 목업 (시작 전) |
| 진행 중 | 없음. M0 ✅ 2026-12-12 — brick이 Windows Terminal · VS Code 터미널 모두 돌고 한글 폭이 맞는다 |
| 다음에 할 일 | M1: 터미널 폰트(한글이 2칸보다 좁게 그려짐)부터 → 화면 방향 · 목업. 사용자 결정 대기: 빌드 도구 cabal 확정 |
| 기기별로 할 일 | 회사 PC · 노트북은 GHCup이 없다. 깔면 cabal 설정 MSYS2 경로를 먼저 본다(README "실행") |

---

## 지난 단계
- **M0 · 툴체인 · brick이 Windows Terminal에서 도는지** (2026-12-12, 준비 기간 포함) — 집 PC에 GHCup 툴체인을 깔고, cabal 설정 MSYS2 경로와 `-threaded`를 고쳐 두 터미널에서 brick · 한글 폭을 확인했다. 닫기 전 점검은 구현됨 6 · 다름 1 · 빠짐 0 · 미룸 1. → [archive/DEVLOG_M0.md](archive/DEVLOG_M0.md)
