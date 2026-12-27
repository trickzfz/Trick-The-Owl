// What to cook today, the shopping list, and what is at home. It all stays on this phone.
const kitchen = (() => {
  const DAY = 864e5, el = id => document.getElementById(id);
  const K = { list: [], have: {}, log: [], buy: {}, day: null, meals: 2, people: 2, no: [] };
  let open = "", quick = false, ranOut = null, chosen = "", book = false, kind = "All", tab = "home", done = new Set(), awake = null, tell = () => { };
  const make = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.filter(k => k != null && k !== false)); return n; };
  const press = (cls, text, fn, label) => { const b = make("button", cls, text); b.type = "button"; if (label) b.setAttribute("aria-label", label); b.onclick = fn; return b; };
  const save = () => store.flag("kitchen", K).catch(() => { });
  const big = s => s.charAt(0).toUpperCase() + s.slice(1);
  const and = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
  const day = (at = Date.now()) => { const d = new Date(at); return Math.floor((d - d.getTimezoneOffset() * 60000) / DAY); };
  const nudge = (a, b) => { let h = b * 7919 + 17; for (const c of a) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 1000 / 1000; };

  // ---- words
  const WORDS = [];
  for (const id in PANTRY) for (const w of [id, ...PANTRY[id][2].split("|")]) if (w) WORDS.push([w, id]);
  WORDS.sort((a, b) => b[0].length - a[0].length);
  // "2 ekor ayam" and "chicken 1kg" are both ayam. "cat food fish" is not fish.
  function known(text) {
    const t = text.toLowerCase().replace(/\b4 sekawan/, "empat sekawan").replace(/[\d.,/½]+\s*(kg|g|gram|ml|l|liter|ekor|biji|papan|kotak|paket|pack|packs|tin|botol|ikat|keping|x)?\b/g, " ").replace(/\b(ekor|biji|papan|kotak|paket|botol|ikat)\b/g, " ").replace(/\s+/g, " ").trim();
    for (const [w, id] of WORDS) if (t === w || t.startsWith(w + " ") && (w === id || w.length > 3) || /^[a-z ]+$/.test(w) && t.endsWith(" " + w) && !/food|makanan|sauce|sos|kiub|cube|oil|sabun|soap/.test(t)) return id;
    return t || text.toLowerCase().trim();
  }
  const NEVER = /^(kiub|perencah|peanut butter|roti canai)/;
  const idOf = text => NEVER.test(text.trim().toLowerCase()) ? text.trim().toLowerCase() : known(text);
  const group = id => (PANTRY[id] || [6])[0];

  // ---- the dishes
  const parts = new Map(DISHES.map(d => [d.id, d.i.split("|").map(x => {
    const m = /^([?!]?)(.+?) ([\d.]+)(?: (\w+))?$/.exec(x); return { opt: m[1] === "?", must: m[1] === "!", id: m[2], n: +m[3], u: m[4] || "" };
  })]));
  const dish = id => DISHES.find(d => d.id === id);
  const at = id => BASICS.includes(id) || !!K.have[id];
  // have, swap (something at home does the job), skip (fine without) or miss
  const state = p => at(p.id) ? { s: "have" } : !p.must && (SWAPS[p.id] || []).find(x => K.have[x]) ? { s: "swap", by: SWAPS[p.id].find(x => K.have[x]) } : p.opt ? { s: "opt" } : !p.must && SKIP[p.id] ? { s: "skip", by: SKIP[p.id] } : { s: "miss" };
  const missing = d => parts.get(d.id).filter(p => state(p).s === "miss").map(p => p.id);
  const age = id => K.have[id] ? day() - day(K.have[id].at) : 0;
  const fresh = id => { const h = K.have[id], keep = (PANTRY[id] || [])[1]; return !h || h.ice || !keep ? "" : age(id) > keep ? "old" : age(id) >= Math.max(1, keep - 1) ? "soon" : ""; };
  function score(d, target) {
    const ps = parts.get(d.id), last = K.log.filter(l => l.r === d.id).map(l => l.key).pop(), prev = K.log[K.log.length - 1];
    let n = 0; const need = ps.filter(p => !p.opt);
    for (const p of need) n += { have: 6, swap: 2, skip: 1, miss: -10 }[state(p).s];
    n = n * 6 / need.length;
    if (at(ps[0].id)) n += 20;                                   // the chicken is there
    if (ps.some(p => fresh(p.id) === "soon")) n += 30;           // and it wants to be used
    if (last != null) n -= target - last < 4 ? 200 : Math.max(0, 95 - 2 * (target - last));
    if (prev && target - prev.key < 3) { const o = dish(prev.r); if (o && o.k === d.k) n -= 22; if (o && parts.get(o.id)[0].id === ps[0].id) n -= 12; }
    if (K.meals === 2 && !d.keep) n -= 35;
    if (d.k === "snek") n -= 40;
    if (!Object.keys(K.have).length) n -= need.length * 1.5 + d.m / 20;
    return n + 16 * nudge(d.id, target);
  }
  const today = () => K.log.find(l => l.key === day() && !l.more);
  const target = () => { const h = new Date().getHours(); return day() + (h >= 21 || today() && h >= 18 ? 1 : 0); };
  function choose() {
    const t = target();
    if (!K.day || K.day.key !== t) { K.day = { key: t, id: "", skip: [] }; }
    const ok = d => d && !d.side && !K.no.includes(d.id) && (!quick || d.m <= 25);
    let now = dish(K.day.id);
    if (ok(now) && !K.day.skip.includes(now.id)) return now;
    const pool = DISHES.filter(ok); if (!pool.length) return DISHES[0];
    let left = pool.filter(d => !K.day.skip.includes(d.id));
    if (!left.length) { K.day.skip = []; left = pool; }
    now = left.map(d => [score(d, t), d]).sort((a, b) => b[0] - a[0])[0][1];
    K.day.id = now.id; save(); return now;
  }

  // ---- the shopping list
  function want(text, quiet) {
    const name = text.trim().replace(/\s+/g, " ").slice(0, 60); if (!name) return;
    const id = idOf(name), old = K.list.find(i => i.id === id);
    if (old && !old.done) { if (!quiet) old.name = name; return; }
    if (old) K.list.splice(K.list.indexOf(old), 1);
    K.list.push({ id, name, done: 0 });
  }
  function tick(i) {
    if (i.done) { i.done = 0; if (i.was) K.have[i.id] = i.was; else delete K.have[i.id]; if (i.bought) K.buy[i.id] = i.bought.n ? i.bought : undefined; if (!K.buy[i.id]) delete K.buy[i.id]; delete i.was; delete i.bought; }
    else {
      const b = K.buy[i.id] || { n: 0, first: Date.now(), last: 0, name: i.id };
      i.done = Date.now(); i.was = K.have[i.id] || null; i.bought = { ...b };
      K.have[i.id] = { name: PANTRY[i.id] ? i.id : i.name.toLowerCase(), at: Date.now() };
      // Twice on one day is one shopping trip.
      if (day(b.last) !== day()) K.buy[i.id] = { n: b.n + 1, first: b.first, last: Date.now(), name: K.have[i.id].name };
    }
    paint(); save();
  }
  const listed = id => K.list.some(i => i.id === id && !i.done);
  // Bought 3 times or more: he knows how long it lasts here.
  const low = () => Object.entries(K.buy).filter(([id, b]) => b.n >= 3 && !listed(id) && Date.now() - b.last > .9 * (b.last - b.first) / (b.n - 1)).map(([id, b]) => b.name).slice(0, 4);
  const usual = skip => Object.entries(K.buy).filter(([id, b]) => b.n >= 2 && !listed(id) && !K.have[id] && !skip.includes(b.name)).sort((a, b) => b[1].n - a[1].n).map(e => e[1].name).slice(0, 6);

  // ---- drawing
  const amount = p => {
    let n = p.n * K.people * K.meals / 4;
    if (p.u === "g" || p.u === "ml") { n = Math.max(10, Math.round(n / 10) * 10); return n >= 1000 ? +(n / 1000).toFixed(1) + (p.u === "g" ? " kg" : " l") : n + " " + p.u; }
    n = p.u ? Math.max(.5, Math.round(n * 2) / 2) : Math.max(1, Math.round(n));
    const w = Math.floor(n); return (w || "") + (n - w ? "½" : "") + (p.u ? " " + p.u + (p.u === "cup" && n > 1 ? "s" : "") : "");
  };
  const mins = m => m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + m % 60 + " min" : "");
  const fasting = () => { const t = days.today(); return !!(t && t.fast); };
  const twice = () => fasting() ? "Berbuka + sahur" : "Lunch + dinner";
  const LINES = {
    all: ["You have everything. No excuses.", "It is all there. I checked.", "Nothing to buy. Suspicious, but good."],
    one: ["One thing. You are so close.", "Only one thing. I can wait."],
    few: ["A small trip to the shop.", "Bring a bag."], blank: ["Tell me what you have at home and I get better at this."],
  };
  const line = k => LINES[k][target() % LINES[k].length];
  const toList = (ids, text) => press("go plain", text, () => { ids.forEach(i => want(i, true)); paint(); save(); });

  function suggestion() {
    const box = make("section", "dish"), was = today(), t = target(), d = was && t === day() ? dish(was.r) : choose();
    const title = make("h1", "", was && t === day() ? "Today is sorted" : t > day() ? "Masak apa esok?" : fasting() ? "Masak apa untuk berbuka?" : "Masak apa hari ini?");
    box.append(title);
    if (was && t === day()) {
      box.append(make("p", "name", d.n), make("p", "", K.meals === 2 ? "Put the second half in the fridge within 2 hours. Heat it until it steams." : "Well done. I would have eaten it."), press("go plain", "Cook something else too", () => { was.more = 1; K.day = null; paint(); save(); }));
      return box;
    }
    const miss = missing(d), ps = parts.get(d.id), hint = ps.map(p => [p, state(p)]).filter(x => x[1].s === "swap" && !x[0].opt).map(([p, s]) => s.by + " instead of " + p.id), soon = ps.find(p => fresh(p.id) === "soon");
    const none = !Object.keys(K.have).length;
    box.append(make("p", "name", d.n), make("p", "sub", d.d + ". " + mins(d.m) + (d.keep && K.meals === 2 ? ", still good at dinner" : "") + "."));
    if (none) box.append(make("p", "", line("blank")), press("go plain", "What I have at home", () => { go("shop"); setTimeout(() => pickHome(true)); }));
    else {
      box.append(make("p", "", soon ? "Your " + soon.id + " wants to be cooked soon." : !miss.length ? line("all") : miss.length === 1 ? line("one") : line("few"), " ", hint.length ? big(and(hint)) + "." : ""));
      if (miss.length) { const all = miss.every(listed); box.append(make("p", "need", (all ? "On your list: " : "You need ") + and(miss) + ".")); if (!all) box.append(toList(miss, miss.length === 1 ? "Put it on the list" : "Put them on the list")); }
    }
    box.append(press("go", "Cook this", () => { open = d.id; done = new Set(); ranOut = null; paint(); scroll(); }));
    const q = press("half" + (quick ? " on" : ""), "Quick one", () => { quick = !quick; K.day.id = ""; paint(); }); q.setAttribute("aria-pressed", quick);
    box.append(make("div", "pair", press("half", "Something else", () => { K.day.skip.push(d.id); K.day.id = ""; paint(); save(); }), q));
    return box;
  }
  const kindOf = d => { const m = parts.get(d.id)[0].id; return { nasi: "Nasi", mi: "Mi", snek: "Snek" }[d.k] || (m === "ayam" ? "Ayam" : m === "daging" ? "Daging" : ["ikan", "udang", "sotong", "ketam"].includes(m) ? "Seafood" : "Telur and more"); };
  function shelf() {
    const box = make("section", "book"), b = press("fold", (book ? "Close the book" : "The book, " + DISHES.length + " dishes"), () => { book = !book; paint(); }); b.setAttribute("aria-expanded", book); box.append(b);
    if (!book) return box;
    box.append(make("div", "chips", ...["All", "Ayam", "Daging", "Seafood", "Telur and more", "Nasi", "Mi", "Snek"].map(t => { const c = press("chip" + (kind === t ? " on" : ""), t, () => { kind = t; paint(); }); c.setAttribute("aria-pressed", kind === t); return c; })));
    const all = DISHES.filter(d => kind === "All" || kindOf(d) === kind).map(d => [missing(d).length, d]).sort((a, c) => a[0] - c[0] || a[1].n.localeCompare(c[1].n)), none = !Object.keys(K.have).length;
    for (const [n, d] of all) box.append(press("line", make("span", "", make("b", "", d.n), make("small", "", d.d)), () => { open = d.id; done = new Set(); ranOut = null; paint(); scroll(); }), );
    [...box.querySelectorAll(".line")].forEach((r, i) => r.append(make("i", !none && !all[i][0] ? "ok" : "", none ? mins(all[i][1].m) : all[i][0] ? all[i][0] + " to buy" : "ready")));
    return box;
  }
  function seg(label, opts, now, set) {
    const g = make("div", "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    for (const [v, t] of opts) { const b = press(v === now ? "on" : "", t, () => { set(v); paint(); save(); }); b.setAttribute("aria-pressed", v === now); g.append(b); }
    return g;
  }
  function recipe(d) {
    const box = make("section", "recipe"), ps = parts.get(d.id), miss = missing(d);
    if (ranOut) {
      const mine = ps.filter(p => K.have[p.id] && !BASICS.includes(p.id));
      box.append(make("h1", "", "Smells good from here"), make("p", "", mine.length ? "Did anything run out? Tap it and I put it on the list." : "Eat well."));
      const c = make("div", "chips"); for (const p of mine) c.append(press("chip", p.id, () => { delete K.have[p.id]; want(p.id, true); paint(); save(); })); box.append(c);
      if (K.meals === 2) box.append(make("p", "", "The second half goes in the fridge within 2 hours. Heat it until it steams."));
      box.append(press("go", "Done", () => { open = ""; ranOut = null; paint(); scroll(); })); return box;
    }
    box.append(press("quiet", "Back", () => { open = ""; paint(); scroll(); }), make("h1", "", d.n), make("p", "sub", d.d + ". " + mins(d.m) + "."));
    box.append(seg("How many meals", [[2, twice()], [1, "One meal"]], K.meals, v => { K.meals = v; }), seg("How many people", [1, 2, 3, 4, 6].map(n => [n, n === 1 ? "Me" : n + ""]), K.people, v => { K.people = v; }));
    if (K.meals === 2 && !d.keep) box.append(make("p", "need", "This one is best fresh. For dinner it gets a bit sad."));
    const ul = make("ul", "ings");
    for (const p of ps) {
      const s = state(p), note = s.s === "swap" ? "use " + s.by : s.s === "opt" ? "if you like" : s.s === "skip" ? s.by : s.s === "miss" ? listed(p.id) ? "on the list" : SWAPS[p.id] && !p.must ? "or " + SWAPS[p.id][0] : "" : fresh(p.id) === "old" ? "check it first" : "";
      ul.append(make("li", s.s, make("span", "", p.id, note && make("small", "", note)), make("b", "", amount(p))));
    }
    ul.append(make("li", "have", make("span", "", "salt, sugar, oil"), make("b", "", "to taste")));
    box.append(ul);
    const add = miss.filter(i => !listed(i)); if (add.length && Object.keys(K.have).length) box.append(toList(add, "Put " + add.length + " on the list"));
    box.append(make("h2", "", "How"));
    const ol = make("ol", "steps"); d.s.forEach((t, i) => { const b = press("step" + (done.has(i) ? " done" : ""), t, () => { done.has(i) ? done.delete(i) : done.add(i); b.classList.toggle("done"); b.setAttribute("aria-pressed", done.has(i)); }); b.setAttribute("aria-pressed", done.has(i)); ol.append(make("li", "", b)); }); box.append(ol);
    box.append(make("p", "tip", "\u201C" + d.t + "\u201D"));
    if (CHENOM[d.id] || COOKPAD[d.id]) { const nom = CHENOM[d.id], a = make("a", "quiet", nom ? "How Che Nom makes it" : "How a home cook on Cookpad makes it"); a.href = nom ? "https://resepichenom.com/" + nom : "https://cookpad.com/my/recipes/" + COOKPAD[d.id]; a.target = "_blank"; a.rel = "noopener"; box.append(a); }
    box.append(press("go", "I cooked it", () => { K.log.push({ r: d.id, key: day() }); K.log = K.log.slice(-120); if (K.day && K.day.id === d.id) K.day.id = ""; ranOut = true; cheer(); paint(); scroll(); save(); }));
    const off = K.no.includes(d.id); box.append(press("quiet", off ? "Suggest this again" : "Never suggest this", () => { off ? K.no.splice(K.no.indexOf(d.id), 1) : K.no.push(d.id); paint(); save(); }));
    return box;
  }
  let picking = false;
  function pickHome(v) { picking = v; paint(); if (v) el("athome").scrollIntoView({ block: "start" }); }
  const GROUPS = ["Meat and fish", "Eggs and tofu", "Onions, chilli, herbs", "Rice and noodles", "Bottles and spices", "Always there", "Other"];
  function shopping() {
    const box = make("section", "shop"), f = make("form", "add"), inp = make("input"), left = K.list.filter(i => !i.done), got = K.list.filter(i => i.done);
    Object.assign(inp, { type: "text", placeholder: "telur, bawang, santan", enterKeyHint: "done", autocomplete: "off", autocapitalize: "off", id: "additem", maxLength: 300 }); inp.setAttribute("aria-label", "Add to the shopping list");
    const b = make("button", "", "Add"); b.type = "submit"; f.append(inp, b);
    f.onsubmit = e => { e.preventDefault(); if (!inp.value.trim()) return inp.focus(); const text = inp.value; inp.value = ""; text.split(/[,\n;]+/).forEach(t => want(t)); paint(); save(); el("additem").focus(); };
    box.append(make("h1", "", left.length ? left.length + " to buy" : got.length ? "All done" : "Shopping list"), f);
    const short = low(), often = usual(short);
    if (short.length) box.append(make("p", "tiny", "Maybe running low"), make("div", "chips", ...short.map(n => press("chip", "+ " + n, () => { want(n, true); paint(); save(); }, "Add " + n))));
    if (often.length) box.append(make("p", "tiny", "You often buy"), make("div", "chips", ...often.map(n => press("chip", "+ " + n, () => { want(n, true); paint(); save(); }, "Add " + n))));
    if (!K.list.length) box.append(make("p", "", "Nothing to buy. The fridge and I are at peace."));
    const ul = make("ul", "buy");
    for (const i of [...left.sort((a, c) => group(a.id) - group(c.id)), ...got]) {
      const r = press("tick" + (i.done ? " done" : ""), make("span", "", i.name), () => tick(i)); r.prepend(make("i", "box")); r.setAttribute("role", "checkbox"); r.setAttribute("aria-checked", !!i.done);
      ul.append(make("li", "", r, !i.done && press("x", "\u00D7", () => { K.list.splice(K.list.indexOf(i), 1); paint(); save(); }, "Remove " + i.name)));
    }
    box.append(ul);
    if (got.length) box.append(press("quiet", "Clear the ticked ones", () => { K.list = K.list.filter(i => !i.done); paint(); save(); }));

    const h = make("section", "athome"), ids = Object.keys(K.have).sort((a, c) => (fresh(c) ? 1 : 0) - (fresh(a) ? 1 : 0) || group(a) - group(c) || a.localeCompare(c)); h.id = "athome";
    h.append(make("h1", "", "At home"));
    if (picking) {
      h.append(make("p", "", "Tap what you have right now."));
      for (let g = 0; g < 5; g++) h.append(make("p", "tiny", GROUPS[g]), make("div", "chips", ...Object.keys(PANTRY).filter(i => group(i) === g).map(i => { const c = press("chip" + (K.have[i] ? " on" : ""), i, () => { if (K.have[i]) delete K.have[i]; else K.have[i] = { name: i, at: Date.now() }; paint(); save(); }); c.setAttribute("aria-pressed", !!K.have[i]); return c; })));
      h.append(press("go", "Done", () => pickHome(false)));
    } else {
      if (!ids.length) h.append(make("p", "", "I do not know your kitchen yet. What you tick off lands here."));
      const c = make("div", "chips");
      for (const i of ids) {
        const s = fresh(i), b = press("chip " + s + (chosen === i ? " on" : ""), K.have[i].name + (s === "soon" ? ", use soon" : s === "old" ? ", check it" : K.have[i].ice ? ", frozen" : ""), () => { chosen = chosen === i ? "" : i; paint(); }); b.setAttribute("aria-expanded", chosen === i); c.append(b);
        if (chosen === i) {
          const n = age(i), can = (PANTRY[i] || [])[1];
          c.append(make("div", "card", make("p", "", n ? "Here for " + n + (n === 1 ? " day." : " days.") : "Since today.", s === "old" ? " Smell it before you cook it. If you are not sure, throw it away." : ""),
            make("div", "acts", press("half", "Ran out", () => { const m = K.have[i].name; delete K.have[i]; chosen = ""; want(m, true); paint(); save(); }), can ? press("half", K.have[i].ice ? "Out of the freezer" : "In the freezer", () => { if (K.have[i].ice) { K.have[i].ice = 0; K.have[i].at = Date.now(); } else K.have[i].ice = 1; paint(); save(); }) : null, press("half", "Remove", () => { delete K.have[i]; chosen = ""; paint(); save(); }))));
        }
      }
      h.append(c, press("go plain", ids.length ? "Change what I have" : "Tell Trick what you have", () => pickHome(true)));
    }
    box.append(h); return box;
  }
  // To the start of the room. The tabs stick to the top, so the line above them tells where they belong.
  const scroll = () => { const y = el("tabs").previousElementSibling.getBoundingClientRect().bottom + scrollY + 14 - (parseFloat(getComputedStyle(el("tabs")).top) || 0); if (scrollY > y) window.scrollTo(0, y); };
  function paint() {
    const keep = document.activeElement && document.activeElement.id === "additem" ? el("additem").value : null;
    el("cook").hidden = tab !== "cook"; el("shop").hidden = tab !== "shop"; el("den").hidden = tab !== "home"; talk.show(tab === "talk");
    const n = K.list.filter(i => !i.done).length; el("t-shop").textContent = n ? "Shop " + n : "Shop";
    for (const t of ["home", "talk", "cook", "shop"]) el("t-" + t).setAttribute("aria-pressed", tab === t);
    if (tab === "cook") el("cook").replaceChildren(...(open ? [recipe(dish(open))] : [suggestion(), shelf()]));
    if (tab === "shop") { el("shop").replaceChildren(shopping()); if (keep) el("additem").value = keep; }
    light();
  }
  // The screen stays on while a recipe is open.
  async function light() {
    const need = tab === "cook" && open && !ranOut && !document.hidden;
    try { if (need && !awake) { awake = await navigator.wakeLock.request("screen"); awake.addEventListener("release", () => { awake = null; }); } else if (!need && awake) { await awake.release(); awake = null; } } catch { awake = null; }
  }
  function go(t) { tab = t; if (t !== "shop") picking = false; try { localStorage.tab = t + " " + Date.now(); } catch { } paint();
    // You may come from far down a long chat. Every room starts at its beginning, the chat at its newest line.
    if (t === "talk") requestAnimationFrame(() => window.scrollTo(0, document.body.scrollHeight)); else window.scrollTo(0, 0);
  }
  return {
    K, go, paint, choose, known: idOf, want, tick, missing: id => missing(dish(id)), state,
    // For the owl: he wears the hat here, and stirs when a recipe is open.
    get mode() { return tab === "cook" ? open && !ranOut ? "stir" : "cook" : tab; },
    async load() {
      const k = await store.flag("kitchen"); if (k && typeof k === "object") Object.assign(K, k);
      try { const [t, w] = (localStorage.tab || "").split(" "); if (["talk", "cook", "shop"].includes(t) && Date.now() - w < 36e5) tab = t; } catch { }
      if (location.hash === "#talk") { tab = "talk"; history.replaceState(null, "", "./"); }
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
      for (const t of ["home", "talk", "cook", "shop"]) el("t-" + t).onclick = () => { if (t === "cook" && tab === "cook") open = ""; go(t); };
      document.addEventListener("visibilitychange", () => { awake = null; if (!document.hidden) paint(); });
      el("tabs").hidden = false; paint();
    },
  };
})();
