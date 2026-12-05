// games/closest-wins.js — CLOSEST WINS.
//
// How it plays (one question at a time):
//   1. The host clicks a question: it goes on the TV with a countdown, and every team's phone shows a number box.
//      (Teams without phones: the host types their guess on the laptop.)
//   2. When the clock runs out (or the host locks it early) the guesses lock.
//   3. Reveal: every team's guess drops onto a number line on the TV, then the real answer slides in.
//      Points go by distance — the closer, the more (full points for exact, nothing at the question's range or
//      farther). The closest team always gets at least 100. An exact guess also pulls a gachapon prize.
// Questions are made in Build → Closest Wins as saved sets; the night planner picks tonight's set.
(function () {
  const ID = "closest-wins";
  const blankQ = () => ({ q: "", answer: "", unit: "", year: false, range: "", fact: "" });
  const blankSettings = () => ({ max: 1000, secs: 30 });
  const blankPlay = () => ({ used: [], cur: -1, sel: null, stage: "idle", guesses: {}, result: null });
  const esc = s => { const d = document.createElement("div"); d.textContent = s == null ? "" : s; return d.innerHTML; };
  const num = n => Number(n || 0).toLocaleString();
  const PRE = ["$", "€", "£"];

  // ---- shared by the laptop and the TV ----
  const parseNum = t => { const c = String(t == null ? "" : t).replace(/[\s,$€£%]/g, ""); if (!/^-?\d*\.?\d+$/.test(c)) return null; const n = Number(c); return Number.isFinite(n) ? n : null; };
  function fmtVal(v, unit, year){
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
    const n = Number(v), body = year ? String(n) : n.toLocaleString(undefined, { maximumFractionDigits: 3 });
    const u = String(unit || "").trim();
    if (!u) return body;
    if (PRE.includes(u)) return (n < 0 ? "-" : "") + u + body.replace(/^-/, "");
    if (u === "%") return body + "%";
    return body + " " + u;
  }
  // how far off is "too far": the question's range; when it's left blank, ±20 for a year, otherwise a quarter of the answer
  const YEAR_RANGE = 20;
  const autoRange = (answer, year) => year ? YEAR_RANGE : Math.max(1, Math.abs(Number(answer) || 0) * 0.25);
  const autoWord = year => year ? "±20 years" : "a quarter of the answer";
  const rangeOf = q => { const r = parseNum(q.range); if (r && r > 0) return r; return autoRange(parseNum(q.answer), q.year); };
  // points for a guess: full points when exact, dropping to 0 at the range, in steps of 100
  function pointsFor(dist, R, max){
    if (dist < 1e-9) return max;
    return Math.max(0, Math.min(max - 100, Math.floor(max * (1 - dist / R) / 100) * 100));
  }

  /* =================================================================================================== */
  /* LAPTOP                                                                                               */
  /* =================================================================================================== */
  const S = { loaded: false, set: { id: null, name: "" }, qs: [blankQ()], st: blankSettings(), play: blankPlay(), sets: null };
  let el = null, api = null, bar = null, until = 0, ticker = null;

  const ready = i => { const x = S.qs[i]; return !!(x && x.q.trim() && parseNum(x.answer) !== null); };
  const readyCount = () => S.qs.filter((x, i) => ready(i)).length;
  const playing = () => S.play.used.length > 0 || S.play.stage !== "idle";
  const cur = () => S.qs[S.play.cur];
  const teamsNow = () => api.teams();
  const fmt = (v, q) => fmtVal(v, (q || cur() || {}).unit, (q || cur() || {}).year);

  async function load(a){
    if (S.loaded) return;
    const d = await a.data.load().catch(() => null);
    if (d && Array.isArray(d.qs) && d.qs.length) {
      S.qs = d.qs.map(x => Object.assign(blankQ(), x));
      S.st = Object.assign(blankSettings(), d.st || {});
      S.set = d.set && typeof d.set === "object" ? { id: d.set.id || null, name: d.set.name || "" } : { id: null, name: "" };
      S.play = Object.assign(blankPlay(), d.play || {});
      // the clock doesn't survive a refresh: a question that was still taking guesses is locked
      if (S.play.stage === "asking") S.play.stage = "locked";
    }
    S.loaded = true;
  }
  let saveT = null, libT = null;
  function persist(edited){
    clearTimeout(saveT);
    saveT = setTimeout(() => api.data.save({ set: S.set, qs: S.qs, st: S.st, play: S.play }), 400);
    if (edited && S.set.id) { clearTimeout(libT); libT = setTimeout(saveToLib, 1200); }
  }
  const summary = () => S.qs.map(x => x.q.trim()).filter(Boolean).slice(0, 3).join(" · ").slice(0, 280);
  async function saveToLib(){
    if (!S.set.id) return;
    const d = await api.lib.save(S.set.id, S.set.name, { qs: S.qs, st: S.st }, summary(), readyCount()).catch(() => ({}));
    if (d.ok && d.entry && d.entry.id !== S.set.id) { S.set.id = d.entry.id; persist(); }
    if (d.ok) S.sets = null;
  }
  async function sets(){ if (!S.sets) S.sets = await api.lib.list().catch(() => []); return S.sets; }
  async function loadSet(id, quiet){
    const g = await api.lib.get(id).catch(() => null);
    if (!g || !g.data) { if (!quiet) api.toast("Couldn't load that set"); return false; }
    S.qs = (g.data.qs || []).map(x => Object.assign(blankQ(), x));
    if (!S.qs.length) S.qs = [blankQ()];
    S.st = Object.assign(blankSettings(), g.data.st || {});
    S.set = { id: g.id, name: g.name };
    S.play = blankPlay();
    persist(); draw();
    if (!quiet) api.toast("Loaded ✓");
    return true;
  }
  async function newSet(name, copy){
    name = String(name || "").trim();
    if (!name) return;
    const data = copy ? { qs: S.qs, st: S.st } : { qs: [blankQ()], st: S.st };
    const d = await api.lib.save(null, name, data, copy ? summary() : "", copy ? readyCount() : 0).catch(() => ({}));
    if (!d.ok) { api.toast(d.error || "Couldn't save"); return; }
    if (!copy) { S.qs = [blankQ()]; S.play = blankPlay(); }
    S.set = { id: d.entry.id, name: d.entry.name }; S.sets = null;
    persist(); draw(); api.toast(copy ? "Saved to the library ✓" : "New question set ✓ — add questions");
  }

  // ---- playing a question ----
  function tvData(){
    const p = S.play, x = cur();
    if (p.stage === "idle" || !x) return { stage: "idle", total: readyCount(), played: p.used.length };
    const n = p.used.filter(i => i !== p.cur).length + 1;
    const base = { stage: p.stage, n, total: readyCount(), q: x.q, unit: x.unit, year: !!x.year };
    if (p.stage === "asking" || p.stage === "locked") {
      const ts = teamsNow();
      return Object.assign(base, { ask: p.askId, left: p.stage === "asking" ? Math.max(0, until - Date.now()) : 0, secs: S.st.secs,
        teams: ts.map(t => ({ name: t.name, color: t.color, in: !!p.guesses[t.id] })) });
    }
    const r = p.result || { rows: [] };
    return Object.assign(base, { answer: r.answer, range: r.range, fact: x.fact, rows: r.rows.map(z => ({ name: z.name, color: z.color, v: z.v, pts: z.pts, exact: z.exact, best: z.best })) });
  }
  const tv = () => api.tv.show(tvData());
  function startTicker(){
    if (ticker) return;
    ticker = setInterval(() => {
      if (!api || S.play.stage !== "asking") return;
      // a little grace after zero so a guess sent in the last second still makes it
      if (Date.now() >= until + 1500) lock();
      else if (el && api.mode() === "host") { const c = el.querySelector("[data-cw-clock]"); if (c) c.textContent = Math.max(0, Math.ceil((until - Date.now()) / 1000)) + "s left"; }
    }, 250);
  }
  function ask(i){
    if (!ready(i)) { api.toast("That question isn't finished (Build → Closest Wins)"); return; }
    const x = S.qs[i];
    Object.assign(S.play, { cur: i, sel: null, stage: "asking", guesses: {}, result: null, askId: "a" + Date.now().toString(36) });
    until = Date.now() + Math.max(5, S.st.secs) * 1000;
    markPlayed();
    const bz = api.buzz(); if (bz) { bz.idle(); bz.askOpen(x.q, Math.max(5, S.st.secs)); }
    startTicker(); persist(); tv(); draw();
  }
  function lock(){
    if (S.play.stage !== "asking") return;
    S.play.stage = "locked"; pullAnswers();
    const bz = api.buzz(); if (bz) bz.askLock();
    persist(); tv(); draw();
  }
  function addTime(s){
    if (S.play.stage !== "asking") return;
    until += s * 1000;
    const bz = api.buzz(); if (bz) bz.askMore(s);
    persist(); tv(); draw();
  }
  // guesses typed on the phones (a guess the host typed for a team wins over its phone)
  function pullAnswers(){
    const bz = api && api.buzz(); if (!bz || !bz.ask) return false;
    let changed = false;
    teamsNow().forEach(t => {
      const v = bz.answerFor(t.id), g = S.play.guesses[t.id];
      if (v === null || (g && g.src === "host")) return;
      if (!g || g.v !== v) { S.play.guesses[t.id] = { v, src: "phone" }; changed = true; }
    });
    return changed;
  }
  async function reveal(){
    const p = S.play, x = cur(); if (!x || p.stage === "revealed" || p.stage === "idle") return;
    if (p.stage === "asking") { p.stage = "locked"; const bz = api.buzz(); if (bz) bz.askLock(); }
    pullAnswers();
    const a = parseNum(x.answer), R = rangeOf(x), max = Math.max(100, Math.round(S.st.max / 100) * 100);
    const rows = teamsNow().filter(t => p.guesses[t.id] && Number.isFinite(Number(p.guesses[t.id].v))).map(t => {
      const v = Number(p.guesses[t.id].v), dist = Math.abs(v - a);
      return { team: t.id, name: t.name, color: t.color, v, dist, exact: dist < 1e-9, pts: pointsFor(dist, R, max), before: t.score };
    }).sort((m, n) => m.dist - n.dist);
    if (rows.length) {   // the closest team (or tied teams) always gets something
      const best = rows[0].dist;
      rows.forEach(r => { if (Math.abs(r.dist - best) < 1e-9) { r.best = true; if (r.pts < 100) r.pts = 100; } });
    }
    rows.forEach(r => { if (r.pts) api.addPoints(r.team, r.pts, "closest wins"); });
    p.result = { answer: a, range: R, rows, prizes: [] };
    p.stage = "revealed";
    if (!p.used.includes(p.cur)) p.used.push(p.cur);
    persist(); await tv(); draw();
    // exact guesses pull a prize (after the number line has played out on the TV)
    const exact = rows.filter(r => r.exact), res = p.result;   // (kept: Next can move on before the prize is pulled)
    if (exact.length) {
      prizeComing = Date.now() + 6500 + 21000 * exact.length;   // the next question waits for these prizes
      await new Promise(res => setTimeout(res, 6500));
      for (const r of exact) {
        const t = teamsNow().find(z => z.id === r.team); if (!t) continue;
        const pull = await api.gacha(t, { text: fmt(a, x) + " — spot on!" }, "Closest Wins", r.pts || null);
        if (pull) { res.prizes.push({ name: r.name, prize: pull.prize || "a prize" }); persist(); draw(); }
      }
      prizeComing = 0;   // from here the prize animation itself (Gacha) says how long
    }
  }
  function undo(){
    const p = S.play, r = p.result; if (p.stage !== "revealed" || !r) return;
    r.rows.forEach(z => { if (z.pts) api.addPoints(z.team, -z.pts, "undo closest"); });
    p.stage = "locked"; p.result = null;
    persist(); tv(); draw();
    api.toast("Points taken back (a prize already pulled stays; use Put back if needed)");
  }
  function next(){
    const from = S.play.cur, i = nextIndex(from);
    Object.assign(S.play, { cur: -1, stage: "idle", guesses: {}, result: null });
    const bz = api.buzz(); if (bz) bz.askClear();
    if (i >= 0) { persist(); return startWhenClear(i); }
    persist(); tv(); draw(); api.toast("That was the last question");
  }
  let prizeComing = 0;
  // Starting while a prize animation is on the TV waits until it's off the screen (or Start now).
  let hold = null;   // { i, at }
  function startWhenClear(i){
    const left = Math.max(api.prizeLeft ? api.prizeLeft() : 0, prizeComing - Date.now());   // (a prize about to be pulled counts too)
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

  function markPlayed(){
    if (!S.set.id) return;
    const key = "kavaCWPlayed:" + S.set.id, day = new Date().toDateString();
    try { if (localStorage.getItem(key) === day) return; localStorage.setItem(key, day); } catch (e) {}
    api.lib.played(S.set.id).then(() => { S.sets = null; }).catch(() => {});
  }
  // Reset this question: the one on now (back to the start, off the TV) or a played one you clicked. Scores don't change.
  function resetQuestion(i){
    const p = S.play;
    if (i === null || i === undefined || i < 0) return;
    p.used = p.used.filter(x => x !== i); p.sel = null;
    if (i === p.cur) {
      Object.assign(p, { cur: -1, stage: "idle", guesses: {}, result: null });
      const bz = api.buzz(); if (bz) bz.askClear();
      if (api.tv.isShowing()) tv();
    }
    persist(); draw(); api.toast("Question " + (i + 1) + " is unplayed again");
  }
  const resetTarget = () => S.play.cur >= 0 ? S.play.cur : (S.play.sel !== null && S.play.used.includes(S.play.sel) ? S.play.sel : null);
  function resetBoard(){
    if (!confirm(`Reset ${S.set.name ? "“" + S.set.name + "”" : "Closest Wins"}? Every question becomes unplayed. Scores don't change.`)) return;
    S.play = blankPlay();
    const bz = api.buzz(); if (bz) bz.askClear();
    persist(); if (api.tv.isShowing()) tv(); draw();
  }

  // ---- laptop drawing ----
  function draw(){
    if (!el || !api) return;
    if (bar) bar.render();
    if (api.mode() === "build") return drawBuild();
    drawHost();
  }
  function drawHost(){
    const a = document.activeElement;
    if (el.contains(a) && a.dataset && a.dataset.guess !== undefined) return;   // typing a guess for a team: don't redraw under it
    const p = S.play, x = cur(), bz = api.buzz();
    const tiles = S.qs.map((q, i) => `<button class="sg-tile ${p.used.includes(i) ? "used" : ""} ${i === p.cur || (p.stage === "idle" && i === p.sel) ? "on" : ""} ${ready(i) ? "" : "bad"}"
        data-ask="${i}" ${p.stage !== "idle" && i !== p.cur ? "disabled" : ""} title="${esc(q.q || "(not finished)")}">${i + 1}</button>`).join("");
    let panel = "";
    if (p.stage === "idle" && p.sel !== null && p.used.includes(p.sel) && S.qs[p.sel]) panel = `<div class="cw-q">${esc(S.qs[p.sel].q)}</div>
        <div class="sg-note">Answer: <b>${esc(fmt(parseNum(S.qs[p.sel].answer), S.qs[p.sel]))}</b> &middot; question ${p.sel + 1} has been played.</div>
        <div class="sg-row"><button class="mbtn primary" data-act="replay">Play it again</button><button class="mbtn" data-act="resetq" title="Marks it unplayed (scores don't change)">Reset this question</button><button class="linkbtn" data-act="unsel">cancel</button></div>`;
    else if (p.stage === "idle" && hold) panel = holdPanel();
    else if (p.stage === "idle") panel = `<div class="sg-note">${readyCount() ? "Click a question to put it on the TV. The clock starts and every phone gets a number box." : "No finished questions in this set. Make them in <b>Build &rarr; Closest Wins</b>."}</div>
        <div class="sg-row"><button class="mbtn" data-act="tvidle">Closest Wins title on the TV</button></div>`;
    else {
      const ans = parseNum(x.answer), R = rangeOf(x);
      const head = `<div class="cw-q">${esc(x.q)}</div>
        <div class="cw-ans">Answer: <b>${esc(fmt(ans))}</b> <span>&middot; scores within &plusmn;${esc(fmt(R))}${x.range ? "" : " (auto: " + (x.year ? "a year" : "a quarter of the answer") + ")"}</span></div>`;
      if (p.stage === "asking" || p.stage === "locked") {
        const ts = teamsNow(), inCount = ts.filter(t => p.guesses[t.id]).length;
        const rows = ts.map(t => {
          const g = p.guesses[t.id], phone = bz && bz.isFb(t.id);
          return `<tr><td><i class="dot" style="background:${esc(t.color)}"></i>${esc(t.name)}</td>
            <td><input class="edit-in cw-guess" data-guess="${esc(t.id)}" inputmode="decimal" value="${g ? esc(String(g.v)) : ""}" placeholder="${phone ? "waiting for their phone…" : "type their guess"}"></td>
            <td class="cw-src">${g ? (g.src === "phone" ? "&#128241; from their phone" : "&#9998; typed here") : ""}</td></tr>`;
        }).join("");
        panel = head + `<div class="sg-row">${p.stage === "asking"
            ? `<span class="sg-live" data-cw-clock>${Math.max(0, Math.ceil((until - Date.now()) / 1000))}s left</span><button class="mbtn" data-act="lock">Lock guesses now</button><button class="mbtn" data-act="more" title="Add 15 seconds to the clock">+15s</button>`
            : `<span class="pr-paused">Guesses locked</span>`}
          <button class="mbtn primary" data-act="reveal">Reveal the answer &rarr;</button>
          <span class="cw-in">${inCount} of ${ts.length} teams in</span></div>
          <table class="cw-tab"><tbody>${rows}</tbody></table>
          <div class="sg-note">${bz ? "Guesses from phones fill in by themselves. Type one in for a team without a phone (or to fix one)." : "Phone buzzers aren't connected (<b>Buzzers</b>, bottom left). Type each team's guess as they call it out."}</div>`;
      } else {
        const r = p.result || { rows: [], prizes: [] };
        const rows = r.rows.map(z => `<tr class="${z.best ? "best" : ""}"><td><i class="dot" style="background:${esc(z.color)}"></i>${esc(z.name)}${z.exact ? " &#127919;" : ""}</td>
            <td>${esc(fmt(z.v))}</td><td class="cw-off">${z.exact ? "exact!" : "off by " + esc(fmt(z.dist))}</td><td class="cw-pts">${z.pts ? "+" + num(z.pts) : "0"}</td></tr>`).join("");
        panel = head + `<table class="cw-tab res"><tbody>${rows || `<tr><td>No guesses came in.</td></tr>`}</tbody></table>
          ${r.rows.some(z => z.exact) && !r.prizes.length ? `<div class="sg-note">&#127873; Exact guess! The prize pull goes on the TV after the reveal.</div>` : ""}
          ${r.prizes.map(z => `<div class="sg-note">&#127873; ${esc(z.name)} pulled: <b>${esc(z.prize)}</b></div>`).join("")}
          <div class="sg-row"><button class="mbtn primary" data-act="next">${nextIndex(p.cur) >= 0 ? "Next question &rarr;" : "Done &mdash; back to the questions"}</button><button class="mbtn" data-act="undo" title="Takes the points back off">Undo points</button></div>`;
      }
    }
    el.innerHTML = `<div class="sg">
      <div class="sg-top"><span class="sg-count">${p.used.length} of ${readyCount()} played &middot; up to ${num(S.st.max)} points &middot; ${S.st.secs}s to answer</span></div>
      <div class="sg-board">${tiles}</div>
      <div class="sg-card">${panel}</div>
      <div class="jp-foot">
        <span class="jp-hint">Click a question to put it on the TV. Played questions are greyed: click one to play it again or reset it.</span>
        <button class="mbtn warn" data-act="resetcur" ${resetTarget() !== null ? "" : "disabled"} title="The question on now (or a played one you clicked) goes back to unplayed. Scores don't change.">Reset this question</button>
        <button class="mbtn warn" data-act="resetall" ${playing() ? "" : "disabled"}>Reset board</button>
      </div></div>`;
  }
  function drawBuild(){
    if (el.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    const card = (x, i) => {
      const a = parseNum(x.answer), autoR = a !== null || x.year ? autoRange(a, x.year) : null;
      return `<div class="cw-edit" data-i="${i}">
      <div class="sg-eh"><b>${i + 1}</b>${ready(i) ? "" : `<span class="sg-warn">not finished</span>`}<span class="sg-sp"></span>
        <button class="mbtn" data-move="-1" data-i="${i}" ${i ? "" : "disabled"} title="Move up">&uarr;</button><button class="mbtn" data-move="1" data-i="${i}" ${i < S.qs.length - 1 ? "" : "disabled"} title="Move down">&darr;</button>
        <button class="rm-song" data-rm="${i}" title="Remove this question">&times;</button></div>
      <textarea class="edit-in cw-qin" data-f="q" data-i="${i}" rows="2" placeholder="The question (e.g. How many steps to the top of the Eiffel Tower?)">${esc(x.q)}</textarea>
      <div class="cw-fields">
        <label>Answer <input class="edit-in" data-f="answer" data-i="${i}" inputmode="decimal" value="${esc(x.answer)}" placeholder="e.g. 1665"></label>
        <label>Shown as <input class="edit-in" data-f="unit" data-i="${i}" value="${esc(x.unit)}" placeholder="e.g. feet, $, %" maxlength="20"></label>
        <label class="cw-chk"><input type="checkbox" data-f="year" data-i="${i}" ${x.year ? "checked" : ""}> A year (no commas)</label>
        <label>Scores within &plusmn; <input class="edit-in" data-f="range" data-i="${i}" inputmode="decimal" value="${esc(x.range)}" placeholder="${autoR !== null ? "auto: " + esc(fmtVal(autoR, x.unit, x.year)) : "auto: " + autoWord(x.year)}"></label>
      </div>
      <label class="cw-fact">Fun fact with the answer (optional) <input class="edit-in" data-f="fact" data-i="${i}" value="${esc(x.fact)}" maxlength="200" placeholder="e.g. There are 1,665 steps, but visitors can only climb to the second floor."></label>
      ${a !== null ? `<div class="cw-show">On the TV: <b>${esc(fmtVal(a, x.unit, x.year))}</b></div>` : x.answer.trim() ? `<div class="cw-bad sg-warn">The answer has to be a number</div>` : ""}
    </div>`;
    };
    el.innerHTML = `<div class="sg">
      <div class="sg-card"><div class="pr-settings">
        <label>Exact guess scores <input class="edit-in" type="number" data-s="max" min="100" step="100" value="${S.st.max}"> points</label>
        <label><input class="edit-in" type="number" data-s="secs" min="5" max="180" value="${S.st.secs}"> seconds to answer</label>
      </div>
      <div class="sg-note tool-hint">Points go by how close a guess is: full points for exact, less the farther off, and nothing once a guess is off by the question's range. Left blank, the range is &plusmn;20 for a year and a quarter of the answer for everything else. The closest team always gets at least 100. An exact guess also pulls a prize. About 8&ndash;10 questions makes a round.</div></div>
      ${S.qs.map(card).join("")}
      <div class="sg-row"><button class="mbtn primary" data-act="addq">+ Add a question</button></div>
    </div>`;
  }
  // one edit card's live bits (no full redraw, so the next box you click keeps your typing)
  function refreshCard(i){
    const c = el.querySelector(`.cw-edit[data-i="${i}"]`), x = S.qs[i]; if (!c || !x) return;
    const a = parseNum(x.answer), autoR = a !== null || x.year ? autoRange(a, x.year) : null;
    const rg = c.querySelector('[data-f="range"]'); if (rg) rg.placeholder = autoR !== null ? "auto: " + fmtVal(autoR, x.unit, x.year) : "auto: " + autoWord(x.year);
    let sh = c.querySelector(".cw-show, .cw-bad");
    const html = a !== null ? `On the TV: <b>${esc(fmtVal(a, x.unit, x.year))}</b>` : x.answer.trim() ? "The answer has to be a number" : "";
    if (!sh) { sh = document.createElement("div"); c.appendChild(sh); }
    sh.className = a !== null ? "cw-show" : "cw-bad sg-warn"; sh.innerHTML = html; sh.hidden = !html;
    const w = c.querySelector(".sg-eh .sg-warn"), ok = ready(i);
    if (ok && w) w.remove(); else if (!ok && !w) c.querySelector(".sg-eh b").insertAdjacentHTML("afterend", `<span class="sg-warn">not finished</span>`);
  }
  function wire(){
    el.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b || b.disabled) return;
      const d = b.dataset, i = d.i !== undefined ? +d.i : null;
      if (d.ask !== undefined) {
        const k = +d.ask;
        if (S.play.stage === "idle" && S.play.used.includes(k)) { S.play.sel = k; draw(); } else if (S.play.stage === "idle") startWhenClear(k);
      }
      else if (d.move) { const j = i + +d.move; [S.qs[i], S.qs[j]] = [S.qs[j], S.qs[i]]; persist(true); drawBuild(); }
      else if (d.rm !== undefined) { const x = S.qs[+d.rm]; if ((x.q || x.answer) && !confirm(`Remove question ${+d.rm + 1}?`)) return; S.qs.splice(+d.rm, 1); if (!S.qs.length) S.qs.push(blankQ()); persist(true); drawBuild(); }
      else switch (d.act) {
        case "lock": lock(); break;
        case "more": addTime(15); break;
        case "reveal": reveal(); break;
        case "undo": undo(); break;
        case "next": next(); break;
        case "replay": { const k = S.play.sel; S.play.sel = null; startWhenClear(k); break; }
        case "holdnow": { const k = hold && hold.i; cancelHold(); if (k !== null && k !== undefined) ask(k); break; }
        case "holdcancel": cancelHold(); break;
        case "resetq": resetQuestion(S.play.sel); break;
        case "resetcur": resetQuestion(resetTarget()); break;
        case "unsel": S.play.sel = null; draw(); break;
        case "resetall": resetBoard(); break;
        case "tvidle": api.tv.show(tvData()); break;
        case "addq": S.qs.push(blankQ()); persist(true); drawBuild(); { const ins = el.querySelectorAll('[data-f="q"]'); if (ins.length) ins[ins.length - 1].focus(); } break;
      }
    });
    el.addEventListener("change", e => {
      const t = e.target, f = t.dataset.f, s = t.dataset.s, i = t.dataset.i !== undefined ? +t.dataset.i : null;
      if (t.dataset.guess !== undefined) {
        const id = t.dataset.guess, v = parseNum(t.value);
        if (t.value.trim() === "") delete S.play.guesses[id];
        else if (v === null) { api.toast("That isn't a number"); t.value = S.play.guesses[id] ? S.play.guesses[id].v : ""; return; }
        else S.play.guesses[id] = { v, src: "host" };
        persist(); t.blur(); api.tv.update(tvData()); draw(); return;
      }
      if (f === "year") { S.qs[i].year = t.checked; persist(true); refreshCard(i); }
      else if (f) { persist(true); refreshCard(i); }
      else if (s) {
        const v = Math.round(Number(t.value) || 0);
        if (s === "max") S.st.max = Math.max(100, Math.round(v / 100) * 100);
        if (s === "secs") S.st.secs = Math.max(5, Math.min(180, v));
        t.value = S.st[s]; persist(true);
      }
    });
    el.addEventListener("input", e => {
      const t = e.target, f = t.dataset.f, i = t.dataset.i !== undefined ? +t.dataset.i : null;
      if (!f || f === "year" || i === null) return;
      S.qs[i][f] = t.value; persist(true); refreshCard(i);
    });
    el.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.dataset.guess !== undefined) { e.preventDefault(); e.target.blur(); } });
    el.addEventListener("focusout", e => { if (e.target.dataset && e.target.dataset.guess !== undefined) setTimeout(draw, 0); });
  }
  // phone guesses arriving
  function onBuzz(){
    if (!api || !["asking", "locked"].includes(S.play.stage)) return;
    if (pullAnswers()) { persist(); api.tv.update(tvData()); }
    if (api.mode() === "host") draw();
  }

  /* =================================================================================================== */
  /* REGISTER                                                                                             */
  /* =================================================================================================== */
  KavaGames.register({
    id: ID,
    name: "Closest Wins",
    icon: "\u{1F3AF}",
    round: true,
    library: true, libraryNoun: "question set",
    readiness: e => { const n = Number(e.count) || 0; return { text: `${n} question${n === 1 ? "" : "s"} ready`, full: n >= 8, zero: !n }; },
    blurb: "A number question: every team types a guess on their phone. The closer the guess, the more points.",
    tvLabel: "Closest",

    async open(area, a){
      api = a;
      if (el !== area) { el = area; wire(); a.onBuzz(onBuzz); }
      if (!bar && a.setBar) bar = a.setBar({
        noun: "question set", nouns: "question sets", example: "December 18 — Numbers night", hostLabel: "Tonight's questions",
        list: () => S.sets, refresh: () => { sets().then(() => bar && bar.render()); }, cur: () => S.set.id ? S.set : null,
        detail: e => (e.count || 0) + " ready",
        hasContent: () => S.qs.some(x => x.q || x.answer),
        load: async id => {
          if (api.mode() === "host" && playing() && !confirm("Load this set? Tonight's Closest Wins progress starts over.")) return;
          await saveToLib(); await loadSet(id);
        },
        saveAs: name => newSet(name, true), newBlank: name => newSet(name, false),
        duplicate: async name => { await saveToLib(); await newSet(name, true); },
        rename: async name => { await api.lib.rename(S.set.id, name); S.set.name = name; S.sets = null; persist(); },
        remove: async () => { await api.lib.del(S.set.id); S.set = { id: null, name: "" }; S.sets = null; persist(); draw(); api.toast("Deleted"); }
      });
      await load(a);
      startTicker();
      const pk = a.pick();
      if (a.mode() === "host" && pk && pk !== S.set.id && !playing()) await loadSet(pk, true).then(ok => { if (ok) a.toast("Tonight's Closest Wins questions loaded: " + S.set.name); });
      const want = a.takeEdit ? a.takeEdit() : null;
      if (want && want !== S.set.id) { await saveToLib(); await loadSet(want); }
      draw();
    },
    showOnTV(a){ api = a; return load(a).then(() => a.tv.show(tvData())); },
    reset(a){ api = a; S.play = blankPlay(); const bz = a.buzz(); if (bz) bz.askClear(); persist(); if (a.tv.isShowing()) a.tv.show(tvData()); draw(); },

    /* ---------------- TV ---------------- */
    tv: {
      render(box, d, H){
        d = d || { stage: "idle" };
        clearInterval(box._cwT);
        const prev = box.dataset.stage || "", stage = d.stage, key = stage + "|" + (d.ask || d.n || "");
        box.dataset.stage = stage;
        if (stage === "idle") {
          box.dataset.key = "";
          box.innerHTML = `<div class="cwtv cwtv-idle"><div class="cwtv-logo">Closest<br>Wins</div>
            ${d.total ? `<div class="cwtv-sub">${d.played ? d.played + " of " + d.total + " played" : d.total + " questions"}</div>` : ""}</div>`;
          return;
        }
        if (stage === "asking" || stage === "locked") {
          // the countdown runs here from the time left when this arrived
          if (box.dataset.key !== key || !box._cwEnd || Math.abs((Date.now() + (d.left || 0)) - box._cwEnd) > 2500) box._cwEnd = Date.now() + (d.left || 0);
          const inN = (d.teams || []).filter(t => t.in).length;
          const tick = () => {
            const c = box.querySelector("[data-cwclock]"); if (!c) return clearInterval(box._cwT);
            const s = Math.max(0, Math.ceil((box._cwEnd - Date.now()) / 1000));
            c.textContent = s; c.classList.toggle("low", s <= 5);
          };
          // same question, same stage: just update who's in (no re-popping everything)
          const chips = box.querySelector(".cwtv-chips");
          if (box.dataset.key === key && chips && chips.children.length === (d.teams || []).length) {
            (d.teams || []).forEach((t, k) => chips.children[k].classList.toggle("in", !!t.in));
            box.querySelector(".cwtv-in b").textContent = inN;
            if (stage === "asking") box._cwT = setInterval(tick, 200);
            return;
          }
          box.dataset.key = key;
          box.innerHTML = `<div class="cwtv">
            <div class="cwtv-head"><span class="cwtv-mini">Closest Wins</span><span>Question ${d.n} of ${d.total}</span></div>
            <div class="cwtv-qcard">${H.esc(d.q)}</div>
            <div class="cwtv-clockrow">
              <div class="cwtv-clock ${stage === "locked" ? "done" : ""}" data-cwclock>${stage === "locked" ? "Locked!" : Math.max(0, Math.ceil((box._cwEnd - Date.now()) / 1000))}</div>
              <div class="cwtv-in"><b>${inN}</b> of ${(d.teams || []).length} teams in</div>
            </div>
            <div class="cwtv-chips">${(d.teams || []).map(t => `<span class="${t.in ? "in" : ""}"><i style="background:${H.esc(t.color || "#F36F03")}"></i>${H.esc(t.name)}</span>`).join("")}</div>
</div>`;
          if (stage === "asking") box._cwT = setInterval(tick, 200);
          if (H.isNew && prev !== stage && stage === "asking") H.ding();
          return;
        }
        // revealed: the number line
        if (box.dataset.key === key) return;
        box.dataset.key = key;
        const rows = d.rows || [], a = Number(d.answer), R = Number(d.range) || 1;
        const near = rows.map(r => r.v).filter(v => Math.abs(v - a) <= R * 3);
        let lo = Math.min(a, ...near), hi = Math.max(a, ...near);
        if (hi - lo < R * 0.6) { lo = Math.min(lo, a - R * 0.3); hi = Math.max(hi, a + R * 0.3); }
        const pad = (hi - lo) * 0.07; lo -= pad; hi += pad;
        // the line runs 6%–94%; guesses way off sit at the very ends with an arrow
        const X = v => v < lo ? 2 : v > hi ? 98 : 6 + (v - lo) / (hi - lo) * 88;
        const f = v => H.esc(fmtVal(v, d.unit, d.year));
        // labels in lanes so close guesses don't cover each other
        const byX = rows.map((r, i) => ({ r, i, x: X(r.v), off: r.v < lo ? "left" : r.v > hi ? "right" : "" })).sort((m, n) => m.x - n.x);
        const laneEnd = [];
        byX.forEach(p => { let l = 0; while (l < 3 && laneEnd[l] !== undefined && p.x - laneEnd[l] < 14) l++; p.lane = Math.min(l, 3); laneEnd[p.lane] = p.x; });
        const pins = byX.map((p, k) => `<div class="cwtv-pin ${p.r.best ? "best" : ""} ${p.r.exact ? "exact" : ""}" style="left:${p.x}%;--lane:${p.lane};--d:${(.3 + k * .28).toFixed(2)}s;--c:${H.esc(p.r.color || "#F36F03")}">
            <div class="cwtv-tag"><b>${H.esc(p.r.name)}</b><span>${p.off === "left" ? "&larr; " : ""}${f(p.r.v)}${p.off === "right" ? " &rarr;" : ""}</span><em>${p.r.pts ? "+" + Number(p.r.pts).toLocaleString() : ""}</em></div>
            <i class="cwtv-stick"></i><i class="cwtv-dot"></i></div>`).join("");
        const slideAt = .3 + rows.length * .28 + .6;
        box.innerHTML = `<div class="cwtv cwtv-rev" style="--slide:${slideAt.toFixed(2)}s;--win:${(slideAt + 1.9).toFixed(2)}s">
          <div class="cwtv-head"><span class="cwtv-mini">Closest Wins</span><span>Question ${d.n} of ${d.total}</span></div>
          <div class="cwtv-qsmall">${H.esc(d.q)}</div>
          <div class="cwtv-line">
            ${pins}
            <div class="cwtv-axis"></div>
            <div class="cwtv-ans" style="--x:${X(a)}%"><i></i><div class="cwtv-anslbl">${f(a)}</div></div>
          </div>
          <div class="cwtv-bottom">${rows.length ? "" : `<div class="cwtv-hint">No guesses this time</div>`}
            ${d.fact ? `<div class="cwtv-fact">${H.esc(d.fact)}</div>` : ""}</div></div>`;
        if (H.isNew && prev !== "revealed") {
          H.ding();
          const any = rows.some(r => r.pts), exact = rows.some(r => r.exact);
          setTimeout(() => { if (any) H.fanfare(); if (exact) H.confetti(); }, (slideAt + 1.9) * 1000);
        }
      },
      css: `
        .cwtv { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3vh; padding:3vh 5vw; text-align:center; min-height:0; width:100%; box-sizing:border-box; }
        .cwtv-idle { gap:4vh; }
        .cwtv-logo { font-family:var(--groovy); font-size:16vh; line-height:.95; color:var(--orange); -webkit-text-stroke:.6vh var(--ink); paint-order:stroke fill; text-shadow:1.2vh 1.2vh 0 var(--sun); transform:rotate(-3deg); }
        .cwtv-rules, .cwtv-sub { font-family:var(--round); font-weight:700; font-size:3.4vh; letter-spacing:.3vh; text-transform:uppercase; color:var(--cream); }
        .cwtv-sub { color:var(--sun); }
        .cwtv-head { display:flex; gap:2vw; align-items:baseline; font-family:var(--round); font-weight:700; font-size:3vh; letter-spacing:.3vh; text-transform:uppercase; color:var(--cream); }
        .cwtv-mini { font-family:var(--groovy); text-transform:none; letter-spacing:0; font-size:4.4vh; color:var(--orange); -webkit-text-stroke:.25vh var(--ink); paint-order:stroke fill; }
        .cwtv-qcard { background:var(--cream); color:var(--ink); border:.8vh solid var(--ink); border-radius:3vh; padding:4vh 4vw; max-width:80vw; font-family:var(--round); font-weight:700; font-size:6vh; line-height:1.2;
          box-shadow:1.2vh 1.2vh 0 var(--orange), 1.8vh 1.8vh 0 var(--ink); animation: vpop .5s cubic-bezier(.2,1.5,.4,1); }
        .cwtv-clockrow { display:flex; align-items:center; gap:4vw; }
        .cwtv-clock { font-family:var(--groovy); font-size:14vh; line-height:1; color:var(--sun); -webkit-text-stroke:.5vh var(--ink); paint-order:stroke fill; text-shadow:1vh 1vh 0 var(--ink); min-width:18vh; }
        .cwtv-clock.low { color:#ff5a4a; animation: cwpulse .5s ease-in-out infinite; }
        .cwtv-clock.done { font-size:9vh; color:var(--neon); }
        @keyframes cwpulse { 50% { transform:scale(1.1); } }
        .cwtv-in { font-family:var(--round); font-weight:700; font-size:4vh; color:var(--cream); text-transform:uppercase; letter-spacing:.3vh; }
        .cwtv-in b { font-family:var(--groovy); font-size:7vh; color:var(--orange); -webkit-text-stroke:.3vh var(--ink); paint-order:stroke fill; margin-right:.6vw; }
        .cwtv-chips { display:flex; flex-wrap:wrap; gap:1.2vh 1vw; justify-content:center; max-width:88vw; }
        .cwtv-chips span { display:inline-flex; align-items:center; gap:.7vw; padding:1vh 1.4vw; border-radius:999px; border:.4vh solid var(--cream); color:var(--cream); opacity:.45;
          font-family:var(--round); font-weight:700; font-size:2.8vh; transition:all .4s; }
        .cwtv-chips span i { width:2.2vh; height:2.2vh; border-radius:50%; border:.3vh solid var(--ink); }
        .cwtv-chips span.in { opacity:1; background:var(--cream); color:var(--ink); border-color:var(--ink); box-shadow:.5vh .5vh 0 var(--ink); animation: vpop .4s cubic-bezier(.2,1.5,.4,1); }
        .cwtv-hint { font-family:var(--round); font-weight:700; font-size:3vh; color:var(--sun); text-transform:uppercase; letter-spacing:.3vh; }
        .cwtv-qsmall { font-family:var(--round); font-weight:700; font-size:4.2vh; color:var(--cream); max-width:86vw; line-height:1.2; text-shadow:.4vh .4vh 0 var(--ink); }
        .cwtv-line { position:relative; width:86vw; height:54vh; margin-top:1vh; }
        .cwtv-axis { position:absolute; left:0; right:0; bottom:12vh; height:1.4vh; background:var(--cream); border:.4vh solid var(--ink); border-radius:999px; box-shadow:.6vh .6vh 0 var(--ink); }
        .cwtv-pin { position:absolute; bottom:13.4vh; width:0; display:flex; flex-direction:column; align-items:center; transform:translateX(-50%); opacity:0;
          animation: cwdrop .55s var(--d) cubic-bezier(.2,1.5,.4,1) forwards; }
        @keyframes cwdrop { from { opacity:0; transform:translate(-50%, -6vh); } to { opacity:1; transform:translate(-50%, 0); } }
        .cwtv-tag { position:absolute; bottom:calc(3vh + var(--lane) * 11.5vh); left:0; translate:-50% 0; white-space:nowrap; display:flex; flex-direction:column; align-items:center;
          background:var(--cream); color:var(--ink); border:.4vh solid var(--ink); border-left:1.4vh solid var(--c); border-radius:1.4vh; padding:.5vh 1vw; box-shadow:.5vh .5vh 0 var(--ink);
          font-family:var(--round); line-height:1.1; }
        .cwtv-tag b { font-size:2.3vh; } .cwtv-tag span { font-size:2.9vh; font-weight:700; }
        .cwtv-tag em { font-style:normal; font-family:var(--groovy); font-size:3.4vh; color:var(--leaf, #3a8a1f); max-height:0; overflow:hidden; opacity:0; animation: cwpts .5s var(--win) forwards; }
        @keyframes cwpts { to { max-height:6vh; opacity:1; } }
        .cwtv-stick { position:absolute; bottom:0; width:.5vh; height:calc(3vh + var(--lane) * 11.5vh); background:var(--ink); }
        .cwtv-dot { position:absolute; bottom:-2.2vh; width:3vh; height:3vh; margin-left:-1.5vh; left:0; border-radius:50%; background:var(--c); border:.45vh solid var(--ink); }
        .cwtv-pin.best .cwtv-tag { animation: cwbest .6s var(--win) forwards; }
        @keyframes cwbest { to { background:var(--sun); scale:1.15; } }
        .cwtv-ans { position:absolute; bottom:4vh; left:0; transform:translateX(-50%); display:flex; flex-direction:column; align-items:center; opacity:0;
          animation: cwslide 1.8s var(--slide) cubic-bezier(.3,.9,.3,1) forwards; }
        @keyframes cwslide { 0% { left:0; opacity:1; } 80% { left:calc(var(--x) + 1.2%); opacity:1; } 100% { left:var(--x); opacity:1; } }
        .cwtv-ans i { width:1vh; height:4vh; background:var(--orange); border:.35vh solid var(--ink); border-radius:999px; order:0; }
        .cwtv-anslbl { margin-top:.6vh; background:var(--orange); color:var(--cream); border:.5vh solid var(--ink); border-radius:1.6vh; padding:.6vh 1.4vw; font-family:var(--groovy); font-size:5.4vh; line-height:1.05;
          -webkit-text-stroke:.2vh var(--ink); paint-order:stroke fill; box-shadow:.7vh .7vh 0 var(--ink); white-space:nowrap; }
        .cwtv-bottom { min-height:6vh; display:flex; flex-direction:column; align-items:center; gap:1.4vh; }
        .cwtv-fact { max-width:76vw; background:rgba(0,0,0,.35); border-radius:1.6vh; padding:1.4vh 2vw; font-family:var(--round); font-weight:600; font-size:3vh; color:var(--cream); line-height:1.25;
          opacity:0; animation: cwfade .6s var(--win) forwards; }
        @keyframes cwfade { to { opacity:1; } }`
    },

    /* ---------------- phone remote ---------------- */
    remote: {
      view(a){
        api = a;
        const p = S.play, x = cur();
        if (p.stage === "idle") return { cards: [{ title: "Closest Wins — pick a question", text: S.set.name || "",
          buttons: S.qs.map((q, i) => ready(i) && !p.used.includes(i) ? [String(i + 1), "ask", [i]] : null).filter(Boolean) }] };
        const ts = teamsNow(), inN = ts.filter(t => p.guesses[t.id]).length;
        const head = { title: "Question " + (p.cur + 1), text: x.q, note: "Answer: " + fmt(parseNum(x.answer)) };
        if (p.stage === "asking") return { cards: [head, { title: inN + " of " + ts.length + " teams in", buttons: [["Lock guesses now", "lock"], ["+15 seconds", "more"], ["Reveal the answer", "reveal", [], "primary"]] }] };
        if (p.stage === "locked") return { cards: [head, { title: "Guesses locked — " + inN + " of " + ts.length + " in", buttons: [["Reveal the answer", "reveal", [], "primary"]] }] };
        const r = p.result || { rows: [] };
        return { cards: [head, { title: r.rows[0] ? "Closest: " + r.rows.filter(z => z.best).map(z => z.name).join(" & ") : "No guesses", text: r.rows.map(z => z.name + " " + fmt(z.v) + (z.pts ? " (+" + num(z.pts) + ")" : "")).join(" · "), buttons: [["Next question", "next", [], "primary"]] }] };
      },
      run(fn, args, a){
        api = a;
        if (fn === "ask") ask(+args[0]);
        else if (fn === "lock") lock();
        else if (fn === "more") addTime(15);
        else if (fn === "reveal") reveal();
        else if (fn === "next") next();
        draw();
      }
    },

    sheet: [
      { key: "set", title: "Tonight's Closest Wins questions", text: "Check <b>Tonight's questions</b> at the top (the night plan loads the set by itself)." },
      { key: "play", title: "Play Closest Wins", text: "Click a question &rarr; teams type a guess on their phones (type it in for teams without one) &rarr; the clock locks it (or <b>Lock guesses now</b>) &rarr; <b>Reveal the answer</b> &rarr; <b>Next question</b>." }
    ],
    tour: { name: "Closest Wins", steps: [
      [null, "Closest Wins", "A number question: every team types a guess on their phone. The closer the guess, the more points. Questions are made in <b>Build &rarr; Closest Wins</b> as saved sets; the night plan picks tonight's."],
      [".gstage:not([hidden]) .sg-board", "Pick a question", "Click one: it goes on the TV with a countdown and every phone gets a number box."],
      [".gstage:not([hidden]) .sg-card", "Guesses, then reveal", "Guesses from phones fill in by themselves &mdash; type one in for a team without a phone. When the clock runs out (or you lock it), press <b>Reveal the answer</b>: the guesses drop onto a number line, the answer slides in, and the points go on by themselves. An exact guess pulls a prize."]
    ]}
  });

  /* ---------------- laptop styles ---------------- */
  if (KavaGames.page === "host") {
    const css = document.createElement("style");
    css.textContent = `
      .cw-q { font-size:20px; font-weight:800; color:var(--ink); line-height:1.3; }
      .cw-ans { font-size:15px; color:var(--ink); margin:6px 0 4px; } .cw-ans b { color:var(--accent); font-size:18px; } .cw-ans span { color:var(--muted); }
      .cw-in { margin-left:auto; color:var(--muted); font-weight:700; font-size:13px; }
      .cw-tab { width:100%; border-collapse:collapse; margin-top:10px; }
      .cw-tab td { padding:6px 8px; border-top:1px solid var(--line); font-size:14px; vertical-align:middle; }
      .cw-tab td:first-child { font-weight:700; white-space:nowrap; }
      .cw-tab .dot { display:inline-block; width:12px; height:12px; border-radius:50%; margin-right:8px; vertical-align:-1px; }
      .cw-guess { width:180px; text-align:right; font-variant-numeric:tabular-nums; }
      .cw-src { color:var(--muted); font-size:12px; }
      .cw-tab.res tr.best td { background:var(--accent-soft); }
      .cw-off { color:var(--muted); } .cw-pts { font-weight:800; color:var(--good-ink); text-align:right; }
      .cw-edit { background:var(--panel); border:1px solid var(--line); border-radius:14px; padding:12px 14px; display:flex; flex-direction:column; gap:10px; }
      .cw-qin { width:100%; box-sizing:border-box; font-size:16px; resize:vertical; }
      .cw-fields { display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:10px; align-items:end; }
      .cw-fields label, .cw-fact { display:flex; flex-direction:column; gap:4px; font-size:11px; font-weight:800; letter-spacing:1px; text-transform:uppercase; color:var(--muted); }
      .cw-fields input, .cw-fact input { text-transform:none; letter-spacing:0; font-size:15px; }
      .cw-fields .cw-chk { flex-direction:row; align-items:center; gap:8px; padding-bottom:8px; }
      .cw-show { font-size:13px; color:var(--muted); } .cw-show b { color:var(--ink); }
      .sg-sp { flex:1; }`;
    document.head.appendChild(css);
  }
})();
