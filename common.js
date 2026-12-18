/* Shared by index.html and wish.html:
   LED digits, 11:11 time maths (India time), and the 11-question deck. */
window.Eleven = (() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* ---------- seven-segment digits ---------- */
  const MAP = { 0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcdfg", "-": "g", " ": "" };
  function seg(str, h) {
    const W = h * 0.56, t = h * 0.13, g = t * 0.2, gap = h * 0.16, cw = h * 0.22;
    const P = (pts) => `<polygon points="${pts.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ")}"`;
    const hs = (x, y, l) => [[x, y], [x + t / 2, y - t / 2], [x + l - t / 2, y - t / 2], [x + l, y], [x + l - t / 2, y + t / 2], [x + t / 2, y + t / 2]];
    const vs = (x, y, l) => [[x, y], [x + t / 2, y + t / 2], [x + t / 2, y + l - t / 2], [x, y + l], [x - t / 2, y + l - t / 2], [x - t / 2, y + t / 2]];
    let x = 0, out = "";
    for (const ch of str) {
      if (ch === ":") {
        const cx = x + cw / 2 - t / 2;
        for (const yy of [h * 0.28, h * 0.62]) {
          out += `<rect class="s-on s-col" x="${cx.toFixed(1)}" y="${yy.toFixed(1)}" width="${t.toFixed(1)}" height="${t.toFixed(1)}" rx="${(t / 4).toFixed(1)}"/>`;
        }
        x += cw + gap;
        continue;
      }
      const x0 = x + t / 2, x1 = x + W - t / 2, y0 = t / 2, ym = h / 2, y1 = h - t / 2;
      const S = {
        a: hs(x0 + g, y0, x1 - x0 - 2 * g), d: hs(x0 + g, y1, x1 - x0 - 2 * g), g: hs(x0 + g, ym, x1 - x0 - 2 * g),
        b: vs(x1, y0 + g, ym - y0 - 2 * g), c: vs(x1, ym + g, y1 - ym - 2 * g),
        f: vs(x0, y0 + g, ym - y0 - 2 * g), e: vs(x0, ym + g, y1 - ym - 2 * g),
      };
      const lit = MAP[ch] ?? "";
      for (const k of "abcdefg") out += `${P(S[k])} class="${lit.includes(k) ? "s-on" : "s-off"}"/>`;
      x += W + gap;
    }
    const w = x - gap, slant = h * 0.12;
    return { svg: `<g transform="translate(${slant.toFixed(1)} 0) skewX(-7)">${out}</g>`, w: w + slant, h };
  }
  function draw(node, str) {
    const h = Number(node.dataset.h) || 28;
    const r = seg(str ?? node.dataset.seg, h);
    node.innerHTML = r.svg;
    if (node.tagName.toLowerCase() === "svg") node.setAttribute("viewBox", `-2 -2 ${(r.w + 4).toFixed(1)} ${h + 4}`);
  }

  /* ---------- 11:11, India time (UTC+5:30) ---------- */
  const IST = 5.5 * 3600e3, HALF = 12 * 3600e3;
  function nextEleven(now = Date.now(), want) { // want: "AM", "PM" or undefined (either)
    const d = new Date(now + IST);
    const y = d.getUTCFullYear(), m = d.getUTCMonth(), day = d.getUTCDate();
    for (const [dd, hr] of [[day, 11], [day, 23], [day + 1, 11], [day + 1, 23]]) {
      const pm = hr === 23;
      if (want && (want === "PM") !== pm) continue;
      const t = Date.UTC(y, m, dd, hr, 11) - IST;
      if (t > now) return { t, pm };
    }
  }
  const pad = (n) => String(n).padStart(2, "0");
  const fmt = (ms) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
  };

  /* ---------- the 11 questions ---------- */
  const QUESTIONS = [
    { q: "What are you here for?", o: ["A new bestie", "Someone to vent to", "A buddy for my dream", "Just curious"] },
    { q: "Which language are you most yourself in?", o: ["Hinglish", "English", "Hindi", "Tamil", "Telugu", "Marathi", "Bengali", "Kannada"], two: true },
    { q: "What's your delulu dream?", o: ["A café in Goa", "A solo trip to Ladakh", "Quit my 9–5, go creator", "Start a band", "Finally learn to dance"], r: "Love that. Noted." },
    { q: "How close are you to it?", o: ["Just a thought", "Making plans", "Already doing it"] },
    { q: "Your perfect Sunday?", s: ["Blanket burrito", "Out all day"] },
    { q: "Big decisions: head or heart?", s: ["Head", "Heart"] },
    { q: "Your humour, in one pick.", o: ["Memes", "Sarcasm", "Dark", "Wholesome", "Dry puns"], two: true, r: "Same, honestly." },
    { q: "What could you talk about for three hours?", o: ["K-dramas", "Cricket", "Startups", "Astrology", "Music", "Food"], two: true },
    { q: "We'll be besties if…", o: ["You send me reels at 2am", "You're up for random plans", "You actually reply", "You hype my delulu"] },
    { q: "Your instant ick?", o: ["Flirting too fast", "Dry replies", "Asking for my Insta", "Trauma-dumping on day one"] },
    { q: "When should your match arrive?", o: ["11:11 AM", "11:11 PM"], two: true },
  ];

  /* One card per question. The LED clock is the progress: 11:01 → 11:11.
     root holds [data-quiz-body], [data-quiz-clock], [data-back], [data-quiz-count]. */
  function deck(root, { items = [], answers = [], onChange, onDone } = {}) {
    const body = $("[data-quiz-body]", root), clock = $("[data-quiz-clock]", root);
    const back = $("[data-back]", root), count = $("[data-quiz-count]", root);
    let step = Math.min(answers.length, QUESTIONS.length), busy = false;

    function chrome() {
      draw(clock, `11:${pad(Math.min(step + 1, 11))}`);
      back.hidden = step === 0 || step >= QUESTIONS.length;
      count.textContent = step < QUESTIONS.length ? `Question ${step + 1} of 11` : "All 11 answered";
      items.forEach((li, i) => { li.classList.toggle("done", i < step); li.classList.toggle("now", i === step); });
    }
    function enter() {
      body.classList.remove("enter");
      void body.offsetWidth;
      body.classList.add("enter");
    }
    function render() {
      chrome();
      body.replaceChildren();
      if (step >= QUESTIONS.length) { onDone?.(answers, body, api); enter(); return; }
      const q = QUESTIONS[step], prev = QUESTIONS[step - 1];
      if (prev?.r && answers[step - 1] != null) body.append(el("p", "q-react", `delulu: ${prev.r}`));
      body.append(el("h3", "q-q", q.q));
      if (q.s) {
        const box = el("div", "q-range");
        const ends = el("div", "q-ends");
        ends.append(el("span", "", q.s[0]), el("span", "", q.s[1]));
        const input = el("input");
        Object.assign(input, { type: "range", min: 1, max: 11, value: answers[step] ?? 6, id: `q${step + 1}-range` });
        input.setAttribute("aria-label", `${q.s[0]} to ${q.s[1]}`);
        const next = el("button", "btn btn-ink", "Next");
        next.type = "button";
        next.addEventListener("click", () => pick(Number(input.value)));
        box.append(ends, input, next);
        body.append(box);
      } else {
        const list = el("div", q.two ? "q-opts two" : "q-opts");
        q.o.forEach((o, i) => {
          const b = el("button", "opt", o);
          b.type = "button";
          if (answers[step] === i) b.classList.add("on");
          b.addEventListener("click", () => { b.classList.add("on"); pick(i); });
          list.append(b);
        });
        body.append(list);
      }
      enter();
    }
    function pick(v) {
      if (busy) return;
      busy = true;
      answers[step] = v;
      onChange?.(answers);
      setTimeout(() => { step++; busy = false; render(); }, reduced ? 0 : 280);
    }
    const api = {
      reset() { answers.length = 0; step = 0; onChange?.(answers); render(); },
      render,
    };
    back.onclick = () => { if (step > 0 && !busy) { step--; render(); } };
    render();
    return api;
  }

  return { $, $$, el, reduced, draw, IST, HALF, nextEleven, pad, fmt, QUESTIONS, deck };
})();
