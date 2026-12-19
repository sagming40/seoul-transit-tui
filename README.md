# seoul-transit-tui

내 출퇴근 경로의 지하철 · 버스가 지금 어디 있고 언제 오는지 터미널에서 보는 화면(TUI)이다.
늦거나 끊기면 집 · 회사 근처의 다른 역 · 정류장 · 노선을 같이 띄운다.

[seoul-transit](https://github.com/sagming40/seoul-transit)에서 정리한 서울 교통 데이터와 서울 열린데이터 광장 · 공공데이터포털 실시간 API를 쓴다. 현재는 개인적으로 사용하기 위해 만드는 개인 프로젝트다.

> 아직 만드는 중이다. brick이 Windows Terminal에서 도는 것은 확인했고(M0), 화면 방향도 정했다(M1, [DESIGN](docs/DESIGN.md)). 다음은 지하철 실시간 도착을 띄우는 최소 판(M2)이다.

## 스택

- Haskell(GHC 9.10.3) + cabal
- [brick](https://hackage.haskell.org/package/brick) — 터미널 화면 라이브러리

왜 이 스택인지는 [docs/decisions/0001](docs/decisions/0001-haskell-brick.md).

## 실행

```powershell
cabal run
```
내 노선 · 방향의 다음 열차를 크게 띄우고 30초마다 다시 받는다(1시간 켜 두면 실시간 키 120회). `r` 지금 받기 · `?` 도움말 · `q` 두 번 끝내기. 저장소 루트에 `.env`와 `route.local.json`이 있어야 한다. `route.local.json`은 개인 경로라 커밋하지 않는다.
```json
{
  "subways": [
    { "station": "역 이름", "line": "2호선", "direction": "내선",
      "band": ["앞 역", "역 이름", "뒤 역"], "walkMin": 6 }
  ],
  "buses": [
    { "name": "740", "stId": "정류장 ID", "busRouteId": "노선 ID", "ord": 12, "walkMin": 3 }
  ]
}
```
- 지하철: `line`은 `src/Config.hs`의 노선 표에 있는 이름, `direction`은 상행 · 하행 · 내선 · 외선 중 하나다. 역 이름은 끝에 "역"을 붙이지 않고 API의 역 이름과 똑같이 쓴다(예: `"미르"`). 역 이름이 틀려도 API는 "열차 0대"와 같은 코드를 돌려줘서 "열차 없음"으로 나온다.
- `band`는 띠에 그릴 내 길의 역이고 `station`이 들어 있어야 한다. `walkMin`은 역 · 정류장까지 걷는 분이다. 둘 다 없어도 된다(빈 띠 · 0분).
- 버스: `stId` · `busRouteId` · `ord`는 버스 도착 API 인자다(숫자, seoul-transit 원본 `busRteInfo`에서 찾는다). 아직 화면에 쓰지 않는다(PLAN M3).
- 지금은 첫 지하철 하나만 띄운다. 맨 위에 `station`이 있는 옛 모양(M2)은 읽지 않는다.

테스트:
```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8   # 한글이 깨지면. chcp 65001만으로는 안 된다
cabal test --test-show-details=direct
```

미리 필요한 것:
- [GHCup](https://www.haskell.org/ghcup/)으로 GHC · cabal 설치(판은 decisions/0001)
- Windows: cabal 설정(`%CABAL_DIR%\config`)에 GHCup MSYS2 경로가 있어야 한다. 없으면 `time` 같은 패키지가 `./configure`에서 `sh`를 못 찾아 멈춘다. `extra-prog-path`에 `C:\ghcup\msys64\usr\bin` 등을 넣는다(GHCup bootstrap 스크립트의 `adjust_cabal_config`와 같은 값)
- 서울 열린데이터 광장 · 공공데이터포털 API 키 — `.env.example`을 `.env`로 복사해 채운다. `.env`는 커밋하지 않는다.

## 문서

- [개발 계획](docs/PLAN.md) — 무엇을 어떤 순서로, 어디까지 왔는지
- [개발 일지](docs/DEVLOG.md) — 겪은 일 · 막힌 일
- [결정](docs/decisions/README.md) — 왜 이렇게 정했는지
