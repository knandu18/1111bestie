/* wish.html: secret key → basics → 11 questions → wish locked.
   PREVIEW: everything is kept in this browser (localStorage). No server yet.
   When the backend exists, the key must be generated and checked on the server. */
{
  const { $, $$, draw, nextEleven, fmt, deck } = window.Eleven;
  const STORE = "1111bestie:preview";

  $$("[data-seg]").forEach((n) => draw(n));

  /* ---------- saved state (this device only) ---------- */
  const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
  let state = load();
  const save = () => localStorage.setItem(STORE, JSON.stringify(state));

  /* ---------- the secret key: 24 letters and numbers, in groups of 4 ----------
     No look-alikes (0/O, 1/I/L), so it can be read and typed without mistakes.
     31 symbols × 24 places ≈ 119 bits. */
  const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const KEY_LEN = 24;
  function newKey() {
    const out = [];
    const buf = new Uint8Array(64);
    while (out.length < KEY_LEN) {
      crypto.getRandomValues(buf);
      for (const b of buf) {
        if (b < 248 && out.length < KEY_LEN) out.push(ALPHABET[b % 31]); // 248 = 8 × 31, keeps every symbol equally likely
      }
    }
    return group(out.join(""));
  }
  const group = (k) => k.match(/.{1,4}/g).join("-");
  const clean = (k) => k.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const looksLikeKey = (k) => k.length === KEY_LEN && [...k].every((c) => ALPHABET.includes(c));

  /* ---------- screens ---------- */
  const STEPS = { key: "Step 1 of 3 · Your key", login: "Log in", setup: "Step 2 of 3 · The basics", questions: "Step 3 of 3 · The 11 questions" };
  const stepsLine = $("[data-steps]"), logout = $("[data-logout]");
  function show(name) {
    $$("[data-screen]").forEach((s) => (s.hidden = s.dataset.screen !== name));
    stepsLine.textContent = STEPS[name] || "";
    logout.hidden = !state.key || name === "key";
    const h = $(`[data-screen="${name}"] h1`);
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    scrollTo(0, 0);
    if (name === "questions") startDeck();
    if (name === "done") startCountdown();
    if (name === "match") renderMatch();
    if (name === "passed") renderPassed();
    if (name === "chat") renderChat();
    $("main").classList.toggle("in-chat", name === "chat");
  }
  function resume() {
    if (!state.key) return show("start");
    if (!state.setup) return show("setup");
    if (!state.done) return show("questions");
    if (state.match?.status === "chat") return show("chat");
    if (state.match?.status === "new" || state.match?.status === "waiting") return show("match");
    show("done");
  }

  $$("[data-go]").forEach((b) => b.addEventListener("click", () => {
    const to = b.dataset.go;
    if (to === "create") { createKey(); return; }
    show(to);
  }));
  logout.addEventListener("click", () => { localStorage.removeItem(STORE); state = {}; show("start"); });

  /* ---------- create a key ---------- */
  const keyWords = $("[data-key-words]"), keyInput = $("[data-key-input]"), copyBtn = $("[data-copy]");
  let pendingKey = "";
  function createKey() {
    pendingKey = newKey();
    keyWords.textContent = pendingKey;
    keyInput.value = pendingKey;
    copyBtn.textContent = "Copy key";
    show("key");
  }
  copyBtn.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(pendingKey); copyBtn.textContent = "Copied"; }
    catch { copyBtn.textContent = "Select and copy it above"; }
  });
  $("[data-keyform]").addEventListener("submit", (e) => {
    e.preventDefault(); // the form leaving the screen lets the password manager offer to save the key
    state = { key: pendingKey };
    save();
    show("setup");
  });

  /* ---------- log in with a key ---------- */
  const loginKey = $("#login-key"), loginErr = $("[data-login-err]");
  $("[data-loginform]").addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = clean(loginKey.value);
    const ok = looksLikeKey(raw);
    const k = ok ? group(raw) : "";
    loginErr.hidden = ok;
    loginKey.setAttribute("aria-invalid", String(!ok));
    if (!ok) { loginKey.focus(); return; }
    if (state.key !== k) { state = { key: k }; save(); } // preview: a key from another device starts fresh
    resume();
  });

  /* ---------- the basics ---------- */
  const adult = $("#adult"), city = $("#city"), cityOther = $("#city-other");
  city.addEventListener("change", () => { cityOther.hidden = city.value !== "other"; if (!cityOther.hidden) cityOther.focus(); });
  $("[data-setupform]").addEventListener("submit", (e) => {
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
    state.setup = { adult: true, gender: g, city: c };
    state.answers = state.answers || [];
    save();
    show("questions");
  });
  if (state.setup) {
    adult.checked = state.setup.adult === true || state.setup.age >= 18;
    const r = $(`input[name="gender"][value="${state.setup.gender}"]`);
    if (r) r.checked = true;
    const known = [...city.options].some((o) => o.value === state.setup.city);
    city.value = known ? state.setup.city : "other";
    if (!known) { cityOther.hidden = false; cityOther.value = state.setup.city; }
  }

  /* ---------- the 11 questions ---------- */
  let theDeck = null;
  function startDeck() {
    if (theDeck) { theDeck.render(); return; }
    state.answers = state.answers || [];
    theDeck = deck($("[data-quiz]"), {
      answers: state.answers,
      onChange(a) { state.answers = a; save(); },
      onDone() { state.done = true; save(); show("done"); },
    });
  }

  /* ---------- wish locked: countdown to their 11:11 ---------- */
  const doneWhen = $("[data-done-when]"), doneCount = $("[data-done-count]"), donePanel = $("[data-done-panel]");
  let timer = 0;
  function startCountdown() {
    const want = state.answers?.[10] === 0 ? "AM" : "PM";
    doneWhen.textContent = `11:11 ${want}`;
    clearInterval(timer);
    const tick = () => {
      const n = nextEleven(Date.now(), want);
      const txt = fmt(n.t - Date.now());
      draw(doneCount, txt);
      donePanel.setAttribute("aria-label", `${txt} until 11:11 ${want}, India time`);
    };
    tick();
    timer = setInterval(tick, 1000);
  }
  $("[data-redo]").addEventListener("click", () => {
    state.done = false;
    state.answers = [];
    delete state.match;
    save();
    theDeck = null;
    show("questions");
  });

  /* ---------- preview: skip to 11:11 ----------
     Runs the countdown down to zero, then the match arrives. */
  $("[data-skip]").addEventListener("click", () => {
    clearInterval(timer);
    const n = nextEleven(Date.now(), want());
    let left = Math.max(0, Math.floor((n.t - Date.now()) / 1000));
    const steps = 40, drop = Math.ceil(left / steps);
    let i = 0;
    const run = setInterval(() => {
      left = Math.max(0, left - drop);
      draw(doneCount, fmt(left * 1000));
      if (++i >= steps || left === 0) {
        clearInterval(run);
        draw(doneCount, "00:00:00");
        setTimeout(() => { state.match = { status: "new", at: want(), thread: [] }; save(); show("match"); }, 450);
      }
    }, 30);
  });
  const want = () => (state.answers?.[10] === 0 ? "AM" : "PM");
  const other = (w) => (w === "AM" ? "PM" : "AM");

  /* ---------- the match (sample person, reasons from the user's own answers) ---------- */
  const Qs = window.Eleven.QUESTIONS;
  const WISHES = [
    "Opening a tiny café in Goa one day.",
    "A solo trip to Ladakh before I turn 25.",
    "Quitting my 9–5 to make videos full time.",
    "Starting a band, even a bad one.",
    "Learning to dance without overthinking it.",
  ];
  const NAME = "sunflower_seeker";
  const ans = (q) => Qs[q].o?.[state.answers?.[q]];
  const lc = (t) => t.charAt(0).toLowerCase() + t.slice(1); // "A solo trip to Ladakh" → "a solo trip to Ladakh"
  function reasons() {
    const out = [];
    if (ans(2)) out.push(`Same dream: ${lc(ans(2))}`);
    if (ans(1)) out.push(`You both talk in ${ans(1)}`);
    if (ans(6)) out.push(`${ans(6)} humour, both of you`);
    if (ans(7)) out.push(`You could both talk about ${ans(7)} for hours`);
    out.push(`Both of you picked 11:11 ${want()}`);
    return out.slice(0, 3);
  }
  function renderMatch() {
    const m = state.match;
    $("[data-m-meta]").textContent = `${state.setup?.city || "India"} · ${ans(1) || "Hinglish"}`;
    $("[data-m-wish]").textContent = `"${WISHES[state.answers?.[2] ?? 1] || WISHES[1]}"`;
    const why = $("[data-m-why]");
    why.replaceChildren(...reasons().map((r) => { const li = document.createElement("li"); li.textContent = r; return li; }));
    $("[data-m-actions]").hidden = m.status === "waiting";
    $("[data-m-wait]").hidden = m.status !== "waiting";
    $("[data-m-fade]").textContent = m.status === "waiting" ? "" : `If nobody says hi, this match fades at 11:11 ${other(m.at)}.`;
    if (m.status === "waiting") theyReply();
  }
  function theyReply() {
    setTimeout(() => {
      if (state.match?.status !== "waiting") return;
      state.match.status = "chat";
      state.match.thread = [
        { from: "sys", text: "You both said hi. The chat is open." },
        { from: "delulu", text: `Icebreaker: you both wished for ${ans(2) ? lc(ans(2)) : "the same thing"}. Ask them what's stopping them.` },
        { from: "them", text: "hiii okay this is actually so cute" },
      ];
      save();
      show("chat");
    }, 2400);
  }
  $("[data-hi]").addEventListener("click", () => { state.match.status = "waiting"; save(); renderMatch(); });
  $("[data-pass]").addEventListener("click", () => { state.match.status = "passed"; save(); show("passed"); });
  function renderPassed() {
    $("[data-screen=passed] h1").textContent = "No worries. They'll never know.";
    $("[data-p-when]").textContent = `11:11 ${state.match?.at || want()} tomorrow`;
  }
  $("[data-p-back]").addEventListener("click", () => { delete state.match; save(); show("done"); });

  /* ---------- the chat ---------- */
  const thread = $("[data-thread]"), blocked = $("[data-blocked]"), msg = $("#msg");
  const REPLIES = [
    "wait you want that too?? tell me everything",
    "okay honestly same. nobody gets it when I say it out loud",
    "we should make a plan. a real one. delulu but real",
    "okay you're officially my 11:11 bestie",
  ];
  // phone numbers, @handles, links and "insta"/"whatsapp" asks get hidden
  const UNSAFE = /(\+?\d[\d\s-]{7,}\d)|(@[a-z0-9_.]{2,})|(https?:\/\/|www\.|\.(com|in|me|io)\b)|\b(insta|instagram|whatsapp|snap|telegram)\b/i;
  function bubble(m) {
    const b = document.createElement("div");
    b.className = `msg ${m.from}`;
    if (m.from === "delulu") {
      b.innerHTML = '<svg viewBox="0 0 40 36" aria-hidden="true"><use href="#heart"/></svg>';
      const t = document.createElement("span");
      t.textContent = m.text;
      b.append(t);
    } else {
      b.textContent = m.text;
    }
    if (m.hidden) b.classList.add("hidden-msg");
    return b;
  }
  function renderChat() {
    $("[data-c-sub]").textContent = `Matched at 11:11 ${state.match?.at || want()} · anonymous`;
    thread.replaceChildren(...(state.match?.thread || []).map(bubble));
    thread.scrollTop = thread.scrollHeight;
  }
  let replyN = 0;
  $("[data-composer]").addEventListener("submit", (e) => {
    e.preventDefault();
    const text = msg.value.trim();
    if (!text) return;
    const unsafe = UNSAFE.test(text);
    blocked.hidden = !unsafe;
    const m = unsafe ? { from: "me", text: "Message hidden: it had a number, handle or link.", hidden: true } : { from: "me", text };
    state.match.thread.push(m);
    save();
    thread.append(bubble(m));
    msg.value = "";
    thread.scrollTop = thread.scrollHeight;
    if (unsafe) return;
    const typing = document.createElement("div");
    typing.className = "msg them typing";
    typing.innerHTML = '<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>';
    setTimeout(() => { thread.append(typing); thread.scrollTop = thread.scrollHeight; }, 500);
    setTimeout(() => {
      typing.remove();
      const r = { from: "them", text: REPLIES[replyN++ % REPLIES.length] };
      state.match.thread.push(r);
      save();
      thread.append(bubble(r));
      thread.scrollTop = thread.scrollHeight;
    }, 1900);
  });

  /* report */
  const sheet = $("[data-report-sheet]");
  $("[data-report]").addEventListener("click", () => sheet.showModal());
  $("[data-r-no]").addEventListener("click", () => sheet.close());
  $("[data-r-yes]").addEventListener("click", () => {
    sheet.close();
    state.match.status = "passed";
    save();
    show("passed");
    $("[data-screen=passed] h1").textContent = "Reported. You won't see them again.";
  });

  resume();
}
