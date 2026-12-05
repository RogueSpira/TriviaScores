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
  // Host: tonight's games in night order (numbered), Gamble after Round 2, then the Wheel
  function hostTabs(){
    const r = rounds(), out = [];
    r.forEach((id, i) => {
      if (id) out.push({ view: viewOf(G().get(id)), g: G().get(id), badge: String(i + 1) });
      if (i === 1) out.push({ view: "gamble", g: G().get("gamble"), badge: "G" });
    });
    out.push({ view: "wheel", label: "Wheel" });
    return out;
  }
  // Build: the planner, every game, then the prize list
  function buildTabs(){
    const gs = G().list();
    const order = ["jeopardy", "gamble", "music", "feud"];
    const sorted = gs.filter(g => g.builtin).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)).concat(gs.filter(g => !g.builtin && !g.example), gs.filter(g => g.example));
    return [{ view: "night", label: "\u{1F4C5} Night" }].concat(sorted.map(g => ({ view: viewOf(g), g })), [{ view: "prizes", label: "\u{1F381} Prizes" }]);
  }
  const hostViews = () => hostTabs().map(t => t.view);
  function renderTabs(){
    const vs = $("viewSwitch"); if (!vs) return;
    const cur = (vs.querySelector("button.on") || {}).dataset ? (vs.querySelector("button.on") || {}).dataset.view : null;
    const tabs = mode() === "build" ? buildTabs() : hostTabs();
    const html = tabs.map(t => {
      const label = t.label || ((t.g.builtin ? "" : (t.g.icon || "") + " ") + t.g.name);
      const title = t.g ? (t.badge ? (t.badge === "G" ? "Gamble — after Round 2 and again after Round 3" : "Round " + t.badge + ": " + t.g.name) : t.g.blurb || t.g.name) : "";
      return `<button data-view="${t.view}" title="${esc(title)}">${t.badge ? `<span class="rb">${t.badge}</span>` : ""}${esc(label)}</button>`;
    }).join("");
    if (vs.dataset.sig === html) return;
    vs.dataset.sig = html; vs.innerHTML = html;
    const on = cur && vs.querySelector(`[data-view="${cur}"]`) ? cur : null;
    vs.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.view === (on || N.view)));
  }
  // the On TV strip: Host shows tonight's groups in night order; Build shows them all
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
    // round numbers on the captions (Host)
    bar.querySelectorAll(".tvcol[data-game]").forEach(c => {
      const cap = c.querySelector(".tvcap"), g = G().get(c.dataset.game); if (!cap || !g) return;
      const i = rounds().indexOf(g.id);
      cap.textContent = mode() === "host" && i >= 0 ? (i + 1) + " · " + g.name : g.name;
    });
  }
  function renderChip(){
    let chip = $("nightChip");
    if (!chip) {
      chip = document.createElement("button"); chip.id = "nightChip"; chip.type = "button"; chip.className = "night-chip";
      chip.title = "Tonight's games. Click to plan nights (Build → Night).";
      chip.onclick = () => { if (typeof setHostMode === "function") setHostMode("build"); setView("night"); };
      const nav = document.querySelector(".toolnav"); if (nav) nav.appendChild(chip);
    }
    const r = rounds(), names = r.map((id, i) => id ? (i + 1) + " " + G().get(id).name : null).filter(Boolean);
    names.splice(Math.min(2, names.length), 0, "G");
    chip.innerHTML = `<b>Tonight</b> ${esc(fmt(tonight()))}: ${esc(names.join(" · "))}${planned() ? "" : ` <i>(not planned)</i>`}`;
    chip.hidden = mode() !== "host";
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
      sub.innerHTML = `<span class="sub-note"><b>${esc((g.icon || "") + " " + g.name)}</b>${g.blurb ? " — " + esc(g.blurb) : ""}</span>`;
      $("subbar").appendChild(sub);
    });
    if (!document.querySelector('#subbar .sub[data-for="night"]')) {
      const sub = document.createElement("div");
      sub.className = "sub"; sub.dataset.for = "night"; sub.hidden = true;
      sub.innerHTML = `<span class="sub-note">Plan each night: pick the game for each round and what it plays. The two <b>gamble rounds</b> are always there (after Round 2 and after Round 3). On the night, <b>Host</b> mode shows only that night's games.</span>`;
      $("subbar").appendChild(sub);
    }
  }
  function applyAll(){ ensureStages(); renderTabs(); renderTV(); renderChip(); if (N.view === "night") renderPlanner(); if (typeof updateTVLabel === "function") updateTVLabel(); }

  // Host mode: keep the open tool one of tonight's (called by host-help.js when the mode changes)
  function fixView(m){
    const v = N.view;
    if (m === "host" && !hostViews().includes(v)) { setView(hostViews()[0]); return true; }
    if (m === "build" && v === "wheel") { setView("night"); return true; }
    return false;
  }
  function viewOpened(v){
    N.view = v;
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
    return `<label class="np-pick">${esc(noun[0].toUpperCase() + noun.slice(1))} <select data-pick="${g.id}">${opts}</select></label>`;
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
      pick: () => picks()[g.id] || null,                      // tonight's saved set for this game (from the planner)
      buzz: () => (window.Buzz && Buzz.isOn()) ? Buzz : null,  // the phone buzzers (null when not connected)
      onBuzz: fn => { buzzFns.set(g.id, fn); },                // called whenever buzzes / buzzer state change (one per game)
      // a gachapon pull for a team; answer = { text } (with cat / value) turns it into a prize-question pull showing that answer
      gacha: (team, answer, cat, value) => window.Gacha ? Gacha.pull(team, answer ? "game" : "bonus", answer ? { answer, cat, value } : undefined) : null
    };
  }
  // buzzer changes reach every game that asked (on top of the page's own handler)
  const buzzFns = new Map();
  const pageBuzz = window.onBuzzChange;
  window.onBuzzChange = function(){
    if (typeof pageBuzz === "function") pageBuzz();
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
    viewOf, modeChanged(){ applyAll(); applyPicks(); if (window.MusicLib) MusicLib.render(); }, libsChanged(){ if (N.view === "night") renderPlanner(); }
  };

  /* ---------- styles ---------- */
  const css = document.createElement("style");
  css.textContent = `
  #viewSwitch .rb { display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; margin-right: 7px; padding: 0 4px; border-radius: 999px;
    background: var(--panel-2); color: var(--muted); font-size: 11px; font-weight: 800; vertical-align: 1px; }
  #viewSwitch button.on .rb { background: var(--here); color: var(--on-here); }
  .night-chip { margin-left: auto; align-self: center; background: transparent; border: 1px dashed var(--line); color: var(--muted); border-radius: 999px; padding: 6px 12px;
    font: 600 12px/1.2 "Helvetica Neue", "Segoe UI", system-ui, sans-serif; cursor: pointer; white-space: nowrap; }
  .night-chip b { color: var(--here); margin-right: 4px; }
  .night-chip i { color: #f0a08f; font-style: normal; }
  .night-chip:hover { border-color: var(--here); color: var(--ink); }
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
  .np-num.g { background: #F0BF17; color: #1a1300; }
  .np-num.f { background: var(--panel-2); color: var(--here); border: 1px solid var(--here); }
  .np-lbl { font-size: 11px; font-weight: 800; letter-spacing: 1.2px; text-transform: uppercase; color: var(--muted); margin-bottom: 4px; }
  .np-lock { margin-left: 6px; padding: 1px 7px; border-radius: 999px; border: 1px solid var(--line); font-size: 10px; letter-spacing: .5px; }
  .np-main select, .np-pick select { width: 100%; background: var(--field); color: var(--ink); border: 1px solid var(--line); border-radius: 8px; padding: 8px 9px; font: 700 14px inherit; font-family: inherit; }
  .np-main select:focus, .np-pick select:focus { outline: none; border-color: var(--accent); }
  .np-blurb { font-size: 12.5px; color: var(--muted); margin-top: 4px; line-height: 1.35; }
  .np-pick { display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: var(--muted); }
  .np-pick select { text-transform: none; letter-spacing: 0; font-size: 13px; }
  .np-notefield { display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: var(--muted); margin-top: 4px; }
  .np-notefield input { background: var(--field); color: var(--ink); border: 1px solid var(--line); border-radius: 8px; padding: 8px 9px; font: 600 14px inherit; font-family: inherit; text-transform: none; letter-spacing: 0; }
  .np-copy { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--muted); padding-top: 8px; border-top: 1px dashed var(--line); margin-top: 4px; }
  `;
  document.head.appendChild(css);

  /* ---------- start ---------- */
  function init(){
    ensureStages(); plannerEvents();
    G().onChange(applyAll);
    applyAll();
    loadPlans();
    // a new day (or 6 am) while the page is open: pick up the new night
    let lastNight = tonight();
    setInterval(() => { if (tonight() !== lastNight) { lastNight = tonight(); applyAll(); applyPicks(); } }, 60000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
