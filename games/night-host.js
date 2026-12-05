// games/night-host.js — modular nights on the laptop (scores-host.html).
//   * Build → 📅 Night: plan nights by date — which game is Round 1, 2 and 3 (from games/registry.js), and which
//     saved board / gamble set each one uses. Gamble rounds are fixed: after Round 2 and after Round 3.
//   * Host mode follows tonight's plan: the tool tabs (in night order, numbered), the On TV strip, the run sheet,
//     the tutorials and the phone remote show tonight's games only. Tonight's picks load by themselves.
//   * Games from the games folder get a tool tab, a TV button and a toolkit (api) to reach teams, scores, the TV,
//     saving, buzzers and the gachapon — see games/super-gamble.js.
// "Tonight" counts until 6 am, so a night that runs past midnight keeps its plan.
(function () {
  const API = "/.netlify/functions/scores";
  const $ = id => document.getElementById(id);
  const esc = s => { const d = document.createElement("div"); d.textContent = s == null ? "" : s; return d.innerHTML; };
  const say = m => { if (typeof toast === "function") toast(m); };
  const G = () => window.KavaGames;
  const call = async (action, body) => {
    const r = await fetch(API + "?action=" + action, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return r.json().catch(() => ({}));
  };

  /* ---------- dates ---------- */
  const pad = n => String(n).padStart(2, "0");
  const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const tonight = () => ymd(new Date(Date.now() - 6 * 3600 * 1000));
  const parse = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const fmt = (s, long) => parse(s).toLocaleDateString(undefined, long ? { weekday: "long", month: "long", day: "numeric", year: "numeric" } : { weekday: "short", month: "short", day: "numeric" });
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };

  /* ---------- plans ---------- */
  const N = { plans: {}, loaded: false, sel: null, libs: {}, view: null };
  async function loadPlans(){
    try { const d = await call("nights"); N.plans = d.plans || {}; N.loaded = true; } catch (e) {}
    applyAll(); applyPicks();
  }
  const isGame = id => !!(id && G().get(id) && G().get(id).round);
  // tonight's rounds: the plan for tonight, or Jeopardy / Music / Feud when nothing is planned
  function rounds(date){
    const p = N.plans[date || tonight()];
    const r = p ? (p.rounds || []).map(id => isGame(id) ? id : null) : G().DEFAULT_ROUNDS.filter(isGame);
    while (r.length < 3) r.push(null);
    return r.slice(0, 3);
  }
  const planned = () => !!N.plans[tonight()];
  const picks = (date) => (N.plans[date || tonight()] || {}).picks || {};
  const inTonight = id => id === "gamble" || rounds().includes(id);
  let saveT = null;
  function savePlan(date){
    clearTimeout(saveT);
    saveT = setTimeout(async () => {
      const d = await call("night_save", { date, plan: N.plans[date] || null }).catch(() => ({}));
      if (d.ok) { if (typeof flashSaved === "function") flashSaved(); } else say("Couldn't save the plan");
    }, 350);
    applyAll(); if (date === tonight()) applyPicks();
  }

  /* ---------- views ---------- */
  const viewOf = g => g.builtin ? g.view : "g-" + g.id;
  const gameOfView = v => G().list().find(g => viewOf(g) === v) || null;
  const mode = () => document.body.classList.contains("build-mode") ? "build" : "host";
  // Host: tonight's steps in order (numbered) — Round 1, Round 2, Midpoint gamble, Round 3, Final gamble — then the Wheel.
  // Both gamble steps open the Gamble tool (the gamble board is the same; the final gamble uses the 2 categories left).
  function hostTabs(){
    const r = rounds(), out = [{ cap: "Tonight's rounds" }];
    r.forEach((id, i) => {
      if (id) out.push({ view: viewOf(G().get(id)), g: G().get(id), badge: String(i + 1), sub: subFor(id) });
      if (i === 1) out.push({ view: "gamble", g: G().get("gamble"), badge: "G", step: "mid", label: "Midpoint gamble", sub: subFor("gamble") });
    });
    out.push({ view: "gamble", g: G().get("gamble"), badge: "G", step: "final", label: "Final gamble", sub: "the 2 categories left" });
    out.push({ cap: "Tools" }, { view: "wheel", label: "Wheel", icon: "\u{1F3A1}" });
    return out;
  }
  // Build: plan nights, then each game's saved sets (the library), then the prize list
  function buildTabs(){
    const gs = G().list();
    const order = ["jeopardy", "gamble", "music", "feud"];
    const sorted = gs.filter(g => g.builtin).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)).concat(gs.filter(g => !g.builtin && !g.example), gs.filter(g => g.example));
    return [{ cap: "Plan" }, { view: "night", label: "Nights", icon: "\u{1F4C5}" }, { cap: "Library" }]
      .concat(sorted.map(g => ({ view: viewOf(g), g, icon: g.icon, sub: libSub(g) })), [{ cap: "Prizes" }, { view: "prizes", label: "Prize inventory", icon: "\u{1F381}" }]);
  }
  // what each step / library entry is set to (shown small under its name)
  const curName = id => { const L = builtinLib(id); const c = L && L.current(id); return c ? c.name : ""; };
  function subFor(id){
    const g = G().get(id); if (!g || !g.library) return "";
    return curName(id) || (g.builtin ? "nothing loaded" : "");
  }
  const libSub = g => ({ jeopardy: "boards", gamble: "gamble sets", music: "song sets", feud: "surveys & boards" })[g.id] || (g.libraryNoun ? g.libraryNoun + "s" : "");
  const hostViews = () => hostTabs().filter(t => t.view).map(t => t.view);
  let gambleStep = "mid";   // which gamble step is lit in the rail
  function renderTabs(){
    const vs = $("viewSwitch"); if (!vs) return;
    const tabs = mode() === "build" ? buildTabs() : hostTabs();
    const html = tabs.map(t => {
      if (t.cap) return `<div class="rail-cap">${esc(t.cap)}</div>`;
      const label = t.label || t.g.name;
      const title = t.g ? (t.badge ? (t.badge === "G" ? (t.step === "final" ? "Final gamble — after Round 3" : "Midpoint gamble — after Round 2") : "Round " + t.badge + ": " + t.g.name) : t.g.blurb || t.g.name) : label;
      const lead = t.badge ? `<span class="rb ${t.badge === "G" ? "g" : ""}">${t.badge}</span>` : t.icon ? `<span class="rb">${t.icon}</span>` : "";
      return `<button data-view="${t.view}"${t.step ? ` data-step="${t.step}"` : ""} title="${esc(title)}">${lead}<span class="rtxt">${esc(label)}${t.sub ? `<span class="rsub">${esc(t.sub)}</span>` : ""}</span></button>`;
    }).join("");
    if (vs.dataset.sig !== html) { vs.dataset.sig = html; vs.innerHTML = html; }
    lightRail();
  }
  function lightRail(){
    const vs = $("viewSwitch"); if (!vs) return;
    vs.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.view === N.view && (!b.dataset.step || b.dataset.step === gambleStep)));
  }
  // the On TV strip: Host shows tonight's groups in night order; Build (Feud only) shows them all
  function renderTV(){
    const bar = $("tvBar"); if (!bar) return;
    G().modules().forEach(g => {
      if (bar.querySelector(`.tvcol[data-game="${g.id}"]`)) return;
      const col = document.createElement("div");
      col.className = "tvcol"; col.dataset.game = g.id;
      col.innerHTML = `<span class="tvcap">${esc(g.name)}</span><div class="tvgrp"><button data-tv="g:${g.id}" title="${esc(g.name)} on the TV">${esc(g.tvLabel || g.name)}</button></div>`;
      bar.insertBefore(col, bar.querySelector('.tvcol[data-slot="scores"]'));
    });
    const slot = s => bar.querySelector(`.tvcol[data-slot="${s}"]`), grp = id => bar.querySelector(`.tvcol[data-game="${id}"]`);
    let order;
    if (mode() === "host") {
      const r = rounds();
      order = [slot("start"), grp(r[0]), grp(r[1]), grp("gamble"), grp(r[2]), slot("scores"), slot("finale")].filter(Boolean);
    } else {
      order = [slot("start")].concat(["jeopardy", "gamble", "music", "feud"].map(grp), G().modules().map(g => grp(g.id)), [slot("scores"), slot("finale")]).filter(Boolean);
    }
    bar.querySelectorAll(".tvcol").forEach(c => { c.hidden = !order.includes(c); });
    order.forEach(c => bar.appendChild(c));
    // Host: tonight's games show their round number (1, 2, G, 3) instead of a name, to keep the strip on one line
    bar.querySelectorAll(".tvcol[data-game]").forEach(c => {
      const cap = c.querySelector(".tvcap"), g = G().get(c.dataset.game); if (!cap || !g) return;
      const i = rounds().indexOf(g.id), host = mode() === "host";
      const txt = host && i >= 0 ? String(i + 1) : host && g.id === "gamble" ? "G" : g.name;
      cap.textContent = txt; cap.classList.toggle("rnd", host && (i >= 0 || g.id === "gamble"));
      cap.title = g.name;
    });
  }
  // the rail's header: tonight's date, and whether it's planned
  function renderNight(){
    const el = $("railNight"); if (!el) return;
    if (mode() !== "host") { el.innerHTML = `<span class="rn-lbl">Build</span><span class="rn-warn">Make things ahead of time. Switch to Host to run the night.</span>`; return; }
    el.innerHTML = `<span class="rn-lbl">Tonight</span><span class="rn-date">${esc(fmt(tonight()))}</span>
      ${planned() ? "" : `<span class="rn-warn">Not planned: the default night</span>`}
      <button class="rn-plan" type="button" data-plan>${planned() ? "Change the plan" : "Plan tonight"}</button>`;
  }
  // module games: a stage + tool bar each
  function ensureStages(){
    G().modules().forEach(g => {
      if (document.querySelector(`.gstage[data-view="g-${g.id}"]`)) return;
      const st = document.createElement("div");
      st.className = "stage gstage game-stage"; st.dataset.view = "g-" + g.id; st.hidden = true;
      const after = $("nightStage") || $("prizeStage");
      after.parentNode.insertBefore(st, after.nextSibling);
      const sub = document.createElement("div");
      sub.className = "sub"; sub.dataset.for = "g-" + g.id; sub.hidden = true;
      sub.innerHTML = g.blurb ? `<span class="sub-note"><b>${esc((g.icon || "") + " " + g.name)}</b> — ${esc(g.blurb)}</span>` : "";
      $("subbar").appendChild(sub);
    });
    if (!document.querySelector('#subbar .sub[data-for="night"]')) {
      const sub = document.createElement("div");
      sub.className = "sub"; sub.dataset.for = "night"; sub.hidden = true;
      sub.innerHTML = `<span class="sub-note">Plan each night: pick the game for each round and what it plays. The two <b>gamble rounds</b> are always there (after Round 2 and after Round 3). On the night, <b>Host</b> mode shows only that night's games.</span>`;
      $("subbar").appendChild(sub);
    }
  }
  function applyAll(){ ensureStages(); renderTabs(); renderTV(); renderNight(); if (N.view === "night") renderPlanner(); if (typeof updateTVLabel === "function") updateTVLabel(); paintFollow(); }
  // whenever the TV changes (the strip's lit button moves), re-check the banner
  { const bar = document.getElementById("tvBar"); if (bar) new MutationObserver(() => paintFollow()).observe(bar, { subtree: true, attributes: true, attributeFilter: ["class"] }); }

  // Host mode: keep the open tool one of tonight's (called by host-help.js when the mode changes)
  function fixView(m){
    const v = N.view;
    if (m === "host" && !hostViews().includes(v)) { setView(hostViews()[0]); return true; }
    if (m === "build" && v === "wheel") { setView("night"); return true; }
    return false;
  }
  // Host: the tool open on the laptop isn't what the TV shows → say so, with a button to put it up
  const TV_KEY = { jeopardy: ["jeopardy"], gamble: ["gamble"], music: ["song"], feud: ["feud", "qr:survey"], wheel: ["wheel"] };
  function paintFollow(){
    let el = $("tvFollow");
    const sub = $("subbar");
    if (!el && sub) { el = document.createElement("div"); el.id = "tvFollow"; el.className = "tv-follow"; el.hidden = true; sub.insertAdjacentElement("afterend", el); }
    const bar = $("tvBar"); if (!el || !bar) return;
    const v = N.view, keys = TV_KEY[v] || (v && v.startsWith("g-") ? ["g:" + v.slice(2)] : null);
    const btn = keys && bar.querySelector(`button[data-tv="${keys[0]}"]`);
    const on = bar.querySelector("button.on"), showing = keys && on && keys.includes(on.dataset.tv);
    if (mode() !== "host" || !btn || showing) { el.hidden = true; return; }
    const g = gameOfView(v), name = g ? g.name : v === "wheel" ? "the Wheel" : btn.textContent;
    const NAMES = { leaderboard: "the scores", jeopardy: "the Jeopardy board", gamble: "the Gamble board", wheel: "the Wheel", song: "the Song card",
      feud: "the Feud board", "qr:survey": "the Survey QR", "qr:join": "the Join QR", "title:soon": "Starting Soon", "title:night": "the title screen", reveal: "the final reveal" };
    const og = on && on.dataset.tv.startsWith("g:") ? G().get(on.dataset.tv.slice(2)) : null;
    const now = !on ? "nothing yet" : og ? og.name : (NAMES[on.dataset.tv] || on.textContent);
    el.hidden = false;
    el.innerHTML = `<span>&#128250; The TV is showing <b>${esc(now)}</b>, not ${esc(name)}.</span><button type="button" class="mbtn primary" data-follow>Put ${esc(name)} on the TV</button>`;
    el.querySelector("[data-follow]").onclick = () => { btn.click(); setTimeout(paintFollow, 50); };
  }
  function viewOpened(v){
    N.view = v;
    paintFollow();
    lightRail(); renderTabs();
    if (v === "night") renderPlanner();
    if (v === "music" && window.MusicLib) MusicLib.render();
    const g = gameOfView(v);
    if (g && !g.builtin && g.open) { const st = document.querySelector(`.gstage[data-view="${v}"]`); try { g.open(st, api(g)); } catch (e) { console.warn(g.id, e); } }
  }

  // the built-in games' saved sets: Jeopardy boards + gamble sets (JLib, scores-host.html) and song sets (MusicLib, music-lib.js)
  const builtinLib = id => id === "music" ? window.MusicLib : (id === "jeopardy" || id === "gamble") ? window.JLib : null;

  /* ---------- tonight's picks load by themselves (Host, before anything is played) ---------- */
  let picking = false;
  async function applyPicks(){
    if (picking || mode() !== "host" || !N.loaded) return;
    picking = true;
    try {
      try { await window.scoresReady; } catch (e) {}   // the laptop's saved state first (or it would overwrite what loads here)
      const p = picks(), want = [];
      ["jeopardy", "music"].forEach(k => { if (rounds().includes(k) && p[k]) want.push([k, p[k]]); });
      if (p.gamble) want.push(["gamble", p.gamble]);
      for (const [k, id] of want) {
        const L = builtinLib(k), noun = G().get(k).libraryNoun || "set";
        if (!L) continue;
        const c = L.current(k);
        if (c && c.id === id) continue;
        const tried = "kavaPick:" + tonight() + ":" + k + ":" + id;
        try { if (sessionStorage.getItem(tried)) continue; sessionStorage.setItem(tried, "1"); } catch (e) {}
        if (L.playing(k)) { say(`Tonight's plan has a different ${noun} for ${G().get(k).name} \u2014 pick it at the top of ${G().get(k).name}`); continue; }
        if (await L.load(k, id, { quiet: true })) { const n = L.current(k); say(`Tonight's ${noun} loaded: ${n ? n.name : ""}`); }
      }
    } catch (e) { console.warn("night picks", e); }
    picking = false;
    renderTabs();   // the rail's "what's loaded" lines
  }

  /* ---------- Build → Night: the planner ---------- */
  async function libList(g){
    const L = builtinLib(g.id);
    if (L) {
      const l = L.list(g.id);
      if (!l && !N.libs["_ask" + g.id]) { N.libs["_ask" + g.id] = true; L.refresh(g.id); }
      return l || null;
    }
    if (N.libs[g.id]) return N.libs[g.id];
    if (!N.libs["_ask" + g.id]) {
      N.libs["_ask" + g.id] = true;
      call("glib_list&game=" + g.id).then(d => { N.libs[g.id] = (d.sets || []); if (N.view === "night") renderPlanner(); }).catch(() => {});
    }
    return null;
  }
  function pickSelect(g, date){
    if (!g || !g.library) return "";
    const list = builtinLib(g.id) ? builtinLib(g.id).list(g.id) : N.libs[g.id];
    if (!list) libList(g);
    const cur = picks(date)[g.id] || "", noun = g.libraryNoun || "set";
    const opts = `<option value="">${list ? (list.length ? "Pick the " + noun + " (or later)…" : "No saved " + noun + "s yet") : "Loading…"}</option>` +
      (list || []).map(e => `<option value="${esc(e.id)}" ${e.id === cur ? "selected" : ""}>${esc(e.name)}${e.lastPlayed ? " · played " + new Date(e.lastPlayed).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""}</option>`).join("") +
      (cur && list && !list.some(e => e.id === cur) ? `<option value="${esc(cur)}" selected>(deleted ${esc(noun)})</option>` : "");
    const e = cur && list ? list.find(x => x.id === cur) : null, r = e ? readiness(g, e) : null;
    return `<label class="np-pick">${esc(noun[0].toUpperCase() + noun.slice(1))} <select data-pick="${g.id}">${opts}</select></label>
      <div class="np-ready">${r ? `<span class="np-r ${r.full ? "ok" : r.zero ? "no" : ""}">${r.full ? "&#10003; " : ""}${esc(r.text)}</span>` : cur ? "" : `<span class="np-r no">Nothing picked yet</span>`}
        <span class="np-acts"><button class="mbtn" type="button" data-editset="${g.id}" ${e ? "" : "disabled"} title="Open this ${esc(noun)} in its editor">Edit</button>
        <button class="mbtn" type="button" data-newset="${g.id}" title="Make a new ${esc(noun)} in its editor">+ New</button></span></div>`;
  }
  // how finished a saved set is (shown under its picker)
  function readiness(g, e){
    const n = Number(e.clues != null ? e.clues : e.count) || 0;
    if (g.id === "jeopardy") return { text: `${n} of 25 clues written`, full: n >= 25, zero: !n };
    if (g.id === "gamble") return { text: `${n} of 3 categories written`, full: n >= 3, zero: !n };
    if (g.id === "music") return { text: `${n} song${n === 1 ? "" : "s"} with links`, full: false, zero: !n };
    if (typeof g.readiness === "function") { try { return g.readiness(e); } catch (x) {} }
    return { text: `${n} ready`, full: false, zero: !n };
  }
  // the planner's Edit / + New: jump to that game's editor (Build mode)
  const viewFor = id => (id === "jeopardy" || id === "gamble" || id === "music") ? id : "g-" + id;
  async function jumpToEditor(gid, id, makeNew){
    const L = builtinLib(gid), v = viewFor(gid);
    if (L && L.editTab) L.editTab(gid);
    if (id && L) { const c = L.current(gid); if (!c || c.id !== id) { if (!(await L.load(gid, id))) return; } }
    if (id && !L) { N.editReq = N.editReq || {}; N.editReq[gid] = id; }
    setView(v);
    if (makeNew) setTimeout(() => { const b = document.querySelector(`#subbar .sub:not([hidden]) [data-sb="new"]`); if (b) b.click(); }, 120);
  }
  function roundRow(date, i){
    const r = rounds(date), id = r[i], g = id ? G().get(id) : null;
    const gs = G().roundGames();
    const opt = x => `<option value="${x.id}" ${x.id === id ? "selected" : ""}>${esc((x.icon || "") + " " + x.name)}${x.example ? " (example)" : ""}</option>`;
    return `<div class="np-row" data-round="${i}">
      <span class="np-num">${i + 1}</span>
      <div class="np-main"><div class="np-lbl">Round ${i + 1}</div>
        <select data-round-game="${i}"><option value="">— No game this round —</option>
          <optgroup label="Games">${gs.filter(x => !x.example).map(opt).join("")}</optgroup>
          ${gs.some(x => x.example) ? `<optgroup label="Examples">${gs.filter(x => x.example).map(opt).join("")}</optgroup>` : ""}
        </select>
        ${g && g.blurb ? `<div class="np-blurb">${esc(g.blurb)}</div>` : ""}</div>
      <div class="np-side">${pickSelect(g, date)}</div>
    </div>`;
  }
  function fixedRow(date, label, sub, withPick){
    return `<div class="np-row fixed"><span class="np-num g">G</span>
      <div class="np-main"><div class="np-lbl">${label} <span class="np-lock" title="Gamble rounds run every night">always on</span></div><div class="np-blurb">${sub}</div></div>
      <div class="np-side">${withPick ? pickSelect(G().get("gamble"), date) : ""}</div></div>`;
  }
  function renderPlanner(){
    const st = $("nightStage"); if (!st || st.hidden) return;
    if (st.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const t = tonight(), dates = Object.keys(N.plans).sort();
    if (!N.sel) N.sel = N.plans[t] ? t : (dates.find(d => d >= t) || t);
    const up = dates.filter(d => d >= t), past = dates.filter(d => d < t).reverse().slice(0, 12);
    const row = d => { const r = rounds(d); return `<button class="np-night ${d === N.sel ? "on" : ""}" data-date="${d}">
      <b>${esc(fmt(d))}</b>${d === t ? `<span class="np-tag">Tonight</span>` : ""}
      <small>${r.map((id, i) => id ? (i + 1) + " " + esc(G().get(id).name) : null).filter(Boolean).join(" · ") || "No games yet"}</small></button>`; };
    const sel = N.sel, has = !!N.plans[sel];
    const nextFree = (() => { let d = t; if (!N.plans[d]) return d; d = dates.length ? addDays(dates[dates.length - 1], 7) : addDays(t, 7); return d; })();
    st.innerHTML = `<div class="np-wrap">
      <aside class="np-list">
        <div class="np-new"><input type="date" id="npNewDate" value="${nextFree}"><button class="mbtn primary" id="npNewBtn">+ Plan a night</button></div>
        <div class="np-cap">Coming up</div>${up.map(row).join("") || `<div class="np-empty">Nothing planned yet.</div>`}
        ${!N.plans[t] && !up.includes(t) ? `<div class="np-note">Tonight (${esc(fmt(t))}) has no plan, so Host mode uses <b>Jeopardy &middot; Music &middot; Feud</b>.</div>` : ""}
        ${past.length ? `<details class="np-past"><summary>Past nights</summary>${past.map(row).join("")}</details>` : ""}
      </aside>
      <section class="np-edit">
        <div class="np-head"><h2>${esc(fmt(sel, true))}</h2>${sel === t ? `<span class="np-tag">Tonight</span>` : ""}
          ${has ? `<button class="mbtn warn" id="npDelete" style="margin-left:auto">Delete this plan</button>` : ""}</div>
        ${has ? "" : `<div class="np-note">Not planned yet${sel === t ? " (Host mode is using the default night)" : ""}. Pick the games below to plan it.</div>`}
        <div class="np-timeline">
          ${roundRow(sel, 0)}${roundRow(sel, 1)}
          ${fixedRow(sel, "Midpoint gamble", "3 categories; a team picks one, everyone wagers.", true)}
          ${roundRow(sel, 2)}
          ${fixedRow(sel, "Final gamble", "Same gamble set: the 2 categories left.", false)}
          <div class="np-row fixed finale"><span class="np-num f">&#9733;</span><div class="np-main"><div class="np-lbl">Finale</div><div class="np-blurb">Leaderboard reveal, last place up to 1st.</div></div><div class="np-side"></div></div>
        </div>
        <label class="np-notefield">Notes for this night <input type="text" id="npNote" maxlength="200" value="${esc((N.plans[sel] || {}).note || "")}" placeholder="e.g. Holiday theme, double prizes"></label>
        <div class="np-copy"><span>Copy this night to</span><input type="date" id="npCopyDate" value="${addDays(sel, 7)}"><button class="mbtn" id="npCopyBtn" ${has ? "" : "disabled"}>Copy</button></div>
      </section></div>`;
  }
  function editPlan(date, fn){
    const p = N.plans[date] || { rounds: rounds(date).slice(), picks: Object.assign({}, picks(date)), note: "" };
    fn(p); N.plans[date] = p; savePlan(date); renderPlanner();
  }
  function plannerEvents(){
    const st = $("nightStage"); if (!st) return;
    st.addEventListener("click", e => {
      const ed = e.target.closest("[data-editset]"), nw = e.target.closest("[data-newset]");
      if (ed && !ed.disabled) { jumpToEditor(ed.dataset.editset, picks(N.sel)[ed.dataset.editset]); return; }
      if (nw) { jumpToEditor(nw.dataset.newset, null, true); return; }
      const n = e.target.closest("[data-date]");
      if (n) { N.sel = n.dataset.date; renderPlanner(); return; }
      if (e.target.id === "npNewBtn") {
        const d = $("npNewDate").value; if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
        if (!N.plans[d]) { N.plans[d] = { rounds: G().DEFAULT_ROUNDS.filter(isGame).concat([null, null, null]).slice(0, 3), picks: {}, note: "" }; savePlan(d); }
        N.sel = d; renderPlanner();
      }
      if (e.target.id === "npDelete" && confirm(`Delete the plan for ${fmt(N.sel, true)}?`)) { delete N.plans[N.sel]; savePlan(N.sel); renderPlanner(); }
      if (e.target.id === "npCopyBtn") {
        const d = $("npCopyDate").value; if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !N.plans[N.sel]) return;
        if (N.plans[d] && !confirm(`${fmt(d, true)} already has a plan. Replace it?`)) return;
        N.plans[d] = JSON.parse(JSON.stringify(N.plans[N.sel])); savePlan(d); N.sel = d; renderPlanner(); say("Copied to " + fmt(d));
      }
    });
    st.addEventListener("change", e => {
      const rg = e.target.dataset.roundGame, pk = e.target.dataset.pick;
      if (rg !== undefined) editPlan(N.sel, p => {
        const i = +rg, v = e.target.value || null, j = v ? p.rounds.indexOf(v) : -1;
        if (j >= 0 && j !== i) p.rounds[j] = p.rounds[i];   // a game can only be in one round: swap
        p.rounds[i] = v;
      });
      else if (pk) editPlan(N.sel, p => { if (e.target.value) p.picks[pk] = e.target.value; else delete p.picks[pk]; });
      else if (e.target.id === "npNote") editPlan(N.sel, p => { p.note = e.target.value.slice(0, 200); });
    });
  }

  /* ---------- the toolkit a game from the games folder gets ---------- */
  function api(g){
    const teamsNow = () => (typeof teams !== "undefined" ? teams : []);
    const fresh = d => { delete N.libs["_ask" + g.id]; delete N.libs[g.id]; if (N.view === "night") renderPlanner(); return d; };
    return {
      id: g.id,
      mode,                                                   // "host" (running tonight) or "build" (making things ahead)
      esc,
      toast: say,
      teams: () => teamsNow().map(t => ({ id: t.id, name: t.name, color: t.color, score: t.score })),
      // add (or take away, with a minus) points; shows in Score history with undo
      addPoints(teamId, pts, note){
        const t = teamsNow().find(x => x.id === teamId); pts = Math.round(Number(pts) || 0); if (!t || !pts) return;
        const before = t.score; t.score += pts;
        if (typeof logAudit === "function") logAudit(t, (pts > 0 ? "+" : "−") + Math.abs(pts).toLocaleString(), before, t.score, String(note || g.id).slice(0, 20));
        if (typeof syncScores === "function") syncScores();
      },
      tv: {
        // put this game on the TV with this picture (any JSON your game's tv.render understands)
        async show(data){ const d = await call("gplay", { game: g.id, data, show: true }); if (typeof tvDisplay !== "undefined") { tvDisplay = "g:" + g.id; updateTVLabel(); } return d; },
        // change the picture without switching the TV to it
        update: data => call("gplay", { game: g.id, data }),
        isShowing: () => typeof tvDisplay !== "undefined" && tvDisplay === "g:" + g.id
      },
      // the game's own working data on the server (laptop only; the TV never sees it)
      data: { load: () => call("gdata&game=" + g.id).then(d => d.data), save: data => call("gdata_save", { game: g.id, data }) },
      // saved sets (pick one per night in the planner when the game has library: true)
      lib: {
        list: () => call("glib_list&game=" + g.id).then(d => { N.libs[g.id] = d.sets || []; return N.libs[g.id]; }),
        get: id => call("glib_get&id=" + encodeURIComponent(id)).then(d => d.set || null),
        // any change: the planner fetches the list again (so it never shows an old name or a deleted set)
        save: (id, name, data, summary, count) => call("glib_save", { game: g.id, id, name, data, summary, count }).then(fresh),
        del: id => call("glib_delete", { game: g.id, id }).then(fresh), rename: (id, name) => call("glib_rename", { game: g.id, id, name }).then(fresh),
        played: id => call("glib_played", { game: g.id, id }).then(fresh)
      },
      // the shared set bar (set-bar.js) in this game's tool bar — same place and look as Jeopardy / Music
      setBar(adapter){
        const sub = document.querySelector(`#subbar .sub[data-for="g-${g.id}"]`); if (!sub || !window.SetBar) return { render(){} };
        let host = sub.querySelector(".setbar");
        if (!host) { host = document.createElement("div"); host.className = "setbar"; sub.insertBefore(host, sub.firstChild); }
        if (!host._bar) host._bar = SetBar.mount(host, adapter);
        return host._bar;
      },
      pick: () => picks()[g.id] || null,                      // tonight's saved set for this game (from the planner)
      // the planner's "Edit" asked to open this saved set in the editor (once)
      takeEdit: () => { const w = N.editReq && N.editReq[g.id]; if (w) delete N.editReq[g.id]; return w || null; },
      buzz: () => (window.Buzz && Buzz.isOn()) ? Buzz : null,  // the phone buzzers (null when not connected)
      onBuzz: fn => { buzzFns.set(g.id, fn); },                // called whenever buzzes / buzzer state change (one per game)
      // a gachapon pull for a team; answer = { text } (with cat / value) turns it into a prize-question pull showing that answer
      prizeLeft: () => (window.Gacha && Gacha.busyLeft) ? Gacha.busyLeft() : 0,   // ms until a prize animation is off the TV
      gacha: (team, answer, cat, value) => window.Gacha ? Gacha.pull(team, answer ? "game" : "bonus", answer ? { answer, cat, value } : undefined) : null
    };
  }
  // buzzer changes reach every game that asked (on top of the page's own handler)
  const buzzFns = new Map();
  const pageBuzz = window.onBuzzChange;
  window.onBuzzChange = function(){
    if (typeof pageBuzz === "function") pageBuzz();
    paintBuzzPill();
    buzzFns.forEach((fn, id) => { if (N.view === "g-" + id) { try { fn(); } catch (e) {} } });
  };
  async function showGameOnTV(id){
    const g = G().get(id); if (!g) return;
    if (g.showOnTV) { try { await g.showOnTV(api(g)); } catch (e) { console.warn(e); } }
    else if (typeof setTVDisplay === "function") setTVDisplay("g:" + id);
  }

  /* ---------- phone remote ---------- */
  function remoteView(){
    const out = { rounds: rounds(), games: {} };
    G().modules().forEach(g => {
      if (!inTonight(g.id) || !g.remote || !g.remote.view) return;
      try { out.games[g.id] = { name: g.name, icon: g.icon, view: g.remote.view(api(g)) }; } catch (e) {}
    });
    return out;
  }
  function remoteRun(gameId, fn, args){
    const g = G().get(gameId); if (!g || !g.remote || !g.remote.run) return;
    if (N.view !== viewOf(g)) setView(viewOf(g));
    try { g.remote.run(fn, args || [], api(g)); } catch (e) { console.warn(e); }
  }

  // "Reset for tonight": each game from the games folder that has reset(api) starts over
  function resetGames(){ G().modules().forEach(g => { if (g.reset) { try { g.reset(api(g)); } catch (e) { console.warn(g.id, e); } } }); }


  window.Night = window.NightPlan = {
    tonight, rounds, picks, planned, inTonight, hostViews, fixView, viewOpened, showGameOnTV, remoteView, remoteRun, api, resetGames,
    viewOf, modeChanged(){
      applyAll(); applyPicks(); if (window.MusicLib) MusicLib.render(); if (window.JLib && JLib.render) JLib.render();
      // a game from the games folder that's open right now redraws as its Host or Build screen
      const g = gameOfView(N.view), st = g && document.querySelector(`.gstage[data-view="${N.view}"]`);
      if (g && !g.builtin && g.open && st) { try { g.open(st, api(g)); } catch (e) { console.warn(g.id, e); } }
    }, libsChanged(){ if (N.view === "night") renderPlanner(); }
  };

  /* ---------- styles ---------- */
  const css = document.createElement("style");
  css.textContent = `
  .night-stage, .game-stage { justify-content: flex-start; align-items: stretch; overflow-y: auto; padding: 18px 22px 40px; }
  .np-wrap { display: grid; grid-template-columns: 290px minmax(0, 1fr); gap: 18px; max-width: 1200px; width: 100%; margin: 0 auto; align-items: start; }
  @media (max-width: 1000px) { .np-wrap { grid-template-columns: 1fr; } }
  .np-list, .np-edit { background: var(--panel); border: 1px solid var(--line); border-radius: 14px; padding: 14px; display: flex; flex-direction: column; gap: 8px; }
  .np-new { display: flex; gap: 6px; }
  .np-new input, .np-copy input { background: var(--field); color: var(--ink); border: 1px solid var(--line); border-radius: 8px; padding: 6px 8px; font: 600 13px inherit; font-family: inherit; color-scheme: dark; }
  .np-cap { font-size: 11px; font-weight: 800; letter-spacing: 1.2px; text-transform: uppercase; color: var(--muted); margin-top: 6px; }
  .np-night { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; text-align: left; background: var(--panel-2); border: 1px solid var(--line); color: var(--ink);
    border-radius: 10px; padding: 9px 11px; cursor: pointer; font: inherit; }
  .np-night b { font-size: 14px; }
  .np-night small { color: var(--muted); font-size: 12px; }
  .np-night.on { border-color: var(--here); box-shadow: inset 3px 0 0 var(--here); }
  .np-night .np-tag { margin-left: 0; }
  .np-tag { display: inline-block; margin-left: 8px; padding: 2px 8px; border-radius: 999px; background: var(--here); color: var(--on-here); font-size: 11px; font-weight: 800; letter-spacing: .5px; text-transform: uppercase; }
  .np-empty, .np-note { font-size: 13px; color: var(--muted); line-height: 1.45; }
  .np-note b { color: var(--ink); }
  .np-past summary { cursor: pointer; font-size: 12px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: var(--muted); margin: 8px 0 6px; }
  .np-past .np-night { margin-bottom: 6px; opacity: .8; }
  .np-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .np-head h2 { margin: 0; font-size: 18px; color: var(--ink); }
  .np-timeline { display: flex; flex-direction: column; gap: 8px; margin: 6px 0 4px; }
  .np-row { display: grid; grid-template-columns: 38px minmax(0, 1fr) minmax(220px, .9fr); gap: 12px; align-items: center; background: var(--panel-2); border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; }
  .np-row.fixed { background: transparent; border-style: dashed; }
  .np-num { width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 15px; background: var(--accent); color: var(--on-accent); }
  .np-num.g { background: var(--gold); color: var(--on-gold); }
  .np-num.f { background: var(--panel-2); color: var(--here); border: 1px solid var(--here); }
  .np-lbl { font-size: 11px; font-weight: 800; letter-spacing: 1.2px; text-transform: uppercase; color: var(--muted); margin-bottom: 4px; }
  .np-lock { margin-left: 6px; padding: 1px 7px; border-radius: 999px; border: 1px solid var(--line); font-size: 10px; letter-spacing: .5px; }
  .np-main select, .np-pick select { width: 100%; background: var(--field); color: var(--ink); border: 1px solid var(--line); border-radius: 8px; padding: 8px 9px; font: 700 14px inherit; font-family: inherit; }
  .np-main select:focus, .np-pick select:focus { outline: none; border-color: var(--accent); }
  .np-blurb { font-size: 12.5px; color: var(--muted); margin-top: 4px; line-height: 1.35; }
  .np-pick { display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: var(--muted); }
  .np-pick select { text-transform: none; letter-spacing: 0; font-size: 13px; }
  .hold-note { font-size:15px; color:var(--ink); margin-bottom:10px; } .hold-note [data-hold-left] { font-weight:800; color:var(--accent); }
  .tv-follow { display:flex; align-items:center; gap:12px; margin:8px 0 0; padding:8px 12px; border:1px dashed var(--accent); border-radius:10px;
    background:var(--accent-soft); color:var(--ink); font-size:13.5px; }
  .tv-follow[hidden] { display:none; }
  .tv-follow span { flex:1; } .tv-follow .mbtn { padding:6px 12px; }
  .np-ready { display: flex; align-items: center; gap: 8px; margin-top: 6px; flex-wrap: wrap; }
  .np-r { font-size: 12.5px; font-weight: 700; color: var(--muted); }
  .np-r.ok { color: var(--good-ink); } .np-r.no { color: var(--gold); }
  .np-acts { margin-left: auto; display: inline-flex; gap: 6px; }
  .np-acts .mbtn { padding: 5px 11px; font-size: 12.5px; }
  .np-notefield { display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: var(--muted); margin-top: 4px; }
  .np-notefield input { background: var(--field); color: var(--ink); border: 1px solid var(--line); border-radius: 8px; padding: 8px 9px; font: 600 14px inherit; font-family: inherit; text-transform: none; letter-spacing: 0; }
  .np-copy { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--muted); padding-top: 8px; border-top: 1px dashed var(--line); margin-top: 4px; }
  `;
  document.head.appendChild(css);

  /* ---------- start ---------- */
  /* ---------- the phone buzzers' status pill (end of the On TV strip) + its popover ---------- */
  function paintBuzzPill(){
    const pill = $("bzPill"), txt = $("bzPillTxt"); if (!pill || !txt) return;
    const B = window.Buzz, on = B && B.isOn && B.isOn();
    let label = "Buzzers off", cls = "off";
    if (on) {
      const ts = (typeof teams !== "undefined" ? teams : []).filter(t => B.isFb(t.id)), online = ts.filter(t => B.online(t.id)).length;
      label = ts.length ? `Buzzers \u00B7 ${online}/${ts.length}` : "Buzzers on"; cls = "";
    } else if (B && B.status === "connecting") label = "Connecting\u2026";
    if (txt.textContent !== label) txt.textContent = label;
    pill.classList.toggle("off", !!cls);
    const dot = pill.querySelector(".bz-dot"); if (dot) dot.classList.toggle("on", !!on);
  }
  function placeBuzzPop(){
    const pop = $("bzPop"), pill = $("bzPill"); if (!pop || !pill || pop.hidden) return;
    // opens to the right of the rail, lined up with the pill (kept on screen)
    const r = pill.getBoundingClientRect();
    pop.style.left = (r.right + 10) + "px";
    pop.style.top = Math.max(12, Math.min(innerHeight - pop.offsetHeight - 12, r.bottom - pop.offsetHeight)) + "px";
  }
  function toggleBuzzPop(open){
    const pop = $("bzPop"), pill = $("bzPill"); if (!pop) return;
    pop.hidden = open === undefined ? !pop.hidden : !open;
    pill.classList.toggle("open", !pop.hidden);
    if (!pop.hidden) { if (typeof renderBuzzBars === "function") renderBuzzBars(); placeBuzzPop(); }
  }
  function railEvents(){
    const vs = $("viewSwitch");
    // which gamble step (midpoint / final) was clicked — both open the Gamble tool
    if (vs) vs.addEventListener("click", e => { const b = e.target.closest("button[data-step]"); if (b) { gambleStep = b.dataset.step; lightRail(); } }, true);
    const rn = $("railNight");
    if (rn) rn.addEventListener("click", e => { if (e.target.closest("[data-plan]")) { if (typeof setHostMode === "function") setHostMode("build"); setView("night"); } });
    const help = $("railHelp");
    if (help) help.addEventListener("click", () => { const t = $("runSheetTab"); if (t) t.click(); });
    const pill = $("bzPill");
    if (pill) pill.addEventListener("click", () => toggleBuzzPop());
    document.addEventListener("pointerdown", e => { const pop = $("bzPop"); if (pop && !pop.hidden && !pop.contains(e.target) && !e.target.closest("#bzPill")) toggleBuzzPop(false); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") toggleBuzzPop(false); });
    addEventListener("resize", placeBuzzPop);
    paintBuzzPill(); setInterval(paintBuzzPill, 2000);
  }

  function init(){
    ensureStages(); plannerEvents(); railEvents();
    G().onChange(applyAll);
    applyAll();
    loadPlans();
    // a new day (or 6 am) while the page is open: pick up the new night
    let lastNight = tonight();
    setInterval(() => { if (tonight() !== lastNight) { lastNight = tonight(); applyAll(); applyPicks(); } }, 60000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
