# 0001. 터미널판은 Haskell + brick으로 만들고, Windows Terminal에서 먼저 확인한다

- 상태: 채택
- 날짜: 2026-12-11

## 맥락
- 사용자가 "지금까지와 완전히 다른 스타일"로 CLI 프로젝트를 하려고 했다. 만들 것은 seoul-transit "출퇴근 판 + 대안"의 터미널판이다.
- 후보는 stack-research `stacks/cli.md`의 넷이다: Rust + Ratatui · Haskell + brick · Zig + libvaxis · OCaml + Minttea. 2026-12-11 사용자가 Claude 제안 그대로 Haskell + brick을 골랐다(stack-research CLAUDE.md "이 조사로 고른 것" 다섯 번째, DEVLOG 2026-12-11 (6)).
- 비교 숫자 · 근거의 원본은 stack-research `stacks/cli.md` "Haskell + brick" 절과 "고를 때"다. 여기엔 이 프로젝트에 걸리는 것만 적는다.
- 사용자 PC는 Windows다. brick 작성자는 Windows에서 직접 시험하지 않는다고 적는다(brick README "A note on Windows support").

## 결정
- 화면은 **brick**, 아래 터미널 입출력은 vty(Windows는 vty-windows)로 한다. 화면은 지금 상태를 그리는 순수 함수, 이벤트는 상태를 바꾸는 함수로 짠다.
- 툴체인은 **GHCup 하나로** 받는다. 판은 GHCup이 "Recommended"로 둔 것을 쓴다(GHCup 메타데이터 `ghcup-0.0.9.yaml`, 2026-12-12 확인):

| 도구 | 쓸 판 | 최신("Latest") |
|---|---|---|
| GHCup | 0.2.7.1 | 같음 |
| GHC | 9.10.3 (base 4.20.1.0) | 9.14.2 |
| cabal | 3.16.1.0 | 3.18.2.0 |
| HLS | 2.14.0.0 (GHC 9.10.3 바이너리 있음, Windows 판 있음) | 2.15.0.0 |

- brick 3.1은 `tested-with`에 GHC 9.10.3이 들어 있다(`brick.cabal`, 9.0.2 ~ 9.14.1). vty-windows는 GHC 9.4.4 이상 · Windows 10 1703 이상이다(vty-windows README).
- Hackage 최신판(2026-12-12): brick 3.1 · vty 6.7 · vty-crossplatform 0.5.0.0 · vty-windows 0.3.0.0 · optparse-applicative 0.19.0.0. 어느 라이브러리를 쓸지는 아직 제안이다(아래).
- **맨 먼저 Windows Terminal에서 brick 데모를 띄운다.** vty-windows가 시험한 터미널은 명령 프롬프트 · PowerShell · MSYS2 · ConEmu이고 Windows Terminal은 목록에 없다(vty-windows README "Platform Support"). 안 되면 Rust + Ratatui로 간다(2026-12-12 사용자와 정한 순서, stack-research DEVLOG 2026-12-12 (1)).

**아직 제안인 것** (사용자 OK 전)
- 빌드 도구는 cabal(stack-research cli.md "시작"이 `cabal init`). Stack 3.11.1도 GHCup에 있다.
- 라이브러리: HTTP `req` · JSON `aeson` · 인자 `optparse-applicative`(cli.md "seoul-transit 터미널판에 맞나"). PostgreSQL 라이브러리(`postgresql-simple` · `hasql`)는 데이터를 정적 파일로 받으면([0002](0002-separate-repo.md)) 필요 없다 *(판단)*.

## 검토한 대안
- **Rust + Ratatui**: 가장 작고 빠른 실행 파일이고 Windows가 무난하다(cli.md). 사용자가 Rust를 이미 다른 프로젝트에서 배우는 중이라 "완전히 다른 스타일"에 약하다 *(판단)*. brick이 Windows에서 안 될 때의 대안으로 남긴다.
- **Zig + libvaxis**: 언어가 0.x라 판마다 깨진다. libvaxis 마지막 태그가 v0.5.1(2024-11-12)이다(cli.md).
- **OCaml + Minttea**: 2024-09 뒤로 사실상 멈췄고, 기반 Riot에 Windows 이벤트 계층이 없어 Windows에서 안 돈다(cli.md).

## 감수할 것
- Windows 지원을 작성자가 직접 시험하지 않는다. 문제가 나면 vty-windows 저장소로 넘긴다고 적는다(brick README).
- 라이브러리 질문 자료가 거의 없다 — SO `haskell-brick` 4건(cli.md "오류가 났을 때"). 사용자 가이드 `docs/guide.rst` · CHANGELOG · 데모가 주 자료다.
- GHC 권장판과 최신판이 갈라져 있다. 라이브러리 상한(brick은 `base < 4.23`)과 HLS가 맞는 판을 같이 골라야 한다 *(판단)*.
- OS를 넘는 교차 빌드는 손이 많이 간다. 실행 파일은 쓸 OS(Windows)에서 빌드한다 *(판단)*.
- 한글 폭을 vty와 터미널이 다르게 셀 수 있다 — M0에서 확인한다 *(판단)*.
