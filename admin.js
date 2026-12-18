/* Matchmaking desk: the team pairs people by hand for each 11:11. */
{
  const { $, $$, draw, nextEleven, QUESTIONS } = window.Eleven;
  const SB = window.SB;
  const sb = SB.client;

  $$("[data-seg]").forEach((n) => draw(n));

  const views = (name) => $$("[data-view]").forEach((v) => (v.hidden = v.dataset.view !== name));
  const errOut = (sel, msg) => { const e = $(sel); e.textContent = msg || ""; e.hidden = !msg; };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const logout = $("[data-logout]");

  /* ---------- the two upcoming 11:11s ---------- */
  const n1 = nextEleven(Date.now());
  const n2 = nextEleven(n1.t + 60e3);
  const slots = [n1, n2].map((n) => ({ iso: new Date(n.t).toISOString(), label: `${new Date(n.t).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}, 11:11 ${n.pm ? "PM" : "AM"}` }));
  let slot = 0;
  $$("[data-slot]").forEach((b) => {
    const i = Number(b.dataset.slot);
    b.textContent = slots[i].label;
    b.addEventListener("click", () => { slot = i; clearPair(); load(); });
  });
  $("[data-refresh]").addEventListener("click", () => load());

  /* ---------- people ---------- */
  let people = [];
  let A = null, B = null;
  const ans = (p, q) => {
    const v = p.answers?.[q], Q = QUESTIONS[q];
    if (v == null) return "";
    return Q.s ? `${v}/11 (${v < 6 ? Q.s[0] : v > 6 ? Q.s[1] : "middle"})` : Q.o[v];
  };
  function score(a, b) {
    if (!a || !b) return 0;
    let s = 0;
    if (a.city.toLowerCase() === b.city.toLowerCase()) s += 5;
    if (a.answers[1] === b.answers[1]) s += 3;             // language
    if (a.answers[2] === b.answers[2]) s += 3;             // dream
    if (a.answers[0] === b.answers[0]) s += 2;             // here for
    if (a.answers[6] === b.answers[6]) s += 1;             // humour
    if (a.answers[7] === b.answers[7]) s += 1;             // talk for hours
    if (Math.abs(a.answers[4] - b.answers[4]) <= 2) s += 1; // sunday
    if (Math.abs(a.answers[5] - b.answers[5]) <= 2) s += 1; // head or heart
    if (a.answers[9] === b.answers[9]) s += 1;             // same ick
    return s;
  }
  function autoReasons(a, b) {
    const r = [];
    if (a.answers[2] === b.answers[2]) r.push(`Same dream: ${ans(a, 2)}`);
    if (a.city.toLowerCase() === b.city.toLowerCase()) r.push(`Both in ${a.city}`);
    if (a.answers[1] === b.answers[1]) r.push(`You both talk in ${ans(a, 1)}`);
    if (a.answers[6] === b.answers[6]) r.push(`${ans(a, 6)} humour, both of you`);
    if (a.answers[7] === b.answers[7]) r.push(`You could both talk about ${ans(a, 7)} for hours`);
    if (a.answers[0] === b.answers[0]) r.push(`You're both here for: ${ans(a, 0).toLowerCase()}`);
    return r.slice(0, 3);
  }
  function card(p, extra) {
    const li = el("li", "person");
    const head = el("div", "p-head");
    head.append(el("b", "", p.handle), el("span", "p-meta", `${p.gender === "woman" ? "Woman" : "Man"} · ${p.city}`));
    if (extra != null) head.append(el("span", "p-score", `fit ${extra}`));
    const dl = el("dl", "p-answers");
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].forEach((q) => {
      const row = el("div");
      row.append(el("dt", "", QUESTIONS[q].q), el("dd", "", ans(p, q)));
      dl.append(row);
    });
    li.append(head, dl);
    return li;
  }
  function render() {
    const list = $("[data-people]");
    $("[data-count]").textContent = `(${people.length})`;
    const others = people.filter((p) => p !== A && p !== B);
    const sorted = A ? [...others].sort((x, y) => score(A, y) - score(A, x)) : others;
    list.replaceChildren(...sorted.map((p) => {
      const li = card(p, A ? score(A, p) : null);
      const pick = el("button", "btn btn-line", A ? `Pair with ${A.handle}` : "Pick");
      pick.type = "button";
      pick.addEventListener("click", () => (A ? setB(p) : setA(p)));
      li.append(pick);
      return li;
    }));
    if (!people.length) list.append(el("li", "hint", "Nobody is waiting for this 11:11 yet."));
    $("[data-hint]").textContent = A ? `Who should ${A.handle} meet? Best fits first.` : "Pick someone, then pick who they should meet. Best fits rise to the top, same city first.";
    renderPair();
  }
  function setA(p) { A = p; B = null; render(); }
  function setB(p) {
    B = p;
    $("[data-reasons]").value = autoReasons(A, B).join("\n");
    $("[data-a-wish]").value = ans(A, 2);
    $("[data-b-wish]").value = ans(B, 2);
    render();
    $("[data-pair]").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function clearPair() { A = B = null; errOut("[data-pair-err]"); render(); }
  function renderPair() {
    const box = $("[data-pair]");
    box.hidden = !A;
    const cards = $("[data-pair-cards]");
    cards.replaceChildren();
    if (A) cards.append(card(A));
    if (B) cards.append(card(B, score(A, B)));
    $("[data-make]").disabled = !(A && B);
  }
  $("[data-clear]").addEventListener("click", clearPair);
  $("[data-make]").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    errOut("[data-pair-err]");
    try {
      const reasons = $("[data-reasons]").value.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 5);
      await SB.rpc("create_match", {
        p_a: A.user_id, p_b: B.user_id, p_reasons: reasons,
        p_a_wish: $("[data-a-wish]").value.trim(), p_b_wish: $("[data-b-wish]").value.trim(),
      });
      clearPair();
      await load();
    } catch (err) {
      errOut("[data-pair-err]", err.message);
    } finally { btn.disabled = false; }
  });

  /* ---------- load everything for the chosen 11:11 ---------- */
  async function handles(ids) {
    if (!ids.length) return {};
    const { data } = await sb.from("profiles").select("id, handle, city").in("id", [...new Set(ids)]);
    return Object.fromEntries((data || []).map((p) => [p.id, p]));
  }
  async function load() {
    const s = slots[slot];
    $$("[data-slot]").forEach((b) => b.classList.toggle("on", Number(b.dataset.slot) === slot));
    $("[data-slot-line]").textContent = `Matches you make now are revealed at ${s.label}, India time.`;
    people = (await SB.rpc("admin_waiting", { p_slot: s.iso })) || [];
    if (A) A = people.find((p) => p.user_id === A.user_id) || null;
    if (B) B = people.find((p) => p.user_id === B.user_id) || null;
    render();

    // this 11:11's matches, plus any revealed in the last 12 hours (so early reveals stay visible)
    const since = new Date(Date.now() - 12 * 3600e3).toISOString(), now = new Date().toISOString();
    const { data: made } = await sb.from("matches").select("*")
      .or(`reveal_at.eq.${s.iso},and(reveal_at.gte.${since},reveal_at.lte.${now})`)
      .order("created_at", { ascending: false });
    const hs = await handles((made || []).flatMap((m) => [m.a, m.b]));
    $("[data-made]").replaceChildren(...(made || []).map((m) => {
      const li = el("li", "made-row");
      li.append(el("span", "", `${hs[m.a]?.handle || "?"} + ${hs[m.b]?.handle || "?"}`), el("span", "p-meta", m.reasons.join(" · ")));
      if (new Date(m.reveal_at) > new Date()) {
        const reveal = el("button", "btn btn-line", "Reveal now");
        reveal.type = "button";
        reveal.title = "Show this match to both people right away instead of at 11:11";
        reveal.addEventListener("click", async () => {
          if (!confirm(`Show this match to ${hs[m.a]?.handle} and ${hs[m.b]?.handle} right now?`)) return;
          try { await SB.rpc("admin_reveal_now", { p_match: m.id }); load(); } catch (err) { alert(err.message); }
        });
        const undo = el("button", "btn btn-line", "Undo");
        undo.type = "button";
        undo.addEventListener("click", async () => { try { await SB.rpc("undo_match", { p_match: m.id }); load(); } catch (err) { alert(err.message); } });
        li.append(reveal, undo);
      } else {
        li.append(el("span", "p-score", m.status));
      }
      return li;
    }));
    if (!made?.length) $("[data-made]").append(el("li", "hint", "No matches for this 11:11 yet."));

    const { data: reps } = await sb.from("reports").select("id, match_id, reporter, created_at").order("created_at", { ascending: false }).limit(50);
    const matchIds = (reps || []).map((r) => r.match_id);
    const { data: rm } = matchIds.length ? await sb.from("matches").select("id, a, b").in("id", matchIds) : { data: [] };
    const byId = Object.fromEntries((rm || []).map((m) => [m.id, m]));
    const rh = await handles((rm || []).flatMap((m) => [m.a, m.b]));
    $("[data-reports]").replaceChildren(...(reps || []).map((r) => {
      const m = byId[r.match_id] || {};
      const reported = m.a === r.reporter ? m.b : m.a;
      const li = el("li", "made-row");
      li.append(el("span", "", `${rh[r.reporter]?.handle || "?"} reported ${rh[reported]?.handle || "?"}`),
        el("span", "p-meta", new Date(r.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })));
      const view = el("button", "btn btn-line", "Read chat");
      view.type = "button";
      view.addEventListener("click", async () => {
        const { data: msgs } = await sb.from("messages").select("sender, body, created_at").eq("match_id", r.match_id).order("created_at");
        const box = el("ol", "chatlog");
        (msgs || []).forEach((x) => box.append(el("li", "", `${rh[x.sender]?.handle || "?"}: ${x.body}`)));
        if (!msgs?.length) box.append(el("li", "hint", "No messages."));
        view.replaceWith(box);
      });
      li.append(view);
      return li;
    }));
    if (!reps?.length) $("[data-reports]").append(el("li", "hint", "No reports. Good."));
  }

  /* ---------- sign in ---------- */
  async function enter() {
    const s = await SB.session();
    if (!s) { logout.hidden = true; return views("login"); }
    logout.hidden = false;
    const ok = await SB.rpc("is_admin");
    if (!ok) { $("[data-my-id]").textContent = s.user.id; return views("denied"); }
    views("desk");
    await load();
  }
  $("[data-login]").addEventListener("submit", async (e) => {
    e.preventDefault();
    const raw = SB.clean($("#key").value);
    if (!SB.isKey(raw)) return errOut("[data-login-err]", "That doesn't look like a key. It's 24 letters and numbers.");
    try { await SB.signIn(raw); errOut("[data-login-err]"); await enter(); }
    catch (err) { errOut("[data-login-err]", /invalid login/i.test(err.message) ? "That key didn't work." : err.message); }
  });
  logout.addEventListener("click", async () => { await SB.signOut(); enter(); });

  if (!SB.ready) $("[data-loading-msg]").textContent = "Supabase isn't connected yet (config.js is empty).";
  else enter().catch((err) => { $("[data-loading-msg]").textContent = err.message; });
}
