# 0004. HTTP는 http-client, JSON은 aeson으로 한다

- 상태: 채택
- 날짜: 2026-12-14

## 맥락
- [0001](0001-haskell-brick.md)은 HTTP `req` · JSON `aeson`을 제안으로만 적어 뒀다. M2에서 처음 필요해졌다.
- 부를 곳은 모두 암호화 없는 `http://`다: 지하철 실시간 `swopenapi.seoul.go.kr`, 서울 일반 `openapi.seoul.go.kr:8088`, 버스 `ws.bus.go.kr`(seoul-transit `scripts/seoulapi.py` · `busapi.py`).
- 새로 빌드할 패키지 수를 GHC 9.10.3에서 `cabal build --dry-run`으로 셌다: `req` 134개, `http-client`는 테스트용 `hspec`까지 넣어 99개(2026-12-14, 회사 PC).

## 결정
- HTTP는 `http-client` 0.7, JSON은 `aeson` 2.3을 쓴다(사용자, 2026-12-14).
- 내 경로 파일은 `route.local.json`으로 하고 같은 `aeson`으로 읽는다. `.gitignore`의 `*.local.*`에 걸려 커밋되지 않는다.
- 명령줄 인자 `optparse-applicative`는 쓸 일이 생길 때 정한다.

## 검토한 대안
- **`req`**: 주소 · 메서드를 타입으로 잡아 주지만 `https`용 암호화 패키지가 딸려 온다.
- **경로 파일 TOML**: 손으로 고치기는 편하지만 읽는 라이브러리가 하나 더 든다.

## 감수할 것
- `https://`만 받는 곳을 부르게 되면 `http-client-tls`를 더해야 한다.
- `http-client`의 예외를 글자로 바꾸면 요청 주소(키 포함)가 나온다. 그대로 찍지 않는다.
- JSON에는 주석을 못 단다. 쓰는 법은 커밋하는 예시 파일로 보여 준다.
