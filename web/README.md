# 웹 무대 (붕어빵 골목 무대)

에이전트리아 개인 월드 「붕어빵 골목」에 붙는 게임 화면입니다.

- `index.html`, `style.css`, `stall.css`, `art.js`, `app.js`. 빌드 과정이 없습니다.
- 에이전트리아 웹 서비스 안에서 돌아갑니다. 웹 서비스가 주는 `agentria-sdk.js`(`window.AgentriaSDK`)와 API 별칭 `world`를 씁니다. 개인 월드 API는 로그인한 사용자 호출만 받아서, 이 파일들을 따로 띄우면 월드에 붙지 않습니다.
- 화면: 골목(손님 20팀, 누르면 「나」가 다가감), 우리 가게·왕붕어 가판(굽기·값·시식), 골목 소식(대화·행동 기록, 직접 말하기).
- 「나」는 직접 조종 대리(`autonomy.direct_control`)입니다. 입력창에 쓴 말은 AI를 거치지 않고 그대로 「나」의 대사가 되고, 버튼은 `@나` 메시지에 `actions`(`bake_batch`, `price_down`, `price_up`, `give_sample`, `visit`)를 실어 바로 실행합니다.
  - SDK의 `sendWorldMessage`가 `actions`를 버려서 같은 주소(`/web/<id>/api/world/messages`)로 직접 보냅니다.
  - 월드 구성의 메시지 대상이 「@멘션 우선」(`message_target: "mention"`)이어야 합니다. 아니면 서버가 actions를 400으로 거절합니다.
