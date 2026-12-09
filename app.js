// 붕어빵 골목 타이쿤 화면 — 에이전트리아 웹 서비스 안에서 AgentriaSDK(로그인한 사람의 내 월드)로 동작한다.
(() => {
  const SDK = window.AgentriaSDK;
  const API = "world";               // 웹 서비스에 묶인 공개 API 별칭
  const BUNSIN = "나의 분신";
  const RIVAL = "왕사장";
  const DAY_TICKS = 30;
  const SPOTS = 20;
  const DECIDED = { "우리 가게": "🐟 우리 가게로!", "왕붕어": "👑 왕붕어로", "지나감": "🚶 지나감" };
  const FACE = { 1: "💑", 2: "👩‍👦", 3: "🎒", 4: "👵", 5: "👔", 6: "🛵", 7: "💔", 8: "👨‍👧", 9: "🗺️", 10: "🏃‍♀️",
    11: "👴", 12: "😔", 13: "👫", 14: "🩺", 15: "🛒", 16: "👦", 17: "💼", 18: "☕", 19: "🥾", 20: "📹" };
  const ACTION = {
    think_it_over: "고민 중…", go_our_shop: "우리 가게로 갔어요! 🎉", go_rival_shop: "왕붕어로 갔어요 😢",
    walk_away: "그냥 지나갔어요", bake_batch: "붕어빵 12개를 굽기 시작했어요 🔥", give_sample: "시식을 건넸어요 🍡",
    price_down: "값을 100원 내렸어요", price_up: "값을 100원 올렸어요",
  };

  const $ = (id) => document.getElementById(id);
  const state = { scene: null, lastSeq: 0, bubbles: {}, seen: new Set(), stream: null, refreshTimer: null };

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

  // ── 분신에게 말하기 ──
  async function tellBunsin(text, button) {
    const body = String(text || "").trim();
    if (!body) return;
    if (button) button.disabled = true;
    try {
      await SDK.sendWorldMessage(API, `@${BUNSIN} ${body}`);
      addMsg({ cls: "me", who: "사장님 → 분신", text: body });
      toast("분신에게 전했어요");
    } catch (err) {
      toast("전하지 못했어요: " + (err?.message || err));
    } finally {
      if (button) button.disabled = false;
    }
  }

  // ── 그리기 ──
  function walkerOf(c) { return c.props && c.props["번호"] != null; }
  function charHtml(c) {
    const p = c.props || {};
    // 손님은 한 사람이 거주자 하나다. 얼굴은 거주자 시작 속성(얼굴), 이름표는 그 사람 이름
    let cls = "char", face = p["얼굴"] || FACE[p["번호"]] || "🙂", label = c.persona_name;
    if (c.persona_name === BUNSIN) { cls += " me"; face = "🧑‍🍳"; label = "나의 분신"; }
    else if (c.persona_name === RIVAL) { cls += " rival"; face = "👑"; label = "왕사장"; }
    else if (num(p["결정"]) === 1) cls += " payer";
    const think = walkerOf(c) && num(p["고민"]) > 0 ? '<span class="think">💭</span>' : "";
    return `<div class="${cls}" title="${esc(c.persona_name)}">${think}<div class="face">${face}</div><div class="label">${esc(label)}</div></div>`;
  }

  function renderShop(shop, rival) {
    const sp = shop?.props || {}, rp = rival?.props || {};
    const tick = num(sp["틱"]);
    $("day").textContent = num(sp["일차"], 1);
    const inDay = tick % DAY_TICKS;
    $("day-label").textContent = `오늘 영업 ${inDay} / ${DAY_TICKS}`;
    $("day-fill").style.width = `${(inDay / DAY_TICKS) * 100}%`;
    $("cash").textContent = won(sp["금고"]);
    $("our-guests").textContent = num(sp["손님"]);
    $("rival-guests").textContent = num(rp["손님"]);
    $("wins").textContent = num(sp["승리일수"]);
    $("stock").textContent = num(sp["재고"]);
    $("baking").textContent = num(sp["굽는중"]);
    $("waiting").textContent = num(sp["대기"]);
    $("missed").textContent = num(sp["놓친손님"]);
    $("sold").textContent = num(sp["판매"]);
    $("price").textContent = won(sp["가격"]);
    const waiting = num(sp["대기"]);
    $("wait-stat").classList.toggle("warn", waiting > 0 && num(sp["재고"]) < 3);
    $("queue").textContent = waiting ? "🧍".repeat(Math.min(waiting, 12)) + (waiting > 12 ? ` +${waiting - 12}` : "") : "";
    // 틀 12칸: 굽는 중 → 지글지글, 진열 → 노릇노릇
    const baking = num(sp["굽는중"]), stock = num(sp["재고"]);
    let slots = "";
    for (let i = 0; i < 12; i += 1) {
      const cls = i < baking ? "slot baking" : i < baking + stock ? "slot ready" : "slot";
      slots += `<div class="${cls}">${i < baking + stock ? "🐟" : ""}</div>`;
    }
    $("mold").innerHTML = slots;
  }

  function renderAlley() {
    const chars = state.scene?.characters || [];
    const byPlace = {};
    for (const c of chars) (byPlace[c.place] ||= []).push(c);
    const meAt = chars.find((c) => c.persona_name === BUNSIN)?.place;
    let html = "";
    const team = {};  // spot → { name: 팀 이름, verdict: 결정하는 사람의 오늘결정 }
    for (const c of chars) {
      if (!walkerOf(c)) continue;
      const t = (team[`spot_${c.props["번호"]}`] ||= { name: c.props["무리"] || c.persona_name, verdict: "" });
      if (num(c.props["결정"]) === 1 || !t.verdict) t.verdict = c.props["오늘결정"] || t.verdict;
    }
    for (let n = 1; n <= SPOTS; n += 1) {
      const key = `spot_${n}`;
      const here = byPlace[key] || [];
      const bubble = latestBubble(here);
      const who = team[key]?.name || `${n}번 손님`;
      const decided = DECIDED[team[key]?.verdict] || "";
      html += `<div class="street${meAt === key ? " here" : ""}${decided ? " done" : ""}" data-who="${esc(who)}" role="button" tabindex="0" aria-label="${esc(who)}에게 분신 보내기">
        <span class="name">${esc(who)}</span><span class="go">찾아가기</span>
        ${decided ? `<span class="decided">${decided}</span>` : ""}
        <div class="chars">${here.map(charHtml).join("")}</div>
        ${bubble ? `<div class="bubble"><b>${esc(bubble.who)}</b> ${esc(bubble.text)}</div>` : ""}
      </div>`;
    }
    $("alley").innerHTML = html;
    $("place-our_shop").innerHTML = (byPlace.our_shop || []).map(charHtml).join("") || '<small style="opacity:.6">아직 손님이 없어요</small>';
    $("place-rival_shop").innerHTML = (byPlace.rival_shop || []).map(charHtml).join("") || '<small style="opacity:.6">조용해요</small>';
  }

  function latestBubble(chars) {
    const now = Date.now();
    let best = null;
    for (const c of chars) {
      const b = state.bubbles[c.persona_name];
      if (b && now - b.at < 25000 && (!best || b.at > best.at)) best = { ...b, who: c.persona_name };
    }
    return best;
  }

  function render() {
    const objs = state.scene?.objects || [];
    renderShop(objs.find((o) => o.key === "shop"), objs.find((o) => o.key === "rival"));
    renderAlley();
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
  }

  function onEvent(ev) {
    if (!ev || state.seen.has(ev.seq)) return;
    state.seen.add(ev.seq);
    state.lastSeq = Math.max(state.lastSeq, num(ev.seq));
    const p = ev.payload || {};
    const at = ev.created_time ? new Date(ev.created_time) : new Date();
    if (ev.kind === "state") {
      const who = p.persona_name || nameOf(ev.inhabitant_id || p.changes?.[0]?.inhabitant_id);
      if (p.action && ACTION[p.action]) addMsg({ cls: "act", text: `${who ? who + " · " : ""}${ACTION[p.action]}` });
      scheduleRefresh();
      return;
    }
    if (!p.text || ev.is_error || p.is_error) return;
    if (ev.is_mine || ev.sender_type === "user") return; // 내가 보낸 말은 보낼 때 이미 그렸다
    const who = p.persona_name || (ev.sender_type === "world" || ev.sender_type === "system" ? "골목 소식" : "골목");
    const cls = who === BUNSIN ? "bunsin" : who === RIVAL ? "rival" : ev.sender_type === "inhabitant" ? "" : "news";
    addMsg({ cls, who: cls === "news" ? "📣 골목 소식" : who, text: p.text, at });
    if (p.persona_name) { state.bubbles[p.persona_name] = { text: p.text, at: Date.now() }; renderAlley(); }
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

  // ── 시작 ──
  async function boot() {
    if (!SDK) { setLive(false, "SDK 없음"); addMsg({ cls: "news", who: "", text: "에이전트리아 웹 서비스 안에서 열어 주세요." }); return; }
    let meta;
    try {
      meta = await SDK.getWorldMeta(API);
    } catch (err) {
      return showStart(err);
    }
    if (!meta?.world || meta.world.status === "NOT_STARTED") return showStart();
    $("start-panel").classList.add("hidden");
    await refresh();
    const past = await SDK.fetchWorldMessages(API, { limit: 40 }).catch(() => null);
    for (const ev of (past?.content || []).slice().reverse()) onEvent(ev);
    state.lastSeq = Math.max(state.lastSeq, num(state.scene?.last_seq));
    connect();
    setInterval(refresh, 8000);   // 월드 스텝 결과(틱·재고)를 놓치지 않게
    setInterval(renderAlley, 5000); // 말풍선 지우기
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

  function showStart(err) {
    $("start-panel").classList.remove("hidden");
    if (err) $("start-error").textContent = String(err?.message || err).slice(0, 120);
    setLive(false, "문 닫음");
  }

  // ── 이벤트 연결 ──
  $("bake-btn").addEventListener("click", (e) => tellBunsin("붕어빵 12개 구워", e.currentTarget));
  document.querySelectorAll("[data-say]").forEach((b) => b.addEventListener("click", (e) => tellBunsin(b.dataset.say, e.currentTarget)));
  $("send-btn").addEventListener("click", (e) => { tellBunsin($("say").value, e.currentTarget); $("say").value = ""; });
  $("say").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("send-btn").click(); }
  });
  document.querySelectorAll("[data-fill]").forEach((c) => c.addEventListener("click", () => {
    const box = $("say");
    box.value = c.dataset.fill === '"' ? `"${box.value}"` : (box.value ? box.value + " " : "") + c.dataset.fill;
    box.focus();
  }));
  $("alley").addEventListener("click", (e) => {
    const st = e.target.closest(".street");
    if (st) tellBunsin(`${st.dataset.who}에게 가`);
  });
  $("alley").addEventListener("keydown", (e) => {
    const st = e.target.closest(".street");
    if (st && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); tellBunsin(`${st.dataset.who}에게 가`); }
  });
  $("start-btn").addEventListener("click", async (e) => {
    e.currentTarget.disabled = true;
    try { await SDK.startPersonalWorld(API); await boot(); }
    catch (err) { $("start-error").textContent = String(err?.message || err).slice(0, 120); }
    finally { e.currentTarget.disabled = false; }
  });

  boot();
})();
