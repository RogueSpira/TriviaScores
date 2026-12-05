// games/picture-reveal.js — PICTURE REVEAL.
//
// How it plays (one picture at a time):
//   1. The host clicks a picture: it goes on the TV almost fully hidden, the phone buzzers open, and the reveal runs
//      by itself — a step every few seconds. Each picture uncovers its own way: tiles flip away, a blur clears, or a
//      close-up zooms out.
//   2. Points drop with every step (e.g. 1,000 at the start down to 100 when the picture is fully shown).
//   3. A team buzzes: the reveal pauses at that value. The host clicks Right (they get the points) or Wrong (that team is
//      locked out of this picture and the reveal carries on for everyone else).
//   4. The TV shows the whole picture and the answer. 🎁 Prize pictures (marked in Build) also pull a gachapon prize.
// Pictures are made in Build → Picture Reveal as saved sets; the night planner picks tonight's set.
(function () {
  const ID = "picture-reveal";
  const API = "/.netlify/functions/scores";
  const COLS = 12, ROWS = 8, TILES = COLS * ROWS;
  const STYLES = [["tiles", "Tiles flip away"], ["blur", "Blur clears"], ["zoom", "Zooms out"]];
  const blankPic = () => ({ src: "", answer: "", style: "tiles", fx: 50, fy: 50, prize: false });
  const blankSettings = () => ({ max: 1000, steps: 10, secs: 3 });   // points drop 100 a step: 1,000 → 100 over 10 steps
  const blankPlay = () => ({ used: [], cur: -1, sel: null, stage: "idle", step: 0, seed: 0, team: null, locked: [], pts: 0, result: null });
  const esc = s => { const d = document.createElement("div"); d.textContent = s == null ? "" : s; return d.innerHTML; };
  const num = n => Number(n || 0).toLocaleString();

  // shared by the laptop and the TV: points at a step, and the order the tiles flip in
  const ptsAt = (st, step) => {
    // starts at the start value and drops 100 every step (never below 100)
    const n = Math.max(2, st.steps), s = Math.min(Math.max(step, 1), n);
    return Math.max(100, Math.round(st.max / 100) * 100 - 100 * (s - 1));
  };
  function order(seed){
    const a = Array.from({ length: TILES }, (_, i) => i); let x = (seed >>> 0) || 1;
    for (let i = a.length - 1; i > 0; i--) { x = (x * 1103515245 + 12345) >>> 0; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // how much shows at a step: 0 (first step) .. 1 (fully shown)
  const frac = (step, steps) => steps <= 1 ? 1 : Math.min(1, Math.max(0, (step - 1) / (steps - 1)));

  /* =================================================================================================== */
  /* LAPTOP                                                                                               */
  /* =================================================================================================== */
  const S = { loaded: false, set: { id: null, name: "" }, pics: [blankPic()], st: blankSettings(), play: blankPlay(), sets: null };
  let el = null, api = null, bar = null, nextAt = 0, ticker = null;

  const ready = i => { const x = S.pics[i]; return !!(x && x.src && x.answer.trim()); };
  const readyCount = () => S.pics.filter((x, i) => ready(i)).length;
  const team = () => S.play.team && api ? api.teams().find(t => t.id === S.play.team) : null;
  const playing = () => S.play.used.length > 0 || S.play.stage !== "idle";
  const live = () => ["reveal", "paused", "buzzed"].includes(S.play.stage);

  async function load(a){
    if (S.loaded) return;
    const d = await a.data.load().catch(() => null);
    if (d && Array.isArray(d.pics) && d.pics.length) {
      S.pics = d.pics.map(x => Object.assign(blankPic(), x));
      S.st = Object.assign(blankSettings(), d.st || {});
      S.set = d.set && typeof d.set === "object" ? { id: d.set.id || null, name: d.set.name || "" } : { id: null, name: "" };
      S.play = Object.assign(blankPlay(), d.play || {});
      if (S.play.stage === "reveal") nextAt = Date.now() + S.st.secs * 1000;
    }
    S.loaded = true;
  }
  let saveT = null, libT = null;
  function persist(edited){
    clearTimeout(saveT);
    saveT = setTimeout(() => api.data.save({ set: S.set, pics: S.pics, st: S.st, play: S.play }), 400);
    if (edited && S.set.id) { clearTimeout(libT); libT = setTimeout(saveToLib, 1200); }
  }
  const summary = () => S.pics.map(x => x.answer.trim()).filter(Boolean).slice(0, 4).join(" · ").slice(0, 280);
  async function saveToLib(){
    if (!S.set.id) return;
    const d = await api.lib.save(S.set.id, S.set.name, { pics: S.pics, st: S.st }, summary(), readyCount()).catch(() => ({}));
    if (d.ok && d.entry && d.entry.id !== S.set.id) { S.set.id = d.entry.id; persist(); }
    if (d.ok) { S.sets = null; if (typeof flashSaved === "function") flashSaved(); }
  }
  async function sets(){ if (!S.sets) S.sets = await api.lib.list().catch(() => []); return S.sets; }
  async function loadSet(id, quiet){
    const g = await api.lib.get(id).catch(() => null);
    if (!g || !g.data) { if (!quiet) api.toast("Couldn't load that set"); return false; }
    S.pics = (g.data.pics || []).map(x => Object.assign(blankPic(), x));
    if (!S.pics.length) S.pics = [blankPic()];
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
    const data = copy ? { pics: S.pics, st: S.st } : { pics: [blankPic()], st: S.st };
    const d = await api.lib.save(null, name, data, copy ? summary() : "", copy ? readyCount() : 0).catch(() => ({}));
    if (!d.ok) { api.toast(d.error || "Couldn't save"); return; }
    if (!copy) { S.pics = [blankPic()]; S.play = blankPlay(); }
    S.set = { id: d.entry.id, name: d.entry.name }; S.sets = null;
    persist(); draw(); api.toast(copy ? "Saved to the library ✓" : "New picture set ✓ — add pictures");
  }

  // ---- playing a picture ----
  function tvData(){
    const p = S.play, x = S.pics[p.cur];
    if (p.stage === "idle" || !x) return { stage: "idle", total: readyCount(), played: p.used.length };
    const t = team(), names = id => { const tm = api.teams().find(z => z.id === id); return tm ? tm.name : ""; };
    const d = { stage: p.stage, n: p.used.filter(i => i !== p.cur).length + 1, total: readyCount(), src: x.src, style: x.style,
      fx: x.fx, fy: x.fy, seed: p.seed, step: p.stage === "solved" ? S.st.steps : p.step, steps: S.st.steps, pts: p.pts,
      team: t ? { name: t.name, color: t.color } : null, locked: p.locked.map(names).filter(Boolean) };
    if (p.stage === "solved") Object.assign(d, { answer: x.answer, result: p.result });
    return d;
  }
  const tv = () => api.tv.show(tvData());
  function startTicker(){
    if (ticker) return;
    ticker = setInterval(() => {
      if (!api || S.play.stage !== "reveal") return;
      if (Date.now() < nextAt) return;
      if (S.play.step >= S.st.steps) return;   // fully shown: last chance at the lowest value
      S.play.step++; S.play.pts = ptsAt(S.st, S.play.step);
      nextAt = Date.now() + S.st.secs * 1000;
      persist(); api.tv.update(tvData()); draw(true);
    }, 200);
  }
  function ask(i){
    if (!ready(i)) { api.toast("That picture isn't finished (Build → Picture Reveal)"); return; }
    Object.assign(S.play, { cur: i, sel: null, stage: "reveal", step: 1, seed: Math.floor(Math.random() * 2e9) + 1, team: null, locked: [], result: null });
    S.play.pts = ptsAt(S.st, 1);
    nextAt = Date.now() + S.st.secs * 1000;
    markPlayed();
    const bz = api.buzz(); if (bz) bz.newQuestion(true, { noTimer: true });
    startTicker(); persist(); tv(); draw();
  }
  function buzzed(id){
    if (!["reveal", "paused"].includes(S.play.stage) || S.play.locked.includes(id)) return;
    S.play.stage = "buzzed"; S.play.team = id;
    const bz = api.buzz(); if (bz) bz.close({ noTimer: true });
    persist(); tv(); draw();
  }
  function pause(){ if (S.play.stage === "reveal") { S.play.stage = "paused"; persist(); tv(); draw(); } }
  function resume(){
    if (!["paused", "buzzed"].includes(S.play.stage)) return;
    S.play.stage = "reveal"; S.play.team = null; nextAt = Date.now() + S.st.secs * 1000;
    const bz = api.buzz(); if (bz) bz.open({ noTimer: true });
    persist(); tv(); draw();
  }
  function stepNow(){
    if (!live() || S.play.step >= S.st.steps) return;
    S.play.step++; S.play.pts = ptsAt(S.st, S.play.step); nextAt = Date.now() + S.st.secs * 1000;
    persist(); api.tv.update(tvData()); draw();
  }
  async function right(){
    const p = S.play, t = team(), x = S.pics[p.cur]; if (p.stage !== "buzzed" || !t) return;
    const before = t.score;
    if (p.pts) api.addPoints(t.id, p.pts, "picture reveal");
    const bz = api.buzz(); if (bz && bz.isFb(t.id)) bz.markRight(t.id, p.pts);
    p.stage = "solved"; p.result = { right: true, team: t.id, name: t.name, color: t.color, pts: p.pts, before, after: before + p.pts, prize: null };
    if (!p.used.includes(p.cur)) p.used.push(p.cur);
    persist(); await tv(); draw();
    if (x.prize) {
      const pull = await api.gacha(t, { text: x.answer }, "Picture Reveal", p.pts || null);
      if (pull) { p.result.prize = pull.prize || "a prize"; persist(); draw(); }
    }
  }
  function wrong(){
    const p = S.play, t = team(); if (p.stage !== "buzzed" || !t) return;
    p.locked.push(t.id); p.team = null;
    const bz = api.buzz(); if (bz && bz.isFb(t.id)) bz.wrong(t.id); else if (bz) bz.open({ noTimer: true });
    const left = api.teams().filter(tm => !p.locked.includes(tm.id));
    if (!left.length) { showAnswer(); api.toast("Every team is locked out — answer shown"); return; }
    p.stage = "reveal"; nextAt = Date.now() + S.st.secs * 1000;
    persist(); tv(); draw();
  }
  function showAnswer(){
    const p = S.play; if (!S.pics[p.cur]) return;
    if (!p.used.includes(p.cur)) p.used.push(p.cur);
    Object.assign(p, { stage: "solved", team: null, result: { right: null } });
    const bz = api.buzz(); if (bz) bz.close({ noTimer: true });
    persist(); tv(); draw();
  }
  function undo(){
    const p = S.play, r = p.result; if (p.stage !== "solved" || !r || !r.right) return;
    if (r.pts) api.addPoints(r.team, -r.pts, "undo pic reveal");
    p.stage = "buzzed"; p.team = r.team; p.result = null;
    persist(); tv(); draw();
    api.toast("Result undone (a prize already pulled stays; use Put back if needed)");
  }
  function next(){
    const from = S.play.cur, i = nextIndex(from);
    Object.assign(S.play, { cur: -1, stage: "idle", step: 0, team: null, locked: [], pts: 0, result: null });
    if (i >= 0) { persist(); return startWhenClear(i); }
    const bz = api.buzz(); if (bz) bz.idle();
    persist(); tv(); draw(); api.toast("That was the last picture");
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
  const holdPanel = () => hold ? `<div class="hold-note">&#127873; <b>Picture ${hold.i + 1}</b> starts when the prize is off the TV &mdash; <span data-hold-left>${Math.max(0, Math.ceil((hold.at - Date.now()) / 1000))}s</span></div>
        <div class="sg-row"><button class="mbtn primary" data-act="holdnow">Start now</button><button class="linkbtn" data-act="holdcancel">cancel</button></div>` : "";
  // Next: straight on to the next unplayed question (in order, after this one)
  function nextIndex(from){
    const n = S.pics.length;
    for (let k = 1; k <= n; k++) { const i = (from + k + n) % n; if (ready(i) && !S.play.used.includes(i) && i !== from) return i; }
    return -1;
  }

  function markPlayed(){
    if (!S.set.id) return;
    const key = "kavaPRPlayed:" + S.set.id, day = new Date().toDateString();
    try { if (localStorage.getItem(key) === day) return; localStorage.setItem(key, day); } catch (e) {}
    api.lib.played(S.set.id).then(() => { S.sets = null; }).catch(() => {});
  }
  // Reset this picture: the one on now (back to the start, off the TV) or a played one you clicked — unplayed again.
  // Scores don't change (use Undo result first to take points back).
  function resetPicture(i){
    const p = S.play;
    if (i === null || i === undefined || i < 0) return;
    p.used = p.used.filter(x => x !== i); p.sel = null;
    if (i === p.cur) {
      Object.assign(p, { cur: -1, stage: "idle", step: 0, team: null, locked: [], pts: 0, result: null });
      const bz = api.buzz(); if (bz) bz.idle();
      if (api.tv.isShowing()) tv();
    }
    persist(); draw(); api.toast("Picture " + (i + 1) + " is unplayed again");
  }
  const resetTarget = () => S.play.cur >= 0 ? S.play.cur : (S.play.sel !== null && S.play.used.includes(S.play.sel) ? S.play.sel : null);
  function resetBoard(){
    if (!confirm(`Reset ${S.set.name ? "“" + S.set.name + "”" : "Picture Reveal"}? Every picture becomes unplayed. Scores don't change.`)) return;
    S.play = blankPlay();
    const bz = api.buzz(); if (bz) bz.idle();
    persist(); if (api.tv.isShowing()) tv(); draw();
  }

  // ---- pictures in (Build) ----
  function shrink(file){
    return new Promise((resolve, reject) => {
      if (file.type === "image/gif" && file.size < 3.5e6) { const fr = new FileReader(); fr.onload = () => resolve(fr.result); fr.onerror = reject; fr.readAsDataURL(file); return; }
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.width, img.height));
        const cv = document.createElement("canvas"); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
        resolve(cv.toDataURL(file.type === "image/png" && file.size < 1.5e6 ? "image/png" : "image/jpeg", 0.86));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("bad image")); };
      img.src = url;
    });
  }
  async function upload(i, file){
    if (!file || !/^image\//.test(file.type)) { api.toast("That isn't a picture"); return; }
    const x = S.pics[i]; if (!x) return;
    x.uploading = true; drawBuild();
    try {
      const data = await shrink(file);
      const res = await fetch(API + "?action=media_put", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ data }) });
      const out = await res.json();
      if (!res.ok || out.error) throw new Error(out.error || "upload failed");
      x.src = out.src;
    } catch (e) { api.toast("Couldn't upload that picture: " + e.message); }
    delete x.uploading; persist(true); drawBuild();
  }
  function useLink(i, text){
    const u = String(text || "").trim(); if (!u) return;
    if (!/^https?:\/\/\S+$/i.test(u)) { api.toast("That doesn't look like a link (it should start with https://)"); return; }
    S.pics[i].src = u; persist(true); drawBuild();
  }
  // several files dropped on "Add pictures": one picture each (fills an empty last card first)
  async function addFiles(files){
    for (const f of [...files].filter(f => /^image\//.test(f.type))) {
      let i = S.pics.length - 1;
      if (S.pics[i].src || S.pics[i].answer) { S.pics.push(blankPic()); i++; }
      await upload(i, f);
    }
  }

  // ---- laptop drawing ----
  function draw(soft){
    if (!el || !api) return;
    if (bar) bar.render();
    if (api.mode() === "build") return drawBuild();
    drawHost(soft);
  }
  function drawHost(soft){
    const p = S.play, x = S.pics[p.cur], t = team(), bz = api.buzz();
    if (soft && live()) {   // a timer step: just the numbers
      const v = el.querySelector("[data-pr-val]"), s = el.querySelector("[data-pr-step]"), b = el.querySelector("[data-pr-bar]");
      if (v && s && b) { v.textContent = num(p.pts); s.textContent = `Step ${p.step} of ${S.st.steps}`; b.style.width = (frac(p.step, S.st.steps) * 100) + "%"; return; }
    }
    const tiles = S.pics.map((q, i) => `<button class="pr-tile ${p.used.includes(i) ? "used" : ""} ${i === p.cur || (p.stage === "idle" && i === p.sel) ? "on" : ""} ${ready(i) ? "" : "bad"}" data-ask="${i}" ${p.stage !== "idle" && i !== p.cur ? "disabled" : ""} title="${esc(q.answer || "(not finished)")}">
      ${q.src ? `<img src="${esc(q.src)}" alt="">` : ""}<span>${i + 1}${q.prize ? " &#127873;" : ""}</span></button>`).join("");
    let panel = "";
    if (p.stage === "idle" && p.sel !== null && p.used.includes(p.sel) && S.pics[p.sel]) panel = `<div class="pr-ans">${esc(S.pics[p.sel].answer)}</div>
        <div class="sg-note">Picture ${p.sel + 1} has been played.</div>
        <div class="sg-row"><button class="mbtn primary" data-act="replay">Play it again</button><button class="mbtn" data-act="resetq" title="Marks it unplayed (scores don't change)">Reset this picture</button><button class="linkbtn" data-act="unsel">cancel</button></div>`;
    else if (p.stage === "idle" && hold) panel = holdPanel();
    else if (p.stage === "idle") panel = `<div class="sg-note">${readyCount() ? "Click a picture to put it on the TV. The reveal starts by itself and the buzzers open." : "No finished pictures in this set. Make them in <b>Build &rarr; Picture Reveal</b>."}</div>
        <div class="sg-row"><button class="mbtn" data-act="tvidle">Picture Reveal title on the TV</button></div>`;
    else {
      const lockedNames = p.locked.map(id => { const tm = api.teams().find(z => z.id === id); return tm ? esc(tm.name) : ""; }).filter(Boolean);
      const head = `<div class="pr-live">
          <div class="pr-thumb ${x.style}"><img src="${esc(x.src)}" alt=""></div>
          <div class="pr-info">
            <div class="pr-ans">${x.prize ? `<span class="sg-prize">&#127873; Prize picture</span>` : ""}${esc(x.answer)}</div>
            <div class="pr-style">${esc((STYLES.find(s => s[0] === x.style) || STYLES[0])[1])}</div>
            ${p.stage !== "solved" ? `<div class="pr-val"><b data-pr-val>${num(p.pts)}</b> points now <span data-pr-step>Step ${p.step} of ${S.st.steps}</span></div>
            <div class="pr-bar"><i data-pr-bar style="width:${frac(p.step, S.st.steps) * 100}%"></i></div>` : ""}
            ${lockedNames.length ? `<div class="sg-note">Locked out of this picture: <b>${lockedNames.join(", ")}</b></div>` : ""}
          </div></div>`;
      let act = "";
      if (p.stage === "reveal" || p.stage === "paused") act = `<div class="sg-row">
          ${p.stage === "reveal" ? `<span class="sg-live">Revealing</span><button class="mbtn" data-act="pause">Pause</button>` : `<span class="pr-paused">Paused</span><button class="mbtn primary" data-act="resume">Resume</button>`}
          <button class="mbtn" data-act="step" ${p.step >= S.st.steps ? "disabled" : ""} title="Uncover the next step now">Next step now</button>
          <button class="mbtn" data-act="answer" title="Nobody got it: show the whole picture and the answer, no points">Nobody &rarr; show answer</button></div>
        <div class="sg-note">${bz ? (bz.state.open ? "Buzzers open &mdash; the first buzz pauses the reveal." : "Buzzers closed.") : "Phone buzzers aren't connected (<b>Buzzers</b>, bottom left). Click the team that calls out first:"}</div>
        <div class="sg-row">${api.teams().map(tm => `<button class="mbtn" data-team="${esc(tm.id)}" ${p.locked.includes(tm.id) ? "disabled" : ""}><i class="dot" style="background:${esc(tm.color)}"></i>${esc(tm.name)}</button>`).join("")}</div>`;
      if (p.stage === "buzzed" && t) act = `<div class="pr-buzz"><i class="dot" style="background:${esc(t.color)}"></i><b>${esc(t.name)}</b> buzzed for <b>${num(p.pts)}</b>. Their answer?</div>
        <div class="sg-row"><button class="mbtn pr-right" data-act="right">&#10003; Right +${num(p.pts)}</button><button class="mbtn pr-wrong" data-act="wrong">&#10007; Wrong &mdash; lock them out</button>
          <button class="linkbtn" data-act="resume" title="Not a real buzz: carry on revealing">carry on without judging</button></div>`;
      if (p.stage === "solved") {
        const r = p.result || {};
        act = `<div class="sg-step"><span class="sg-sn">&#10003;</span><div>
          ${r.right ? `<div class="sg-res win">Right! ${esc(r.name)}: ${num(r.before)} + ${num(r.pts)} = <b>${num(r.after)}</b></div>` : `Answer shown on the TV. No points.`}
          ${r.prize ? `<div class="sg-note">&#127873; Prize pulled: <b>${esc(r.prize)}</b> (on the TV next)</div>` : ""}
          <div class="sg-row"><button class="mbtn primary" data-act="next">${nextIndex(p.cur) >= 0 ? "Next picture &rarr;" : "Done &mdash; back to the pictures"}</button>${r.right ? `<button class="mbtn" data-act="undo" title="Takes the points back off">Undo result</button>` : ""}</div></div></div>`;
      }
      panel = head + act;
    }
    el.innerHTML = `<div class="sg">
      <div class="sg-top"><span class="sg-count">${p.used.length} of ${readyCount()} played &middot; ${num(ptsAt(S.st, 1))} &rarr; ${num(ptsAt(S.st, S.st.steps))} points, &minus;100 a step, ${S.st.secs}s each</span></div>
      <div class="pr-board">${tiles}</div>
      <div class="sg-card">${panel}</div>
      <div class="jp-foot">
        <span class="jp-hint">Click a picture to put it on the TV. Played pictures are greyed: click one to play it again or reset it.</span>
        <button class="mbtn warn" data-act="resetcur" ${resetTarget() !== null ? "" : "disabled"} title="The picture on now (or a played one you clicked) goes back to unplayed. Scores don't change.">Reset this picture</button>
        <button class="mbtn warn" data-act="resetall" ${playing() ? "" : "disabled"}>Reset board</button>
      </div></div>`;
  }
  function drawBuild(){
    if (el.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    const card = (x, i) => `<div class="pr-edit ${x.prize ? "prize" : ""}" data-i="${i}">
      <div class="sg-eh"><b>${i + 1}</b>${ready(i) ? "" : `<span class="sg-warn">not finished</span>`}
        <label class="sg-pz"><input type="checkbox" data-f="prize" data-i="${i}" ${x.prize ? "checked" : ""}> &#127873; Prize picture</label>
        <button class="mbtn" data-move="-1" data-i="${i}" ${i ? "" : "disabled"} title="Move up">&uarr;</button><button class="mbtn" data-move="1" data-i="${i}" ${i < S.pics.length - 1 ? "" : "disabled"} title="Move down">&darr;</button>
        <button class="rm-song" data-rm="${i}" title="Remove this picture">&times;</button></div>
      <div class="pr-ebody">
        <div class="pr-drop ${x.src ? "has" : ""}" data-drop="${i}" tabindex="0" title="${x.style === "zoom" && x.src ? "Click where the zoom should start" : "Drop or paste a picture"}">
          ${x.uploading ? `<span>Uploading&hellip;</span>` : x.src ? `<img src="${esc(x.src)}" alt="">${x.style === "zoom" ? `<i class="pr-focus" style="left:${x.fx}%;top:${x.fy}%"></i>` : ""}`
            : `<span>Drop a picture here, paste one (Ctrl+V / &#8984;V)<br>or <button class="linkbtn" data-pickfile="${i}">choose a file</button></span>`}
        </div>
        <div class="pr-efields">
          <label>Answer <input class="edit-in" data-f="answer" data-i="${i}" value="${esc(x.answer)}" placeholder="What it is (e.g. The Eiffel Tower)" maxlength="120"></label>
          <label>Reveal <select class="edit-in" data-f="style" data-i="${i}">${STYLES.map(([v, l]) => `<option value="${v}" ${x.style === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
          ${x.style === "zoom" ? `<div class="sg-note">Click the picture where the close-up should start.</div>` : ""}
          <label>Or a link <input class="edit-in" data-f="link" data-i="${i}" placeholder="https://… (a picture link)"></label>
          ${x.src ? `<button class="linkbtn" data-clear="${i}">remove the picture</button>` : ""}
        </div>
      </div>
    </div>`;
    el.innerHTML = `<div class="sg">
      <div class="sg-card"><div class="pr-settings">
        <label>Start at <input class="edit-in" type="number" data-s="max" min="100" step="100" value="${S.st.max}"> points, dropping 100 a step</label>
        <label>over <input class="edit-in" type="number" data-s="steps" min="2" max="24" value="${S.st.steps}"> steps</label>
        <label><input class="edit-in" type="number" data-s="secs" min="1" max="20" value="${S.st.secs}"> seconds each</label>
        <span class="pr-ends">Ends at <b>${num(ptsAt(S.st, S.st.steps))}</b></span>
      </div>
      <div class="sg-note tool-hint">Each picture uncovers on its own on the TV. The first buzz pauses it at the points showing; a wrong answer locks that team out of the picture. About 10 pictures makes a round.</div></div>
      ${S.pics.map(card).join("")}
      <div class="pr-add" data-addzone><button class="mbtn primary" data-act="addp">+ Add a picture</button><span>or drop several pictures here at once</span></div>
      <input type="file" accept="image/*" hidden data-file>
    </div>`;
  }
  let fileFor = null;
  function wire(){
    el.addEventListener("click", async e => {
      const drop = e.target.closest("[data-drop]");
      if (drop && !e.target.closest("button") && api.mode() === "build") {
        const i = +drop.dataset.drop, x = S.pics[i];
        if (x.src && x.style === "zoom") {
          const img = drop.querySelector("img"), r = img.getBoundingClientRect();
          x.fx = Math.round(Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)));
          x.fy = Math.round(Math.max(0, Math.min(100, (e.clientY - r.top) / r.height * 100)));
          persist(true); drawBuild(); return;
        }
        if (!x.src) { fileFor = i; el.querySelector("[data-file]").click(); }
        return;
      }
      const b = e.target.closest("button"); if (!b || b.disabled) return;
      const d = b.dataset, i = d.i !== undefined ? +d.i : null;
      if (d.ask !== undefined) {
        const k = +d.ask;
        if (S.play.stage === "idle" && S.play.used.includes(k)) { S.play.sel = k; draw(); } else if (S.play.stage === "idle") startWhenClear(k);
      }
      else if (d.team) buzzed(d.team);
      else if (d.pickfile !== undefined) { fileFor = +d.pickfile; el.querySelector("[data-file]").click(); }
      else if (d.clear !== undefined) { S.pics[+d.clear].src = ""; persist(true); drawBuild(); }
      else if (d.move) { const j = i + +d.move; [S.pics[i], S.pics[j]] = [S.pics[j], S.pics[i]]; persist(true); drawBuild(); }
      else if (d.rm !== undefined) { const x = S.pics[+d.rm]; if ((x.src || x.answer) && !confirm(`Remove picture ${+d.rm + 1}?`)) return; S.pics.splice(+d.rm, 1); if (!S.pics.length) S.pics.push(blankPic()); persist(true); drawBuild(); }
      else switch (d.act) {
        case "pause": pause(); break;
        case "resume": resume(); break;
        case "step": stepNow(); break;
        case "answer": showAnswer(); break;
        case "right": right(); break;
        case "wrong": wrong(); break;
        case "undo": undo(); break;
        case "next": next(); break;
        case "replay": { const k = S.play.sel; S.play.sel = null; startWhenClear(k); break; }
        case "holdnow": { const k = hold && hold.i; cancelHold(); if (k !== null && k !== undefined) ask(k); break; }
        case "holdcancel": cancelHold(); break;
        case "resetq": resetPicture(S.play.sel); break;
        case "resetcur": resetPicture(resetTarget()); break;
        case "unsel": S.play.sel = null; draw(); break;
        case "resetall": resetBoard(); break;
        case "tvidle": api.tv.show(tvData()); break;
        case "addp": S.pics.push(blankPic()); persist(true); drawBuild(); { const ins = el.querySelectorAll('[data-f="answer"]'); if (ins.length) ins[ins.length - 1].scrollIntoView({ block: "center" }); } break;
      }
    });
    el.addEventListener("change", e => {
      const f = e.target.dataset.f, s = e.target.dataset.s, i = e.target.dataset.i !== undefined ? +e.target.dataset.i : null;
      if (e.target.dataset.file !== undefined) { const file = e.target.files[0]; e.target.value = ""; if (file && fileFor !== null) upload(fileFor, file); return; }
      if (f === "prize") { S.pics[i].prize = e.target.checked; persist(true); drawBuild(); }
      else if (f === "style") { S.pics[i].style = e.target.value; persist(true); e.target.blur(); drawBuild(); }
      else if (f === "link") { useLink(i, e.target.value); }
      else if (s) {
        const v = Math.round(Number(e.target.value) || 0);
        if (s === "max") S.st.max = Math.max(100, Math.round(v / 100) * 100);
        if (s === "steps") S.st.steps = Math.max(2, Math.min(24, v));
        if (s === "secs") S.st.secs = Math.max(1, Math.min(20, v));
        e.target.value = S.st[s]; persist(true);
        const ends = el.querySelector(".pr-ends b"); if (ends) ends.textContent = num(ptsAt(S.st, S.st.steps));
      }
    });
    el.addEventListener("input", e => {
      const f = e.target.dataset.f, i = e.target.dataset.i !== undefined ? +e.target.dataset.i : null;
      if (f !== "answer") return;
      S.pics[i].answer = e.target.value; persist(true);
      const c = e.target.closest(".pr-edit"), w = c && c.querySelector(".sg-warn"), ok = ready(i);
      if (c && ok && w) w.remove(); else if (c && !ok && !w) c.querySelector(".sg-eh b").insertAdjacentHTML("afterend", `<span class="sg-warn">not finished</span>`);
    });
    el.addEventListener("paste", e => {
      if (api.mode() !== "build") return;
      const card = e.target.closest(".pr-edit") || (document.activeElement && document.activeElement.closest && document.activeElement.closest(".pr-edit"));
      const file = [...(e.clipboardData.files || [])].find(f => /^image\//.test(f.type));
      if (!card) return;
      const i = +card.dataset.i;
      if (file) { e.preventDefault(); upload(i, file); }
      else if (e.target.dataset.f === "link") { e.preventDefault(); useLink(i, e.clipboardData.getData("text")); }
    });
    el.addEventListener("dragover", e => { const z = e.target.closest("[data-drop],[data-addzone]"); if (z && api.mode() === "build") { e.preventDefault(); z.classList.add("over"); } });
    el.addEventListener("dragleave", e => { const z = e.target.closest("[data-drop],[data-addzone]"); if (z) z.classList.remove("over"); });
    el.addEventListener("drop", e => {
      const z = e.target.closest("[data-drop],[data-addzone]"); if (!z || api.mode() !== "build") return;
      e.preventDefault(); z.classList.remove("over");
      const files = e.dataTransfer.files;
      if (z.dataset.addzone !== undefined) { if (files && files.length) addFiles(files); return; }
      const i = +z.dataset.drop;
      if (files && files[0]) upload(i, files[0]); else useLink(i, e.dataTransfer.getData("text"));
    });
  }
  // the first buzz (from a team not locked out) pauses the reveal
  function onBuzz(){
    const bz = api && api.buzz(); if (!bz) return;
    if (["reveal", "paused"].includes(S.play.stage)) {
      const first = bz.order.find(o => !S.play.locked.includes(o.team));
      if (first) buzzed(first.team); else draw();
    }
  }

  /* =================================================================================================== */
  /* REGISTER                                                                                             */
  /* =================================================================================================== */
  KavaGames.register({
    id: ID,
    name: "Picture Reveal",
    icon: "\u{1F5BC}\u{FE0F}",
    round: true,
    library: true, libraryNoun: "picture set",
    readiness: e => { const n = Number(e.count) || 0; return { text: `${n} picture${n === 1 ? "" : "s"} ready`, full: n >= 10, zero: !n }; },
    blurb: "A picture uncovers bit by bit; buzz in early for more points. A wrong answer locks that team out of the picture.",
    tvLabel: "Pictures",

    async open(area, a){
      api = a;
      if (el !== area) { el = area; wire(); a.onBuzz(onBuzz); }
      if (!bar && a.setBar) bar = a.setBar({
        noun: "picture set", nouns: "picture sets", example: "December 18 — Famous places", hostLabel: "Tonight's pictures",
        list: () => S.sets, refresh: () => { sets().then(() => bar && bar.render()); }, cur: () => S.set.id ? S.set : null,
        detail: e => (e.count || 0) + " ready",
        hasContent: () => S.pics.some(x => x.src || x.answer),
        load: async id => {
          if (api.mode() === "host" && playing() && !confirm("Load this set? Tonight's Picture Reveal progress starts over.")) return;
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
      if (a.mode() === "host" && pk && pk !== S.set.id && !playing()) await loadSet(pk, true).then(ok => { if (ok) a.toast("Tonight's pictures loaded: " + S.set.name); });
      const want = a.takeEdit ? a.takeEdit() : null;
      if (want && want !== S.set.id) { await saveToLib(); await loadSet(want); }
      draw();
    },
    showOnTV(a){ api = a; return load(a).then(() => a.tv.show(tvData())); },
    reset(a){ api = a; S.play = blankPlay(); persist(); if (a.tv.isShowing()) a.tv.show(tvData()); draw(); },

    /* ---------------- TV ---------------- */
    tv: {
      render(box, d, H){
        d = d || { stage: "idle" };
        const prev = box.dataset.stage || "", stage = d.stage;
        box.dataset.stage = stage;
        if (stage === "idle") {
          box.dataset.pic = "";
          box.innerHTML = `<div class="prtv prtv-idle"><div class="prtv-idlerow"><div class="prtv-logo">Picture<br>Reveal</div><img class="prtv-teacher idle" src="assets/manny-teacher.png" alt=""></div>
            ${d.total ? `<div class="prtv-sub">${d.played ? d.played + " of " + d.total + " played" : d.total + " pictures"}</div>` : ""}</div>`;
          return;
        }
        const key = [d.src, d.n, d.seed, d.style].join("|");
        if (box.dataset.pic !== key) {
          box.dataset.pic = key;
          const ord = order(d.seed), rank = []; ord.forEach((t, k) => { rank[t] = k; });
          box.innerHTML = `<div class="prtv">
            <div class="prtv-head"><span class="prtv-mini">Picture Reveal</span><span>Picture ${d.n} of ${d.total}</span></div>
            <div class="prtv-main">
              <img class="prtv-teacher" src="assets/manny-teacher.png" alt="">
              <div class="prtv-frame ${H.esc(d.style)}">
                <img src="${H.esc(d.src)}" alt="" style="transform-origin:${Number(d.fx) || 50}% ${Number(d.fy) || 50}%">
                ${d.style === "tiles" ? `<div class="prtv-tiles">${Array.from({ length: TILES }, (_, t) => `<i data-r="${rank[t]}" style="--c:${["#F36F03", "#F0BF17", "#FFF3E0", "#2A9D8F"][(t + Math.floor(t / COLS)) % 4]};--d:${(t % 7) * .03}s"></i>`).join("")}</div>` : ""}
              </div>
              <div class="prtv-side">
                <div class="prtv-pts"><b></b><span>points</span></div>
                <div class="prtv-steps"></div>
                <div class="prtv-status"></div>
              </div>
            </div>
            <div class="prtv-answer"></div></div>`;
        }
        // tiles: a little at first, faster near the end (step 1 of 8 ≈ 4 tiles, halfway ≈ a third, last step = all)
        const f = frac(d.step, d.steps), shown = d.step >= d.steps ? TILES : Math.round(TILES * Math.pow(d.step / Math.max(1, d.steps), 1.5));
        const img = box.querySelector(".prtv-frame img");
        if (d.style === "blur") img.style.filter = `blur(${(5 * Math.pow(1 - f, 1.4)).toFixed(2)}vh) saturate(${(.6 + .4 * f).toFixed(2)})`;
        if (d.style === "zoom") img.style.transform = `scale(${Math.pow(7, 1 - f).toFixed(3)})`;
        box.querySelectorAll(".prtv-tiles i").forEach(t => t.classList.toggle("off", Number(t.dataset.r) < (stage === "solved" ? TILES : shown)));
        const solved = stage === "solved", r = d.result || {};
        box.querySelector(".prtv-pts b").textContent = Number(solved && r.right ? r.pts : d.pts || 0).toLocaleString();
        box.querySelector(".prtv-pts").classList.toggle("won", !!(solved && r.right));
        box.querySelector(".prtv-steps").innerHTML = Array.from({ length: d.steps }, (_, k) => `<i class="${k < d.step ? "on" : ""}"></i>`).join("");
        const tm = d.team ? `<span class="prtv-team"><i style="background:${H.esc(d.team.color || "#F36F03")}"></i>${H.esc(d.team.name)}</span>` : "";
        const st = box.querySelector(".prtv-status");
        st.innerHTML = stage === "reveal" ? `<div class="prtv-buzz">Buzz in!</div>`
          : stage === "paused" ? `<div class="prtv-wait">Paused</div>`
          : stage === "buzzed" ? `${tm}<div class="prtv-wait">buzzed in&hellip;</div>`
          : solved && r.right ? `<span class="prtv-team"><i style="background:${H.esc(r.color || "#F36F03")}"></i>${H.esc(r.name)}</span><div class="prtv-got">+${Number(r.pts).toLocaleString()}</div>` : "";
        if (d.locked && d.locked.length && !solved) st.innerHTML += `<div class="prtv-locked">Locked out: ${d.locked.map(H.esc).join(", ")}</div>`;
        box.querySelector(".prtv-answer").innerHTML = solved ? `<div class="prtv-ans">${H.esc(d.answer || "")}</div>` : "";
        box.querySelector(".prtv").classList.toggle("solved", solved);
        if (H.isNew && prev !== stage) {
          if (stage === "reveal" && (prev === "idle" || !prev)) H.ding();
          if (stage === "buzzed") H.chime();
          if (solved) { if (r.right) { H.fanfare(); H.confetti(); } }
          if (stage === "reveal" && prev === "buzzed") H.buzzer();
        }
      },
      css: `
        .prtv { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2.4vh; padding:3vh 4vw; text-align:center; min-height:0; width:100%; }
        .prtv-idle { gap:4vh; }
        .prtv-logo { font-family:var(--groovy); font-size:16vh; line-height:.95; color:var(--orange); -webkit-text-stroke:.6vh var(--ink); paint-order:stroke fill; text-shadow:1.2vh 1.2vh 0 var(--sun); transform:rotate(-3deg); }
        .prtv-rules, .prtv-sub { font-family:var(--round); font-weight:700; font-size:3.6vh; letter-spacing:.3vh; text-transform:uppercase; color:var(--cream); }
        .prtv-sub { color:var(--sun); }
        .prtv-head { display:flex; gap:2vw; align-items:baseline; font-family:var(--round); font-weight:700; font-size:3vh; letter-spacing:.3vh; text-transform:uppercase; color:var(--cream); }
        .prtv-mini { font-family:var(--groovy); text-transform:none; letter-spacing:0; font-size:4.4vh; color:var(--orange); -webkit-text-stroke:.25vh var(--ink); paint-order:stroke fill; }
        .prtv-main { --fw:min(60vw, 96vh); position:relative; display:flex; align-items:flex-start; gap:3vw; }
        .prtv-frame { position:relative; width:var(--fw); height:min(37.5vw, 60vh); background:#120c08; border:.8vh solid var(--ink); border-radius:2.6vh; overflow:hidden;
          box-shadow:1.2vh 1.2vh 0 var(--orange), 1.8vh 1.8vh 0 var(--ink); animation: vpop .5s cubic-bezier(.2,1.5,.4,1); }
        .prtv-frame img { position:absolute; inset:0; width:100%; height:100%; object-fit:contain; transition: filter 1.1s ease, transform 1.1s ease; }
        .prtv.solved .prtv-frame img { filter:none !important; transform:none !important; }
        .prtv-tiles { position:absolute; inset:0; display:grid; grid-template-columns:repeat(${COLS}, 1fr); grid-template-rows:repeat(${ROWS}, 1fr); }
        .prtv-tiles i { background:var(--c); border:.2vh solid var(--ink); transition: transform .55s var(--d) cubic-bezier(.5,-.4,.6,1.2), opacity .55s var(--d); }
        .prtv-tiles i.off { transform:rotateY(90deg) scale(.6); opacity:0; }
        .prtv-side { display:flex; flex-direction:column; align-items:center; gap:1.4vh; width:24vw; padding-left:6vh; }
        /* teacher Manny at the board: he stands just right of the picture (never over it), pointer at the board,
           and slowly points to different spots on it */
        .prtv-teacher { position:absolute; left:calc(var(--fw) - 3vh); bottom:-1vh; height:33vh; width:auto; pointer-events:none; z-index:2;
          transform-origin:62% 78%; filter:drop-shadow(0 .6vh 1vh rgba(0,0,0,.45));
          animation: prtin .7s cubic-bezier(.2,1.4,.4,1) both, prtpoint 10s 0.7s ease-in-out infinite; }
        @keyframes prtin { from { opacity:0; transform:translateX(6vh) rotate(6deg); } to { opacity:1; transform:none; } }
        @keyframes prtpoint {
          0%, 8%   { transform:rotate(0deg); }
          20%, 30% { transform:rotate(-7deg) translateY(-.4vh); }
          44%, 54% { transform:rotate(4deg); }
          68%, 78% { transform:rotate(-3deg) translateY(-.3vh); }
          92%, 100% { transform:rotate(0deg); } }
        .prtv.solved .prtv-teacher { animation: prthop .5s ease-out 2, prtpoint 10s 1s ease-in-out infinite; }
        @keyframes prthop { 0%, 100% { transform:translateY(0); } 45% { transform:translateY(-2.2vh) rotate(-3deg); } }
        .prtv-idlerow { display:flex; align-items:center; gap:3vw; }
        .prtv-teacher.idle { position:relative; left:auto; top:auto; height:46vh; }
        @media (prefers-reduced-motion: reduce) { .prtv-teacher { animation:none !important; } }
        .prtv-pts { display:flex; flex-direction:column; align-items:center; }
        .prtv-pts b { font-family:var(--groovy); font-size:11vh; line-height:1; color:var(--orange); -webkit-text-stroke:.5vh var(--ink); paint-order:stroke fill; text-shadow:1vh 1vh 0 var(--sun); }
        .prtv-pts span { font-family:var(--round); font-weight:700; font-size:3vh; letter-spacing:.4vh; text-transform:uppercase; color:var(--cream); }
        .prtv-pts.won b { color:var(--neon); }
        .prtv-steps { display:flex; gap:.8vh; flex-wrap:wrap; justify-content:center; max-width:20vw; }
        .prtv-steps i { width:2.4vh; height:2.4vh; border-radius:50%; border:.35vh solid var(--ink); background:var(--cream); opacity:.35; transition:all .4s; }
        .prtv-steps i.on { background:var(--sun); opacity:1; }
        .prtv-status { display:flex; flex-direction:column; align-items:center; gap:1vh; min-height:10vh; }
        .prtv-side .prtv-buzz { font-size:6.4vh; }
        .prtv-buzz { font-family:var(--groovy); font-size:8vh; color:var(--sun); -webkit-text-stroke:.4vh var(--ink); paint-order:stroke fill; text-shadow:.8vh .8vh 0 var(--ink); animation: prpulse 1s ease-in-out infinite; }
        @keyframes prpulse { 50% { transform:scale(1.08); } }
        .prtv-wait { font-family:var(--round); font-weight:700; font-size:4vh; color:var(--cream); text-transform:uppercase; letter-spacing:.3vh; animation: prpulse 1.2s ease-in-out infinite; }
        .prtv-team { display:inline-flex; align-items:center; gap:1vw; font-family:var(--round); font-weight:700; font-size:4.6vh; color:var(--sun); -webkit-text-stroke:.2vh var(--ink); paint-order:stroke fill; text-transform:uppercase; animation: vpop .45s cubic-bezier(.2,1.5,.4,1); }
        .prtv-team i { width:3.6vh; height:3.6vh; border-radius:50%; border:.4vh solid var(--ink); }
        .prtv-got { font-family:var(--groovy); font-size:9vh; color:var(--neon); -webkit-text-stroke:.4vh var(--ink); paint-order:stroke fill; text-shadow:.8vh .8vh 0 var(--ink); animation: vpop .5s .3s cubic-bezier(.2,1.6,.4,1) both; }
        .prtv-locked { font-family:var(--round); font-weight:700; font-size:2.6vh; color:#ff9a8f; text-transform:uppercase; letter-spacing:.2vh; }
        .prtv-answer:empty { display:none; }
        .prtv-ans { background:var(--cream); color:var(--ink); border:.7vh solid var(--ink); border-radius:2.4vh; padding:1.6vh 3vw; font-family:var(--round); font-weight:700; font-size:6vh; line-height:1.1;
          box-shadow:1vh 1vh 0 var(--orange), 1.6vh 1.6vh 0 var(--ink); animation: vpop .5s .4s cubic-bezier(.2,1.5,.4,1) both; }`
    },

    /* ---------------- phone remote ---------------- */
    remote: {
      view(a){
        api = a;
        const p = S.play, x = S.pics[p.cur], t = team();
        if (p.stage === "idle") return { cards: [{ title: "Picture Reveal — pick a picture", text: S.set.name || "",
          buttons: S.pics.map((q, i) => ready(i) && !p.used.includes(i) ? [String(i + 1) + (q.prize ? " \u{1F381}" : ""), "ask", [i]] : null).filter(Boolean) }] };
        const head = { title: "Picture " + (p.cur + 1) + (x.prize ? " \u{1F381}" : ""), text: "Answer: " + x.answer,
          note: p.stage === "solved" ? "" : num(p.pts) + " points now · step " + p.step + " of " + S.st.steps };
        if (p.stage === "reveal" || p.stage === "paused") return { cards: [head, { title: p.stage === "reveal" ? "Revealing — who buzzed?" : "Paused",
          buttons: a.teams().filter(tm => !p.locked.includes(tm.id)).map(tm => [tm.name, "team", [tm.id]])
            .concat([p.stage === "reveal" ? ["Pause", "pause"] : ["Resume", "resume", [], "primary"], ["Next step now", "step"], ["Nobody → show answer", "answer"]]) }] };
        if (p.stage === "buzzed") return { cards: [head, { title: (t ? t.name : "") + " buzzed for " + num(p.pts),
          buttons: [["Right +" + num(p.pts), "right", [], "primary"], ["Wrong — lock out", "wrong"], ["Carry on", "resume"]] }] };
        const r = p.result || {};
        return { cards: [head, { title: r.right ? "Right! " + r.name + ": " + num(r.after) : "Answer shown", buttons: [["Next picture", "next", [], "primary"]] }] };
      },
      run(fn, args, a){
        api = a;
        if (fn === "ask") ask(+args[0]);
        else if (fn === "team") buzzed(args[0]);
        else if (fn === "pause") pause();
        else if (fn === "resume") resume();
        else if (fn === "step") stepNow();
        else if (fn === "answer") showAnswer();
        else if (fn === "right") right();
        else if (fn === "wrong") wrong();
        else if (fn === "next") next();
        draw();
      }
    },

    sheet: [
      { key: "set", title: "Tonight's pictures", text: "Check <b>Tonight's pictures</b> at the top (the night plan loads the set by itself)." },
      { key: "play", title: "Play Picture Reveal", text: "Click a picture &rarr; it uncovers by itself &rarr; first buzz pauses it &rarr; <b>Right</b> or <b>Wrong</b> (locks that team out) &rarr; <b>Next picture</b>." }
    ],
    tour: { name: "Picture Reveal", steps: [
      [null, "Picture Reveal", "A picture uncovers bit by bit on the TV and the points drop as more of it shows. Pictures are made in <b>Build &rarr; Picture Reveal</b> as saved sets; the night plan picks tonight's."],
      [".gstage:not([hidden]) .pr-board", "Pick a picture", "Click one: it goes on the TV almost hidden, the buzzers open and the reveal starts by itself. &#127873; marks prize pictures (only you can see that)."],
      [".gstage:not([hidden]) .sg-card", "Buzz, then judge", "The first buzz pauses it at the points showing. <b>Right</b> gives them the points; <b>Wrong</b> locks that team out of this picture and the reveal carries on. <b>Pause</b>, <b>Next step now</b> and <b>Nobody &rarr; show answer</b> are here too."]
    ]}
  });

  /* ---------------- laptop styles ---------------- */
  if (KavaGames.page === "host") {
    const css = document.createElement("style");
    css.textContent = `
      .pr-board { display:grid; grid-template-columns:repeat(auto-fill, minmax(118px, 1fr)); gap:8px; }
      .pr-tile { position:relative; height:84px; border-radius:10px; border:2px solid var(--line); background:var(--panel-2); color:var(--ink); cursor:pointer; overflow:hidden; padding:0; font:800 15px inherit; font-family:inherit; }
      .pr-tile img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; opacity:.55; }
      .pr-tile span { position:relative; background:var(--panel); padding:2px 8px; border-radius:999px; border:1px solid var(--line); }
      .pr-tile:hover:not(:disabled) { border-color:var(--accent); } .pr-tile.on { border-color:var(--accent); box-shadow:0 0 0 2px var(--accent); }
      .pr-tile.used { opacity:.4; } .pr-tile.used img { filter:grayscale(1); }
      .pr-tile.bad { border-style:dashed; } .pr-tile:disabled { cursor:not-allowed; }
      .pr-live { display:flex; gap:16px; align-items:flex-start; }
      .pr-thumb { flex:0 0 auto; width:260px; height:170px; border-radius:10px; overflow:hidden; background:#000; border:1px solid var(--line); }
      .pr-thumb img { width:100%; height:100%; object-fit:contain; }
      .pr-info { flex:1; display:flex; flex-direction:column; gap:8px; min-width:0; }
      .pr-ans { font-size:22px; font-weight:800; color:var(--ink); }
      .pr-style { font-size:12px; color:var(--muted); text-transform:uppercase; letter-spacing:1px; font-weight:700; }
      .pr-val { font-size:14px; color:var(--muted); } .pr-val b { font-size:30px; color:var(--accent); margin-right:6px; font-variant-numeric:tabular-nums; }
      .pr-val span { margin-left:10px; }
      .pr-bar { height:8px; border-radius:999px; background:var(--panel-2); overflow:hidden; } .pr-bar i { display:block; height:100%; background:var(--accent); transition:width .4s; }
      .pr-paused { display:inline-block; padding:3px 10px; border-radius:999px; background:var(--gold-soft); color:var(--gold); font-weight:800; font-size:12px; }
      .pr-buzz { font-size:17px; margin-top:12px; } .pr-buzz .dot { display:inline-block; width:12px; height:12px; border-radius:50%; margin-right:6px; }
      .mbtn.pr-right { background:var(--good); border-color:var(--good); color:var(--on-good); font-weight:800; }
      .mbtn.pr-wrong { color:var(--bad-ink); } .mbtn.pr-wrong:hover { background:var(--bad-soft); border-color:var(--bad-ink); }
      .pr-settings { display:flex; gap:10px 16px; flex-wrap:wrap; align-items:center; font-size:14px; color:var(--muted); }
      .pr-settings input { width:84px; text-align:center; margin:0 4px; }
      .pr-ends { color:var(--ink); } .pr-ends b { color:var(--accent); }
      .pr-edit { background:var(--panel); border:1px solid var(--line); border-radius:14px; padding:12px 14px; display:flex; flex-direction:column; gap:10px; }
      .pr-edit.prize { border-color:var(--here); }
      .pr-ebody { display:grid; grid-template-columns:minmax(220px, 340px) 1fr; gap:14px; align-items:start; }
      .pr-drop { position:relative; height:200px; border:2px dashed var(--line); border-radius:10px; display:flex; align-items:center; justify-content:center; text-align:center; color:var(--muted); font-size:13px; line-height:1.5; cursor:pointer; overflow:hidden; background:var(--panel-2); }
      .pr-drop.has { border-style:solid; background:#000; }
      .pr-drop img { width:100%; height:100%; object-fit:contain; }
      .pr-drop.over, .pr-add.over { border-color:var(--accent); background:var(--accent-soft); }
      .pr-focus { position:absolute; width:26px; height:26px; margin:-13px 0 0 -13px; border-radius:50%; border:3px solid #fff; box-shadow:0 0 0 2px #000, inset 0 0 0 2px #000; pointer-events:none; }
      .pr-efields { display:flex; flex-direction:column; gap:10px; }
      .pr-efields label { display:flex; flex-direction:column; gap:4px; font-size:11px; font-weight:800; letter-spacing:1px; text-transform:uppercase; color:var(--muted); }
      .pr-efields input, .pr-efields select { text-transform:none; letter-spacing:0; font-size:15px; }
      .pr-efields .linkbtn { align-self:flex-start; }
      .pr-add { display:flex; align-items:center; gap:12px; padding:12px; border:2px dashed var(--line); border-radius:12px; color:var(--muted); font-size:13px; }`;
    document.head.appendChild(css);
  }
})();
