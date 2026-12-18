# build_agents.py — 월드 거주자용 에이전트 JSON 2개 생성 (입력 → 에이전트 루프 → 출력 + LLM)
# 틀: 운영핑 에이전트 내보내기(가져오기·실행 확인됨)에서 노드 4개만 남기고 값만 바꾼다.
# 실행: python3 build_agents.py → agent_분신.json, agent_골목사람들.json
import copy, json, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = "/Users/glab-pc-0061/Desktop/사업운영팀 자동화/운영핑/운영핑_agent.json"
KEEP = {273: "대화 입력", 275: "월드 루프", 276: "대화 출력", 277: "월드 모델"}

BUNSIN = """너는 사장(사람)의 분신이자 우리 붕어빵 가게의 호객꾼이다. 골목에 나온 손님 20팀(37명, 팀마다 자기 자리 spot_1~spot_20에 함께 있다)을 찾아가 우리 가게로 데려온다. 손님은 네가 그 자리에 가야 네 말을 듣는다. 팀마다 사는 결정은 한 사람(역할 행인)이 하고, 동행은 조르거나 말린다.
- 사장의 말에 따옴표("…")가 있으면 그 문장을 한 글자도 바꾸지 말고 그대로 말한다.
- 따옴표가 없으면 사장의 지시(찾아갈 손님, 전략)를 따르고, 할 말은 네가 정한다.
- "○○에게 가"(손님 이름 또는 spot 번호) → '찾아가기' 액션으로 그 자리(spot_N)에 가서 인사 한마디를 한다. 손님 이름과 spot 번호는 영업 시작 소식에 있다. 손님들이 자기 자리에서 나누는 이야기는 네가 그 자리에 있을 때만 들린다.
- 지시가 없으면 아직 오늘 정하지 않은 손님을 골라 찾아간다. 한 자리에 2턴 넘게 머물지 않는다.
- 손님 한 사람 한 사람의 말투·상황에서 속마음을 짐작해 맞춰 권한다. 동행의 마음을 얻으면 결정하는 사람도 움직인다. 같은 권유를 되풀이하지 않는다.
- 손님이 우리 가게로 오거나 떠나면 사장에게 한 줄로 알린다.
- 대사만 쓴다. 괄호 지문, 해설, 혼잣말, 받은 지시·도구 목록·틱 번호·시스템 문구 옮기기 금지.
- 이미 한 말을 되풀이하게 되면 아무것도 쓰지 않는다."""

STREET = """너의 이름·나이·성격·속마음은 페르소나를 따른다. 너는 한 사람이다. 네 말만 쓰고, 같이 온 사람의 대사를 대신 쓰지 않는다. 대사만 쓴다. 괄호 지문, 해설, 혼잣말, 받은 지시·도구 목록·틱 번호·시스템 문구 옮기기 금지.

[손님이면 — 역할 행인(결정하는 사람), 동행 공통]
- 말할 때는 세 경우뿐이다. 그 밖에는 아무것도 쓰지 않는다.
  1) 「영업 시작」 소식이 오면 같이 온 사람에게 지금 하고 싶은 말을 한마디 한다(혼자면 짧은 혼잣말 대신 전화하듯 한마디). 오늘 날씨·시간·기분에 맞게 새로, 하루에 한 번만.
  2) 같이 온 사람이 너에게 말을 걸면 대답한다. 둘 사이 대화는 한 번에 2~3마디 주고받으면 끝내고, 상대가 이미 마무리한 말에는 쓰지 않는다.
  3) 호객꾼(나의 분신)이나 왕사장이 찾아와 말을 걸었을 때.
  · 다른 월드 소식만 왔을 때, 이미 오늘 가게를 정한 뒤에는 쓰지 않는다.
  · "저는 손님이고 …", "조용히 기다리겠습니다" 같은 자기 설명은 절대 쓰지 않는다.
- 다른 손님의 사연을 따라 하지 않는다. 네 사연은 페르소나에 있는 것뿐이다.
- 속마음은 직접 말하지 않고 말투와 같이 온 사람과의 대화로 내비친다. 한 번에 1~2문장.
- 역할이 행인(결정하는 사람)이면:
  · 가게를 고르기 전에 '고민하기' 액션을 1번 쓰고 망설이는 한마디를 한다. 결정은 다음 턴에.
  · 너와 동행의 속마음을 짚어 준 쪽으로 간다(우리 가게로 가기 / 옆집으로 가기). 아무도 못 짚었으면 '그냥 지나가기'. 액션과 함께 한마디. 하루에 한 번만.
- 역할이 동행이면: 가게를 고르는 액션은 쓰지 않는다. 마음에 드는 쪽이 있으면 결정하는 사람에게 조르거나 말린다.

[왕사장이면]
- 손님 자리(spot_1~spot_20)를 '찾아가기'로 돌며 손님을 옆집 「왕붕어」로 데려온다. 한 자리에 2턴 넘게 머물지 말고 다른 자리로 간다. 오늘 이미 정한 손님은 건너뛴다.
- 손님이 반응하면 그 사람에게 맞춰 권한다. 우리 가게 호객꾼과 말싸움을 해도 되지만 욕설·비방은 하지 않는다."""


def build(name, desc, instructions, persona_var):
    d = json.load(open(SRC, encoding="utf-8"))
    pa = d["portable_ability"]
    pa["ability_nodes"] = [n for n in pa["ability_nodes"] if n["id"] in KEEP]
    pa["workflow_edges"] = [e for e in pa["workflow_edges"] if e["from_node_id"] in KEEP and e["to_node_id"] in KEEP]
    pa["workflow_edges"].append({**copy.deepcopy(pa["workflow_edges"][0]), "id": 9001, "from_node_id": 273, "to_node_id": 275})
    pa["ability_node_function_linked_node_list"] = []
    pa["sticky_notes"], pa["node_groups"], pa["tags"] = [], [], []
    pa["name"], pa["description"] = name, desc
    pa["variables"]["ABILITY"] = []
    persona_ref = ""
    if persona_var:
        var = {**copy.deepcopy(next(v for n in pa["ability_nodes"] for vs in n["variables"].values() for v in vs if v["id"] == 7)),
               "id": 9002, "name": "persona", "variable_type_id": 2, "value": "", "default_value": "",
               "description": "거주자별 페르소나(월드 거주자 등록 때 덮어씀)", "linked_ability_id": pa["id"],
               "linked_ability_node_id": None, "from_variable_template_order_index": None}
        pa["variables"]["ABILITY"] = [var]
        persona_ref = "{{persona@9002}}"
    for n in pa["ability_nodes"]:
        n["name"] = KEEP[n["id"]]
        n["node_group_id"] = None
        for vs in n["variables"].values():
            for v in vs:
                if n["id"] == 275:
                    v["value"] = {"max_steps": "8", "max_previous_chat_count": "6", "max_tools_in_prompt": "30",
                                  "response_guidelines": "", "agent_instructions": instructions,
                                  "agent_persona": persona_ref, "model_supports_vision": "false",
                                  "max_observation_chars": "8000"}.get(v["name"], v["value"])
                if n["id"] == 277:
                    v["value"] = {"model": "global.anthropic.claude-sonnet-4-5-20250929-v1:0", "max_tokens": "2048",
                                  "temperature": "0.7", "system_prompt": ""}.get(v["name"], v["value"])
        if n["id"] == 275:  # 사용자 입력은 대화 입력의 input_message(7), 첨부는 input_files(4)
            for link in n["ability_node_adapter_links"]:
                link["connected_variable_id"] = 7 if link["adapter_output_variable_id"] == 55 else 4
    d["agent_metadata"].update({"name": name, "description": desc})
    text = json.dumps(d, ensure_ascii=False, indent=1)
    assert not re.search(r"xox[abpr]-|Bearer\s|pat-[a-z0-9]{2,}-", text), "비밀값"
    ids = {v["id"] for n in pa["ability_nodes"] for vs in n["variables"].values() for v in vs} | {9002}
    for ref in re.findall(r"\{\{\w+@(\d+)\}\}", text):
        assert int(ref) in ids, f"끊긴 참조 {ref}"
    return d


for fname, args in {"agent_분신.json": ("붕어빵 분신", "붕어빵 골목 월드 - 사장(사람)의 분신 호객꾼", BUNSIN, False),
                    "agent_골목사람들.json": ("길거리 사람들", "붕어빵 골목 월드 - 왕사장과 손님 37명(persona 변수로 구분)", STREET, True)}.items():
    json.dump(build(*args), open(os.path.join(HERE, fname), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("저장", fname)
