# 화면 설계

> **터미널 화면이 어떻게 보이고 움직이는지** 적는 문서다: 폰트 · 화면 목록 · 배치 · 색 · 빈 상태 / 로딩 / 오류 · 문구.
> 진행 상황은 [PLAN.md](PLAN.md), 왜 이렇게 정했는지 큰 것은 [decisions/](decisions/README.md). 화면 그림은 `mockups/`(M1에서 만든다).

## 1. 터미널 폰트

- **Sarasa Term K**를 쓴다(사용자, 2026-12-12). 영문 1칸 : 한글 2칸으로 맞춰 만든 폰트라 한글 사이가 뜨지 않는다.
- 판 · 출처: 1.0.44(2026-11-26), GitHub `be5invis/Sarasa-Gothic` 릴리스의 `SarasaTermK-TTF-1.0.44.7z`, SIL OFL 1.1. 2026-12-12 확인.
- 폰트는 앱이 아니라 **기기 설정**이다. 쓰는 기기마다 깔고 터미널에 지정한다.
  - Windows Terminal: 설정 → 프로필 기본값 → 모양 → 글꼴 `Sarasa Term K`
  - VS Code 터미널: `settings.json`에 `"terminal.integrated.fontFamily": "Sarasa Term K"`
- 폰트가 없으면 칸 계산은 맞지만 한글이 좁은 대체 폰트(맑은 고딕)로 그려져 글자 사이가 뜬다(M0에서 겪음, [archive/DEVLOG_M0.md](archive/DEVLOG_M0.md) (3)).

**비교한 것** (`app/Main.hs` 한글 폭 화면, Windows Terminal, 2026-12-12)
| 폰트 | 결과 |
|---|---|
| 기본(Cascadia Mono + 맑은 고딕 대체) | 칸은 맞지만 한글 사이가 뜬다 |
| D2Coding 1.4.0 | 틈 없음. 영문이 보통 너비라 한글 · 영문 굵기가 고르다 |
| Sarasa Term K 1.0.44 | 틈 없음. 한글이 조금 크고 영문이 좁고 길쭉하다 — 채택 |
