# agentria_build.py — 에이전트리아 가져오기 파일 생성·검증 (어빌리티 JSON, 슬립박스 vault zip)
import json, re, zipfile

STICKY_COLORS = {"background_color": "#FFFFFF ", "foreground_color": "#1F1F1F ", "border_color": "#E7E7E7 "}
VT = {"ability": 2, "param": 3, "output": 6, "function": 7, "adapter": 8}
VAL = {"string": 1, "integer": 2, "float": 3, "boolean": 4, "array": 7, "object": 8, "file": 9,
       "python": 14, "prompt": 15, "condition": 17, "image": 18}
FN_TYPE = {1: "STRING", 2: "INTEGER", 3: "FLOAT", 4: "BOOLEAN", 7: "ARRAY", 8: "OBJECT"}
NODE = {  # code: (node_type_id, node_sub_type_id)
    "ABILITY_INPUT": (10, 5), "ABILITY_OUTPUT": (10, 6), "PYTHON_CODE": (2, 51), "MERGE": (7, 502),
    "SLIPBOX_READ": (25, 708), "TEXT_GEN_BEDROCK_ANTHROPIC": (4, 206),
    "STRUCTURED_DATA_READER": (3, 106), "STRUCTURED_DATA_WRITER": (3, 107), "SLACK_EX": (13, 1003),
    "WEB_REQUEST": (6, 1005), "DUCKDUCKGO_API_WEB_SEARCH": (6, 1008), "WEB_FETCH": (6, 1035)}
# 노드 기본 변수의 템플릿 순서 번호와 기본값(1차 영업핑 어빌리티 내보내기 5개 기준, 2026-10-26).
# 순서 번호가 비면 가져올 때 값이 기본값으로 바뀌고, default_value에 긴 값(코드 등)을 넣으면 가져오기가 실패한다.
# default_value는 노드 템플릿 기본값이고 실제 내용은 value에만 둔다.
P, O, A = "NODE_PARAMETER", "NODE_OUTPUT", "NODE_ADAPTER_OUTPUT"
TEMPLATE_ORDER = {
    "PYTHON_CODE": {(P, "code"): 1},
    "TEXT_GEN_BEDROCK_ANTHROPIC": {(P, "system_prompt"): 1, (P, "user_prompt"): 2, (P, "max_tokens"): 3, (P, "temperature"): 4,
                                   (P, "model"): 9, (P, "image_urls"): 10, (O, "output"): 13},
    "SLIPBOX_READ": {(A, "slip_public_uuid"): 1, (P, "slipbox_public_uuid"): 3, (O, "slip_content"): 4, (O, "title"): 5,
                     (O, "page_type"): 6, (O, "tags"): 9, (O, "current_version"): 10, (O, "slip_public_uuid"): 11,
                     (O, "error_code"): 12, (O, "error_message"): 13},
    "STRUCTURED_DATA_READER": {(P, "data_storage_id"): 1, (P, "condition"): 2, (P, "page_size"): 3, (P, "page_number"): 4,
                               (O, "data_records"): 5, (O, "data_structure_items"): 6, (P, "order_by"): 7},
    "STRUCTURED_DATA_WRITER": {(P, "data_storage_id"): 1, (A, "record_items"): 2, (O, "saved_records"): 3},
    "STRUCTURED_DATA_UPDATER": {(P, "data_storage_id"): 1, (A, "record_items"): 2, (O, "affected_count"): 3},
    "STRUCTURED_DATA_DELETOR": {(P, "data_storage_id"): 1, (A, "data_record_ids"): 2, (O, "affected_count"): 3},
    "SLACK_EX": {(P, "operation"): 1, (A, "channel"): 2, (A, "text"): 3, (A, "thread_ts"): 4, (A, "user"): 9, (O, "result"): 33},
    "WEB_REQUEST": {(P, "method"): 1, (P, "url"): 2, (A, "query_params"): 3, (P, "headers"): 4, (A, "body"): 5, (P, "timeout"): 7,
                    (O, "response"): 8, (A, "path"): 9, (P, "request_type"): 10, (P, "content_type"): 11},
    "DUCKDUCKGO_API_WEB_SEARCH": {(A, "search_query"): 1, (P, "search_type"): 2, (P, "region"): 3, (P, "max_results"): 4,
                                  (P, "safe_search"): 5, (P, "timelimit"): 6, (P, "backend"): 7, (P, "size"): 8, (P, "color"): 9,
                                  (P, "license_image"): 10, (P, "type_image"): 11, (P, "layout"): 12, (P, "resolution"): 13,
                                  (P, "duration"): 14, (P, "license_videos"): 15, (O, "search_results"): 16},
    "WEB_FETCH": {(A, "url"): 1, (P, "timeout"): 3, (O, "markdown"): 5, (O, "title"): 6, (O, "status_code"): 7,
                  (O, "is_refined"): 8, (O, "error_code"): 9, (O, "error_message"): 10},
    "MERGE": {(P, "variables_to_be_merged"): 1, (O, "merged"): 2},
}
PYTHON_TEMPLATE = """# ──────────────────────────────────────────────
#
# Using await inside the loop yields control back to the event loop,
# allowing other coroutines to run and enabling safe termination.
#
# for i in range(3):
#     logger.info(i)
#     await asyncio.sleep(0)  # or await some_async_function()
#
# ──────────────────────────────────────────────

return {
    "output": "initial output"
}"""
NODE_DEFAULTS = {  # (노드 코드, 섹션, 변수) → default_value. 표에 없는 노드 변수는 ""
    ("PYTHON_CODE", P, "code"): PYTHON_TEMPLATE,
    ("STRUCTURED_DATA_READER", P, "condition"): "{}",
    ("SLIPBOX_READ", O, "tags"): "[]", ("SLIPBOX_READ", O, "current_version"): "0",
    ("SLACK_EX", P, "operation"): "send_message",
    ("WEB_REQUEST", P, "method"): "GET", ("WEB_REQUEST", P, "timeout"): "5", ("WEB_REQUEST", P, "request_type"): "none",
    ("TEXT_GEN_BEDROCK_ANTHROPIC", P, "max_tokens"): "2048", ("TEXT_GEN_BEDROCK_ANTHROPIC", P, "temperature"): "0.7",
    ("TEXT_GEN_BEDROCK_ANTHROPIC", P, "model"): "global.anthropic.claude-sonnet-4-5-20250929-v1:0",
    ("DUCKDUCKGO_API_WEB_SEARCH", P, "region"): " ", ("DUCKDUCKGO_API_WEB_SEARCH", P, "search_type"): "text",
    ("DUCKDUCKGO_API_WEB_SEARCH", P, "max_results"): "10", ("DUCKDUCKGO_API_WEB_SEARCH", P, "safe_search"): "moderate",
    ("DUCKDUCKGO_API_WEB_SEARCH", P, "backend"): "auto",
    ("WEB_FETCH", P, "timeout"): "30", ("WEB_FETCH", O, "status_code"): "0", ("WEB_FETCH", O, "is_refined"): "false",
    ("MERGE", P, "variables_to_be_merged"): "[]", ("MERGE", O, "merged"): "[]",
}
TOKEN = re.compile(r"<<(var|fn):([^>]+)>>")
SECRET = re.compile(r"(pat-[a-z0-9]{2,}-|xox[abpr]-|sk-[A-Za-z0-9]{10,}|Bearer\s+[A-Za-z0-9._-]{12,}|AKIA[0-9A-Z]{12,})")


class Ability:
    """코드·프롬프트 안에서는 <<var:키>>, <<fn:함수명>> 토큰을 쓰고 build()에서 실제 id로 바꾼다.
    var 키: '노드이름.변수명' (입력 노드는 'input.변수명', 어빌리티 전역 변수는 'ability.변수명')."""

    def __init__(self, name, description="", workspace_id=9, base_id=10):
        self.name, self.description, self.ws = name, description, workspace_id
        self.aid = base_id
        self._next = base_id + 1
        self.nodes, self.edges, self.notes, self.fn_links, self.ability_vars = [], [], [], [], []
        self.vars = {}   # 키 -> 변수 객체
        self.fns = {}    # 함수명 -> NODE_FUNCTION 변수

    # ---------- 기본 부품 ----------
    def _id(self):
        self._next += 1
        return self._next

    def _var(self, name, vt, val, node=None, value="", default=None, expr=False, desc=""):
        return {"id": self._id(), "name": name, "workspace_id": self.ws, "variable_type_id": VT[vt],
                "value_type_id": VAL[val] if isinstance(val, str) else val, "value_schema": None,
                "default_value": value if default is None else default, "value": value, "description": desc,
                "initialize_timing": "I", "linked_ability_id": self.aid if node is None else None,
                "linked_ability_node_id": node["id"] if node else None, "linked_agent_id": None,
                "from_variable_template_order_index": None, "is_expression": expr}

    def _node(self, code, name, x, y, adapter, fn=False, desc=""):
        t, s = NODE[code]
        n = {"id": self._id(), "name": name, "workspace_id": self.ws, "ability_id": self.aid,
             "linked_ability_release": None, "linked_data_storage": None, "node_type_id": t,
             "node_sub_type_id": s, "node_sub_type_code": code, "x": x, "y": y, "error_handling_type": "S",
             "has_adapter": adapter, "description": desc, "is_function_node": fn, "node_group_id": None,
             "variables": {}, "output_variables": [], "ability_node_adapter_links": [], "branches": []}
        self.nodes.append(n)
        return n

    def _add(self, node, bucket, var, key=None, is_output=True):
        node["variables"].setdefault(bucket, []).append(var)
        if is_output:
            node["output_variables"].append(var)
        if key:
            self.vars[key] = var
        return var

    def _outs(self, node, outs):
        for oname, oval in outs:
            self._add(node, "NODE_OUTPUT", self._var(oname, "output", oval, node), f"{node['name']}.{oname}")

    def _params(self, node, params):
        for pname, pval, value, expr in params:
            self._add(node, "NODE_PARAMETER", self._var(pname, "param", pval, node, value=str(value), expr=expr), is_output=False)

    def _adapters(self, node, args):
        made = []
        for aname, aval in args:
            made.append(self._add(node, "NODE_ADAPTER_OUTPUT", self._var(aname, "adapter", aval, node), f"{node['name']}.{aname}"))
        return made

    # ---------- 어빌리티 전역 변수·입출력 ----------
    def ability_var(self, name, val="string", value="", desc=""):
        v = self._var(name, "ability", val, None, value=value, desc=desc)
        self.ability_vars.append(v)
        self.vars[f"ability.{name}"] = v
        return v

    def input(self, fields, x=800, y=100):
        """fields: [(이름, 'string'|'integer'|..., 설명)]"""
        n = self._node("ABILITY_INPUT", "Ability Input", x, y, True)
        for fname, fval, fdesc in fields:
            self._add(n, "NODE_ADAPTER_OUTPUT", self._var(fname, "adapter", fval, n, desc=fdesc), f"input.{fname}")
        self.input_node = n
        return n

    def output(self, fields, x=2000, y=100):
        """fields: [(이름, 자료형, 연결할 변수 키)] — 출력·어댑터 쌍을 만들고 어댑터를 'V'로 연결"""
        n = self._node("ABILITY_OUTPUT", "Ability Output", x, y, True)
        pending = []
        for fname, fval, src in fields:
            self._add(n, "NODE_OUTPUT", self._var(fname, "output", fval, n))
            pending.append((self._var(fname, "adapter", fval, n), src))
        for av, src in pending:
            self._add(n, "NODE_ADAPTER_OUTPUT", av)
            self.bind(n, av, src)
        self.output_node = n
        return n

    def bind(self, node, adapter, src_key):
        """어댑터 변수(객체 또는 이름)를 다른 변수(키)에 'V'로 연결. 실제 id는 build()에서 확정"""
        if isinstance(adapter, str):
            adapter = self.vars[f"{node['name']}.{adapter}"]
        node["ability_node_adapter_links"].append({"ability_node_id": node["id"], "adapter_output_variable_id": adapter["id"],
                                                   "connection_type": "V", "connected_variable_id": src_key,
                                                   "connected_argument_name": None})

    def edge(self, a, b):
        self.edges.append({"id": self._id(), "from_node_id": a["id"], "to_node_id": b["id"], "node_edge_type_id": 1,
                           "ability_id": self.aid, "filter_label": None, "tool_approval_mode": None, "filter_conditions": []})

    def chain(self, *nodes):
        for a, b in zip(nodes, nodes[1:]):
            self.edge(a, b)

    def sticky(self, content, x=800, y=330, width=360, height=220):
        self.notes.append({"id": self._id(), "ability_id": self.aid, "x": x, "y": y, "width": width, "height": height,
                           **STICKY_COLORS, "content": content})

    # ---------- 메인 흐름 노드 ----------
    def python(self, name, code, outputs, x, y, desc=""):
        """outputs: [(이름, 자료형)] — return dict의 키와 같아야 한다"""
        n = self._node("PYTHON_CODE", name, x, y, False, desc=desc)
        self._add(n, "NODE_PARAMETER", self._var("code", "param", "python", n, value=code, expr=True), is_output=False)
        self._outs(n, outputs)
        n["variables"].setdefault("NODE_FUNCTION", [])
        return n

    def merge(self, name, var_keys, x, y):
        n = self._node("MERGE", name, x, y, False)
        value = json.dumps([f"<<var:{k}>>" for k in var_keys], ensure_ascii=False)
        self._add(n, "NODE_PARAMETER", self._var("variables_to_be_merged", "param", "array", n, value=value, default="[]", expr=True), is_output=False)
        self._outs(n, [("merged", "array")])
        return n

    def slip_read(self, name, slipbox_uuid, slip_uuid_key, x, y):
        """slip_uuid_key: 슬립 공개 UUID를 담은 변수 키(보통 'ability.slip_uuid_xxx')"""
        n = self._node("SLIPBOX_READ", name, x, y, True)
        self._params(n, [("slipbox_public_uuid", "string", slipbox_uuid, False)])
        self._outs(n, [("slip_content", "string"), ("title", "string"), ("page_type", "string"), ("tags", "array"),
                       ("current_version", "integer"), ("slip_public_uuid", "string"), ("error_code", "string"), ("error_message", "string")])
        a = self._add(n, "NODE_ADAPTER_OUTPUT", self._var("slip_public_uuid", "adapter", "string", n))
        self.bind(n, a, slip_uuid_key)
        return n

    # ---------- 함수 노드 (파이썬에서 await <<fn:이름>>(인자=값)로 호출) ----------
    def _fn_node(self, code, name, x, y, args):
        n = self._node(code, name, x, y, True, fn=True)
        n["_args"] = args
        return n

    def llm(self, name, system_prompt, x, y, arg="analysis_input", model="global.anthropic.claude-sonnet-4-5-20250929-v1:0",
            max_tokens=4096, temperature=0.1):
        n = self._fn_node("TEXT_GEN_BEDROCK_ANTHROPIC", name, x, y, [(arg, "string")])
        (a,) = self._adapters(n, n["_args"])
        self._params(n, [("user_prompt", "prompt", f"{{{{{arg}@{a['id']}}}}}", True), ("model", "string", model, False),
                         ("image_urls", "image", "", False), ("system_prompt", "prompt", system_prompt, False),
                         ("max_tokens", "integer", max_tokens, False), ("temperature", "float", temperature, False)])
        self._outs(n, [("output", "string")])
        return n

    def db_reader(self, name, storage_id, x, y, condition="{}", order_by="{}", page_size=100, args=(("page_number", "integer"),)):
        n = self._fn_node("STRUCTURED_DATA_READER", name, x, y, list(args))
        ads = {a["name"]: a for a in self._adapters(n, n["_args"])}
        page = f"{{{{page_number@{ads['page_number']['id']}}}}}" if "page_number" in ads else "0"
        self._params(n, [("condition", "condition", condition, True), ("page_size", "integer", page_size, False),
                         ("order_by", "condition", order_by, False), ("data_storage_id", "integer", storage_id, False),
                         ("page_number", "integer", page, False)])
        self._outs(n, [("data_records", "array"), ("data_structure_items", "array")])
        return n

    def db_writer(self, name, storage_id, x, y):
        n = self._fn_node("STRUCTURED_DATA_WRITER", name, x, y, [("record_items", "array")])
        self._params(n, [("data_storage_id", "integer", storage_id, False)])
        self._outs(n, [("saved_records", "array")])
        self._adapters(n, n["_args"])
        return n

    def slack(self, name, operation, x, y, args=(("channel", "string"), ("text", "string"), ("thread_ts", "string"))):
        n = self._fn_node("SLACK_EX", name, x, y, list(args))
        self._params(n, [("operation", "string", operation, False)])
        self._outs(n, [("result", "object")])
        self._adapters(n, n["_args"])
        return n

    def web_request(self, name, url, x, y, method="GET", headers="{}", request_type="none", timeout=30, args=(("body", "string"),)):
        n = self._fn_node("WEB_REQUEST", name, x, y, list(args))
        self._params(n, [("url", "string", url, False), ("timeout", "integer", timeout, False), ("method", "string", method, False),
                         ("headers", "object", headers, False), ("request_type", "string", request_type, False)])
        self._outs(n, [("response", "string")])
        self._adapters(n, n["_args"])
        return n

    def duckduckgo(self, name, x, y, search_type="text", region="kr-kr", max_results=10, timelimit=""):
        n = self._fn_node("DUCKDUCKGO_API_WEB_SEARCH", name, x, y, [("search_query", "string")])
        self._params(n, [("search_type", "string", search_type, False), ("region", "string", region, False),
                         ("max_results", "integer", max_results, False), ("safe_search", "string", "moderate", False),
                         ("timelimit", "string", timelimit, False), ("backend", "string", "auto", False)]
                     + [(k, "string", "", False) for k in ("size", "color", "license_image", "type_image", "layout",
                                                          "resolution", "duration", "license_videos")])
        self._outs(n, [("search_results", "object")])
        self._adapters(n, n["_args"])
        return n

    def web_fetch(self, name, x, y):
        n = self._fn_node("WEB_FETCH", name, x, y, [("url", "string")])
        self._params(n, [("timeout", "integer", 30, False)])
        self._outs(n, [("markdown", "string"), ("title", "string"), ("status_code", "integer"), ("is_refined", "boolean"),
                       ("error_code", "string"), ("error_message", "string")])
        self._adapters(n, n["_args"])
        return n

    def link_function(self, py_node, fn_name, target):
        """파이썬 노드에 함수 하나를 만들고 대상 함수 노드의 어댑터(인자)를 'A'로 연결"""
        args = target["_args"]
        fv = self._var(fn_name, "function", "object", py_node, value=json.dumps(
            {"functionName": fn_name, "arguments": [{"name": a, "valueType": FN_TYPE[VAL[t]]} for a, t in args]}))
        self._add(py_node, "NODE_FUNCTION", fv)
        self.fns[fn_name] = fv
        self.fn_links.append({"function_variable_id": fv["id"], "linked_ability_node_id": target["id"], "ability_id": self.aid})
        for a, _ in args:
            av = self.vars[f"{target['name']}.{a}"]
            target["ability_node_adapter_links"].append({"ability_node_id": target["id"], "adapter_output_variable_id": av["id"],
                                                         "connection_type": "A", "connected_variable_id": fv["id"],
                                                         "connected_argument_name": a})
        return fv

    # ---------- 완성 ----------
    def _resolve(self, text):
        def rep(m):
            kind, key = m.group(1), m.group(2).strip()
            if kind == "var":
                v = self.vars[key]
                return f"{{{{{v['name']}@{v['id']}}}}}"
            v = self.fns[key]
            return f"{{%{v['name']}@{v['id']}%}}"
        return TOKEN.sub(rep, text)

    def build(self):
        order = ["NODE_PARAMETER", "NODE_OUTPUT", "NODE_ADAPTER_OUTPUT", "NODE_FUNCTION"]
        for n in self.nodes:
            n.pop("_args", None)
            code = n["node_sub_type_code"]
            orders = TEMPLATE_ORDER.get(code, {})
            for bucket, vs in n["variables"].items():
                for v in vs:
                    if (bucket, v["name"]) in orders:
                        v["from_variable_template_order_index"] = orders[(bucket, v["name"])]
                    if code not in ("ABILITY_INPUT", "ABILITY_OUTPUT"):
                        v["default_value"] = NODE_DEFAULTS.get((code, bucket, v["name"]), "")
            n["variables"] = {b: n["variables"][b] for b in order if b in n["variables"]}
            rank = {id(v): i for i, b in enumerate(order) for v in n["variables"].get(b, [])}
            n["output_variables"].sort(key=lambda v: rank.get(id(v), 9))
            for vs in n["variables"].values():
                for v in vs:
                    if isinstance(v["value"], str):
                        v["value"] = self._resolve(v["value"])
                        v["default_value"] = self._resolve(v["default_value"]) if isinstance(v["default_value"], str) else v["default_value"]
            for l in n["ability_node_adapter_links"]:
                if isinstance(l["connected_variable_id"], str):
                    l["connected_variable_id"] = self.vars[l["connected_variable_id"]]["id"]
        return {"id": self.aid, "name": self.name, "is_portable": True, "workspace_id": self.ws, "location_type": "L",
                "description": self.description, "note": None, "is_agent_ability": False, "ability_type": "S",
                "created_time": "2026-01-01T00:00:00.000000+00:00", "ability_nodes": self.nodes, "workflow_edges": self.edges,
                "input_io_nodes": [{"ability_id": self.aid, "ability_node_id": self.input_node["id"], "node_input_type": "I", "workspace_id": self.ws}],
                "output_io_nodes": [{"ability_id": self.aid, "ability_node_id": self.output_node["id"], "node_input_type": "O", "workspace_id": self.ws}],
                "variables": {"ABILITY": self.ability_vars}, "ability_node_function_linked_node_list": self.fn_links,
                "data_storage": {}, "tags": [], "sticky_notes": self.notes, "node_groups": [], "icon_image": None,
                "required_user_helpers": []}

    def save(self, path):
        d = self.build()
        errors = validate_ability(d)
        if errors:
            raise ValueError("검증 실패:\n- " + "\n- ".join(errors))
        for w in style_warnings(d):
            print("경고:", w)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(d, f, ensure_ascii=False, indent=2)
        return d


def _top_returns(code):
    """들여쓰기 없는 최상위 return {...}의 1단계 키 집합 목록"""
    found = []
    for m in re.finditer(r"^return\s*\{", code, re.M):
        depth, i, buf = 1, m.end(), ""
        while i < len(code) and depth:
            c = code[i]
            depth += (c in "{[(") - (c in "}])")
            buf += c if depth == 1 else ("\0" if depth > 1 else "")
            i += 1
        found.append(set(re.findall(r"[\"']([A-Za-z_][A-Za-z0-9_]*)[\"']\s*:", buf)))
    return found


def validate_ability(d):
    """7장 체크리스트 자동 검사. 오류 문자열 목록을 돌려준다(빈 목록이면 통과)"""
    err = []
    must = ["id", "name", "ability_nodes", "workflow_edges", "input_io_nodes", "output_io_nodes", "variables",
            "ability_node_function_linked_node_list", "sticky_notes"]
    err += [f"최상위 키 없음: {k}" for k in must if k not in d]
    nodes = {n["id"]: n for n in d["ability_nodes"]}
    allv = {v["id"]: v for v in d["variables"]["ABILITY"]}
    seen = set()
    for n in d["ability_nodes"]:
        for vs in n["variables"].values():
            for v in vs:
                if v["id"] in seen and allv.get(v["id"]) is not v:
                    err.append(f"변수 id 중복: {v['id']}")
                seen.add(v["id"])
                allv[v["id"]] = v
    for kind, ids in (("노드", [n["id"] for n in d["ability_nodes"]]), ("엣지", [e["id"] for e in d["workflow_edges"]]),
                      ("스티키 노트", [s["id"] for s in d["sticky_notes"]])):
        dup = sorted({i for i in ids if ids.count(i) > 1})
        if dup:
            err.append(f"{kind} id 중복: {dup}")
    for e in d["workflow_edges"]:
        for k in ("from_node_id", "to_node_id"):
            if e[k] not in nodes:
                err.append(f"엣지 {e['id']}의 {k} 노드 없음")
            elif nodes[e[k]]["is_function_node"]:
                err.append(f"함수 노드가 엣지에 연결됨: {nodes[e[k]]['name']}")
    start = d["input_io_nodes"][0]["ability_node_id"]
    end = d["output_io_nodes"][0]["ability_node_id"]
    reach, stack = {start}, [start]
    while stack:
        cur = stack.pop()
        for e in d["workflow_edges"]:
            if e["from_node_id"] == cur and e["to_node_id"] not in reach:
                reach.add(e["to_node_id"])
                stack.append(e["to_node_id"])
    if end not in reach:
        err.append("입력 노드에서 종료 노드까지 엣지로 도달하지 못함")
    for n in d["ability_nodes"]:
        if not n["is_function_node"] and n["id"] not in reach:
            err.append(f"메인 흐름에서 떨어진 노드: {n['name']}")
    for n in d["ability_nodes"]:
        for vs in n["variables"].values():
            for v in vs:
                text = str(v["value"])
                if "<<var:" in text or "<<fn:" in text:
                    err.append(f"치환 안 된 토큰: {n['name']}.{v['name']}")
                for name, vid in re.findall(r"\{\{([A-Za-z_][A-Za-z0-9_]*)@(\d+)\}\}", text):
                    t = allv.get(int(vid))
                    if not t or t["name"] != name:
                        err.append(f"잘못된 변수 참조 {{{{{name}@{vid}}}}} in {n['name']}.{v['name']}")
                for name, vid in re.findall(r"\{%([A-Za-z_][A-Za-z0-9_]*)@(\d+)%\}", text):
                    t = allv.get(int(vid))
                    if not t or t["name"] != name or t["variable_type_id"] != 7:
                        err.append(f"잘못된 함수 참조 {{%{name}@{vid}%}} in {n['name']}")
                if SECRET.search(text) or SECRET.search(str(v["default_value"])):
                    err.append(f"비밀값으로 보이는 문자열: {n['name']}.{v['name']}")
                if re.search(r"[가-힣]", v["name"]):
                    err.append(f"한글 변수명: {n['name']}.{v['name']}")
        for l in n["ability_node_adapter_links"]:
            if l["adapter_output_variable_id"] not in allv or l["connected_variable_id"] not in allv:
                err.append(f"어댑터 연결 대상 없음: {n['name']}")
            elif l["connection_type"] == "A" and allv[l["connected_variable_id"]]["variable_type_id"] != 7:
                err.append(f"'A' 연결이 함수 변수가 아님: {n['name']}")
        if n["node_sub_type_code"] == "PYTHON_CODE":
            code = n["variables"]["NODE_PARAMETER"][0]["value"]
            outs = {v["name"] for v in n["variables"].get("NODE_OUTPUT", [])}
            for got in _top_returns(code):
                if got != outs:
                    err.append(f"{n['name']}: return 키 {sorted(got)} ≠ 출력 변수 {sorted(outs)}")
            if re.search(r"^\s*(import|from\s+\S+\s+import)\s", code, re.M):
                err.append(f"{n['name']}: import 사용")
            for bad in ("open(", "exec(", "eval(", "globals(", "locals("):
                if bad in code:
                    err.append(f"{n['name']}: 금지 구문 {bad}")
            code_var = n["variables"]["NODE_PARAMETER"][0]
            if code_var["default_value"] != PYTHON_TEMPLATE:
                err.append(f"{n['name']}: code의 default_value는 노드 템플릿이어야 한다(긴 값은 가져오기 실패)")
            # 실행 오류(2026-10-26): BaseModel·Field·Literal은 이름만으로 쓸 수 없다. pydantic.BaseModel, pydantic.Field, typing.Literal로 쓴다
            if re.search(r"(?<![\w.])(BaseModel|Field\(|Literal\[)", code):
                err.append(f"{n['name']}: BaseModel·Field·Literal은 pydantic.·typing.을 붙여 쓴다(NameError)")
            defined = re.findall(r"^(?:async\s+)?def\s+(\w+)\s*\(", code, re.M)
            for fname in set(defined):
                if defined.count(fname) > 1:
                    err.append(f"{n['name']}: 함수 {fname}가 두 번 정의됨(뒤의 것이 앞의 것을 덮는다)")
            # 문법 검사(2026-10-26): 생성 스크립트의 ''' 문자열 안에서 "\\n"을 "\n"으로 쓰면 줄바꿈 글자가 들어가 문법 오류가 된다
            plain = re.sub(r"\{\{(\w+)@\d+\}\}", r"\1", code)
            plain = re.sub(r"\{%(\w+)@\d+%\}", r"\1", plain)
            try:
                compile("async def __node():\n" + "\n".join("    " + l for l in plain.split("\n")), n["name"], "exec")
            except SyntaxError as exc:
                err.append(f"{n['name']}: 문법 오류 {exc.lineno - 1}행: {exc.msg}")
            # 실행 오류(2026-10-26): strptime은 내부에서 __import__('_strptime')을 해서 막힌다
            if "strptime" in code:
                err.append(f"{n['name']}: strptime 금지(내부 import 차단). 정규식 + datetime.date(연, 월, 일)로 읽는다")
            # 가져오기 실패(2026-10-26): async with·create_task·gather가 든 코드. 어느 것인지는 테스트 H2로 확정
            if re.search(r"^\s*async\s+with\s", code, re.M):
                err.append(f"{n['name']}: async with는 가져오기를 막는다(asyncio.wait_for 사용)")
            lines = code.split("\n")
            for i, line in enumerate(lines):
                m = re.match(r"(\s*)(async\s+)?(for|while)\s.+:\s*$", line)
                if not m:
                    continue
                body = []
                for x in lines[i + 1:]:
                    if x.strip() and len(x) - len(x.lstrip()) <= len(m.group(1)):
                        break
                    body.append(x)
                if not any("await" in b for b in body):
                    err.append(f"{n['name']}: 반복문 안에 await 없음(플랫폼 검증 실패) → {line.strip()[:60]}")
    out = nodes.get(end)
    if out:
        o = [v["name"] for v in out["variables"].get("NODE_OUTPUT", [])]
        a = [v["name"] for v in out["variables"].get("NODE_ADAPTER_OUTPUT", [])]
        if o != a:
            err.append(f"종료 노드 출력·어댑터 이름 불일치: {o} / {a}")
    for f in d["ability_node_function_linked_node_list"]:
        if f["function_variable_id"] not in allv or f["linked_ability_node_id"] not in nodes:
            err.append(f"함수 연결 대상 없음: {f}")
    if not any("[사람이 할 일]" in s["content"] for s in d["sticky_notes"]):
        err.append("'[사람이 할 일]' 스티키 노트 없음")
    return err


def style_warnings(d):
    """팀 코딩 기준(5장) 경고. 플랫폼 오류는 아니므로 고치는 것을 권장만 한다"""
    warn = []
    for n in d["ability_nodes"]:
        if n["node_sub_type_code"] != "PYTHON_CODE":
            continue
        lines = n["variables"]["NODE_PARAMETER"][0]["value"].split("\n")
        for i, line in enumerate(lines):
            if re.match(r"\s*(async\s+)?(for|while)\s.+:\s*$", line):
                nxt = next((x for x in lines[i + 1:] if x.strip()), "")
                if "await asyncio.sleep(0)" not in nxt and "await" not in nxt:
                    warn.append(f"{n['name']}: 반복문 첫 줄이 await가 아님 → {line.strip()[:60]}")
            if re.search(r"\[[^\]\n]*\bfor\b[^\]\n]*\bin\b", line):
                warn.append(f"{n['name']}: comprehension → {line.strip()[:60]}")
            if re.match(r"\s*def\s", line) and "cls" not in line:
                warn.append(f"{n['name']}: 동기 함수 → {line.strip()[:60]}")
    return warn


# ---------- 슬립박스 vault zip ----------
FORBIDDEN = set('<>:"/\\|?*')


class Vault:
    def __init__(self):
        self.files = {}  # zip 내부 경로 -> (frontmatter dict, 본문)

    def _yaml(self, fm):
        out = ["---"]
        for k, v in fm.items():
            if isinstance(v, list):
                if v:
                    out.append(f"{k}:")
                    out += [f"- {x}" for x in v]
            else:
                out.append(f"{k}: {v}")
        out.append("---")
        return "\n".join(out)

    def slip(self, title, summary, body, folder="", type="concept", related_to=(), governs=()):
        """folder: 색인 폴더 경로('상위/하위'), 비우면 루트"""
        fm = {"type": type, "title": title, "summary": summary.replace("\n", " "),
              "related_to": list(related_to), "governs": list(governs)}
        path = f"{folder}/{title}.md" if folder else f"{title}.md"
        self.files[path] = (fm, body)

    def index(self, folder, summary, body=""):
        """색인(폴더) 슬립: 폴더명/폴더명.md"""
        title = folder.split("/")[-1]
        self.files[f"{folder}/{title}.md"] = ({"type": "index", "title": title, "summary": summary.replace("\n", " ")}, body)

    def validate(self):
        err, titles = [], {}
        for path, (fm, body) in self.files.items():
            folder, fname = (path.rsplit("/", 1) + [""])[:2] if "/" in path else ("", path)
            for k in ("type", "title", "summary"):
                if not str(fm.get(k, "")).strip():
                    err.append(f"{path}: {k} 비어 있음")
            if fname[:-3] != fm["title"]:
                err.append(f"{path}: 제목과 파일명 불일치")
            if FORBIDDEN & set(fm["title"]):
                err.append(f"{path}: 제목에 금지 문자")
            titles.setdefault(folder, []).append(fm["title"])
            if SECRET.search(body):
                err.append(f"{path}: 비밀값으로 보이는 문자열")
        for folder, ts in titles.items():
            if len(ts) != len(set(ts)):
                err.append(f"{folder or '루트'}: 제목 중복")
            if folder and folder.split("/")[-1] not in ts:
                err.append(f"{folder}: 색인 파일(폴더명.md) 없음")
        all_titles = {fm["title"] for fm, _ in self.files.values()}
        for path, (fm, _) in self.files.items():
            for k in ("related_to", "governs"):
                for t in fm.get(k, []):
                    if t not in all_titles:
                        err.append(f"{path}: {k} 대상 '{t}' 없음")
        return err

    def save(self, path):
        errors = self.validate()
        if errors:
            raise ValueError("vault 검증 실패:\n- " + "\n- ".join(errors))
        with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
            for p, (fm, body) in self.files.items():
                z.writestr(p, self._yaml(fm) + "\n\n" + f"# {fm['title']}\n\n" + body.strip() + "\n")
        return sorted(self.files)
