# 1. 입력 연결 (형식이 문자열로 올 수도 있어 한 번만 변환)
raw_entities = {{entities@423061}}
if isinstance(raw_entities, str):
    raw_entities = json.loads(raw_entities) if raw_entities.strip() else []

# 2. 상수
SHOP_KEY = "shop"
RIVAL_KEY = "rival"
DAY_TICKS = 30
SHOP_PLACES = {"our_shop": "우리 가게", "rival_shop": "왕붕어"}
LAST_DAY = 30
PER_BAG = 3          # 한 팀이 사 가는 개수(한 봉지)
MAX_WAIT_TICKS = 3   # 붕어빵 없이 이만큼 기다리면 떠남

# 4. 변환 함수
async def key_of(entity):
    return entity.get("key") or entity.get("entity_key") or ""

async def props_of(entity):
    for field in ("props", "properties", "attributes", "state"):
        await asyncio.sleep(0)
        if isinstance(entity.get(field), dict):
            return entity[field]
    return {}

async def number(props, name, default):
    try:
        return int(float(props.get(name, default)))
    except (TypeError, ValueError):
        return default

async def split_entities(entities):
    shop, rival, walkers = None, None, []
    for item in entities:
        await asyncio.sleep(0)
        if not isinstance(item, dict):
            continue
        key = await key_of(item)
        props = await props_of(item)
        if key == SHOP_KEY:
            shop = props
        elif key == RIVAL_KEY:
            rival = props
        elif "힌트" in props and "번호" in props:
            walkers.append({"key": key, "props": props, "name": str(item.get("name") or item.get("persona_name") or "")})
    return shop, rival, walkers

# 5. 업무 함수
async def spot_of(walker):
    # 무리마다 자기 자리(spot_번호)가 있어 무리끼리는 서로 말이 들리지 않는다
    return f"spot_{await number(walker['props'], '번호', 1)}"

async def open_day(day, walkers):
    # 대화는 여기서 지어내지 않는다. 이 소식을 받은 사람 에이전트들이 자기 자리에서 직접 이야기한다
    patches, groups = [], {}
    for walker in walkers:
        await asyncio.sleep(0)
        no = await number(walker["props"], "번호", 1)
        patches.append({"op": "set", "entity_key": walker["key"], "set": {"props": {"place": await spot_of(walker), "고민": 0, "오늘결정": ""}}})
        groups.setdefault(no, []).append(walker["name"] or str(walker["props"].get("힌트", "")))
    lines = [f"[{day}일차 영업 시작] 손님 {len(groups)}팀({len(walkers)}명)이 각자 자리에 나왔습니다. 손님들은 같이 온 사람과 지금 나누는 이야기를 한두 마디 하세요. 호객꾼은 '찾아가기'로 손님 자리에 가서 말을 거세요"]
    for no in sorted(groups):
        await asyncio.sleep(0)
        lines.append(f"  · spot_{no}: {', '.join(groups[no])}")
    return patches, "\n".join(lines)

async def send_back(walkers):
    # 결정자가 가게에 들어가면 다음 틱에 자기 자리로 돌려보내고 그 무리 모두에게 오늘결정을 남긴다.
    # 동행은 가게로 가지 않는다(대기 손님이 사람 수만큼 세어지지 않게). 옛 장소에 남은 사람도 자리로 보낸다
    patches, decided = [], {}
    for walker in walkers:
        await asyncio.sleep(0)
        place = str(walker["props"].get("place", ""))
        if place in SHOP_PLACES:
            decided[await number(walker["props"], "번호", 1)] = SHOP_PLACES[place]
    for walker in walkers:
        await asyncio.sleep(0)
        place = str(walker["props"].get("place", ""))
        spot = await spot_of(walker)
        props = {} if place == spot else {"place": spot}
        verdict = decided.get(await number(walker["props"], "번호", 1))
        if verdict and walker["props"].get("오늘결정") != verdict:
            props["오늘결정"] = verdict
        if props:
            patches.append({"op": "set", "entity_key": walker["key"], "set": {"props": props}})
    return patches

async def run_kitchen(shop):
    # 구운 붕어빵을 진열하고, 기다리는 손님에게 한 봉지씩 판다
    stock = await number(shop, "재고", 0) + await number(shop, "굽는중", 0)
    baked = await number(shop, "굽는중", 0)
    waiting = await number(shop, "대기", 0)
    wait_ticks = await number(shop, "대기틱", 0)
    price = await number(shop, "가격", 1000)
    served = min(waiting, stock // PER_BAG)
    stock -= served * PER_BAG
    waiting -= served
    notes = []
    if baked:
        notes.append(f"[주방] 붕어빵 {baked}개가 다 구워졌습니다 (진열 {stock + served * PER_BAG}개)")
    if served:
        notes.append(f"[주방] 손님 {served}팀에게 한 봉지씩 팔았습니다 · +{served * price:,}원 · 남은 붕어빵 {stock}개")
    lost = 0
    if waiting:
        wait_ticks += 1
        if wait_ticks == 1:
            notes.append(f"[주방] 붕어빵이 모자라요! 손님 {waiting}팀이 기다립니다. 얼른 구워 주세요")
        if wait_ticks >= MAX_WAIT_TICKS:
            lost = waiting
            notes.append(f"[주방] 기다리다 지친 손님 {lost}팀이 옆집으로 가 버렸습니다")
            waiting, wait_ticks = 0, 0
    else:
        wait_ticks = 0
    props = {"재고": stock, "굽는중": 0, "대기": waiting, "대기틱": wait_ticks,
             "손님": await number(shop, "손님", 0) + served,
             "판매": await number(shop, "판매", 0) + served * PER_BAG,
             "놓친손님": await number(shop, "놓친손님", 0) + lost,
             "금고": await number(shop, "금고", 0) + served * price}
    return props, lost, notes

async def close_day(day, shop, rival, walkers):
    ours = await number(shop, "손님", 0)
    theirs = await number(rival, "손님", 0)
    missed = await number(shop, "놓친손님", 0) + await number(shop, "대기", 0)
    leftover = await number(shop, "재고", 0)
    their_sales = theirs * await number(rival, "가격", 1500)
    wins = await number(shop, "승리일수", 0) + (1 if ours > theirs else 0)
    winner = "우리 가게" if ours > theirs else ("왕붕어" if theirs > ours else "무승부")
    patches = [
        {"op": "set", "entity_key": SHOP_KEY, "set": {"props": {"손님": 0, "판매": 0, "놓친손님": 0, "대기": 0, "대기틱": 0,
                                                       "재고": 0, "굽는중": 0, "일차": day + 1, "승리일수": wins}}},
        {"op": "set", "entity_key": RIVAL_KEY, "set": {"props": {"손님": 0, "금고": await number(rival, "금고", 0) + their_sales}}}]
    for walker in walkers:
        await asyncio.sleep(0)
        patches.append({"op": "set", "entity_key": walker["key"], "set": {"props": {"place": await spot_of(walker), "고민": 0, "오늘결정": ""}}})
    text = (f"[{day}일차 마감] 우리 가게 {ours}팀 · 금고 {await number(shop, '금고', 0):,}원 / 왕붕어 {theirs}팀"
            f"\n놓친 손님 {missed}팀 · 식어서 버린 붕어빵 {leftover}개"
            f"\n오늘의 승자: {winner} · 누적 승리 {wins}일")
    if day >= LAST_DAY:
        text += "\n30일 영업 끝! " + ("골목 1등, 2호점을 엽니다." if wins * 2 > LAST_DAY else "왕붕어에게 골목을 내줬습니다.")
    return patches, text

# 6. 실행부
shop, rival, walkers = await split_entities(raw_entities)
if shop is None or rival is None:
    return {"patches": [], "announcements": [], "error_code": "ENTITY_NOT_FOUND",
            "error_detail": "shop·rival 키를 못 찾음. 받은 값 앞부분: " + json.dumps(raw_entities, ensure_ascii=False)[:500]}
day = await number(shop, "일차", 1)
if day > LAST_DAY:
    return {"patches": [], "announcements": [], "error_code": "", "error_detail": ""}
tick = await number(shop, "틱", 0) + 1
kitchen, lost, announcements = await run_kitchen(shop)
kitchen["틱"] = tick
patches = [{"op": "set", "entity_key": SHOP_KEY, "set": {"props": kitchen}}]
if lost:
    patches.append({"op": "delta", "entity_key": RIVAL_KEY, "delta": {"props": {"손님": lost}}})
if tick % DAY_TICKS not in (0, 1):
    patches += await send_back(walkers)
if tick % DAY_TICKS == 1:
    more, text = await open_day(day, walkers)
    patches += more
    announcements.append(text)
elif tick % DAY_TICKS == 0:
    shop.update(kitchen)
    more, text = await close_day(day, shop, {**rival, "손님": await number(rival, "손님", 0) + lost}, walkers)
    patches += more
    announcements.append(text)

# 7. 출력
return {"patches": patches, "announcements": announcements, "error_code": "", "error_detail": ""}
