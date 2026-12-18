"""web/의 실제 화면 코드 + 가짜 월드로 한 장짜리 목업(목업/index.html)을 만든다. 화면 코드를 고친 뒤 다시 돌리면 된다."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)
from walkers import WALKERS, people
WEB = os.path.join(ROOT, "web")
read = lambda *p: open(os.path.join(*p), encoding="utf-8").read()

P = [{"name": m["name"], "props": {"place": f"spot_{w['no']}", "번호": w["no"], "결정": 1 if m["decide"] else 0,
      "무리": w["name"], "얼굴": m["face"], "성별": m["gender"], "힌트": f"{m['age']}살", "고민": 0, "오늘결정": ""}} for w, m in people()]
TALK = {w["no"]: w["talk"] for w in WALKERS}
fake = f"const PEOPLE = {json.dumps(P, ensure_ascii=False)};\nconst TALK = {json.dumps(TALK, ensure_ascii=False)};\n" + read(HERE, "fake_world.js")

html = read(WEB, "index.html")
html = html.replace("<title>붕어빵 골목 타이쿤</title>",
  '<title>붕어빵 골목 목업</title>\n  <meta name="claude:search" content="붕어빵 가게 타이쿤 게임 화면 목업. 길거리를 걸어 다니는 손님을 눌러 말을 걸고, 고민하다 우리 가게나 옆집 왕붕어로 가는 모습을 본다. 아래에 두 붕어빵 가게, 오른쪽에 골목 소식 대화가 있다. 가짜 손님 데이터로 혼자 움직이는 시뮬레이션.">')
html = html.replace('<link rel="stylesheet" href="style.css">', "<style>\n" + read(WEB, "style.css") +
  "\n.mock-note{position:fixed;right:356px;top:68px;z-index:40;background:#0009;color:#d9d6f3;font-size:12px;padding:4px 12px;border-radius:999px;pointer-events:none}@media(max-width:1000px){.mock-note{right:8px;top:auto;bottom:8px;position:fixed}}\n</style>")
html = html.replace('<script src="agentria-sdk.js"></script>', '<div class="mock-note">목업 · 가짜 손님으로 움직여요. 실제 월드와 연결되어 있지 않아요</div>\n  <script>\n' + fake + "\n</script>")
html = html.replace('<link rel="stylesheet" href="stall.css">', "<style>\n" + read(WEB, "stall.css") + "\n</style>")
html = html.replace('<script src="art.js"></script>', "<script>\n" + read(WEB, "art.js") + "\n</script>")
html = html.replace('<script src="app.js"></script>', "<script>\n" + read(WEB, "app.js") + "\n</script>")
open(os.path.join(HERE, "index.html"), "w", encoding="utf-8").write(html)
print("목업/index.html", len(html), "bytes")
