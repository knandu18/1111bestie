/* Landing page. Shared pieces live in common.js (window.Eleven). */
{
  const { $, $$, el, reduced, draw, IST, HALF, nextEleven, pad, fmt, deck } = window.Eleven;

  $$("[data-seg]").forEach((n) => draw(n));

  /* ---------- drawings settle in when they come into view ---------- */
  const artIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("go"); artIO.unobserve(e.target); }
  }), { threshold: 0.25 });
  $$(".art:not(.go)").forEach((a) => artIO.observe(a));

  /* ---------- phone dock: out of the way where it would cover things ---------- */
  const dock = $("[data-dock]");
  const covering = new Set();
  const dockIO = new IntersectionObserver((es) => {
    es.forEach((e) => (e.isIntersecting ? covering.add(e.target) : covering.delete(e.target)));
    dock?.classList.toggle("hide", covering.size > 0);
  }, { threshold: 0.1 });
  ["[data-quiz]", "#wish"].forEach((s) => { const n = $(s); if (n) dockIO.observe(n); });

  /* ---------- countdowns to the next 11:11 ---------- */
  const small = $$("[data-countdown]");
  const big = $("[data-bigsvg]"), bigBox = $("[data-big]"), sub = $("[data-final-sub]");
  let lastBig = "";
  function tick() {
    const now = Date.now(), n = nextEleven(now);
    const isNow = now - (n.t - HALF) < 60e3;
    const when = n.pm ? "PM" : "AM";
    const txt = isNow ? "now" : fmt(n.t - now);
    small.forEach((s) => (s.textContent = txt));
    const bigTxt = isNow ? "11:11:00" : txt;
    if (big && bigTxt !== lastBig) { draw(big, bigTxt); lastBig = bigTxt; }
    if (bigBox) bigBox.setAttribute("aria-label", isNow ? "It's 11:11 now" : `${txt} until 11:11 ${when}`);
    if (sub) sub.textContent = isNow ? "It's 11:11 right now. Make a wish." : `That's 11:11 ${when}, India time.`;
  }
  tick();
  setInterval(tick, 1000);

  /* ---------- the heart's journey: now to the next 11:11 ----------
     The tower clock starts at the current India time and fast-forwards
     while the heart travels the dotted line from one phone to the other,
     landing as the clock reads 11:11. */
  const trail = $("[data-trail]"), traveler = $("[data-traveler]"), tower = $("[data-tower]"), heroArt = $(".hero-art");
  if (trail && traveler && tower && heroArt) {
    const L = trail.getTotalLength();
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
    let shown = "", start = 11 * 60 + 11, span = 720;
    const setTrip = () => {
      const ist = new Date(Date.now() + IST);
      start = ist.getUTCHours() * 60 + ist.getUTCMinutes();
      span = (((11 * 60 + 11) - start) % 720 + 720) % 720 || 720; // minutes to the next 11:11
    };
    const frame = (f) => {
      const p = trail.getPointAtLength(f * L);
      traveler.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
      const total = start + Math.round(f * span);
      const h = Math.floor(total / 60) % 12 || 12;
      const t = `${h < 10 ? " " + h : h}:${pad(total % 60)}`;
      if (t !== shown) { draw(tower, t); shown = t; }
    };
    let playing = false;
    const play = () => {
      if (playing) return;
      playing = true;
      traveler.classList.remove("arrived");
      setTrip();
      frame(0);
      const t0 = performance.now() + 600, D = 5600;
      const step = (now) => {
        const t = Math.min(1, Math.max(0, (now - t0) / D));
        frame(ease(t));
        if (t < 1) return requestAnimationFrame(step);
        traveler.classList.add("arrived");
        playing = false;
      };
      requestAnimationFrame(step);
    };
    setTrip();
    if (reduced) {
      frame(1);
    } else {
      frame(0);
      heroArt.classList.add("replay");
      heroArt.addEventListener("click", play);
      const heroSeen = new IntersectionObserver((es) => {
        if (es[0].isIntersecting) { play(); heroSeen.disconnect(); }
      }, { threshold: 0.5 });
      heroSeen.observe(heroArt);
    }
  }

  /* ---------- the 11 questions, try-it demo ---------- */
  const quiz = $("[data-quiz]");
  if (quiz) {
    deck(quiz, {
      items: $$("[data-qlist] li"),
      onDone(answers, body, api) {
        const pm = answers[10] !== 0;
        const done = el("div", "q-done");
        done.innerHTML = '<svg viewBox="0 0 40 36" aria-hidden="true"><use href="#heart"/></svg>';
        const p = el("p");
        p.append("At ", el("b", "", `11:11 ${pm ? "PM" : "AM"}`), ", you are matched.");
        const real = el("a", "btn btn-ink", "Make my wish for real");
        real.href = "wish.html";
        const again = el("button", "btn btn-line", "Start over");
        again.type = "button";
        again.addEventListener("click", () => api.reset());
        done.append(el("h3", "q-q", "Your wish is locked."), p, real, again);
        body.append(done);
      },
    });
  }
}
