// Talking to Trick. His brain runs on your PC. What you two say here stays on this phone and on that PC.
const talk = (() => {
  const el = id => document.getElementById(id), T = { log: [], wait: null };
  let open = false, deaf = null, state = "", looks = "", saying = 0, timer = 0, ready = false;
  const make = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  const save = () => store.flag("talk", { log: T.log.slice(-200), wait: T.wait }).catch(() => { });
  const add = (w, x) => { T.log.push({ w, x, t: Date.now() }); if (T.log.length > 200) T.log.splice(0, T.log.length - 200); };
  const day = t => { const n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return n < 1 ? "Today" : n === 1 ? "Yesterday" : new Date(t).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }); };
  const START = ["When is the next prayer?", "How is my PC doing?", "I am bored"];
  // While he looks for something on the PC, he says so.
  const dots = () => (state === "look" && looks ? looks + "\n" : "") + ".".repeat(1 + Math.floor(Date.now() / 450) % 3);
  function note() {
    if (!ready || !link.tied) return "I am not connected to your PC yet. Open me once while your PC is on.";
    if (!pc.on && !T.wait) return "Your PC is asleep, so my brain is too.";
    return "";
  }
  function paint(down) {
    if (!open) return;
    const box = el("lines"), all = []; let d = "";
    for (const m of T.log.slice(-80)) { const n = day(m.t); if (n !== d) { d = n; all.push(make("div", "day", n)); } all.push(make("div", "said " + (m.w === "me" ? "mine" : "his"), m.x)); }
    const n = note();
    if (!T.log.length && !n) { all.push(make("div", "said his", "You found me. What is it?")); const c = make("div", "chips", ""); for (const q of START) { const b = make("button", "chip", q); b.onclick = () => send(q); c.append(b); } all.push(c); }
    if (T.wait) all.push(make("div", "said his dots", state === "wake" ? "Waking up. Do not rush me." : dots()));
    if (n) all.push(make("div", "said note", n));
    if (T.log.length && !T.wait) { const b = make("button", "quiet", sure ? "Really? Tap again" : "Clear this chat"); b.style.alignSelf = "center"; b.onclick = wipe; all.push(b); }
    box.replaceChildren(...all); el("sayit").querySelector("button").disabled = !!T.wait || !!n;
    if (down) requestAnimationFrame(() => window.scrollTo(0, document.body.scrollHeight));
  }
  let sure = false;
  function wipe() { if (!sure) { sure = true; paint(); setTimeout(() => { sure = false; paint(); }, 4000); return; } sure = false; T.log = []; save(); paint(); }
  function hear(a) {
    if (!T.wait || !a || a.id !== T.wait.id) return;
    if (a.st !== "done") { state = a.st; if (a.st === "look") looks = String(a.x || "").slice(0, 400); paint(a.st === "look"); return; }
    T.wait = null; state = ""; add("trick", String(a.x || "...").slice(0, 4000)); saying = performance.now() + Math.min(6000, 900 + a.x.length * 45); save(); link.wipe(); listen(); paint(true);
  }
  // He only listens while you look, or while you wait.
  function listen() {
    const need = ready && link.tied && !document.hidden && (open || T.wait);
    if (need && !deaf) deaf = link.hear(hear); else if (!need && deaf) { deaf(); deaf = null; }
    clearInterval(timer); if (T.wait && open && !document.hidden) timer = setInterval(tick, 450);
  }
  function tick() {
    if (!T.wait) return clearInterval(timer);
    if (Date.now() - T.wait.t > 24e4) { T.wait = null; state = ""; add("trick", "That took too long. Is your PC still awake? Ask me again."); save(); listen(); paint(true); return; }
    const d = document.querySelector(".dots"); if (d && state !== "wake") d.textContent = dots();
  }
  async function send(x) {
    x = x.trim(); if (!x || T.wait || note()) return false;
    const id = Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(36).padStart(2, "0")).join("");
    add("me", x); T.wait = { id, t: Date.now() }; state = "think"; save(); listen(); paint(true);
    try { await link.tell({ id, x, at: Math.round(link.now()) }); }
    catch { T.wait = null; state = ""; add("trick", "I could not reach your PC. Is the internet on?"); save(); listen(); paint(true); }
    return true;
  }
  return {
    T, send, hear,
    get pose() { return T.wait ? state === "wake" || state === "look" ? state : "think" : performance.now() < saying ? "say" : ""; },
    show(on) { const was = open; open = on; document.body.classList.toggle("chat", on); el("talk").hidden = !on; listen(); if (on) paint(!was); },
    // The PC came or went.
    news() { if (open) { const n = note(), o = document.querySelector("#lines .note"); if ((o ? o.textContent : "") !== n) paint(); } listen(); },
    async load() {
      const k = await store.flag("talk"); if (k && Array.isArray(k.log)) { T.log = k.log; T.wait = k.wait && Date.now() - k.wait.t < 24e4 ? k.wait : null; if (T.wait) state = "think"; }
      ready = true;
      el("sayit").onsubmit = e => { e.preventDefault(); const w = el("word"), x = w.value; if (T.wait || note() || !x.trim()) return; w.value = ""; send(x); };
      document.addEventListener("visibilitychange", () => { listen(); if (!document.hidden) paint(); });
      listen(); paint(true);
    },
  };
})();
