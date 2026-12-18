// 목업용 가짜 월드: 실제 AgentriaSDK 대신 같은 함수 이름으로 장면·말·액션을 흉내 낸다. (PEOPLE, TALK는 빌드 때 앞에 붙는다)
(() => {
  const ME = "나의 분신", RIVAL = "왕사장";
  const chars = [{ persona_name: ME, place: "our_shop", props: {} }, { persona_name: RIVAL, place: "rival_shop", props: {} }]
    .concat(PEOPLE.map((p) => ({ persona_name: p.name, place: p.props.place, props: { ...p.props } })));
  const shop = { key: "shop", props: { 틱: 1, 일차: 1, 금고: 50000, 손님: 0, 재고: 6, 굽는중: 0, 대기: 0, 판매: 0, 가격: 1000, 승리일수: 0, 놓친손님: 0 } };
  const rival = { key: "rival", props: { 손님: 0 } };
  const listeners = [];
  let seq = 1, busy = new Set();
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const later = (ms, fn) => setTimeout(fn, ms);
  const emit = (e) => listeners.forEach((l) => l({ seq: ++seq, created_time: new Date().toISOString(), ...e }));
  const changed = (persona_name, action) => emit({ kind: "state", payload: { persona_name, action } });
  const say = (name, text) => emit({ kind: "message", sender_type: name ? "inhabitant" : "world", payload: { persona_name: name || undefined, text } });
  const team = (no) => chars.filter((c) => c.props["번호"] === no);
  const payer = (no) => team(no).find((c) => c.props["결정"] === 1);
  const who = (name) => chars.find((c) => c.persona_name === name);
  const decided = (no) => !!payer(no).props["오늘결정"];
  const decide = (no, verdict) => team(no).forEach((c) => { c.props["오늘결정"] = verdict; c.props["고민"] = 0; });
  const teamNos = [...new Set(PEOPLE.map((p) => p.props["번호"]))];
  const free = () => teamNos.filter((n) => !decided(n) && !busy.has(n));

  // 손님 팀이 자기들끼리 나누는 이야기(행인 카드의 대화 예시)
  function chatter() {
    const no = pick(free()); if (!no) return;
    const line = pick(TALK[no] || []); if (!line) return;
    line.split(" / ").forEach((part, i) => {
      const [name, ...rest] = part.split(": ");
      later(i * 1600, () => say(name, rest.join(": ")));
    });
  }

  // 사장님(나)이 손님에게 말을 걸면: 듣기 → 반응 → 고민 → 결정
  function visit(no, sample) {
    if (decided(no)) { say(ME, "저분들은 오늘 벌써 정하셨어요. 다른 손님께 가 볼게요!"); return; }
    busy.add(no);
    who(ME).place = `spot_${no}`; changed(ME);
    const p = payer(no), mate = team(no).find((c) => c !== p) || p;
    say(ME, sample ? "갓 구운 거 하나 맛보세요! 바삭하고 속이 꽉 찼어요 🍡"
      : pick(["추우시죠? 갓 구운 붕어빵 하나 쥐어 보세요!", "안녕하세요! 오늘 붕어빵 정말 잘 구워졌어요", "지나가시다 냄새 맡으셨죠? 하나 드셔 보세요!"]));
    if (sample) changed(ME, "give_sample");
    later(2600, () => say(mate.persona_name, pick(["오, 냄새 좋다…", "얼마예요?", "따뜻해 보이긴 한다", "음… 어떡하지?"])));
    later(5200, () => { p.props["고민"] = 1; changed(p.persona_name, "think_it_over"); say(p.persona_name, pick(["음, 잠깐만요…", "살까 말까…", "옆집도 있던데…"])); });
    later(8400, () => {
      const yes = Math.random() < (sample ? 0.85 : 0.65);
      if (yes) {
        decide(no, "우리 가게"); shop.props["손님"] += 1;
        if (shop.props["재고"] >= 3) { shop.props["재고"] -= 3; shop.props["판매"] += 3; shop.props["금고"] += shop.props["가격"]; }
        else shop.props["대기"] += 1;
        changed(p.persona_name, "go_our_shop"); say(p.persona_name, "좋아요, 한 봉지 주세요!");
      } else { decide(no, "지나감"); changed(p.persona_name, "walk_away"); say(p.persona_name, "다음에 올게요~"); }
      who(ME).place = "our_shop"; busy.delete(no); changed(ME);
    });
  }

  // 왕사장도 손님을 데려간다
  function rivalVisit() {
    const no = pick(free()); if (!no) return;
    busy.add(no); who(RIVAL).place = `spot_${no}`; changed(RIVAL);
    say(RIVAL, pick(["왕붕어는 크림이 두 배야! 이리 와 봐요", "우리 집은 한 마리 더 줘요!", "줄 서지 말고 왕붕어로 오세요~"]));
    later(4500, () => {
      if (Math.random() < 0.45) { decide(no, "왕붕어"); rival.props["손님"] += 1; changed(payer(no).persona_name, "go_rival_shop"); say(payer(no).persona_name, "그럼 저기로 가 볼까?"); }
      who(RIVAL).place = "rival_shop"; busy.delete(no); changed(RIVAL);
    });
  }

  // 틱: 굽기 완료, 대기 손님 처리, 하루 넘기기
  function tick() {
    const s = shop.props;
    s["틱"] += 1;
    if (s["굽는중"]) { s["재고"] += s["굽는중"]; s["굽는중"] = 0; }
    while (s["대기"] && s["재고"] >= 3) { s["대기"] -= 1; s["재고"] -= 3; s["판매"] += 3; s["금고"] += s["가격"]; }
    if (s["틱"] % 30 === 0) {
      if (s["손님"] > rival.props["손님"]) s["승리일수"] += 1;
      s["일차"] += 1; s["손님"] = 0; s["판매"] = 0; rival.props["손님"] = 0;
      chars.forEach((c) => { if (c.props["번호"] != null) { c.props["오늘결정"] = ""; c.props["고민"] = 0; } });
      say("", `[${s["일차"]}일차 영업 시작] 손님 20팀(37명)이 골목에 나왔습니다.`);
    }
    changed();
  }

  window.AgentriaSDK = {
    getWorldMeta: async () => ({ world: { status: "ACTIVE" } }),
    getWorldScene: async () => ({ world: { status: "ACTIVE" }, characters: chars, objects: [shop, rival], last_seq: seq }),
    fetchWorldMessages: async () => ({ content: [] }),
    startPersonalWorld: async () => ({}),
    streamWorldEvents: (_api, o) => { listeners.push(o.onEvent); setTimeout(o.onOpen, 50); return { close() {} }; },
    sendWorldMessage: async (_api, text) => {
      const body = text.replace(`@${ME} `, "").trim();
      const quoted = body.match(/^"(.+)"$/);
      const go = body.match(/^(.+?)에게 /);
      const no = go && (PEOPLE.find((p) => p.props["무리"] === go[1] || p.name === go[1]) || {}).props?.["번호"];
      if (quoted) later(800, () => say(ME, quoted[1]));
      else if (no) visit(no, /시식/.test(body));
      else if (/구워/.test(body)) {
        shop.props["굽는중"] = 12; shop.props["금고"] -= 2000; changed(ME, "bake_batch");
        later(900, () => say(ME, "12개 굽기 시작했어요! 다음 점검 때 다 구워져요 🔥"));
      } else if (/내려|올려/.test(body)) {
        const up = /올려/.test(body);
        shop.props["가격"] = Math.max(500, shop.props["가격"] + (up ? 100 : -100)); changed(ME, up ? "price_up" : "price_down");
      } else if (/시식/.test(body)) {
        const at = who(ME).place.match(/spot_(\d+)/);
        at ? changed(ME, "give_sample") : later(800, () => say(ME, "시식은 손님을 먼저 눌러서 말을 걸 때 건넬게요!"));
      } else later(900, () => say(ME, "알겠어요, 그렇게 해 볼게요!"));
      return {};
    },
  };
  setInterval(tick, 5000);
  setInterval(chatter, 4500);
  setInterval(rivalVisit, 17000);
  later(1500, () => say("", "[1일차 영업 시작] 손님 20팀(37명)이 골목에 나왔습니다. 지나가는 손님을 눌러 말을 걸어 보세요."));
})();
