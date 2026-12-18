# build_close_day.py — 「붕어빵 골목 운영」 월드 스텝 어빌리티 JSON 생성
# 실행: python3 build_close_day.py  → street_world_step_ability.json
# 틱마다: 틱 수 +1 / 하루 첫 틱: 무리를 자기 자리(spot_N)에 두고 대화 발표 · 틱마다 가게에 간 무리를 자리로 돌려보냄 / 하루 마지막 틱: 두 가게 정산, 행인 귀가
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from agentria_build import Ability

CODE = open(os.path.join(HERE, 'world_step_code.py.txt'), encoding='utf-8').read()

ab = Ability("붕어빵 골목 운영", "붕어빵 골목 월드 스텝. 하루 첫 틱에 무리를 자기 자리에 두고 영업 시작을 알리며(대화는 무리 에이전트가 직접 한다), 틱마다 굽기·손님 응대를 하고, 마지막 틱에 정산한다")
inp = ab.input([("world_id", "string", "월드 id (월드가 넣음)"),
                ("world_time", "string", "월드 시각 (월드가 넣음)"),
                ("entities", "array", "넘길 요소(거주자·사물) 목록 (월드가 넣음)")])
py = ab.python("골목 운영", CODE, [("patches", "array"), ("announcements", "array"),
                                  ("error_code", "string"), ("error_detail", "string")], 1200, 100)
out = ab.output([("patches", "array", "골목 운영.patches"), ("announcements", "array", "골목 운영.announcements"),
                 ("error_code", "string", "골목 운영.error_code"), ("error_detail", "string", "골목 운영.error_detail")], 1600, 100)
ab.chain(inp, py, out)
ab.sticky("[사람이 할 일]\n"
          "1. 가져온 뒤 버전 생성\n"
          "2. RUN TEST: entities에 등록_가이드.md의 테스트 입력 → 1번째 틱은 무리 배치 + 지나가며 나누는 대화 소식\n"
          "3. 월드 액션 탭 › 월드 스텝으로 추가: 이 어빌리티 + 릴리즈, 넘길 요소 종류 = 거주자·사물\n"
          "4. 첫 실행 뒤 error_code가 ENTITY_NOT_FOUND면 error_detail의 실제 entities 모양을 알려 주세요")
ab.save(os.path.join(HERE, "street_world_step_ability.json"))
print("저장 완료")
