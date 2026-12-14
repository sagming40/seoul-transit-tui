# decisions — 결정 기록

> "왜 이렇게 정했나"를 남긴다. 결정 하나 = 파일 하나.
> 진행 상황은 [PLAN.md](../PLAN.md).

- 파일 이름: `NNNN-영문-slug.md` (4자리 번호, 순서대로)
- 지난 결정은 고치지 않는다. 뒤집으면 새 파일을 만들고 옛 파일 상태만 `대체됨 → NNNN`으로 바꾼다.

| 번호 | 결정 | 상태 |
|---|---|---|
| [0001](0001-haskell-brick.md) | 터미널판은 Haskell + brick으로 만들고, Windows Terminal에서 먼저 확인한다 | 채택 |
| [0002](0002-separate-repo.md) | seoul-transit과 따로 된 저장소에 두고, 데이터는 정적 파일로 받는다 | 채택 |
| [0003](0003-cabal.md) | 빌드 도구는 cabal로 한다 | 채택 |
| [0004](0004-http-client-aeson.md) | HTTP는 http-client, JSON은 aeson으로 한다 | 채택 |
