# 0003. 빌드 도구는 cabal로 한다

- 상태: 채택
- 날짜: 2026-12-12

## 맥락
- [0001](0001-haskell-brick.md) "아직 제안인 것"에 빌드 도구 cabal이 제안으로 남아 있었다. 근거는 stack-research `stacks/cli.md` "시작"이 `cabal init`이라는 것이었다.
- M0에서 `cabal init`으로 뼈대를 만들고 `cabal run`으로 brick 화면을 띄웠다([archive/DEVLOG_M0.md](../archive/DEVLOG_M0.md) (3)). GHCup 설치 때 stack은 깔지 않았다.

## 결정
- 빌드 도구는 **cabal**이다(사용자, 2026-12-12). 판은 0001의 cabal 3.16.1.0.
- 의존성은 `seoul-transit-tui.cabal`의 `build-depends`에 적고, 사용자가 직접 넣는다(CLAUDE.md "작업 방식").

## 검토한 대안
- **Stack 3.11.1**(GHCup에 있음): 스냅숏(LTS)으로 패키지 판 묶음을 고정해 준다. 도구가 하나 더 늘고, 지금 쓰는 GHC 9.10.3에 맞는 스냅숏을 따로 골라야 한다 *(판단)*. M0에서 쓰지 않았다.

## 감수할 것
- cabal은 패키지 판을 스냅숏으로 묶지 않는다. 판이 흔들리면 `cabal freeze`로 고정한다 *(판단)*.
- Windows에서는 cabal 설정에 GHCup MSYS2 경로가 있어야 `./configure`가 있는 패키지가 빌드된다(README "실행").
