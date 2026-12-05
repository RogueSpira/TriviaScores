// gacha-host.js — the Gachapon prize machine on the laptop.
//   * Build → Prizes: the prize inventory (name + how many), a paste-a-list box, and the recent pulls (with Put back)
//   * Host: each team has 🎁 Free (a free pull) and 🎁 Buy (spends the set number of points, then pulls).
//     🎁 Prizes in the team panel's toolbar shows how many are left and the last pull (Show again / Put back).
//   * Jeopardy prize questions call Gacha.pull(team, "jeopardy") when they're answered correctly (scores-host.html)
// The server picks the prize at random, takes it off the inventory and puts the pull on the TV (scores.mjs, gacha_*).
(function () {
  const API = "/.netlify/functions/scores";
  const $ = id => document.getElementById(id);
  const esc = s => { const d = document.createElement("div"); d.textContent = s == null ? "" : s; return d.innerHTML; };
  const say = m => { if (typeof toast === "function") toast(m); };
  const G = { prizes: [], log: [], left: 0, cost: 500, loaded: false, latest: null };
  const newId = () => "p_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const fmtT = ts => new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const leftOf = list => list.reduce((n, p) => n + Math.max(0, Number(p.qty) || 0), 0);
  // a Jeopardy cell's pull only counts for tonight (Reset for tonight starts over)
  let since = Number(localStorage.getItem("kavaGachaSince")) || 0;

  /* ---------- styles ---------- */
  const css = document.createElement("style");
  css.textContent = `
  .gacha-stage { justify-content: flex-start; align-items: stretch; overflow-y: auto; padding: 18px 22px 40px; }
  .g-wrap { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(300px, .9fr); gap: 18px; align-items: start; max-width: 1200px; width: 100%; margin: 0 auto; }
  @media (max-width: 1000px) { .g-wrap { grid-template-columns: 1fr; } }
  .g-card { background: var(--panel); border: 1px solid var(--line); border-radius: 14px; padding: 16px 18px; display: flex; flex-direction: column; gap: 12px; }
  .g-head { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; }
  .g-head h2 { margin: 0; font-size: 15px; letter-spacing: 1.5px; text-transform: uppercase; color: var(--accent); }
  .g-total { margin-left: auto; font-size: 13px; color: var(--muted); }
  .g-total b { font-size: 22px; color: var(--ink); margin-right: 4px; }
  .g-total.zero b { color: var(--bad-ink); }
  .g-list { display: flex; flex-direction: column; gap: 6px; }
  .g-row { display: grid; grid-template-columns: minmax(0, 1fr) auto 54px 32px; gap: 8px; align-items: center; padding: 6px 8px; border-radius: 10px; background: var(--panel-2); }
  .g-row.out { opacity: .55; }
  .g-row .edit-in { font-size: 14.5px; font-weight: 600; }
  .g-qty { display: inline-flex; align-items: center; background: var(--bg); border: 1px solid var(--line); border-radius: 9px; overflow: hidden; }
  .g-qty button { background: transparent; border: none; color: var(--ink); width: 34px; height: 34px; font-size: 18px; font-weight: 800; cursor: pointer; }
  .g-qty button:hover { background: var(--panel); color: var(--accent); }
  .g-qty input { width: 54px; height: 34px; background: transparent; border: none; color: var(--ink); text-align: center; font: 800 16px/1 inherit; font-family: inherit; -moz-appearance: textfield; }
  .g-qty input::-webkit-outer-spin-button, .g-qty input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
  .g-qty input:focus { outline: none; color: var(--accent); }
  .g-odds { font-size: 12px; color: var(--muted); text-align: right; font-variant-numeric: tabular-nums; }
  .g-row .out-tag { font-size: 11px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: var(--bad-ink); text-align: right; }
  .g-empty { padding: 18px; text-align: center; color: var(--muted); border: 1px dashed var(--line); border-radius: 10px; font-size: 14px; }
  .g-add { display: grid; grid-template-columns: minmax(0, 1fr) 80px auto; gap: 8px; align-items: center; padding-top: 4px; border-top: 1px dashed var(--line); }
  .g-add input[type=number] { text-align: center; }
  .g-paste summary { cursor: pointer; font-size: 13px; font-weight: 700; color: var(--accent); }
  .g-paste textarea { width: 100%; min-height: 110px; margin-top: 8px; background: var(--field); color: var(--ink); border: 1px solid var(--line); border-radius: 8px; padding: 8px; font: 14px/1.4 inherit; font-family: inherit; resize: vertical; }
  .g-paste .row { display: flex; align-items: center; gap: 10px; margin-top: 6px; flex-wrap: wrap; }
  .g-cost { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 14px; font-weight: 700; padding-top: 10px; border-top: 1px dashed var(--line); }
  .g-cost input { width: 100px; text-align: center; font-weight: 800; }
  .g-hint, .g-note { font-size: 12.5px; color: var(--muted); line-height: 1.45; }
  .g-note b { color: var(--ink); }
  .g-log { display: flex; flex-direction: column; gap: 6px; max-height: 60vh; overflow-y: auto; }
  .g-lrow { display: grid; grid-template-columns: 58px minmax(0, 1fr) auto; gap: 8px; align-items: center; padding: 7px 9px; border-radius: 10px; background: var(--panel-2); font-size: 13.5px; }
  .g-lrow.back { opacity: .5; }
  .g-lrow.back .g-lp { text-decoration: line-through; }
  .g-lt { color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; }
  .g-lteam { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; }
  .g-lteam i { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
  .g-lp { display: block; color: var(--ink); font-weight: 600; }
  .g-ls { font-size: 11px; font-weight: 800; letter-spacing: .8px; text-transform: uppercase; color: var(--muted); margin-left: 6px; }
  .g-lrow .mbtn { padding: 5px 9px; font-size: 12px; }
  /* On TV strip button + picker */
  .toolbar button.gacha-btn .gl { display: inline-block; min-width: 18px; margin-left: 4px; padding: 1px 6px; border-radius: 999px; background: var(--panel-2); color: var(--ink); font-size: 11px; }
  .toolbar button.gacha-btn.empty .gl { background: var(--bad-soft); color: var(--bad-ink); }
  .g-pop { position: fixed; z-index: 60; width: 340px; max-width: calc(100vw - 20px); background: var(--panel); border: 1px solid var(--here); border-radius: 12px;
    box-shadow: 0 16px 40px rgba(0,0,0,.6); padding: 12px 14px 12px; display: flex; flex-direction: column; gap: 10px; }
  .g-pop-head { display: flex; align-items: center; gap: 8px; }
  .g-pop-head b { flex: 1; font-size: 14px; color: var(--here); letter-spacing: .5px; }
  .g-pop-head span { font-size: 12px; color: var(--muted); }
  .g-pop-x { background: transparent; border: 1px solid var(--line); color: var(--muted); border-radius: 7px; width: 28px; height: 28px; cursor: pointer; }
  .g-pop-sub { font-size: 12px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: var(--muted); }
  .g-pop-teams { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; max-height: 46vh; overflow-y: auto; }
  .g-pop-teams button { display: flex; align-items: center; gap: 8px; text-align: left; background: var(--panel-2); border: 1px solid var(--line); color: var(--ink); border-radius: 9px;
    padding: 9px 10px; font: 700 13.5px/1.2 inherit; font-family: inherit; cursor: pointer; }
  .g-pop-teams button:hover:not(:disabled) { border-color: var(--here); }
  .g-pop-teams button:disabled { opacity: .45; cursor: not-allowed; }
  .g-pop-teams i { flex: 0 0 auto; width: 12px; height: 12px; border-radius: 50%; }
  .g-pop-teams small { margin-left: auto; color: var(--muted); font-weight: 600; font-variant-numeric: tabular-nums; }
  .g-pop-teams button.low small { color: var(--here); }
  .g-pop-last { font-size: 13px; background: var(--panel-2); border-radius: 9px; padding: 8px 10px; display: flex; flex-direction: column; gap: 7px; }
  .g-pop-last .row, .g-pop-foot { display: flex; gap: 6px; flex-wrap: wrap; }
  .g-pop-last .mbtn, .g-pop-foot .mbtn { padding: 6px 10px; font-size: 12px; }
  .g-pop-warn { font-size: 13px; color: var(--bad-ink); font-weight: 700; }
  `;
  document.head.appendChild(css);

  /* ---------- server ---------- */
  function take(d){
    if (!d) return;
    if (Array.isArray(d.prizes)) { G.prizes = d.prizes; G.left = leftOf(d.prizes); }
    if (Array.isArray(d.log)) G.log = d.log;
    if (typeof d.cost === "number" && !costEditing()) G.cost = d.cost;
    // after a refresh: the last pull (tonight's, not put back) is still offered for Show again / Put back
    if (!G.latest && Array.isArray(d.log) && d.log[0] && !d.log[0].back && d.log[0].at > Date.now() - 12 * 3600 * 1000) G.latest = d.log[0];
    if (G.latest && Array.isArray(d.log)) { const e = d.log.find(x => x.id === G.latest.id); if (e) G.latest.back = e.back; }
    G.loaded = true;
    paintAll();
  }
  async function call(action, body){
    const res = await fetch(API + "?action=" + action, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, d };
  }
  async function refresh(){ try { const r = await call("gacha"); if (r.ok) take(r.d); } catch(e) {} }
  let saveT = null, saving = null;
  function scheduleSave(){ clearTimeout(saveT); saveT = setTimeout(flushSave, 600); paintTotals(); }
  async function flushSave(){
    if (saveT) { clearTimeout(saveT); saveT = null; }
    else if (!G.dirty) return saving;
    G.dirty = false;
    const list = G.prizes.filter(p => String(p.name || "").trim()).map(p => ({ id: p.id, name: p.name, qty: p.qty }));
    saving = call("gacha_save", { prizes: list, cost: G.cost }).then(r => {
      if (r.ok) { G.prizes = editing() ? G.prizes : r.d.prizes; G.left = leftOf(G.prizes); if (typeof flashSaved === "function") flashSaved(); paintTotals(); paintTag(); }
      else say("Couldn't save the prizes");
    }).catch(() => say("Couldn't reach the server")).finally(() => { saving = null; });
    return saving;
  }
  const costEditing = () => document.activeElement && document.activeElement.id === "gCost";
  const editing = () => { const a = document.activeElement; return !!(a && a.closest && a.closest("#prizeStage") && /INPUT|TEXTAREA/.test(a.tagName)); };
  const markDirty = () => { G.dirty = true; scheduleSave(); };

  // Pull a capsule for a team. src "jeopardy" = a prize question (the TV shows the correct answer with it), "bonus" = by hand.
  async function pull(team, src, opts){
    await flushSave();
    const t = team ? { id: team.id || "", name: team.name || "", color: team.color || "" } : { id: "", name: "", color: "" };
    let r;
    const paid = (opts && opts.paid) || 0;
    const ga = opts && opts.answer ? opts.answer : undefined;   // src "game": { text } (+ opts.cat, opts.value) shown with the pull
    try { r = await call("gacha_pull", { team: t, src: ["jeopardy", "game"].includes(src) ? src : "bonus", paid, score: paid ? (team.score || 0) : undefined,
      answer: ga, cat: opts && opts.cat, value: opts && opts.value, preview: !!(opts && opts.preview) }); }
    catch(e) { say("Couldn't reach the server"); return null; }
    if (r.status === 409) { take(r.d); say("No prizes left — add some in Build → Prizes"); return null; }
    if (!r.ok) { say("Couldn't pull a prize"); return null; }
    take(r.d);
    G.busyUntil = Date.now() + 21000;   // the TV's prize animation runs ~19.5 s
    if (opts && opts.preview) { say(r.d.empty ? "Test pull on the TV (the list is empty)" : "Test pull on the TV — nothing used up"); return r.d.pull; }
    G.latest = r.d.pull;
    if (opts && opts.paid && !r.d.empty) spend(team, opts.paid);
    if (r.d.empty) say("Out of prizes — the TV says “see the host”");
    else say((t.name || "Prize") + ": " + r.d.pull.prize + (G.left ? "" : " (that was the last one!)"));
    paintAll();
    return r.d.pull;
  }
  async function show(id){
    try { const r = await call("gacha_show", { id }); if (!r.ok) say("A newer prize pull is on the TV"); else { G.busyUntil = Date.now() + 11500; say("Prize screen back on the TV"); } return r.ok; }
    catch(e) { say("Couldn't reach the server"); return false; }
  }
  async function putBack(id){
    try {
      const r = await call("gacha_return", { id });
      if (!r.ok) { say("Couldn't put it back"); return; }
      take(r.d);
      const e = r.d.entry;
      // a bought pull: give the points back
      if (r.d.returned && e && e.paid > 0) {
        const t = teamsNow().find(x => x.id === e.teamId);
        if (t) { spend(t, -e.paid); say("Put back \u2014 " + (t.name || "team") + " got " + e.paid.toLocaleString() + " points back"); return; }
        say("Put back (that team is gone, so no points to give back)"); return;
      }
      say("Put back in the machine");
    } catch(e) { say("Couldn't reach the server"); }
  }
  const teamsNow = () => (typeof teams !== "undefined" ? teams : []);
  // take points off (or give them back with a negative amount); logged in Score history as "gachapon"
  function spend(team, pts){
    const t = teamsNow().find(x => x.id === team.id); if (!t || !pts) return;
    const before = t.score; t.score -= pts;
    if (typeof logAudit === "function") logAudit(t, (pts > 0 ? "\u2212" : "+") + Math.abs(pts).toLocaleString(), before, t.score, pts > 0 ? "gachapon" : "prize refund");
    if (typeof syncScores === "function") syncScores();
  }
  // the two buttons on each team's row
  let busy = false;
  async function freePull(team, btn){
    if (busy) return;
    if (G.loaded && !G.left) { say("No prizes left \u2014 add some in Build \u2192 Prizes"); return; }
    busy = true; if (btn) btn.classList.add("busy");
    try { await pull(team, "bonus"); } finally { busy = false; if (btn) btn.classList.remove("busy"); }
  }
  async function buyPull(team, btn){
    if (busy) return;
    const cost = G.cost;
    if (G.loaded && !G.left) { say("No prizes left \u2014 add some in Build \u2192 Prizes"); return; }
    const t = teamsNow().find(x => x.id === team.id); if (!t) return;
    if (t.score < cost) { say((t.name || "Team") + " needs " + cost.toLocaleString() + " points (has " + t.score.toLocaleString() + ")"); return; }
    busy = true; if (btn) btn.classList.add("busy");
    try { await pull(t, "bonus", { paid: cost }); } finally { busy = false; if (btn) btn.classList.remove("busy"); }
  }
  function paintTeams(){
    const empty = G.loaded && !G.left, cost = G.cost;
    document.querySelectorAll("#teamList .pz-btn").forEach(b => {
      const t = teamsNow().find(x => x.id === b.dataset.pz);
      if (b.classList.contains("buy")) {
        const txt = "\u{1F381} \u2212" + cost.toLocaleString();
        if (b.textContent !== txt) b.textContent = txt;
        const poor = t && t.score < cost;
        b.disabled = empty || !!poor;
        b.title = empty ? "No prizes left" : poor ? `Needs ${cost.toLocaleString()} points` : `Buy a gachapon pull: takes ${cost.toLocaleString()} points off ${t ? t.name || "this team" : "this team"}, then plays the pull on the TV`;
      } else {
        b.disabled = empty;
        b.title = empty ? "No prizes left" : "Free gachapon pull for this team (plays on the TV)";
      }
    });
  }
  // tonight's pull for a Jeopardy clue ("r1:2:3"), if there is one and it wasn't put back
  function pullForCell(key){
    const day = Date.now() - 12 * 3600 * 1000;
    return G.log.find(e => e.src === "jeopardy" && e.cell === key && !e.back && e.at > Math.max(day, since)) || null;
  }
  function forgetCells(){ since = Date.now(); try { localStorage.setItem("kavaGachaSince", String(since)); } catch(e) {} }

  /* ---------- Build → Prizes ---------- */
  function parseList(text){
    const out = [];
    String(text || "").split(/\r?\n/).forEach(line => {
      let l = line.replace(/^\s*[-*•]\s*/, "").trim(); if (!l) return;
      let m, name = l, qty = 1;
      if ((m = /^(.*?)(?:\s+[x×*]\s*|[\s,:;=\-–—]+|\s*(?=\())\(?(\d{1,3})\)?\s*(?:x|×|pcs?|left)?$/i.exec(l)) && m[1].trim()) { name = m[1].trim(); qty = +m[2]; }
      else if ((m = /^(\d{1,3})\s*(?:x|×)?\s+(.+)$/i.exec(l))) { qty = +m[1]; name = m[2].trim(); }
      name = name.replace(/[\s,:;=\-–—]+$/, "").trim();
      if (name) out.push({ name: name.slice(0, 80), qty: Math.min(999, qty) });
    });
    return out;
  }
  function addPrizes(list){
    list.forEach(({ name, qty }) => {
      const same = G.prizes.find(p => p.name.trim().toLowerCase() === name.toLowerCase());
      if (same) same.qty = Math.min(999, (Number(same.qty) || 0) + qty);
      else G.prizes.push({ id: newId(), name, qty });
    });
    markDirty(); renderStage();
  }
  function odds(p){ const n = Math.max(0, Number(p.qty) || 0); return G.left && n ? Math.round(n / G.left * 100) + "%" : ""; }
  function renderStage(){
    const st = $("prizeStage"); if (!st || st.hidden) return;
    const rows = G.prizes.length ? G.prizes.map(p => `
      <div class="g-row ${(Number(p.qty) || 0) <= 0 ? "out" : ""}" data-id="${esc(p.id)}">
        <input class="edit-in" data-g="name" value="${esc(p.name)}" maxlength="80" placeholder="Prize name">
        <span class="g-qty" title="How many are left"><button data-q="-1" aria-label="One fewer">&minus;</button><input type="number" data-g="qty" min="0" max="999" value="${Number(p.qty) || 0}"><button data-q="1" aria-label="One more">+</button></span>
        ${(Number(p.qty) || 0) <= 0 ? `<span class="out-tag">Out</span>` : `<span class="g-odds" title="Chance this comes up on the next pull">${odds(p)}</span>`}
        <button class="rm-song" data-rm title="Remove this prize">&times;</button>
      </div>`).join("") : `<div class="g-empty">No prizes yet. Add tonight's prizes below &mdash; a name and how many you have.</div>`;
    const log = G.log.length ? G.log.slice(0, 40).map(e => `
      <div class="g-lrow ${e.back ? "back" : ""}">
        <span class="g-lt">${fmtT(e.at)}</span>
        <span><span class="g-lteam">${e.color ? `<i style="background:${esc(e.color)}"></i>` : ""}${esc(e.team || "No team")}</span><span class="g-ls">${e.src === "jeopardy" || e.src === "game" ? "Prize question" : e.paid ? "Bought \u2212" + Number(e.paid).toLocaleString() : "Free"}</span><span class="g-lp">${esc(e.prize)}</span></span>
        ${e.back ? `<span class="g-ls">Put back</span>` : `<button class="mbtn" data-back="${esc(e.id)}" title="Undo this pull: the prize goes back into the inventory">Put back</button>`}
      </div>`).join("") : `<div class="g-empty">No pulls yet tonight.</div>`;
    st.innerHTML = `<div class="g-wrap">
      <section class="g-card">
        <div class="g-head"><h2>&#127873; Prize inventory</h2><span class="g-total" id="gTotal"></span></div>
        <div class="g-list" id="gList">${rows}</div>
        <form class="g-add" id="gAdd" autocomplete="off">
          <input class="edit-in" id="gNewName" maxlength="80" placeholder="Prize name (e.g. Mandarin sticker pack)">
          <input class="edit-in" id="gNewQty" type="number" min="0" max="999" value="1" title="How many">
          <button class="mbtn primary" type="submit">+ Add</button>
        </form>
        <details class="g-paste"><summary>Paste a list</summary>
          <textarea id="gPaste" placeholder="Mandarin sticker pack x 10&#10;Free kava shell, 3&#10;Keychain 5&#10;Mystery capsule"></textarea>
          <div class="row"><button class="mbtn" id="gPasteAdd" type="button">Add these</button><span class="g-hint">One prize per line with how many after it (no number = 1). A name that's already on the list adds to it.</span></div>
        </details>
        <label class="g-cost">Price to buy a pull <input class="edit-in" id="gCost" type="number" min="0" max="100000" step="50" value="${G.cost}"> points
          <span class="g-hint">(the <span id="gCostEcho">&#127873; &minus;${G.cost.toLocaleString()}</span> button on each team takes these points off, then pulls)</span></label>
        <div class="g-note">Each pull picks one capsule at random, so <b>every capsule is equally likely</b>: a prize with 10 left comes up 10&times; as often as one with 1 left. Prizes at 0 are skipped. Changes save as you type.</div>
      </section>
      <section class="g-card">
        <div class="g-head"><h2>Recent pulls</h2><span class="g-total">${G.log.filter(e => !e.back && e.at > Date.now() - 12 * 3600 * 1000).length} tonight</span></div>
        <div class="g-note">Wrong team, or pulled by accident? <b>Put back</b> returns that prize to the inventory (and gives back the points if it was bought).</div>
        <div class="g-log">${log}</div>
      </section></div>`;
    paintTotals();
  }
  function paintTotals(){
    const t = $("gTotal"); if (!t) return;
    const left = leftOf(G.prizes), kinds = G.prizes.filter(p => (Number(p.qty) || 0) > 0).length;
    t.className = "g-total" + (left ? "" : " zero");
    t.innerHTML = `<b>${left}</b> capsule${left === 1 ? "" : "s"} left &middot; ${kinds} prize${kinds === 1 ? "" : "s"}`;
    document.querySelectorAll("#gList .g-row").forEach(row => {
      const p = G.prizes.find(x => x.id === row.dataset.id); if (!p) return;
      const o = row.querySelector(".g-odds"); if (o) o.textContent = odds(p);
      row.classList.toggle("out", (Number(p.qty) || 0) <= 0);
    });
  }
  function stageEvents(){
    const st = $("prizeStage"); if (!st) return;
    st.addEventListener("input", e => {
      if (e.target.id === "gCost") {
        G.cost = Math.max(0, Math.min(100000, Math.round(Number(e.target.value) || 0)));
        const ec = $("gCostEcho"); if (ec) ec.textContent = "\u{1F381} \u2212" + G.cost.toLocaleString();
        markDirty(); paintTeams(); return;
      }
      const row = e.target.closest(".g-row"); if (!row) return;
      const p = G.prizes.find(x => x.id === row.dataset.id); if (!p) return;
      if (e.target.dataset.g === "name") p.name = e.target.value.slice(0, 80);
      if (e.target.dataset.g === "qty") p.qty = Math.max(0, Math.min(999, Math.round(Number(e.target.value) || 0)));
      G.left = leftOf(G.prizes); markDirty();
    });
    st.addEventListener("change", e => { if (e.target.dataset.g === "qty") renderStage(); });
    st.addEventListener("click", e => {
      const q = e.target.closest("[data-q]"), rm = e.target.closest("[data-rm]"), back = e.target.closest("[data-back]");
      if (q) {
        const p = G.prizes.find(x => x.id === q.closest(".g-row").dataset.id); if (!p) return;
        p.qty = Math.max(0, Math.min(999, (Number(p.qty) || 0) + Number(q.dataset.q)));
        G.left = leftOf(G.prizes); markDirty(); renderStage();
      } else if (rm) {
        const id = rm.closest(".g-row").dataset.id, p = G.prizes.find(x => x.id === id);
        if (p && (Number(p.qty) || 0) > 0 && !confirm(`Remove "${p.name}" (${p.qty} left) from the prize list?`)) return;
        G.prizes = G.prizes.filter(x => x.id !== id); G.left = leftOf(G.prizes); markDirty(); renderStage();
      } else if (back) putBack(back.dataset.back);
      else if (e.target.id === "gPasteAdd") {
        const list = parseList($("gPaste").value);
        if (!list.length) { say("Nothing to add — one prize per line"); return; }
        addPrizes(list); say("Added " + list.length + " line" + (list.length === 1 ? "" : "s"));
      }
    });
    st.addEventListener("submit", e => {
      if (e.target.id !== "gAdd") return;
      e.preventDefault();
      const name = $("gNewName").value.trim(); if (!name) { $("gNewName").focus(); return; }
      addPrizes([{ name: name.slice(0, 80), qty: Math.max(0, Math.min(999, Math.round(Number($("gNewQty").value) || 0))) }]);
      const n = $("gNewName"); if (n) { n.value = ""; n.focus(); }
    });
    // leaving a field: show the saved list (and fold together anything typed twice)
    st.addEventListener("focusout", () => setTimeout(() => { if (!editing()) flushSave(); }, 0));
  }

  /* ---------- Host: 🎁 Gachapon on the TV strip ---------- */
  let pop = null, popOpts = null;
  function paintTag(){
    const b = $("gachaBtn"); if (!b) return;
    const left = leftOf(G.prizes);
    b.querySelector(".gl").textContent = G.loaded ? left : "…";
    b.classList.toggle("empty", G.loaded && !left);
    b.title = G.loaded ? (left ? `Gachapon: ${left} capsule${left === 1 ? "" : "s"} left. Click for the last pull and the prize list.` : "No prizes left \u2014 add some in Build \u2192 Prizes") : "Gachapon prizes";
  }
  // opts: { src: "bonus"|"jeopardy", title, onPull(pull, team) }
  function openPicker(anchor, opts){
    popOpts = opts || {};
    if (!pop) {
      pop = document.createElement("div"); pop.className = "g-pop"; pop.id = "gPop"; pop.hidden = true;
      document.body.appendChild(pop);
      pop.addEventListener("click", popClick);
      document.addEventListener("pointerdown", e => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest("#gachaBtn")) closePicker(); });
      document.addEventListener("keydown", e => { if (e.key === "Escape" && !pop.hidden) closePicker(); });
    }
    pop.hidden = false;
    renderPicker();
    const a = (anchor || $("gachaBtn")).getBoundingClientRect();
    pop.style.left = Math.max(10, Math.min(innerWidth - pop.offsetWidth - 10, a.left)) + "px";
    pop.style.top = Math.min(innerHeight - pop.offsetHeight - 10, a.bottom + 8) + "px";
    refresh();
  }
  function closePicker(){ if (pop) pop.hidden = true; }
  function renderPicker(){
    if (!pop || pop.hidden) return;
    const pick = popOpts.src === "jeopardy";   // a prize question with no team to give it to: pick one
    const left = leftOf(G.prizes), ts = (typeof teams !== "undefined" ? teams : []);
    const low = ts.length ? Math.min(...ts.map(t => t.score)) : null;
    const last = G.latest && !G.latest.back ? G.latest : null;
    const lastPaid = last && last.paid ? ` for ${Number(last.paid).toLocaleString()} points` : "";
    const sorted = ts.slice().sort((a, b) => a.score - b.score);
    pop.innerHTML = `
      <div class="g-pop-head"><b>&#127873; ${esc(popOpts.title || "Gachapon prizes")}</b><span>${G.loaded ? left + " left" : "&hellip;"}</span><button class="g-pop-x" data-p="close" title="Close">&times;</button></div>
      ${G.loaded && !left ? `<div class="g-pop-warn">No prizes left. Add some in Build &rarr; Prizes.</div>` : ""}
      ${pick ? `<div class="g-pop-sub">Who gets a pull? <span style="text-transform:none;letter-spacing:0;font-weight:600">(lowest score first)</span></div>
      <div class="g-pop-teams">${sorted.length ? sorted.map(t => `<button data-team="${esc(t.id)}" class="${t.score === low && ts.length > 1 ? "low" : ""}" ${G.loaded && !left ? "disabled" : ""}><i style="background:${esc(t.color || "#888")}"></i>${esc(t.name || "Team")}<small>${Number(t.score || 0).toLocaleString()}</small></button>`).join("")
        : `<span class="g-hint">No teams yet.</span>`}</div>`
      : `<div class="g-hint">Each team's <b>&#127873; Free</b> gives a free pull; <b>&#127873; &minus;${G.cost.toLocaleString()}</b> buys one with points (the price is set in Build &rarr; Prizes).</div>`}
      ${last ? `<div class="g-pop-last"><span>Last pull: <b>${esc(last.team || "No team")}</b> got <b>${esc(last.prize)}</b>${lastPaid}</span>
        <div class="row"><button class="mbtn" data-p="again">Show again</button><button class="mbtn" data-p="back" title="Undo: the prize goes back into the inventory${last.paid ? " and the points go back to the team" : ""}">Put back${last.paid ? " + refund" : ""}</button></div></div>` : ""}
      <div class="g-pop-foot"><button class="mbtn" data-p="manage">Edit prizes</button></div>`;
  }
  async function popClick(e){
    const t = e.target.closest("[data-team]"), p = e.target.closest("[data-p]");
    if (t && !t.disabled) {
      const team = (typeof teams !== "undefined" ? teams : []).find(x => x.id === t.dataset.team); if (!team) return;
      closePicker();
      const r = await pull(team, popOpts.src || "bonus");
      if (r && popOpts.onPull) popOpts.onPull(r, team);
      return;
    }
    if (!p) return;
    const k = p.dataset.p;
    if (k === "close") closePicker();
    else if (k === "again" && G.latest) show(G.latest.id);
    else if (k === "back" && G.latest) { await putBack(G.latest.id); G.latest.back = true; renderPicker(); }
    else if (k === "manage") { closePicker(); if (typeof window.setHostMode === "function") window.setHostMode("build"); if (typeof setView === "function") setView("prizes"); }
  }

  function paintAll(){ paintTag(); paintTeams(); renderPicker(); if (!editing() && !costEditing()) renderStage(); else paintTotals(); }

  // the phone remote (remote.html): what it shows, and what it can do
  function remoteView(){
    const last = G.latest ? { id: G.latest.id, team: G.latest.team, prize: G.latest.prize, back: !!G.latest.back } : null;
    return { left: leftOf(G.prizes), loaded: G.loaded, cost: G.cost, last: last ? Object.assign(last, { paid: G.latest.paid || 0 }) : null };
  }
  async function remoteRun(fn, args){
    if (fn === "pull") {
      const team = teamsNow().find(x => x.id === args[0]);
      if (team) { if (args[1] === "buy") await buyPull(team); else await freePull(team); }
    } else if (fn === "again" && G.latest) show(G.latest.id);
    else if (fn === "back" && G.latest && !G.latest.back) { await putBack(G.latest.id); G.latest.back = true; }
  }

  // what the rest of the page uses (scores-host.html: Jeopardy prize questions, team rows, setView, phone remote)
  window.Gacha = { busyLeft: () => Math.max(0, (G.busyUntil || 0) - Date.now()), pull, show, freePull, buyPull, paintTeams, pullForCell, forgetCells, openPicker, remoteView, remoteRun,
    opened(){ refresh(); renderStage(); },
    test(){ return pull({ name: "Test team", color: "#F36F03" }, "bonus", { preview: true }); } };

  function init(){
    stageEvents();
    const b = $("gachaBtn"); if (b) b.addEventListener("click", () => { if (pop && !pop.hidden) closePicker(); else openPicker(b); });
    const tb = $("gTestBtn"); if (tb) tb.addEventListener("click", () => window.Gacha.test());
    refresh();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
