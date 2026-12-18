/* wish.html: real accounts on Supabase.
   secret key → basics → 11 questions → wish waits for 11:11 → match → say hi → live chat. */
{
  const { $, $$, draw, fmt, deck } = window.Eleven;
  const SB = window.SB;
  const sb = SB.client;
  const DRAFT = "1111bestie:draft"; // unfinished answers, this device only

  $$("[data-seg]").forEach((n) => draw(n));

  let me = null;      // my profile row
  let wish = null;    // my latest wish row
  let match = null;   // my current revealed match
  let partner = null; // their handle and city
  let chatSub = null, matchSub = null, revealTimer = 0, timer = 0;

  /* ---------- screens ---------- */
  const STEPS = { key: "Step 1 of 3 · Your key", login: "Log in", setup: "Step 2 of 3 · The basics", questions: "Step 3 of 3 · The 11 questions" };
  const stepsLine = $("[data-steps]"), logout = $("[data-logout]");
  function show(name) {
    $$("[data-screen]").forEach((s) => (s.hidden = s.dataset.screen !== name));
    stepsLine.textContent = STEPS[name] || "";
    logout.hidden = !["setup", "questions", "done", "match", "passed", "chat"].includes(name);
    const h = $(`[data-screen="${name}"] h1`);
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    scrollTo(0, 0);
    $("main").classList.toggle("in-chat", name === "chat");
    if (name === "questions") startDeck();
    if (name === "done") startCountdown();
    if (name === "match") renderMatch();
    if (name === "chat") openChat();
  }
  const errOut = (sel, msg) => { const e = $(sel); e.textContent = msg || ""; e.hidden = !msg; };
  const friendly = (e) => (navigator.onLine ? (e?.message || "Something went wrong. Try again.") : "You're offline. Check your connection and try again.");
  const ampm = (iso) => (new Date(iso).getUTCHours() < 12 ? "AM" : "PM"); // 05:41 UTC = 11:11 AM IST, 17:41 UTC = 11:11 PM IST

  /* ---------- where should this person be? ---------- */
  async function latestWish(uid) {
    const { data } = await sb.from("wishes").select("*").eq("user_id", uid).order("created_at", { ascending: false }).limit(1).maybeSingle();
    return data;
  }
  async function route() {
    const s = await SB.session();
    if (!s) return show("start");
    const uid = s.user.id;
    const [{ data: prof }, w] = await Promise.all([
      sb.from("profiles").select("*").eq("id", uid).maybeSingle(),
      latestWish(uid),
    ]);
    me = prof;
    wish = w;
    if (!me) return show("setup");
    await loadMatch();
    if (match?.status === "open") return show("chat");
    if (match?.status === "new") return show("match");
    if (!wish || wish.status === "closed") return show("questions");
    show("done");
  }
  async function loadMatch() {
    const { data } = await sb.from("matches").select("*").or(`a.eq.${me.id},b.eq.${me.id}`)
      .in("status", ["new", "open"]).order("reveal_at", { ascending: false }).limit(1).maybeSingle();
    match = data || null;
    partner = null;
    if (match) {
      const other = match.a === me.id ? match.b : match.a;
      const { data: p } = await sb.from("profiles").select("handle, city").eq("id", other).maybeSingle();
      partner = p;
    }
  }
  const iAmA = () => match && me && match.a === me.id;

  /* ---------- start / create / log in ---------- */
  $$("[data-go]").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.go === "create") return createKey();
    show(b.dataset.go);
  }));
  logout.addEventListener("click", async () => {
    unwatch();
    await SB.signOut();
    me = wish = match = partner = null;
    localStorage.removeItem(DRAFT);
    show("start");
  });

  const keyWords = $("[data-key-words]"), keyInput = $("[data-key-input]"), copyBtn = $("[data-copy]");
  let pendingKey = "";
  function createKey() {
    pendingKey = SB.newKey();
    keyWords.textContent = pendingKey;
    keyInput.value = pendingKey;
    copyBtn.textContent = "Copy key";
    errOut("[data-key-err]");
    show("key");
  }
  copyBtn.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(pendingKey); copyBtn.textContent = "Copied"; }
    catch { copyBtn.textContent = "Select and copy it above"; }
  });
  $("[data-keyform]").addEventListener("submit", async (e) => {
    e.preventDefault(); // the form leaving the screen lets the password manager offer to save the key
    const btn = e.submitter;
    btn.disabled = true;
    errOut("[data-key-err]");
    try {
      await SB.signUp(pendingKey);
      show("setup");
    } catch (err) {
      errOut("[data-key-err]", friendly(err));
    } finally { btn.disabled = false; }
  });

  const loginKey = $("#login-key");
  $("[data-loginform]").addEventListener("submit", async (e) => {
    e.preventDefault();
    const raw = SB.clean(loginKey.value);
    if (!SB.isKey(raw)) {
      loginKey.setAttribute("aria-invalid", "true");
      errOut("[data-login-err]", "That doesn't look like a key. It's 24 letters and numbers.");
      loginKey.focus();
      return;
    }
    const btn = e.submitter;
    btn.disabled = true;
    try {
      await SB.signIn(raw);
      loginKey.setAttribute("aria-invalid", "false");
      errOut("[data-login-err]");
      await route();
    } catch (err) {
      const bad = /invalid login/i.test(err?.message || "");
      errOut("[data-login-err]", bad ? "That key didn't work. Check it and try again." : friendly(err));
    } finally { btn.disabled = false; }
  });

  /* ---------- the basics ---------- */
  const adult = $("#adult"), city = $("#city"), cityOther = $("#city-other");
  city.addEventListener("change", () => { cityOther.hidden = city.value !== "other"; if (!cityOther.hidden) cityOther.focus(); });
  $("[data-setupform]").addEventListener("submit", async (e) => {
    e.preventDefault();
    const g = $('input[name="gender"]:checked')?.value;
    const c = city.value === "other" ? cityOther.value.trim() : city.value;
    const errs = { gender: !g, city: !c, adult: !adult.checked };
    $("[data-gender-err]").hidden = !errs.gender;
    $("[data-city-err]").hidden = !errs.city;
    $("[data-age-err]").hidden = !errs.adult;
    adult.setAttribute("aria-invalid", String(errs.adult));
    const first = errs.gender ? $('input[name="gender"]') : errs.city ? (city.value === "other" ? cityOther : city) : errs.adult ? adult : null;
    if (first) { first.focus(); return; }
    const btn = e.submitter;
    btn.disabled = true;
    errOut("[data-setup-err]");
    try {
      me = await SB.rpc("create_profile", { p_gender: g, p_city: c, p_adult: true });
      show(wish && wish.status !== "closed" ? "done" : "questions");
    } catch (err) {
      errOut("[data-setup-err]", friendly(err));
    } finally { btn.disabled = false; }
  });

  /* ---------- the 11 questions ---------- */
  let theDeck = null;
  const draft = () => { try { return JSON.parse(localStorage.getItem(DRAFT)) || []; } catch { return []; } };
  function startDeck() {
    errOut("[data-wish-err]");
    if (theDeck) { theDeck.render(); return; }
    theDeck = deck($("[data-quiz]"), {
      answers: draft(),
      onChange(a) { localStorage.setItem(DRAFT, JSON.stringify(a)); },
      async onDone(a, body) {
        body.append(Object.assign(document.createElement("p"), { className: "quiz-count", textContent: "Saving your wish…" }));
        try {
          wish = await SB.rpc("make_wish", { p_answers: a, p_pick: a[10] === 0 ? "AM" : "PM" });
          localStorage.removeItem(DRAFT);
          theDeck = null;
          show("done");
        } catch (err) {
          errOut("[data-wish-err]", `${friendly(err)} Your answers are kept: tap Back, then try again.`);
        }
      },
    });
  }
  $("[data-redo]").addEventListener("click", () => {
    localStorage.setItem(DRAFT, JSON.stringify(wish?.answers || []));
    theDeck = null;
    show("questions");
  });

  /* ---------- wish locked: count down to their 11:11, then look for the match ---------- */
  const doneWhen = $("[data-done-when]"), doneCount = $("[data-done-count]"), donePanel = $("[data-done-panel]"), doneMsg = $("[data-done-msg]");
  function startCountdown() {
    clearInterval(timer);
    clearTimeout(revealTimer);
    if (!wish) return;
    const at = new Date(wish.slot).getTime();
    doneWhen.textContent = `11:11 ${wish.pick}`;
    const tick = () => {
      const txt = fmt(Math.max(0, at - Date.now()));
      draw(doneCount, txt);
      donePanel.setAttribute("aria-label", `${txt} until 11:11 ${wish.pick}, India time`);
    };
    tick();
    timer = setInterval(tick, 1000);
    // a few seconds after 11:11, check for the match (spread out so everyone doesn't ask at once)
    revealTimer = setTimeout(checkReveal, Math.max(0, at - Date.now()) + 4000 + Math.random() * 8000);
  }
  async function checkReveal() {
    await loadMatch();
    if (match) return show(match.status === "open" ? "chat" : "match");
    const w = await latestWish(me.id);
    if (w) wish = w;
    doneMsg.textContent = "No match this time. We'd rather wait than send you a meh one, so your wish rolls over.";
    startCountdown();
  }

  /* ---------- it's 11:11: you are matched ---------- */
  function renderMatch() {
    if (!match) return;
    $("[data-m-name]").textContent = partner?.handle || "your match";
    $("[data-m-name2]").textContent = partner?.handle || "them";
    $("[data-m-meta]").textContent = partner?.city || "";
    const theirWish = iAmA() ? match.b_wish : match.a_wish;
    $("[data-m-wish]").textContent = theirWish ? `"${theirWish}"` : "";
    $("[data-m-why]").replaceChildren(...(match.reasons || []).map((r) => Object.assign(document.createElement("li"), { textContent: r })));
    const iSaid = iAmA() ? match.a_hi : match.b_hi;
    $("[data-m-actions]").hidden = iSaid;
    $("[data-m-wait]").hidden = !iSaid;
    $("[data-m-fade]").textContent = iSaid ? "" : `If nobody says hi, this match fades at 11:11 ${ampm(match.fades_at)}.`;
    watchMatch();
  }
  function watchMatch() {
    if (matchSub || !match) return;
    matchSub = sb.channel(`match-${match.id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "matches", filter: `id=eq.${match.id}` }, (p) => {
        match = p.new;
        if (match.status === "open" && $("[data-screen=chat]").hidden) show("chat");
        else if (["passed", "reported", "faded"].includes(match.status)) endMatch();
        else if (!$("[data-screen=match]").hidden) renderMatch();
      })
      .subscribe();
  }
  function unwatch() {
    if (matchSub) { sb.removeChannel(matchSub); matchSub = null; }
    if (chatSub) { sb.removeChannel(chatSub); chatSub = null; }
  }
  async function endMatch(title) {
    unwatch();
    match = partner = null;
    wish = await latestWish(me.id);
    show("passed");
    $("[data-screen=passed] h1").textContent = title || "No worries. They'll never know.";
    $("[data-p-when]").textContent = wish ? `11:11 ${wish.pick}` : "the next 11:11";
  }
  $("[data-hi]").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      match = await SB.rpc("say_hi", { p_match: match.id });
      if (match.status === "open") show("chat"); else renderMatch();
    } catch (err) { $("[data-m-fade]").textContent = friendly(err); }
    finally { btn.disabled = false; }
  });
  $("[data-pass]").addEventListener("click", async () => {
    try { await SB.rpc("pass_match", { p_match: match.id }); await endMatch(); }
    catch (err) { $("[data-m-fade]").textContent = friendly(err); }
  });
  $("[data-p-back]").addEventListener("click", () => show(wish && wish.status === "waiting" ? "done" : "questions"));

  /* ---------- the chat ---------- */
  const thread = $("[data-thread]"), blocked = $("[data-blocked]"), msg = $("#msg");
  function addMessage(m) {
    if (thread.querySelector(`[data-id="${m.id}"]`)) return;
    const b = document.createElement("div");
    b.className = `msg ${m.sender === me.id ? "me" : "them"}`;
    if (m.hidden) b.classList.add("hidden-msg");
    b.textContent = m.body;
    b.dataset.id = m.id;
    thread.append(b);
    thread.scrollTop = thread.scrollHeight;
  }
  async function openChat() {
    if (!match) return;
    $("[data-c-name]").textContent = partner?.handle || "your match";
    $("[data-r-name]").textContent = partner?.handle || "them";
    $("[data-c-sub]").textContent = `Matched at 11:11 ${ampm(match.reveal_at)} · anonymous`;
    const sys = Object.assign(document.createElement("div"), { className: "msg sys", textContent: "You both said hi. The chat is open." });
    const theirWish = iAmA() ? match.b_wish : match.a_wish;
    const ice = document.createElement("div");
    ice.className = "msg delulu";
    ice.innerHTML = '<svg viewBox="0 0 40 36" aria-hidden="true"><use href="#heart"/></svg>';
    ice.append(Object.assign(document.createElement("span"), {
      textContent: theirWish ? `Icebreaker: their wish is "${theirWish.replace(/[.!?]$/, "")}". Ask them what's stopping them.` : "Icebreaker: ask them about their 11:11 wish.",
    }));
    thread.replaceChildren(sys, ice);
    const { data } = await sb.from("messages").select("*").eq("match_id", match.id).order("created_at").limit(500);
    (data || []).forEach(addMessage);
    watchMatch();
    if (!chatSub) {
      chatSub = sb.channel(`chat-${match.id}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `match_id=eq.${match.id}` }, (p) => addMessage(p.new))
        .subscribe();
    }
  }
  $("[data-composer]").addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = msg.value.trim();
    if (!text || !match) return;
    msg.value = "";
    const { data, error } = await sb.from("messages").insert({ match_id: match.id, body: text }).select().single();
    if (error) { msg.value = text; blocked.textContent = friendly(error); blocked.hidden = false; return; }
    blocked.textContent = "Numbers, handles and links are hidden to keep you both safe.";
    blocked.hidden = !data.hidden;
    addMessage(data);
  });

  /* report */
  const sheet = $("[data-report-sheet]");
  $("[data-report]").addEventListener("click", () => sheet.showModal());
  $("[data-r-no]").addEventListener("click", () => sheet.close());
  $("[data-r-yes]").addEventListener("click", async () => {
    sheet.close();
    try { await SB.rpc("report_match", { p_match: match.id }); await endMatch("Reported. You won't see them again."); }
    catch (err) { blocked.textContent = friendly(err); blocked.hidden = false; }
  });

  /* ---------- go ---------- */
  if (!SB.ready) {
    $("[data-loading-msg]").textContent = "We're getting things ready. Please try again in a little while.";
  } else {
    route().catch((err) => { $("[data-loading-msg]").textContent = friendly(err); });
  }
}
