// games/super-gamble.js — SUPER GAMBLE.
//
// How it plays (one question at a time, ~10 a night):
//   1. The host clicks a question: it goes on the TV (question only) and the phone buzzers open.
//   2. The first team to buzz plays it (the buzzers close). Everyone else sits this one out.
//   3. The team types its bet on its phone (steps of 100) and sends it; it fills in on the laptop and the host confirms.
//      (Or the team says it and the host types it.) Max bet = the team's points, or the minimum ceiling (a setting,
//      e.g. 500) for teams below that, so a team at 0 can still play.
//   4. Lock the bet: the multiple-choice answers appear on the TV, colour-coded (A red, B blue, C yellow, D green).
//   5. The host clicks the answer the team gives. Right = they win the bet, wrong = they lose it. The TV shows the
//      right answer and the score math. 🎁 Prize questions (marked in Build) also pull a gachapon prize when answered right.
// Questions are made in Build → Super Gamble as saved sets; the night planner picks tonight's set.
//
// Built for a 50/50 lifeline later: play.hide lists answers taken off the board (see fiftyFifty()); the TV, laptop and
// phone already skip hidden answers. How teams earn a 50/50 is still to be decided, so there's no button for it yet.
(function () {
  const ID = "super-gamble";
  const CH = [ // answer colours: [letter, background, text]
    ["A", "#E5412D", "#FFF3E0"], ["B", "#2F7DE1", "#FFF3E0"], ["C", "#F0BF17", "#1a1300"], ["D", "#34A853", "#FFF3E0"]
  ];
  const blankQ = () => ({ q: "", choices: ["", "", "", ""], correct: 0, prize: false });
  const blankPlay = () => ({ used: [], cur: -1, sel: null, stage: "idle", team: null, wager: 0, phoneBet: null, picked: null, hide: [], result: null });
  const esc = s => { const d = document.createElement("div"); d.textContent = s == null ? "" : s; return d.innerHTML; };
  const num = n => Number(n || 0).toLocaleString();

  /* =================================================================================================== */
  /* LAPTOP                                                                                               */
  /* =================================================================================================== */
  // What the laptop keeps (saved on the server with api.data, so a refresh mid-game picks up where it was)
  const S = { loaded: false, set: { id: null, name: "" }, qs: [blankQ()], minCeil: 500, play: blankPlay(), sets: null };
  let el = null, api = null;

  const live = i => { const x = S.qs[i]; return x && x.choices.map((t, k) => ({ t: String(t || "").trim(), k })).filter(c => c.t); };
  const ready = i => { const x = S.qs[i]; const c = live(i) || []; return !!(x && x.q.trim() && c.length >= 2 && c.some(c2 => c2.k === x.correct)); };
  const team = () => S.play.team && api ? api.teams().find(t => t.id === S.play.team) : null;
  const maxBet = t => Math.max(0, t ? Math.max(t.score, S.minCeil) : S.minCeil);
  const playing = () => S.play.used.length > 0 || S.play.stage !== "idle";

  async function load(a){
    if (S.loaded) return;
    const d = await a.data.load().catch(() => null);
    if (d && Array.isArray(d.qs) && d.qs.length) {
      S.qs = d.qs.map(x => Object.assign(blankQ(), x, { choices: [0, 1, 2, 3].map(k => (x.choices || [])[k] || "") }));
      S.minCeil = Number.isFinite(Number(d.minCeil)) ? Number(d.minCeil) : 500;
      S.set = d.set && typeof d.set === "object" ? { id: d.set.id || null, name: d.set.name || "" } : { id: null, name: "" };
      S.play = Object.assign(blankPlay(), d.play || {});
    }
    S.loaded = true;
  }
  // working copy → server (and, after edits in Build, back into its saved set)
  let saveT = null, libT = null;
  function persist(edited){
    clearTimeout(saveT);
    saveT = setTimeout(() => api.data.save({ set: S.set, qs: S.qs, minCeil: S.minCeil, play: S.play }), 400);
    if (edited && S.set.id) { clearTimeout(libT); libT = setTimeout(saveToLib, 1200); }
  }
  const summary = () => S.qs.map(x => x.q.trim()).filter(Boolean).slice(0, 3).join(" · ").slice(0, 280);
  async function saveToLib(){
    if (!S.set.id) return;
    const d = await api.lib.save(S.set.id, S.set.name, { qs: S.qs, minCeil: S.minCeil }, summary(), S.qs.filter((x, i) => ready(i)).length).catch(() => ({}));
    if (d.ok && d.entry && d.entry.id !== S.set.id) { S.set.id = d.entry.id; persist(); }
    if (d.ok) { S.sets = null; if (typeof flashSaved === "function") flashSaved(); }
  }
  async function sets(){ if (!S.sets) S.sets = await api.lib.list().catch(() => []); return S.sets; }
  async function loadSet(id, quiet){
    const g = await api.lib.get(id).catch(() => null);
    if (!g || !g.data) { if (!quiet) api.toast("Couldn't load that set"); return false; }
    S.qs = (g.data.qs || []).map(x => Object.assign(blankQ(), x));
    if (!S.qs.length) S.qs = [blankQ()];
    S.minCeil = Number.isFinite(Number(g.data.minCeil)) ? Number(g.data.minCeil) : 500;
    S.set = { id: g.id, name: g.name };
    S.play = blankPlay();
    persist(); draw();
    if (!quiet) api.toast("Loaded ✓");
    return true;
  }
  async function newSet(name, copy){
    name = String(name || "").trim();
    if (!name) { api.toast("Type a name for the set first"); return; }
    const data = copy ? { qs: S.qs, minCeil: S.minCeil } : { qs: [blankQ()], minCeil: S.minCeil };
    const d = await api.lib.save(null, name, data, copy ? summary() : "", copy ? S.qs.filter((x, i) => ready(i)).length : 0).catch(() => ({}));
    if (!d.ok) { api.toast(d.error || "Couldn't save"); return; }
    if (!copy) { S.qs = [blankQ()]; S.play = blankPlay(); }
    S.set = { id: d.entry.id, name: d.entry.name }; S.sets = null;
    persist(); draw(); api.toast(copy ? "Saved to the library ✓" : "New set ✓ — add questions");
  }

  // ---- playing a question ----
  function tvData(){
    const p = S.play, x = S.qs[p.cur], t = team();
    if (p.stage === "idle" || !x) return { stage: "idle", total: S.qs.filter((q, i) => ready(i)).length, played: p.used.length };
    const d = { stage: p.stage, n: p.used.filter(i => i !== p.cur).length + 1, total: S.qs.filter((q, i) => ready(i)).length, q: x.q,
      team: t ? { name: t.name, color: t.color } : null, wager: p.wager };
    if (p.stage === "choices" || p.stage === "reveal") d.choices = x.choices.map((c, k) => ({ t: String(c || "").trim(), hide: p.hide.includes(k) }));
    if (p.stage === "reveal") Object.assign(d, { correct: x.correct, picked: p.picked, result: p.result });
    return d;
  }
  const tv = () => api.tv.show(tvData());
  function ask(i){
    if (!ready(i)) { api.toast("That question isn't finished (Build → Super Gamble)"); return; }
    Object.assign(S.play, { cur: i, sel: null, stage: "question", team: null, wager: 0, picked: null, hide: [], result: null });
    markPlayed();
    const bz = api.buzz(); if (bz) bz.newQuestion(true, { noTimer: true });   // fresh buzz round, open now, no answer countdown
    persist(); tv(); draw();
  }
  function setTeam(id){
    if (!["question", "wager"].includes(S.play.stage)) return;
    S.play.team = id; S.play.stage = "wager"; S.play.phoneBet = null;
    const t = team(); S.play.wager = Math.min(S.play.wager || 0, maxBet(t));
    // their phone shows a bet screen (steps of 100, up to their max); what they send fills in here
    const bz = api.buzz(); if (bz) { bz.close({ noTimer: true }); if (bz.isFb(id)) bz.wagerAsk(id, maxBet(t)); }
    persist(); tv(); draw();
  }
  function setWager(v){
    const t = team(); if (!t) return;
    S.play.wager = Math.max(0, Math.min(maxBet(t), Math.round(Number(v) || 0)));
    persist(); draw(true);
  }
  function lockWager(){
    if (S.play.stage !== "wager" || !team()) return;
    S.play.stage = "choices";
    const bz = api.buzz(); if (bz) bz.wagerLock(S.play.wager);   // the phone shows "Bet locked"
    persist(); tv(); draw();
  }
  const clearPhoneBet = () => { const bz = api && api.buzz(); if (bz) bz.wagerClear(); };
  async function pick(k){
    const p = S.play, x = S.qs[p.cur], t = team();
    if (p.stage !== "choices" || !x || !t || p.hide.includes(k)) return;
    const right = k === x.correct, delta = right ? p.wager : -p.wager, before = t.score;
    if (delta) api.addPoints(t.id, delta, "super gamble");
    p.picked = k; p.stage = "reveal"; p.result = { right, delta, before, after: before + delta, prize: null };
    if (!p.used.includes(p.cur)) p.used.push(p.cur);
    persist(); await tv(); draw();
    if (right && x.prize) {
      const pull = await api.gacha(t, { text: x.choices[x.correct] }, "Super Gamble", p.wager || null);
      if (pull) { p.result.prize = pull.prize || "a prize"; persist(); draw(); }
    }
  }
  function undo(){
    const p = S.play, t = team(); if (p.stage !== "reveal" || !p.result) return;
    if (p.result.delta && t) api.addPoints(t.id, -p.result.delta, "undo s.gamble");
    p.stage = "choices"; p.picked = null; p.result = null;
    persist(); tv(); draw();
    api.toast("Result undone \u2014 click the answer they gave (a prize already pulled stays; use Put back if needed)");
  }
  function skip(){
    // nobody buzzed / not playing it: show the right answer, no points
    const p = S.play; if (!S.qs[p.cur]) return;
    if (!p.used.includes(p.cur)) p.used.push(p.cur);
    Object.assign(p, { stage: "reveal", picked: null, team: null, wager: 0, result: { right: null, delta: 0 } });
    const bz = api.buzz(); if (bz) bz.close({ noTimer: true });
    clearPhoneBet();
    persist(); tv(); draw();
  }
  function next(){
    const from = S.play.cur, i = nextIndex(from);
    Object.assign(S.play, { cur: -1, stage: "idle", team: null, wager: 0, phoneBet: null, picked: null, hide: [], result: null });
    clearPhoneBet();
    if (i >= 0) { persist(); return startWhenClear(i); }
    const bz = api.buzz(); if (bz) bz.idle();
    persist(); tv(); draw(); api.toast("That was the last question");
  }
  // Starting while a prize animation is on the TV waits until it's off the screen (or Start now).
  let hold = null;   // { i, at }
  function startWhenClear(i){
    const left = api.prizeLeft ? api.prizeLeft() : 0;
    if (left < 400) { hold = null; return ask(i); }
    hold = { i, at: Date.now() + left };
    clearTimeout(hold.t); hold.t = setTimeout(() => { if (hold && hold.i === i) { hold = null; ask(i); } }, left);
    clearInterval(holdTick); holdTick = setInterval(() => { if (!hold) return clearInterval(holdTick); const c = el && el.querySelector("[data-hold-left]"); if (c) c.textContent = Math.max(0, Math.ceil((hold.at - Date.now()) / 1000)) + "s"; }, 250);
    draw();
  }
  let holdTick = null;
  function cancelHold(){ if (hold) { clearTimeout(hold.t); hold = null; draw(); } }
  const holdPanel = () => hold ? `<div class="hold-note">&#127873; <b>Question ${hold.i + 1}</b> starts when the prize is off the TV &mdash; <span data-hold-left>${Math.max(0, Math.ceil((hold.at - Date.now()) / 1000))}s</span></div>
        <div class="sg-row"><button class="mbtn primary" data-act="holdnow">Start now</button><button class="linkbtn" data-act="holdcancel">cancel</button></div>` : "";
  // Next: straight on to the next unplayed question (in order, after this one)
  function nextIndex(from){
    const n = S.qs.length;
    for (let k = 1; k <= n; k++) { const i = (from + k + n) % n; if (ready(i) && !S.play.used.includes(i) && i !== from) return i; }
    return -1;
  }

  // "Last played": the first question asked on a given day marks the set as played (like boards and song sets)
  function markPlayed(){
    if (!S.set.id) return;
    const key = "kavaSGPlayed:" + S.set.id, day = new Date().toDateString();
    try { if (localStorage.getItem(key) === day) return; localStorage.setItem(key, day); } catch (e) {}
    api.lib.played(S.set.id).then(() => { S.sets = null; }).catch(() => {});
  }
  // Reset this question: marks it unplayed again (scores don't change, like Jeopardy's resets)
  // (the one on now goes back to the start and off the TV too)
  function resetQuestion(i){
    const p = S.play;
    if (i === null || i === undefined || i < 0) return;
    p.used = p.used.filter(x => x !== i); p.sel = null;
    if (i === p.cur) {
      Object.assign(p, { cur: -1, stage: "idle", team: null, wager: 0, phoneBet: null, picked: null, hide: [], result: null });
      clearPhoneBet(); const bz = api.buzz(); if (bz) bz.idle();
      if (api.tv.isShowing()) tv();
    }
    persist(); draw(); api.toast("Question " + (i + 1) + " is unplayed again");
  }
  const resetTarget = () => S.play.cur >= 0 ? S.play.cur : (S.play.sel !== null && S.play.used.includes(S.play.sel) ? S.play.sel : null);
  // Reset board: every question unplayed, nothing open, the title back on the TV (scores don't change)
  function resetBoard(){
    if (!confirm(`Reset ${S.set.name ? "\u201C" + S.set.name + "\u201D" : "Super Gamble"}? Every question becomes unplayed. Scores don't change.`)) return;
    S.play = blankPlay(); clearPhoneBet();
    const bz = api.buzz(); if (bz) bz.idle();
    persist(); if (api.tv.isShowing()) tv(); draw();
  }
  // 50/50 (for later): take two wrong answers off the board while the team is choosing. Not on a button yet.
  function fiftyFifty(){
    const p = S.play, x = S.qs[p.cur]; if (p.stage !== "choices" || !x) return;
    const wrong = (live(p.cur) || []).filter(c => c.k !== x.correct && !p.hide.includes(c.k)).map(c => c.k);
    while (wrong.length > 1 && p.hide.length < 2) p.hide.push(wrong.splice(Math.floor(Math.random() * wrong.length), 1)[0]);
    persist(); tv(); draw();
  }

  // ---- laptop drawing ----
  let bar = null;
  function draw(soft){
    if (!el || !api) return;
    if (bar) bar.render();
    if (api.mode() === "build") return drawBuild();
    drawHost(soft);
  }
  function drawHost(soft){
    const p = S.play, x = S.qs[p.cur], t = team(), bz = api.buzz();
    if (soft && p.stage === "wager") { const o = el.querySelector("[data-wager-out]"); if (o) { o.textContent = num(p.wager); return; } }
    const tiles = S.qs.map((q, i) => `<button class="sg-tile ${p.used.includes(i) ? "used" : ""} ${i === p.cur || (p.stage === "idle" && i === p.sel) ? "on" : ""} ${ready(i) ? "" : "bad"}" data-ask="${i}" ${p.stage !== "idle" && i !== p.cur ? "disabled" : ""} title="${esc(q.q || "(not finished)")}">
      ${i + 1}${q.prize ? `<i title="Prize question">&#127873;</i>` : ""}</button>`).join("");
    let panel = "";
    if (p.stage === "idle" && p.sel !== null && p.used.includes(p.sel) && S.qs[p.sel]) panel = `<div class="sg-q">${esc(S.qs[p.sel].q)}</div>
        <div class="sg-note">Question ${p.sel + 1} has been played.</div>
        <div class="sg-row"><button class="mbtn primary" data-act="replay">Play it again</button><button class="mbtn" data-act="resetq" title="Marks it unplayed (scores don't change)">Reset this question</button><button class="linkbtn" data-act="unsel">cancel</button></div>`;
    else if (p.stage === "idle" && hold) panel = holdPanel();
    else if (p.stage === "idle") panel = `<div class="sg-note">${S.qs.some((q, i) => ready(i)) ? "Click a question number to put it on the TV. The buzzers open by themselves." : "No finished questions in this set. Make them in <b>Build &rarr; Super Gamble</b>."}</div>
        <div class="sg-row"><button class="mbtn" data-act="tvidle">Super Gamble title on the TV</button></div>`;
    else {
      const choiceList = x.choices.map((c, k) => String(c || "").trim() ? `<span class="sg-ch ${k === x.correct ? "right" : ""} ${p.hide.includes(k) ? "gone" : ""}" style="--bg:${CH[k][1]};--fg:${CH[k][2]}"><b>${CH[k][0]}</b>${esc(c)}${k === x.correct ? " &#10003;" : ""}</span>` : "").join("");
      panel = `<div class="sg-q">${x.prize ? `<span class="sg-prize">&#127873; Prize question</span>` : ""}${esc(x.q)}</div><div class="sg-chs">${choiceList}</div>`;
      if (p.stage === "question") {
        const first = bz && bz.order[0], ft = first && api.teams().find(tm => tm.id === first.team);
        panel += `<div class="sg-step"><span class="sg-sn">1</span><div>
          ${bz ? (ft ? `<b>${esc(ft.name)}</b> buzzed first.` : bz.state.open ? `<span class="sg-live">Buzzers open</span> waiting for the first buzz&hellip;` : `<button class="mbtn primary" data-act="open">Open buzzers</button>`)
            : `Phone buzzers aren't connected (<b>Buzzers</b>, bottom left). Pick the team by hand:`}
          <div class="sg-row">${api.teams().map(tm => `<button class="mbtn ${ft && ft.id === tm.id ? "primary" : ""}" data-team="${esc(tm.id)}"><i class="dot" style="background:${esc(tm.color)}"></i>${esc(tm.name)}</button>`).join("")}</div>
          <div class="sg-row"><button class="mbtn" data-act="skip" title="Shows the right answer on the TV, no points">Nobody / skip &rarr; show answer</button></div></div></div>`;
      }
      if (p.stage === "wager" && t) {
        const mx = maxBet(t);
        const onPhone = bz && bz.isFb(t.id), pb = p.phoneBet;
        panel += `<div class="sg-step"><span class="sg-sn">2</span><div>
          <div><i class="dot" style="background:${esc(t.color)}"></i><b>${esc(t.name)}</b> is playing &mdash; ${num(t.score)} points. Max bet <b>${num(mx)}</b>${t.score < S.minCeil ? ` (minimum ceiling)` : ""}.
            <button class="linkbtn" data-act="changeteam">change team</button></div>
          ${onPhone ? `<div class="sg-phone ${pb !== null ? "got" : ""}">&#128241; ${pb !== null ? `Their phone sent <b>${num(pb)}</b> &mdash; check it and lock it in (or type a different number).` : `Waiting for their bet on their phone&hellip; (or type what they say)`}</div>` : ""}
          <div class="sg-row sg-wager"><input type="number" class="edit-in" data-f="wager" min="0" max="${mx}" step="50" value="${p.wager || ""}" placeholder="Their bet">
            <button class="mbtn" data-wq="0.25">25%</button><button class="mbtn" data-wq="0.5">Half</button><button class="mbtn" data-wq="1">All in (${num(mx)})</button></div>
          <div class="sg-row"><button class="mbtn primary" data-act="lock">Lock bet <b data-wager-out>${num(p.wager)}</b> &amp; show the answers</button></div></div></div>`;
      }
      if (p.stage === "choices" && t) panel += `<div class="sg-step"><span class="sg-sn">3</span><div>
          <div><b>${esc(t.name)}</b> bet <b>${num(p.wager)}</b>. Click the answer they give:</div>
          <div class="sg-picks">${x.choices.map((c, k) => String(c || "").trim() && !p.hide.includes(k) ? `<button class="sg-pick" data-pick="${k}" style="--bg:${CH[k][1]};--fg:${CH[k][2]}"><b>${CH[k][0]}</b>${esc(c)}</button>` : "").join("")}</div>
          <div class="sg-row"><button class="linkbtn" data-act="rewager">&larr; change the bet</button></div></div></div>`;
      if (p.stage === "reveal") {
        const r = p.result || {};
        panel += `<div class="sg-step"><span class="sg-sn">&#10003;</span><div>
          ${r.right === null || !t ? `Answer shown on the TV. No points.`
            : `<div class="sg-res ${r.right ? "win" : "lose"}">${r.right ? "Right!" : "Wrong."} ${esc(t.name)}: ${num(r.before)} ${r.delta >= 0 ? "+" : "&minus;"} ${num(Math.abs(r.delta))} = <b>${num(r.after)}</b></div>`}
          ${r.prize ? `<div class="sg-note">&#127873; Prize pulled: <b>${esc(r.prize)}</b> (on the TV next)</div>` : ""}
          <div class="sg-row"><button class="mbtn primary" data-act="next">${nextIndex(p.cur) >= 0 ? "Next question &rarr;" : "Done &mdash; back to the questions"}</button>${t && r.right !== null ? `<button class="mbtn" data-act="undo" title="Takes the points back off and lets you click the answer again">Undo result</button>` : ""}</div></div></div>`;
      }
    }
    el.innerHTML = `<div class="sg">
      <div class="sg-top"><span class="sg-count">${p.used.length} of ${S.qs.filter((q, i) => ready(i)).length} played &middot; min. ceiling ${num(S.minCeil)}</span></div>
      <div class="sg-board">${tiles}</div>
      <div class="sg-card">${panel}</div>
      <div class="jp-foot">
        <span class="jp-hint">Click a question to put it on the TV. Played questions are crossed out: click one to play it again or reset it.</span>
        <button class="mbtn warn" data-act="resetcur" ${resetTarget() !== null ? "" : "disabled"} title="The question on now (or a played one you clicked) goes back to unplayed. Scores don't change.">Reset this question</button>
        <button class="mbtn warn" data-act="resetall" ${p.used.length || p.stage !== "idle" ? "" : "disabled"}>Reset board</button>
      </div></div>`;
  }
  function drawBuild(){
    if (el.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const qcard = (x, i) => `<div class="sg-edit ${x.prize ? "prize" : ""}" data-i="${i}">
      <div class="sg-eh"><b>${i + 1}</b>${ready(i) ? "" : `<span class="sg-warn">not finished</span>`}
        <label class="sg-pz"><input type="checkbox" data-f="prize" data-i="${i}" ${x.prize ? "checked" : ""}> &#127873; Prize question</label>
        <button class="mbtn" data-move="-1" data-i="${i}" ${i ? "" : "disabled"} title="Move up">&uarr;</button><button class="mbtn" data-move="1" data-i="${i}" ${i < S.qs.length - 1 ? "" : "disabled"} title="Move down">&darr;</button>
        <button class="rm-song" data-rm="${i}" title="Remove this question">&times;</button></div>
      <textarea class="edit-in" data-f="q" data-i="${i}" rows="2" placeholder="Question (e.g. What color is the top of a normal Poké Ball?)">${esc(x.q)}</textarea>
      <div class="sg-eopts">${x.choices.map((c, k) => `<div class="sg-eopt ${k === x.correct ? "right" : ""}">
        <button class="sg-lt" data-correct="${k}" data-i="${i}" style="--bg:${CH[k][1]};--fg:${CH[k][2]}" title="Mark ${CH[k][0]} as the right answer">${k === x.correct ? "&#10003;" : CH[k][0]}</button>
        <input class="edit-in" data-f="c${k}" data-i="${i}" value="${esc(c)}" placeholder="Answer ${CH[k][0]}${k > 1 ? " (optional)" : ""}"></div>`).join("")}</div>
    </div>`;
    el.innerHTML = `<div class="sg">
      <div class="sg-card sg-lib">
        <div class="sg-row"><label class="sg-ceil">Minimum ceiling: teams with fewer points can still bet up to <input class="edit-in" type="number" data-f="minceil" min="0" step="100" value="${S.minCeil}"> points</label></div>
        <div class="sg-note tool-hint">Click a coloured letter to mark the right answer; leave C and D empty for a 2-answer question. About 10 questions makes a round.</div>
      </div>
      ${S.qs.map(qcard).join("")}
      <button class="mbtn primary" data-act="addq">+ Add a question</button>
    </div>`;
  }
  function wire(){
    el.addEventListener("click", async e => {
      const b = e.target.closest("button"); if (!b || b.disabled) return;
      const d = b.dataset, i = d.i !== undefined ? +d.i : null;
      if (d.ask !== undefined) {
        const i = +d.ask;
        // a played question: offer to play it again or reset it (like a used Jeopardy question)
        if (S.play.stage === "idle" && S.play.used.includes(i)) { S.play.sel = i; draw(); } else if (S.play.stage === "idle") startWhenClear(i); else ask(i);
      }
      else if (d.team) setTeam(d.team);
      else if (d.wq) { const t = team(); if (t) setWager(Number(d.wq) === 1 ? maxBet(t) : Math.round(maxBet(t) * Number(d.wq) / 50) * 50); draw(); }
      else if (d.pick !== undefined) pick(+d.pick);
      else if (d.correct !== undefined) { S.qs[i].correct = +d.correct; persist(true); drawBuild(); }
      else if (d.move) { const j = i + +d.move; [S.qs[i], S.qs[j]] = [S.qs[j], S.qs[i]]; persist(true); drawBuild(); }
      else if (d.rm !== undefined) { const x = S.qs[+d.rm]; if ((x.q || x.choices.some(Boolean)) && !confirm(`Remove question ${+d.rm + 1}?`)) return; S.qs.splice(+d.rm, 1); if (!S.qs.length) S.qs.push(blankQ()); persist(true); drawBuild(); }
      else switch (d.act) {
        case "open": { const bz = api.buzz(); if (bz) bz.open({ noTimer: true }); break; }
        case "skip": skip(); break;
        case "lock": lockWager(); break;
        case "changeteam": Object.assign(S.play, { stage: "question", team: null, phoneBet: null }); clearPhoneBet(); persist(); tv(); draw(); break;
        case "rewager": { S.play.stage = "wager"; S.play.phoneBet = null; const bz = api.buzz(), t = team(); if (bz && t && bz.isFb(t.id)) bz.wagerAsk(t.id, maxBet(t)); persist(); tv(); draw(); break; }
        case "next": next(); break;
        case "replay": { const i = S.play.sel; S.play.sel = null; startWhenClear(i); break; }
        case "holdnow": { const k = hold && hold.i; cancelHold(); if (k !== null && k !== undefined) ask(k); break; }
        case "holdcancel": cancelHold(); break;
        case "resetq": resetQuestion(S.play.sel); break;
        case "resetcur": resetQuestion(resetTarget()); break;
        case "unsel": S.play.sel = null; draw(); break;
        case "resetall": resetBoard(); break;
        case "undo": undo(); break;
        case "tvidle": api.tv.show(tvData()); break;
        case "addq": S.qs.push(blankQ()); persist(true); drawBuild(); { const ts = el.querySelectorAll('textarea[data-f="q"]'); if (ts.length) ts[ts.length - 1].focus(); } break;
      }
    });
    el.addEventListener("change", async e => {
      const f = e.target.dataset.f, i = e.target.dataset.i !== undefined ? +e.target.dataset.i : null;
      if (f === "prize") { S.qs[i].prize = e.target.checked; persist(true); drawBuild(); }
      else if (f === "wager") e.target.value = S.play.wager || "";   // show the capped bet (no redraw: the next click must land)
    });
    el.addEventListener("input", e => {
      const f = e.target.dataset.f, i = e.target.dataset.i !== undefined ? +e.target.dataset.i : null;
      if (f === "q") S.qs[i].q = e.target.value;
      else if (f && /^c[0-3]$/.test(f)) S.qs[i].choices[+f[1]] = e.target.value;
      else if (f === "minceil") S.minCeil = Math.max(0, Math.round(Number(e.target.value) || 0));
      else if (f === "wager") { setWager(e.target.value); return; }
      else return;
      persist(true);
      const card = e.target.closest(".sg-edit");   // "not finished" tag follows as you type
      if (card) { const w = card.querySelector(".sg-warn"), ok = ready(i); if (ok && w) w.remove(); else if (!ok && !w) card.querySelector(".sg-eh b").insertAdjacentHTML("afterend", `<span class="sg-warn">not finished</span>`); }
    });
    // Enter in the bet box locks it
    el.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.dataset.f === "wager") { setWager(e.target.value); lockWager(); } });
  }
  // the first buzz picks the team; a bet sent from the team's phone fills in the bet box
  function onBuzz(){
    const bz = api && api.buzz();
    if (bz && S.play.stage === "question" && bz.order[0]) setTeam(bz.order[0].team);
    else if (S.play.stage === "question") draw();
    else if (bz && S.play.stage === "wager" && S.play.team) {
      const b = bz.bidFor(S.play.team);
      if (b !== null && b !== S.play.phoneBet) { S.play.phoneBet = b; S.play.wager = Math.min(maxBet(team()), b); persist(); draw(); }
    }
  }

  /* =================================================================================================== */
  /* REGISTER                                                                                             */
  /* =================================================================================================== */
  KavaGames.register({
    id: ID,
    name: "Super Gamble",
    icon: "\u{1F4B0}",
    round: true,
    library: true, libraryNoun: "question set",
    // shown under the picker in the night planner
    readiness: e => { const n = Number(e.count) || 0; return { text: `${n} question${n === 1 ? "" : "s"} ready`, full: n >= 10, zero: !n }; },
    blurb: "Multiple choice: first buzz bets up to their points, then picks A–D. Right wins the bet, wrong loses it.",
    tvLabel: "Super Gamble",

    async open(area, a){
      api = a;
      if (el !== area) { el = area; wire(); a.onBuzz(onBuzz); }
      if (!bar && a.setBar) bar = a.setBar({
        noun: "question set", nouns: "question sets", example: "December 18 — Video games", hostLabel: "Tonight's set",
        list: () => S.sets, refresh: () => { sets().then(() => bar && bar.render()); }, cur: () => S.set.id ? S.set : null,
        detail: e => (e.count || 0) + " ready",
        hasContent: () => S.qs.some(x => x.q || x.choices.some(Boolean)),
        load: async id => {
          if (api.mode() === "host" && playing() && !confirm("Load this set? Tonight's Super Gamble progress starts over.")) return;
          await saveToLib(); await loadSet(id);
        },
        saveAs: name => newSet(name, true), newBlank: name => newSet(name, false),
        duplicate: async name => { await saveToLib(); await newSet(name, true); },
        rename: async name => { await api.lib.rename(S.set.id, name); S.set.name = name; S.sets = null; persist(); },
        remove: async () => { await api.lib.del(S.set.id); S.set = { id: null, name: "" }; S.sets = null; persist(); draw(); api.toast("Deleted"); }
      });
      await load(a);
      // Host: tonight's planned set loads by itself before anything is played
      const pk = a.pick();
      if (a.mode() === "host" && pk && pk !== S.set.id && !playing()) await loadSet(pk, true).then(ok => { if (ok) a.toast("Tonight's Super Gamble set loaded: " + S.set.name); });
      // Build: the night planner's "Edit" opens a saved set here
      const want = a.takeEdit ? a.takeEdit() : null;
      if (want && want !== S.set.id) { await saveToLib(); await loadSet(want); }
      draw();
    },
    showOnTV(a){ api = a; return load(a).then(() => a.tv.show(tvData())); },
    reset(a){ api = a; S.play = blankPlay(); clearPhoneBet(); persist(); if (a.tv.isShowing()) a.tv.show(tvData()); draw(); },

    /* ---------------- TV ---------------- */
    tv: {
      render(box, d, H){
        d = d || { stage: "idle" };
        const prev = box.dataset.stage || "", stage = d.stage;
        box.dataset.stage = stage;
        if (stage === "idle") {
          box.innerHTML = `<div class="sgtv sgtv-idle"><div class="sgtv-logo">Super<br>Gamble</div>
            ${d.total ? `<div class="sgtv-sub">${d.played ? d.played + " of " + d.total + " played" : d.total + " questions"}</div>` : ""}</div>`;
          return;
        }
        const tm = d.team ? `<span class="sgtv-team"><i style="background:${H.esc(d.team.color || "#F36F03")}"></i>${H.esc(d.team.name)}</span>` : "";
        let mid = "";
        if (stage === "question") mid = `<div class="sgtv-buzz">Buzz in!</div>`;
        if (stage === "wager") mid = `<div class="sgtv-bet">${tm}<span class="sgtv-pulse">is placing a bet&hellip;</span></div>`;
        if (stage === "choices" || stage === "reveal") {
          const r = d.result || {};
          mid = (tm ? `<div class="sgtv-bet">${tm}<span>bets</span><b>${Number(d.wager || 0).toLocaleString()}</b></div>` : "") +
            `<div class="sgtv-grid">${(d.choices || []).map((c, k) => c.t ? `<div class="sgtv-ch ${c.hide ? "gone" : ""} ${stage === "reveal" ? (k === d.correct ? "right" : k === d.picked ? "wrong" : "dim") : ""}"
              style="--bg:${CH[k][1]};--fg:${CH[k][2]};--d:${k * .12}s"><b>${CH[k][0]}</b><span>${H.esc(c.t)}</span>${stage === "reveal" && k === d.correct ? `<em>&#10003;</em>` : stage === "reveal" && k === d.picked ? `<em>&#10007;</em>` : ""}</div>` : "").join("")}</div>` +
            (stage === "reveal" && r.right !== null && r.right !== undefined && d.team ? `<div class="sgtv-math ${r.right ? "win" : "lose"}"><span class="a">${Number(r.before).toLocaleString()}</span>
              <span class="b">${r.delta >= 0 ? "+" : "&minus;"}${Math.abs(r.delta).toLocaleString()}</span><span class="c">= ${Number(r.after).toLocaleString()}</span></div>` : "");
        }
        box.innerHTML = `<div class="sgtv sgtv-${stage}">
          <div class="sgtv-head"><span class="sgtv-mini">Super Gamble</span><span>Question ${d.n} of ${d.total}</span></div>
          <div class="sgtv-q">${H.esc(d.q)}</div>${mid}</div>`;
        const q = box.querySelector(".sgtv-q"), n = String(d.q || "").length;
        q.style.fontSize = n < 50 ? "8vh" : n < 90 ? "6.6vh" : n < 140 ? "5.4vh" : "4.4vh";
        if (H.isNew && prev !== stage) {
          if (stage === "question") H.ding();
          if (stage === "choices") H.chime();
          if (stage === "reveal" && d.result) { if (d.result.right) { H.fanfare(); H.confetti(); } else if (d.result.right === false) H.buzzer(); }
        }
      },
      css: `
        .sgtv { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3vh; padding:4vh 5vw; text-align:center; min-height:0; }
        .sgtv-idle { gap:4vh; }
        .sgtv-logo { font-family:var(--groovy); font-size:17vh; line-height:.95; color:var(--orange); -webkit-text-stroke:.6vh var(--ink); paint-order:stroke fill; text-shadow:1.2vh 1.2vh 0 var(--sun); transform:rotate(-3deg); }
        .sgtv-rules, .sgtv-sub { font-family:var(--round); font-weight:700; font-size:3.6vh; letter-spacing:.3vh; text-transform:uppercase; color:var(--cream); }
        .sgtv-sub { color:var(--sun); }
        .sgtv-head { display:flex; gap:2vw; align-items:baseline; font-family:var(--round); font-weight:700; font-size:3vh; letter-spacing:.3vh; text-transform:uppercase; color:var(--cream); }
        .sgtv-mini { font-family:var(--groovy); text-transform:none; letter-spacing:0; font-size:4.4vh; color:var(--orange); -webkit-text-stroke:.25vh var(--ink); paint-order:stroke fill; }
        .sgtv-q { background:var(--cream); color:var(--ink); border:.7vh solid var(--ink); border-radius:3vh; padding:3.4vh 4vw; max-width:88vw; font-family:var(--round); font-weight:700; line-height:1.12;
          box-shadow:1.2vh 1.2vh 0 var(--orange), 1.8vh 1.8vh 0 var(--ink); animation: vpop .5s cubic-bezier(.2,1.5,.4,1); }
        .sgtv-choices .sgtv-q, .sgtv-reveal .sgtv-q { padding:2.2vh 3vw; }
        .sgtv-buzz { font-family:var(--groovy); font-size:10vh; color:var(--sun); -webkit-text-stroke:.45vh var(--ink); paint-order:stroke fill; text-shadow:.9vh .9vh 0 var(--ink); animation: sgpulse 1s ease-in-out infinite; }
        @keyframes sgpulse { 50% { transform:scale(1.08); } }
        .sgtv-bet { display:flex; align-items:center; gap:1.6vw; font-family:var(--round); font-weight:700; font-size:4.4vh; color:var(--cream); text-transform:uppercase; letter-spacing:.2vh; animation: vpop .45s cubic-bezier(.2,1.5,.4,1); }
        .sgtv-bet b { font-family:var(--groovy); font-size:9vh; color:var(--orange); -webkit-text-stroke:.4vh var(--ink); paint-order:stroke fill; text-shadow:.8vh .8vh 0 var(--sun); letter-spacing:0; }
        .sgtv-team { display:inline-flex; align-items:center; gap:1vw; color:var(--sun); -webkit-text-stroke:.2vh var(--ink); paint-order:stroke fill; }
        .sgtv-team i { width:3.6vh; height:3.6vh; border-radius:50%; border:.4vh solid var(--ink); }
        .sgtv-pulse { display:inline-block; animation: sgpulse 1.2s ease-in-out infinite; }
        .sgtv-grid { display:grid; grid-template-columns:1fr 1fr; gap:2.4vh 2vw; width:min(90vw, 160vh); }
        .sgtv-ch { position:relative; display:flex; align-items:center; gap:1.6vw; background:var(--bg); color:var(--fg); border:.7vh solid var(--ink); border-radius:2.4vh; padding:2.2vh 2vw;
          box-shadow:.9vh .9vh 0 var(--ink); font-family:var(--round); font-weight:700; font-size:5.2vh; line-height:1.1; text-align:left; opacity:0; animation: sgin .45s var(--d) cubic-bezier(.2,1.4,.4,1) forwards; transition: opacity .4s, transform .4s, filter .4s; }
        .sgtv-ch b { flex:0 0 auto; display:flex; align-items:center; justify-content:center; width:8vh; height:8vh; border-radius:50%; background:var(--fg); color:var(--bg); font-family:var(--groovy); font-size:5.6vh; border:.5vh solid var(--ink); }
        .sgtv-ch em { position:absolute; right:-2vh; top:-3vh; font-style:normal; font-size:7vh; width:9vh; height:9vh; border-radius:50%; display:flex; align-items:center; justify-content:center; background:var(--cream); color:var(--leaf); border:.6vh solid var(--ink); }
        .sgtv-ch.wrong em { color:#d8352a; }
        .sgtv-ch.gone { visibility:hidden; }
        .sgtv-reveal .sgtv-ch { opacity:1; animation:none; }
        .sgtv-ch.dim { opacity:.28 !important; filter:saturate(.4); }
        .sgtv-ch.right { transform:scale(1.06); box-shadow:0 0 0 .8vh var(--cream), 0 0 6vh 2vh rgba(240,191,23,.8); z-index:1; animation: sgwin .8s ease-out; }
        .sgtv-ch.wrong { opacity:.75 !important; animation: sgshake .5s ease-in-out; }
        @keyframes sgin { from { opacity:0; transform:translateY(5vh) scale(.85); } to { opacity:1; transform:none; } }
        @keyframes sgwin { 0% { transform:scale(1); } 40% { transform:scale(1.14); } 100% { transform:scale(1.06); } }
        @keyframes sgshake { 20% { transform:translateX(-1.4vw); } 40% { transform:translateX(1.2vw); } 60% { transform:translateX(-.8vw); } 80% { transform:translateX(.5vw); } }
        .sgtv-math { display:flex; align-items:baseline; gap:1.6vw; font-family:var(--groovy); font-size:8vh; line-height:1; -webkit-text-stroke:.4vh var(--ink); paint-order:stroke fill; }
        .sgtv-math .a { color:var(--orange); text-shadow:.8vh .8vh 0 var(--sun); opacity:0; animation: sgin .5s .5s forwards; }
        .sgtv-math .b { opacity:0; animation: sgin .5s 1s forwards; }
        .sgtv-math.win .b { color:var(--neon); } .sgtv-math.lose .b { color:#e5241b; }
        .sgtv-math .c { color:var(--orange); text-shadow:.8vh .8vh 0 var(--sun); opacity:0; animation: sgin .55s 1.6s cubic-bezier(.2,1.6,.4,1) forwards; }`
    },

    /* ---------------- phone remote ---------------- */
    remote: {
      view(a){
        api = a;
        const p = S.play, x = S.qs[p.cur], t = team();
        if (p.stage === "idle") return { cards: [{ title: "Super Gamble — pick a question", text: S.set.name || "",
          buttons: S.qs.map((q, i) => ready(i) && !p.used.includes(i) ? [String(i + 1) + (q.prize ? " \u{1F381}" : ""), "ask", [i]] : null).filter(Boolean) }] };
        const head = { title: "Question " + (p.cur + 1) + (x.prize ? " \u{1F381}" : ""), text: x.q, note: "Answer: " + CH[x.correct][0] + " — " + x.choices[x.correct] };
        if (p.stage === "question") return { cards: [head, { title: "Who buzzed first?", buttons: a.teams().map(tm => [tm.name, "team", [tm.id]]).concat([["Nobody → show answer", "skip"]]) }] };
        if (p.stage === "wager") { const mx = maxBet(t); return { cards: [head, { title: (t ? t.name : "") + " bets: " + num(p.wager), note: "Max " + num(mx) + (p.phoneBet !== null ? " \u00B7 their phone sent " + num(p.phoneBet) : ""),
          buttons: [["+100", "wadd", [100]], ["+500", "wadd", [500]], ["+1,000", "wadd", [1000]], ["Half", "wset", [Math.round(mx / 2 / 50) * 50]], ["All in", "wset", [mx]], ["Clear", "wset", [0]], ["Lock bet → show answers", "lock", [], "primary"]] }] }; }
        if (p.stage === "choices") return { cards: [head, { title: (t ? t.name : "") + " bet " + num(p.wager) + " — their answer?",
          buttons: x.choices.map((c, k) => String(c || "").trim() && !p.hide.includes(k) ? [CH[k][0] + ". " + c, "pick", [k]] : null).filter(Boolean) }] };
        const r = p.result || {};
        return { cards: [head, { title: r.right === null || !t ? "Answer shown" : (r.right ? "Right! " : "Wrong. ") + t.name + ": " + num(r.after), buttons: [["Next question", "next", [], "primary"]] }] };
      },
      run(fn, args, a){
        api = a;
        if (fn === "ask") ask(+args[0]);
        else if (fn === "team") setTeam(args[0]);
        else if (fn === "skip") skip();
        else if (fn === "wadd") setWager(S.play.wager + Number(args[0] || 0));
        else if (fn === "wset") setWager(args[0]);
        else if (fn === "lock") lockWager();
        else if (fn === "pick") pick(+args[0]);
        else if (fn === "next") next();
        draw();
      }
    },

    sheet: [
      { key: "set", title: "Tonight's Super Gamble set", text: "Check <b>Tonight's set</b> at the top (the night plan loads it by itself)." },
      { key: "play", title: "Play Super Gamble", text: "Click a number &rarr; first buzz plays &rarr; type their bet &rarr; <b>Lock bet</b> &rarr; click their answer &rarr; <b>Next question</b>." }
    ],
    tour: { name: "Super Gamble", steps: [
      [null, "Super Gamble", "Multiple choice with a bet. Questions are made in <b>Build &rarr; Super Gamble</b> as saved sets; the night plan picks tonight's."],
      [".gstage:not([hidden]) .sg-board", "Pick a question", "Click a number: the question goes on the TV and the phone buzzers open. &#127873; marks prize questions (only you can see that)."],
      [".gstage:not([hidden]) .sg-card", "Buzz, bet, answer", "The first team to buzz plays. Type their bet (max = their points, or the minimum ceiling), <b>Lock bet</b>, and the colour-coded answers appear. Click the answer they give: right wins the bet, wrong loses it."]
    ]}
  });

  /* ---------------- laptop styles ---------------- */
  if (KavaGames.page === "host") {
    const css = document.createElement("style");
    css.textContent = `
      .sg { display:flex; flex-direction:column; gap:14px; max-width:1100px; width:100%; margin:0 auto; }
      .sg-top { display:flex; align-items:center; gap:14px; flex-wrap:wrap; }
      .sg-count { margin-left:auto; color:var(--muted); font-size:13px; }
      .sg-setpick { display:inline-flex; align-items:center; gap:8px; font-size:11px; font-weight:800; letter-spacing:1.2px; text-transform:uppercase; color:var(--muted); }
      .sg-setpick select, .sg-setpick input { background:var(--field); color:var(--ink); border:1px solid var(--line); border-radius:8px; padding:7px 9px; font:700 14px inherit; font-family:inherit; text-transform:none; letter-spacing:0; min-width:240px; }
      .sg-board { display:grid; grid-template-columns:repeat(auto-fill, minmax(64px, 1fr)); gap:8px; }
      .sg-tile { position:relative; height:58px; border-radius:10px; background:var(--panel-2); border:1px solid var(--line); color:var(--accent); font:900 22px/1 inherit; font-family:inherit; cursor:pointer; }
      .sg-tile i { position:absolute; right:5px; bottom:3px; font-size:13px; font-style:normal; }
      .sg-tile:hover:not(:disabled) { border-color:var(--accent); }
      .sg-tile.on { border-color:var(--here); color:var(--here); box-shadow:inset 0 0 0 2px var(--here); }
      .sg-tile.used { color:var(--muted); opacity:.45; text-decoration:line-through; }
      .sg-tile.bad { color:var(--bad-ink); border-style:dashed; }
      .sg-tile:disabled { cursor:not-allowed; }
      .sg-card { background:var(--panel); border:1px solid var(--line); border-radius:14px; padding:16px 18px; display:flex; flex-direction:column; gap:12px; }
      .sg-q { font-size:21px; font-weight:700; line-height:1.3; }
      .sg-prize { display:inline-block; margin-right:10px; padding:2px 9px; border-radius:999px; background:var(--here); color:var(--on-here); font-size:12px; font-weight:800; vertical-align:3px; }
      .sg-chs { display:flex; flex-wrap:wrap; gap:6px; }
      .sg-ch { display:inline-flex; align-items:center; gap:7px; padding:5px 10px 5px 5px; border-radius:8px; background:var(--panel-2); border:1px solid var(--line); font-size:14px; }
      .sg-ch b { width:24px; height:24px; border-radius:50%; display:inline-flex; align-items:center; justify-content:center; background:var(--bg); color:var(--fg); font-size:12px; }
      .sg-ch.right { border-color:var(--good); color:var(--good-ink); font-weight:700; }
      .sg-ch.gone { opacity:.3; text-decoration:line-through; }
      .sg-step { display:grid; grid-template-columns:34px 1fr; gap:12px; align-items:start; padding-top:12px; border-top:1px dashed var(--line); font-size:15px; line-height:1.5; }
      .sg-sn { width:30px; height:30px; border-radius:50%; background:var(--here); color:var(--on-here); display:flex; align-items:center; justify-content:center; font-weight:900; }
      .sg-row { display:flex; gap:8px; flex-wrap:wrap; align-items:center; margin-top:8px; }
      .sg-row .dot, .sg-step .dot { display:inline-block; width:10px; height:10px; border-radius:50%; margin-right:6px; }
      .sg-live { display:inline-block; padding:3px 10px; border-radius:999px; background:var(--good); color:var(--on-good); font-weight:800; font-size:12px; margin-right:6px; }
      .sg-wager input { width:150px; font-size:18px; font-weight:800; text-align:center; }
      .sg-phone { margin-top:8px; padding:8px 12px; border-radius:9px; background:var(--panel-2); border:1px dashed var(--line); color:var(--muted); }
      .sg-phone.got { border:1px solid var(--here); color:var(--ink); }
      .sg-picks { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px; }
      .sg-pick { display:flex; align-items:center; gap:10px; text-align:left; background:var(--bg); color:var(--fg); border:2px solid rgba(0,0,0,.35); border-radius:10px; padding:12px 14px; font:800 16px/1.2 inherit; font-family:inherit; cursor:pointer; }
      .sg-pick b { width:30px; height:30px; border-radius:50%; background:var(--fg); color:var(--bg); display:inline-flex; align-items:center; justify-content:center; flex:0 0 auto; }
      .sg-pick:hover { filter:brightness(1.12); }
      .sg-res { font-size:20px; font-weight:800; } .sg-res.win { color:var(--good); } .sg-res.lose { color:var(--bad-ink); }
      .sg-note { color:var(--muted); font-size:13.5px; line-height:1.45; } .sg-note b { color:var(--ink); }
      .linkbtn { background:none; border:none; color:var(--accent); cursor:pointer; font:600 13px inherit; font-family:inherit; text-decoration:underline; padding:0 4px; }
      .sg-lib .sg-row { margin-top:0; }
      .sg-ceil { font-size:14px; color:var(--muted); } .sg-ceil input { width:100px; text-align:center; margin:0 4px; }
      .sg-edit { background:var(--panel); border:1px solid var(--line); border-radius:14px; padding:12px 14px; display:flex; flex-direction:column; gap:8px; }
      .sg-edit.prize { border-color:var(--here); }
      .sg-eh { display:flex; align-items:center; gap:8px; }
      .sg-eh > b { font-size:18px; color:var(--accent); min-width:26px; }
      .sg-warn { font-size:11px; font-weight:800; letter-spacing:.8px; text-transform:uppercase; color:var(--bad-ink); }
      .sg-pz { margin-left:auto; display:inline-flex; align-items:center; gap:6px; font-size:13px; font-weight:700; color:var(--here); cursor:pointer; }
      .sg-eh .mbtn { padding:4px 9px; }
      .sg-edit textarea { width:100%; resize:vertical; font-size:15px; }
      .sg-eopts { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
      .sg-eopt { display:flex; align-items:center; gap:8px; }
      .sg-eopt input { flex:1; }
      .sg-eopt.right input { border-color:var(--good); }
      .sg-lt { flex:0 0 auto; width:34px; height:34px; border-radius:50%; background:var(--bg); color:var(--fg); border:2px solid rgba(0,0,0,.35); font:900 15px inherit; font-family:inherit; cursor:pointer; }
      .sg-eopt.right .sg-lt { box-shadow:0 0 0 3px var(--good); }`;
    document.head.appendChild(css);
  }
})();
