# 개발 일지

> 겪은 일 · 막힌 일 · 그때 배운 것을 적는다. **최신이 위.**
> 진행 상황은 [PLAN.md](PLAN.md), 결정의 이유는 [decisions/](decisions/README.md).

## 현재 상태
| 항목 | 내용 |
|---|---|
| 단계 | M3 · 내 경로 + 버스 실시간 (작업 목록 채움, 2026-12-19) |
| 진행 중 | M3 첫 작업 전. 열어 둔 것: 켠 직후 한 번 멈춘 일(M2, 재현 안 됨) |
| 다음에 할 일 | M3 경로 파일 새 모양(`Config`) — 타이핑 학습 모드. 따로: seoul-transit data-inventory 5장에 12-14 · 12-15 겪은 것 옮기기 |
| 기기별로 할 일 | 집 PC · 노트북: `route.local.json`은 기기마다 직접 만든다(README "실행"). 노트북은 툴체인 준비 끝(2026-12-19) |

---

## 지난 단계
- **M2 · 최소 판** (2026-12-14 ~ 12-19) — 역 하나의 지하철 실시간 도착을 brick 화면으로 띄웠다(`Config` · `Arrival` · `Quota` · `Board` · `View` · `Fetch` · `Main`, 테스트 66건). 30초 갱신 · `r` 5초 쉼 · 호출 수 파일 · 실패 때 흐린 큰 분 · 키 없음 화면 · 흐르는 메모. 닫기 전 점검은 구현됨 9 · 다름 4(둘 고침) · 빠짐 2 · 미룸 4. → [archive/DEVLOG_M2.md](archive/DEVLOG_M2.md)
- **M1 · 화면 방향 · 목업** (2026-12-12 ~ 12-14) — 폰트 D2Coding, 시안 아홉 개 중 M(큰 분 + 노선 띠 · 갈림길 + 기록)을 골라 DESIGN 1 ~ 7장을 채웠다. 회사 PC에 툴체인을 깔고 두 터미널에서 24비트 색을 확인했다. 닫기 전 점검은 구현됨 8 · 다름 5 · 빠짐 1 · 미룸 4. → [archive/DEVLOG_M1.md](archive/DEVLOG_M1.md)
- **M0 · 툴체인 · brick이 Windows Terminal에서 도는지** (2026-12-12, 준비 기간 포함) — 집 PC에 GHCup 툴체인을 깔고, cabal 설정 MSYS2 경로와 `-threaded`를 고쳐 두 터미널에서 brick · 한글 폭을 확인했다. 닫기 전 점검은 구현됨 6 · 다름 1 · 빠짐 0 · 미룸 1. → [archive/DEVLOG_M0.md](archive/DEVLOG_M0.md)
