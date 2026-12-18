// 붕어빵 골목 타이쿤 화면 — 에이전트리아 웹 서비스 안에서 AgentriaSDK(로그인한 사람의 내 월드)로 동작한다.
(() => {
  const SDK = window.AgentriaSDK;
  const API = "world";               // 웹 서비스에 묶인 공개 API 별칭
  const BUNSIN = "나";
  const RIVAL = "왕사장";
  const DAY_TICKS = 30;
  const SPOTS = 20;
  const DECIDED = { "우리 가게": "🐟 우리 가게로!", "왕붕어": "👑 왕붕어로", "지나감": "🚶 지나감" };
  const ACTION = {
    think_it_over: "고민 중…", go_our_shop: "우리 가게로 갔어요! 🎉", go_rival_shop: "왕붕어로 갔어요 😢",
    walk_away: "그냥 지나갔어요", bake_batch: "붕어빵 12개를 굽기 시작했어요 🔥", give_sample: "시식을 건넸어요 🍡",
    price_down: "값을 100원 내렸어요", price_up: "값을 100원 올렸어요", visit: "손님에게 다가갔어요",
  };

  const $ = (id) => document.getElementById(id);
  const state = { scene: null, lastSeq: 0, bubbles: {}, seen: new Set(), stream: null, refreshTimer: null,
    day: 0, dayStartCash: null, last: null, cash: null, errand: null, picked: null };

  // ── 공통 ──
  const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const won = (v) => num(v).toLocaleString("ko-KR");
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function toast(text) {
    const el = document.createElement("div");
    el.className = "toast"; el.textContent = text; document.body.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }
  function setLive(on, text) { $("live-dot").classList.toggle("on", on); $("live-text").textContent = text; }

  // ── 내가 바로 말하고 움직이기 ──
  // 「나」는 직접 조종 대리(autonomy.direct_control)라 AI를 거치지 않는다. 쓴 말이 그대로 내 말이 되고, actions는 바로 실행된다.
  // shortcut: SDK.sendWorldMessage가 actions를 버려서 같은 주소로 직접 보낸다. SDK가 actions를 받게 되면 그쪽으로 바꾼다.
  const MSG_URL = `${(location.pathname.match(/^\/web\/[^/]+/) || [""])[0]}/api/${API}/messages`;
  const ACT_FAIL = { bake_batch: "굽지", give_sample: "시식을 건네지", price_down: "값을 내리지", price_up: "값을 올리지", visit: "다가가지" };
  async function act(line, actions = [], button) {
    const said = String(line || "").trim();
    if (!said && !actions.length) return false;
    if (button) button.disabled = true;
    try {
      const body = { text: `@${BUNSIN}${said ? " " + said : ""}`, idempotency_key: crypto.randomUUID() };
      if (actions.length) body.actions = actions;
      const res = await fetch(MSG_URL, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || res.status);
      const blocked = (data.actions || []).find((a) => a.status !== "ok");
      if (blocked) { toast(`지금은 ${ACT_FAIL[blocked.key] || "하지"} 못했어요.`); return false; }
      return true;
    } catch (err) {
      toast("전하지 못했어요. 잠시 뒤 다시 눌러 주세요.");
      return false;
    } finally {
      if (button) button.disabled = false;
    }
  }
  function setErrand(text) {
    clearTimeout(state.errandTimer);
    $("errand").textContent = text || "";
    $("errand").classList.toggle("hidden", !text);
    if (text) state.errandTimer = setTimeout(() => setErrand(""), 40000);  // 답이 없어도 40초 뒤 지운다
  }

  // ── 그리기 ──
  // 월드에서는 내가(분신) 손님 자리(spot_N)로 찾아가 말을 걸지만, 화면에서는 가게에 선 채 지나가는 손님에게 말을 거는 것처럼 보인다.
  function walkerOf(c) { return c.props && c.props["번호"] != null; }
  const SHOP_X = { "우리 가게": 0.3, "왕붕어": 0.78 };   // 길 아래 가게 문 위치(길 너비 비율)
  const LANES = [0.56, 0.69, 0.82, 0.95];               // 걷는 줄(길 높이 비율)
  const teams = {};                                     // 번호 → { el, x, y, dir, speed, members, mode, ... }
  let lastFrame = 0;

  function renderShop(shop, rival) {
    const sp = shop?.props || {}, rp = rival?.props || {};
    const tick = num(sp["틱"]), day = num(sp["일차"], 1);
    const cur = { day, ours: num(sp["손님"]), rival: num(rp["손님"]), sold: num(sp["판매"]), missed: num(sp["놓친손님"]), cash: num(sp["금고"]) };
    if (state.last && day > state.last.day) showDayEnd(state.last);
    if (!state.last || day !== state.last.day) state.dayStartCash = state.last && day > state.last.day ? state.last.cash : cur.cash;
    state.last = cur;
    $("day").textContent = day;
    const inDay = tick % DAY_TICKS;
    $("clock-time").textContent = clockOf(inDay);
    $("day-fill").style.width = `${(inDay / DAY_TICKS) * 100}%`;
    if (state.cash != null && cur.cash > state.cash) { $("coin").classList.remove("pop"); void $("coin").offsetWidth; $("coin").classList.add("pop"); }
    state.cash = cur.cash;
    $("cash").textContent = won(sp["금고"]);
    const total = cur.ours + cur.rival;
    const share = total ? 0.08 + 0.84 * (cur.ours / total) : 0.5;   // 끝까지 붙지 않게 8~92% 안에서
    $("rope-me").style.width = `${share * 100}%`;
    $("knot").style.left = `${share * 100}%`;
    const duel = document.querySelector(".duel");
    duel.classList.toggle("lead", cur.ours > cur.rival);
    duel.classList.toggle("trail", cur.ours < cur.rival);
    $("our-guests").textContent = num(sp["손님"]);
    $("rival-guests").textContent = num(rp["손님"]);
    $("rival-today").textContent = num(rp["손님"]);
    $("wins").textContent = num(sp["승리일수"]);
    $("stock").textContent = num(sp["재고"]);
    $("baking").textContent = num(sp["굽는중"]);
    $("waiting").textContent = num(sp["대기"]);
    $("missed").textContent = num(sp["놓친손님"]);
    $("sold").textContent = num(sp["판매"]);
    state.price = num(sp["가격"]);
    $("price").textContent = won(sp["가격"]);
    $("price-board").textContent = won(sp["가격"]);
    const short = num(sp["대기"]) > 0 && num(sp["재고"]) < 3;
    $("wait-stat").classList.toggle("warn", short);
    $("bake-btn").classList.toggle("urgent", short || (num(sp["재고"]) < 3 && num(sp["굽는중"]) === 0));
    $("bake-sub").textContent = short ? `손님 ${num(sp["대기"])}팀이 기다려요` : `재료비 2,000원 · 진열 ${num(sp["재고"])}개`;
    const baking = num(sp["굽는중"]), stock = num(sp["재고"]);
    const me = document.querySelector(".keeper.me");
    me.classList.toggle("baking", baking > 0);
    me.classList.toggle("worried", num(sp["대기"]) > 0 && stock < 3);
    document.querySelector(".keeper.rival").classList.toggle("baking", num(rp["굽는중"]) > 0);
    let slots = "";
    for (let i = 0; i < 12; i += 1) {
      const cls = i < baking ? "slot baking" : i < baking + stock ? "slot ready" : "slot";
      slots += `<div class="${cls}">${i < baking + stock ? FISH : ""}</div>`;
    }
    $("mold").innerHTML = slots;
  }

  const { personSvg, keeperSvg, drawSkyline, FISH, BAG } = window.Art;   // 그림은 art.js

  // 장사 시간: 오후 5시 ~ 밤 11시를 하루 틱 수로 나눈다
  function clockOf(inDay) {
    const m = 17 * 60 + Math.round((inDay / DAY_TICKS) * 360), h = Math.floor(m / 60), mm = String(m % 60).padStart(2, "0");
    return `${h >= 12 ? (h >= 21 ? "밤" : "오후") : "오전"} ${h > 12 ? h - 12 : h}:${mm}`;
  }

  function showDayEnd(d) {
    const res = d.ours > d.rival ? "win" : d.ours < d.rival ? "lose" : "tie";
    $("de-day").textContent = `${d.day}일차 장사 끝`;
    $("de-title").textContent = { win: "오늘은 내가 이겼어요!", lose: "오늘은 왕붕어가 이겼어요", tie: "오늘은 비겼어요" }[res];
    $("de-ours").textContent = d.ours;
    $("de-rival").textContent = d.rival;
    $("de-earn").textContent = `${won(d.cash - (state.dayStartCash ?? d.cash))}원`;
    $("de-sold").textContent = `${d.sold}개`;
    $("de-missed").textContent = `${d.missed}팀`;
    $("de-tip").textContent = d.missed > 0 ? "붕어빵이 모자라 손님을 놓쳤어요. 진열대가 비기 전에 미리 구워 두세요."
      : res === "win" ? "내일도 먼저 말을 걸어 손님을 데려오세요."
      : "망설이는 손님에게 시식을 건네거나 값을 조금 내려 보세요.";
    $("day-end").querySelector(".day-card").className = `day-card ${res}`;
    openPanel("day-end");
  }
  function openPanel(id) { $(id).classList.remove("hidden"); $(id).querySelector(".gbtn")?.focus(); }

  // 장면이 바뀔 때: 팀 묶기, 팀마다 지금 할 일(걷기·고민·듣기·사러 가기·지나감) 정하기
  function syncTeams() {
    const chars = state.scene?.characters || [];
    const street = $("street");
    const placeOf = (name) => chars.find((c) => c.persona_name === name)?.place;
    const meAt = placeOf(BUNSIN), rivalAt = placeOf(RIVAL);
    const groups = {};
    for (const c of chars) if (walkerOf(c)) (groups[c.props["번호"]] ||= []).push(c);
    for (const [no, members] of Object.entries(groups)) {
      members.sort((x, y) => num(y.props["결정"]) - num(x.props["결정"]));  // 결정하는 사람이 앞
      let t = teams[no];
      if (!t) {
        const el = document.createElement("div");
        el.className = "team walking";
        el.tabIndex = 0;
        el.setAttribute("role", "button");
        street.appendChild(el);
        // 줄마다 방향·속도가 같고 팀 간격이 일정해 걷는 동안 서로 겹치지 않는다.
        // shortcut: 멈춘 팀(고민·듣기)은 같은 줄 뒷팀이 지나쳐 겹칠 수 있다. 거슬리면 뒷팀도 멈추게
        const lane = (no - 1) % LANES.length, slot = Math.floor((no - 1) / LANES.length);
        t = teams[no] = { el, x: slot * 0.2 + lane * 0.05, lane: LANES[lane], dir: lane % 2 ? -1 : 1,
          speed: 0.02 + lane * 0.004, bought: false, buyUntil: 0 };
        t.y = t.lane;
      }
      const payer = members[0], p = payer.props;
      const verdict = members.map((c) => c.props["오늘결정"]).find(Boolean)
        || (payer.place === "our_shop" ? "우리 가게" : payer.place === "rival_shop" ? "왕붕어" : "");
      if (!verdict) t.bought = false;  // 새 날
      t.name = p["무리"] || payer.persona_name;
      t.verdict = verdict;
      t.listen = meAt === `spot_${no}` ? "ours" : rivalAt === `spot_${no}` ? "theirs" : "";
      t.thinking = members.some((c) => num(c.props["고민"]) > 0);
      t.el.dataset.who = t.name;
      t.el.setAttribute("aria-label", `${t.name}에게 말 걸기`);
      t.el.innerHTML = members.map((c) => `<div class="person${num(c.props["결정"]) === 1 ? " payer" : ""}" data-name="${esc(c.persona_name)}">
          <div class="say"></div><span class="ear">👂</span>
          ${personSvg({ name: c.persona_name, age: parseInt(c.props["힌트"], 10) || 30, female: c.props["성별"] === "여" })}
          <div class="name">${esc(c.persona_name)}</div></div>`).join("")
        + `<div class="tag"></div><div class="team-name">${esc(t.name)}</div>`;
      t.members = members.map((c) => ({ name: c.persona_name, hint: c.props["힌트"] || "" }));
      t.no = no;
    }
    if (state.picked) fillCard(teams[state.picked]);
    showBubbles();
  }

  function modeOf(t, now) {
    if (t.verdict in SHOP_X && !t.bought) return now < t.buyUntil ? "buying" : "toShop";
    if (t.verdict === "지나감") return "passed";
    if (t.listen) return "listening";
    if (t.thinking) return "thinking";
    return "walking";
  }
  const TAG = { thinking: "💭", buying: "💰", toShop: "", listening: "", passed: "", walking: "" };

  function frame(ts) {
    const dt = Math.min(0.1, (ts - (lastFrame || ts)) / 1000);
    lastFrame = ts;
    const street = $("street"), W = street.clientWidth, H = street.clientHeight;
    let beams = "";
    for (const t of Object.values(teams)) {
      const now = Date.now();
      let mode = modeOf(t, now);
      if (mode === "toShop") {   // 가게 문 앞으로 걸어간다
        const tx = SHOP_X[t.verdict], ty = 0.99;
        const dx = tx - t.x, dy = ty - t.y, d = Math.hypot(dx, dy);
        if (d < 0.01) { t.buyUntil = now + 3000; t.bought = true; t.carry = BAG(t.verdict === "우리 가게" ? "#f08a2c" : "#7a5cc4"); mode = "buying"; serve(t.verdict); }
        else { const step = Math.min(d, 0.08 * dt * 3); t.x += (dx / d) * step; t.y += (dy / d) * step; t.dir = dx >= 0 ? 1 : -1; }
      } else if (mode === "buying") {
        // 문 앞에서 산다(제자리)
      } else if (mode === "walking" || mode === "passed") {
        t.x += t.dir * t.speed * (mode === "passed" ? 2 : 1) * dt;
        t.y += (t.lane - t.y) * Math.min(1, dt * 2);   // 가게에서 돌아오면 원래 줄로
        if (t.x > 1.08) t.x = -0.08; else if (t.x < -0.08) t.x = 1.08;
      }
      const edge = t.x < 0.12 ? " edge-l" : t.x > 0.88 ? " edge-r" : "";  // 길 끝에서는 말풍선을 안쪽으로
      const moving = mode === "walking" || mode === "passed" || mode === "toShop";
      // 듣는 손님은 말 거는 가게 쪽으로 몸을 기울인다
      const toward = t.listen ? ((t.listen === "ours" ? SHOP_X["우리 가게"] : SHOP_X["왕붕어"]) < t.x ? " toward-l" : " toward-r") : "";
      const cls = `team ${mode}${moving ? " moving" : ""}${toward}${t.listen === "theirs" ? " rival" : ""}${t.dir < 0 ? " left" : ""}${edge}${t.verdict ? " done" : ""}${state.picked === t.no ? " picked" : ""}`;
      if (t.el.className !== cls) t.el.className = cls;
      const tag = (t.bought && now >= t.buyUntil ? t.carry : "") || TAG[mode];
      const tagEl = t.el.querySelector(".tag");
      if (tagEl && tagEl.dataset.v !== tag) { tagEl.innerHTML = tag; tagEl.dataset.v = tag; }
      const px = t.x * W - t.el.offsetWidth / 2, py = t.y * H - t.el.offsetHeight;
      t.el.style.transform = `translate(${px}px, ${py}px)`;
      t.el.style.zIndex = String(2 + Math.round(t.y * 10));
      if (t.listen) {  // 가게에서 이 손님에게 말이 가는 선
        const sx = (t.listen === "ours" ? SHOP_X["우리 가게"] : SHOP_X["왕붕어"]) * W;
        beams += `<path class="beam ${t.listen}" d="M${sx},${H} Q${(sx + t.x * W) / 2},${H * 0.6} ${t.x * W},${py + 20}"/>`;
      }
    }
    const svg = $("beams");
    if (svg.innerHTML !== beams) svg.innerHTML = beams;
    requestAnimationFrame(frame);
  }

  // 말풍선: 손님은 머리 위, 나와 왕사장은 가게 카운터 위
  function showBubbles() {
    const now = Date.now();
    const fresh = (name) => { const b = state.bubbles[name]; return b && now - b.at < 12000 ? b.text : ""; };
    // 한 팀에서는 가장 최근에 말한 사람의 말풍선만 띄운다(같이 온 사람끼리 말풍선이 겹치지 않게)
    for (const t of Object.values(teams)) {
      const people = [...t.el.querySelectorAll(".person")];
      let last = null;
      for (const el of people) {
        const b = state.bubbles[el.dataset.name];
        if (b && now - b.at < 12000 && (!last || b.at > last.at)) last = { ...b, el };
      }
      for (const el of people) {
        const say = el.querySelector(".say"), text = last && last.el === el ? last.text : "";
        if (say.textContent !== text) say.textContent = text;
      }
    }
    for (const [id, name] of [["say-bunsin", BUNSIN], ["say-rival", RIVAL]]) {
      const text = fresh(name);
      if ($(id).textContent !== text) { $(id).textContent = text; $(id).parentElement.classList.toggle("talking", !!text); }
    }
  }

  function serve(shop) {
    const ours = shop === "우리 가게";
    const stall = document.querySelector(ours ? ".stall.ours" : ".stall.theirs");
    const f = document.createElement("div");
    f.className = `float ${ours ? "ours" : "theirs"}`;
    f.textContent = ours ? `+${won(state.price || 1000)}원` : "왕붕어 +1";
    f.style.left = "35%"; f.style.top = "30%";
    stall.appendChild(f);
    setTimeout(() => f.remove(), 1700);
    const k = document.querySelector(ours ? ".keeper.me" : ".keeper.rival");
    k.classList.add("serving");
    clearTimeout(k.serveTimer);
    k.serveTimer = setTimeout(() => k.classList.remove("serving"), 2600);
  }

  function render() {
    const objs = state.scene?.objects || [];
    renderShop(objs.find((o) => o.key === "shop"), objs.find((o) => o.key === "rival"));
    syncTeams();
  }

  // ── 소식 ──
  function addMsg({ cls = "", who = "", text = "", at = new Date() }) {
    const feed = $("feed");
    const stick = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 60;
    const el = document.createElement("div");
    el.className = `msg ${cls}`;
    const time = at.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
    el.innerHTML = cls === "act" ? esc(text) : `<div class="who">${esc(who)}<span>${time}</span></div>${esc(text)}`;
    feed.appendChild(el);
    while (feed.children.length > 200) feed.firstChild.remove();
    if (stick) feed.scrollTop = feed.scrollHeight;
    else $("new-pill").classList.remove("hidden");
  }

  function onEvent(ev) {
    if (!ev || state.seen.has(ev.seq)) return;
    state.seen.add(ev.seq);
    state.lastSeq = Math.max(state.lastSeq, num(ev.seq));
    const p = ev.payload || {};
    const at = ev.created_time ? new Date(ev.created_time) : new Date();
    if (ev.kind === "state") {
      const who = p.persona_name || nameOf(ev.inhabitant_id || p.changes?.[0]?.inhabitant_id);
      if (p.action && ACTION[p.action]) addMsg({ cls: `act${p.action === "go_our_shop" ? " sale" : p.action === "go_rival_shop" ? " lost" : ""}`, text: `${who ? who + " · " : ""}${ACTION[p.action]}` });
      if (who === BUNSIN) setErrand("");
      scheduleRefresh();
      return;
    }
    if (!p.text || ev.is_error || p.is_error) return;
    if (ev.is_mine || ev.sender_type === "user") return; // 내가 보낸 말은 보낼 때 이미 그렸다
    // 거주자가 턴 프롬프트를 그대로 말해 버리는 일이 있어 그런 발화는 그리지 않는다
    if (ev.sender_type === "inhabitant" && /^\s*Human:|\[(인터럽트|월드 틱) t=/.test(p.text)) return;
    const who = p.persona_name || (ev.sender_type === "world" || ev.sender_type === "system" ? "골목 소식" : "골목");
    const cls = who === BUNSIN ? "bunsin" : who === RIVAL ? "rival" : ev.sender_type === "inhabitant" ? "" : "news";
    addMsg({ cls, who: cls === "news" ? "골목 소식" : who === BUNSIN ? "나" : who, text: p.text, at });
    if (p.persona_name) { state.bubbles[p.persona_name] = { text: p.text, at: Date.now() }; showBubbles(); }
    if (who === BUNSIN) setErrand("");
    if (cls === "news") scheduleRefresh();
  }

  function nameOf(inhabitantId) {
    return (state.scene?.characters || []).find((c) => c.inhabitant_id === inhabitantId)?.persona_name || "";
  }

  // ── 장면 새로 읽기 ──
  async function refresh() {
    try {
      state.scene = await SDK.getWorldScene(API);
      render();
      showStatus();
    } catch (err) {
      setLive(false, "장면을 못 읽었어요");
    }
  }
  // 스트림이 붙어도 월드가 멈춰 있으면 「영업 중」으로 보이지 않게, 장면의 월드 상태로 표시한다
  function showStatus() {
    const status = state.scene?.world?.status;
    if (status === "ACTIVE") setLive(true, "영업 중");
    else setLive(false, status === "PAUSED" ? "잠시 쉬는 중" : "문 닫음");
  }
  function scheduleRefresh() {
    clearTimeout(state.refreshTimer);
    state.refreshTimer = setTimeout(refresh, 600);
  }

  drawSkyline();
  $("fig-me").innerHTML = keeperSvg(false);
  $("fig-rival").innerHTML = keeperSvg(true);
  $("rival-mold").innerHTML = FISH.repeat(6);

  // ── 시작 ──
  async function boot() {
    $("loading").classList.add("hidden");
    if (!SDK) { setLive(false, "SDK 없음"); addMsg({ cls: "news", who: "", text: "에이전트리아 웹 서비스 안에서 열어 주세요." }); return; }
    let meta;
    try {
      meta = await SDK.getWorldMeta(API);
    } catch (err) {
      $("loading").classList.add("hidden");
      return showStart(err);
    }
    $("loading").classList.add("hidden");
    if (!meta?.world || meta.world.status === "NOT_STARTED") return showStart();
    $("start-panel").classList.add("hidden");
    state.booted = true;
    if (!seenHowto() && meta.world.status !== "PAUSED") openPanel("howto");   // 멈춘 골목은 다시 열기 판이 먼저
    await refresh();
    if (meta.world.status === "PAUSED") showStart(null, true);   // 멈춘 골목은 장면을 그려 둔 채 다시 열기를 권한다
    if (meta.personal?.needs_refresh) addMsg({ cls: "news", who: "", text: "골목 틀이 바뀌었어요. 에이전트리아 앱의 내 월드에서 「최신 버전으로 업데이트」를 눌러 주세요." });
    const past = await SDK.fetchWorldMessages(API, { limit: 40 }).catch(() => null);
    for (const ev of (past?.content || []).slice().reverse()) onEvent(ev);
    state.lastSeq = Math.max(state.lastSeq, num(state.scene?.last_seq));
    connect();
    setInterval(refresh, 8000);   // 월드 스텝 결과(틱·재고)를 놓치지 않게
    setInterval(showBubbles, 2000); // 말풍선 지우기
    requestAnimationFrame(frame);
  }

  function connect() {
    state.stream?.close?.();
    state.stream = SDK.streamWorldEvents(API, {
      fromSeq: state.lastSeq,
      onOpen: showStatus,
      onEvent,
      onError: () => setLive(false, "다시 잇는 중"),
    });
  }

  function showStart(err, paused = false) {
    $("start-panel").classList.remove("hidden");
    $("start-title").textContent = paused ? "가게가 잠시 쉬고 있어요" : "내 붕어빵 가게를 열까요?";
    $("start-btn").querySelector("span").textContent = paused ? "가게 다시 열기" : "가게 문 열기";
    if (err) $("start-error").textContent = String(err?.message || err).slice(0, 120);
    setLive(false, "문 닫음");
  }

  // ── 이벤트 연결 ──
  const SAMPLE_LINE = "따끈한 시식 하나 드셔 보세요!";
  $("bake-btn").addEventListener("click", (e) => act("", [{ key: "bake_batch", args: {} }], e.currentTarget));
  document.querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", (e) =>
    act(b.dataset.act === "give_sample" ? SAMPLE_LINE : "", [{ key: b.dataset.act, args: {} }], e.currentTarget)));
  $("send-btn").addEventListener("click", async (e) => { if (await act($("say").value, [], e.currentTarget)) $("say").value = ""; });
  $("say").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("send-btn").click(); }
  });
  document.querySelectorAll("[data-fill]").forEach((c) => c.addEventListener("click", () => {
    const box = $("say");
    box.value = c.dataset.fill === '"' ? `"${box.value}"` : (box.value ? box.value + " " : "") + c.dataset.fill;
    box.focus();
  }));
  // 지나가는 손님을 누르면 손님 카드가 뜨고, 카드에서 말을 건다(월드에서는 그 손님 자리로 찾아가기)
  const noOf = (el) => Object.values(teams).find((t) => t.el === el)?.no;
  $("street").addEventListener("click", (e) => {
    if (e.target.closest("#team-card")) return;
    const team = e.target.closest(".team");
    if (team) pick(noOf(team)); else pick(null);
  });
  $("street").addEventListener("keydown", (e) => {
    const team = e.target.closest(".team");
    if (team && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pick(noOf(team)); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (state.picked) pick(null);
    for (const id of ["howto", "day-end"]) if (!$(id).classList.contains("hidden")) closeInfo(id);
  });
  $("tc-close").addEventListener("click", () => pick(null));
  $("tc-talk").addEventListener("click", (e) => talkTo(false, e.currentTarget));
  $("tc-sample").addEventListener("click", (e) => talkTo(true, e.currentTarget));
  async function talkTo(sample, btn) {
    const t = teams[state.picked];
    if (!t) return;
    const go = { key: "visit", args: { place: `spot_${t.no}` } };
    const ok = await act(sample ? SAMPLE_LINE : "", sample ? [go, { key: "give_sample", args: {} }] : [go], btn);
    if (!ok) return;
    pick(null);
    if (!sample) { $("say").placeholder = `${t.name}에게 할 말을 쓰세요`; $("say").focus(); }
  }
  function pick(no) {
    const prev = state.picked;
    state.picked = no || null;
    $("team-card").classList.toggle("hidden", !state.picked);
    if (state.picked) { fillCard(teams[state.picked]); placeCard(teams[state.picked]); $("street-hint").classList.add("hidden"); $("tc-talk").focus({ preventScroll: true }); }
    else if (prev && teams[prev]) teams[prev].el.focus({ preventScroll: true });
  }
  const STATE_TEXT = { walking: "골목을 걷는 중", thinking: "살까 말까 고민 중", listening: "누군가의 말을 듣는 중", toShop: "가게로 가는 중", buying: "사는 중", passed: "오늘은 그냥 지나감" };
  function fillCard(t) {
    if (!t) return pick(null);
    $("tc-name").textContent = t.name;
    $("tc-who").textContent = t.members.map((m) => (m.hint ? `${m.name}(${m.hint})` : m.name)).join(", ");
    const done = !!t.verdict;
    $("tc-state").textContent = done ? `오늘은 ${DECIDED[t.verdict] || t.verdict}` : t.listen === "ours" ? "내 말을 듣는 중" : t.listen === "theirs" ? "왕사장 말을 듣는 중" : STATE_TEXT[modeOf(t, Date.now())];
    $("tc-talk").disabled = done;
    $("tc-sample").disabled = done;
  }
  // 카드는 누른 순간 그 팀 머리 위(자리가 없으면 아래)에 두고 따라다니지 않는다. 걷는 팀을 따라가면 버튼을 누르기 어렵다
  function placeCard(t) {
    if (!t) return;
    const street = $("street"), W = street.clientWidth, H = street.clientHeight;
    const card = $("team-card"), cw = card.offsetWidth, ch = card.offsetHeight;
    const cx = t.x * W, top = t.y * H - t.el.offsetHeight;
    const x = Math.max(8, Math.min(W - cw - 8, cx - cw / 2));
    const y = Math.max(8, Math.min(H - ch - 8, top - ch - 34 < 8 ? t.y * H + 24 : top - ch - 34));
    card.style.transform = `translate(${x}px, ${y}px)`;
  }

  // 게임 방법(처음 한 번, ? 버튼으로 다시)
  function seenHowto() { return !!state._howtoSeen; }
  function closeInfo(id) {
    $(id).classList.add("hidden");
    if (id === "howto") state._howtoSeen = true;
  }
  $("help-btn").addEventListener("click", () => openPanel("howto"));
  $("howto-ok").addEventListener("click", () => closeInfo("howto"));
  $("de-ok").addEventListener("click", () => closeInfo("day-end"));

  // 소식 고르기
  document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", String(x === b)); });
    $("feed").dataset.filter = b.dataset.filter;
    $("feed").scrollTop = $("feed").scrollHeight;
  }));
  $("new-pill").addEventListener("click", () => { $("feed").scrollTop = $("feed").scrollHeight; $("new-pill").classList.add("hidden"); });
  $("feed").addEventListener("scroll", () => {
    const f = $("feed");
    if (f.scrollHeight - f.scrollTop - f.clientHeight < 60) $("new-pill").classList.add("hidden");
  });
  $("start-btn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;   // await 뒤에는 e.currentTarget이 비므로 미리 잡아 둔다
    btn.disabled = true;
    try {
      const res = await SDK.startPersonalWorld(API);
      // 멈춘 골목은 이 함수로 다시 열리지 않는다(started:true, status PAUSED가 그대로 온다)
      if (res?.status === "PAUSED") {
        $("start-error").textContent = "여기서는 다시 열 수 없어요. 에이전트리아 앱의 내 월드에서 ⋯ › 다시 시작을 누른 뒤 이 화면을 새로 고쳐 주세요.";
        return;
      }
      if (state.booted) { $("start-panel").classList.add("hidden"); await refresh(); showStatus(); if (!seenHowto()) openPanel("howto"); }
      else await boot();
    } catch (err) { $("start-error").textContent = String(err?.message || err).slice(0, 120); }
    finally { btn.disabled = false; }
  });

  boot();
})();
