// Apps that you put on the iPhone yourself stop after 7 days, unless AltStore refreshes them.
// This counts from the last refresh that Trick heard of. It is a guess: only AltStore knows the real date.
const apps = (() => {
  const DAY = 864e5, $ = id => document.getElementById(id), box = { at: 0, slow: 0 };
  let was = 0, busy = false, off = 0, drawn = "";
  const num = v => typeof v === "number" && v > 0 && v < Date.now() + 9e5 ? v : 0;
  const time = (t, o) => new Date(t).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, ...o }).replace(/ (am|pm)$/i, (_, x) => " " + x.toUpperCase());
  try { Object.assign(box, JSON.parse(localStorage.apps || "{}")); } catch { }
  const left = (at, now = Date.now()) => Math.ceil((at + 7 * DAY - now) / DAY);
  function take(d) {
    const at = num(d && d.at), slow = num(d && d.slow); if (!at) return;
    box.at = at; box.slow = slow; try { localStorage.apps = JSON.stringify(box); } catch { } draw();
  }
  function draw() {
    const on = home && paired && box.at > 0; $("apps").hidden = !on; if (!on) return;
    const n = left(box.at), over = n <= 0, slow = box.slow > box.at, mark = [n, box.at, slow, was, busy].join(); if (mark === drawn) return; drawn = mark;
    $("appswhat").textContent = over ? "iPhone apps: probably stopped" : "iPhone apps: about " + n + (n === 1 ? " day" : " days") + " left";
    $("appsmore").textContent = over ? "Do not delete them. On your PC, install AltStore again from AltServer, over the old one. Then refresh Sonora." : slow ? "A refresh at " + time(box.slow) + " was slow. Look in AltStore: does it say 7 days? Then tap the button." : "Refreshed " + time(box.at) + ". My guess: until " + time(box.at + 7 * DAY);
    $("apps").className = over ? "over" : n <= 2 || slow ? "soon" : "";
    $("appsbar").replaceChildren(...Array.from({ length: 7 }, (_, i) => { const b = document.createElement("i"); if (i < n) b.className = "on"; return b; }));
    $("appsok").disabled = busy; $("appsno").hidden = !was;
  }
  async function send(at) {
    if (busy) return; busy = true; const old = box.at; draw();
    try { const t = await link.refreshed(at); was = at ? 0 : old; take({ at: t, slow: box.slow }); clearTimeout(off); if (was) off = setTimeout(() => { was = 0; draw(); }, 15000); }
    catch { say("I could not reach the mailbox. Try again."); setTimeout(() => say(""), 4000); }
    busy = false; draw();
  }
  return { data: box, take, draw, left, start() { $("appsok").onclick = () => send(0); $("appsno").onclick = () => was && send(was);
    // The Shortcut writes the date into the mailbox by itself. The address is private, so it only goes to this phone's clipboard.
    $("appslink").onclick = async () => { const b = $("appslink"), t = b.textContent; try { await navigator.clipboard.writeText(link.place); b.textContent = "Copied. Keep it private"; } catch { b.textContent = "Could not copy"; } setTimeout(() => { b.textContent = t; }, 4000); };
    draw(); } };
})();
