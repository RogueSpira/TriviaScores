// games/example.js — EXAMPLE GAME and starting template: "Quick Questions".
//
// To make a new game: copy this file to games/<new-id>.js, change id / name / icon / blurb, replace the parts below,
// and add "<new-id>" to INSTALLED in games/registry.js. Nothing else needs to change: the game shows up in the
// night planner, gets a tool tab (when it's on tonight's plan), a button on the On TV strip, a phone-remote tab,
// run-sheet steps and a tutorial.
//
// How Quick Questions plays: the host shows one question at a time on the TV, teams buzz in on their phones
// (or the host just picks the team), Correct adds the points, Show answer reveals it. Questions are typed in
// Build mode and saved with api.data. It's deliberately small so every hook is easy to read.
//
// This one file runs on three pages:
//   laptop (scores-host.html):  open(el, api)  — draws the game's tool area; api = the toolkit (see games/night-host.js)
//   TV (scores-board.html):     tv.render(el, data, H) — draws whatever the laptop last sent with api.tv.show(data)
//   phone remote (remote.html): remote.view(api) on the laptop → the phone draws it; remote.run(fn, args, api) on a tap
(function () {
  // ---- what the laptop keeps while the page is open (saved to the server with api.data.save) ----
  const S = { loaded: false, list: [], points: 200, cur: -1, shown: false, winner: null };
  let el = null, api = null;
  const esc = s => { const d = document.createElement("div"); d.textContent = s == null ? "" : s; return d.innerHTML; };

  async function load(a){
    if (S.loaded) return;
    const d = await a.data.load().catch(() => null);
    if (d && Array.isArray(d.list)) { S.list = d.list; S.points = Number(d.points) || 200; }
    if (!S.list.length) S.list = [{ q: "", a: "" }];
    S.loaded = true;
  }
  let saveT = null;
  function save(){ clearTimeout(saveT); saveT = setTimeout(() => api.data.save({ list: S.list, points: S.points }), 500); }
  // what the TV gets: only what the room may see (the answer only once it's shown)
  function tvData(){
    const it = S.list[S.cur] || {};
    return { n: S.cur + 1, total: S.list.length, q: it.q || "", a: S.shown ? (it.a || "") : null, points: S.points,
      winner: S.winner ? { name: S.winner.name, color: S.winner.color } : null };
  }
  function ask(i){
    S.cur = i; S.shown = false; S.winner = null;
    const bz = api.buzz(); if (bz) bz.newQuestion(false);   // a fresh buzz round, closed until you open it
    api.tv.show(tvData()); draw();
  }
  function reveal(){ S.shown = true; const bz = api.buzz(); if (bz) bz.close(); api.tv.show(tvData()); draw(); }
  function correct(teamId){
    const t = api.teams().find(x => x.id === teamId); if (!t) return;
    api.addPoints(t.id, S.points, "quick q");
    S.winner = t; reveal();
  }

  // ---- the laptop tool area ----
  function draw(){
    if (!el) return;
    if (api.mode() === "build") return drawBuild();
    const it = S.list[S.cur], bz = api.buzz(), first = bz && bz.order[0], ft = first && api.teams().find(t => t.id === first.team);
    el.innerHTML = `<div class="qq">
      <div class="qq-card">
        <div class="qq-h">Questions <span>${S.points.toLocaleString()} points each</span></div>
        <div class="qq-list">${S.list.map((x, i) => `<button class="qq-q ${i === S.cur ? "on" : ""}" data-ask="${i}"><b>${i + 1}</b>${esc(x.q || "(empty)")}</button>`).join("")}</div>
      </div>
      <div class="qq-card">
        ${it ? `<div class="qq-h">On the TV: question ${S.cur + 1}</div>
          <div class="qq-big">${esc(it.q)}</div>
          <div class="qq-ans">Answer: <b>${esc(it.a)}</b>${S.shown ? " (showing)" : ""}</div>
          ${bz ? `<div class="qq-row">${bz.state.open ? `<span class="qq-tag">Buzzers open</span>` : `<button class="mbtn primary" data-act="open">Open buzzers</button>`}
              ${ft ? `<span class="qq-first"><i style="background:${esc(ft.color)}"></i>${esc(ft.name)} buzzed first</span>` : ""}</div>` : `<div class="qq-note">Phone buzzers aren't connected (Jeopardy &rarr; Buzzers bar). Pick the team by hand.</div>`}
          <div class="qq-row">${api.teams().map(t => `<button class="mbtn ${ft && ft.id === t.id ? "primary" : ""}" data-right="${esc(t.id)}">&#10003; +${S.points.toLocaleString()} ${esc(t.name)}</button>`).join("")}</div>
          <div class="qq-row"><button class="mbtn" data-act="reveal">Show answer</button><button class="mbtn" data-act="next">Next question &rarr;</button></div>`
        : `<div class="qq-note">Click a question on the left to put it on the TV.</div>`}
      </div></div>`;
  }
  function drawBuild(){
    if (el.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    el.innerHTML = `<div class="qq"><div class="qq-card" style="grid-column:1/-1">
      <div class="qq-h">Questions <label class="qq-pts">Points each <input type="number" data-f="points" value="${S.points}" min="0" step="50"></label></div>
      ${S.list.map((x, i) => `<div class="qq-edit"><b>${i + 1}</b><input data-f="q" data-i="${i}" value="${esc(x.q)}" placeholder="Question"><input data-f="a" data-i="${i}" value="${esc(x.a)}" placeholder="Answer"><button class="rm-song" data-rm="${i}" title="Remove">&times;</button></div>`).join("")}
      <button class="mbtn primary" data-act="add">+ Add a question</button>
      <div class="qq-note">Saves as you type. This is the example game: see <b>games/example.js</b> for how it's built.</div>
    </div></div>`;
  }
  function wire(){
    el.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.ask) ask(+b.dataset.ask);
      else if (b.dataset.right) correct(b.dataset.right);
      else if (b.dataset.rm) { S.list.splice(+b.dataset.rm, 1); if (!S.list.length) S.list.push({ q: "", a: "" }); save(); drawBuild(); }
      else if (b.dataset.act === "add") { S.list.push({ q: "", a: "" }); save(); drawBuild(); const ins = el.querySelectorAll('[data-f="q"]'); if (ins.length) ins[ins.length - 1].focus(); }
      else if (b.dataset.act === "open") { const bz = api.buzz(); if (bz) bz.open(); }
      else if (b.dataset.act === "reveal") reveal();
      else if (b.dataset.act === "next") ask(Math.min(S.list.length - 1, S.cur + 1));
    });
    el.addEventListener("input", e => {
      const f = e.target.dataset.f; if (!f) return;
      if (f === "points") S.points = Math.max(0, Math.round(Number(e.target.value) || 0));
      else S.list[+e.target.dataset.i][f] = e.target.value;
      save();
    });
  }

  KavaGames.register({
    id: "example",                   // lowercase, unique; also the file name
    name: "Quick Questions",
    icon: "⚡",
    example: true,                   // listed under "Examples" in the planner (delete this line for a real game)
    round: true,                     // can be picked for Round 1, 2 or 3
    blurb: "Example game: one question at a time, buzz in, points for a right answer.",
    tvLabel: "Question screen",      // its button on the On TV strip

    // LAPTOP — called whenever its tool opens, in Host or Build mode (api.mode() says which).
    async open(area, a){
      api = a;
      if (el !== area) { el = area; wire(); a.onBuzz(draw); }
      await load(a); draw();
    },
    // "Reset for tonight" (team panel): start over from the first question
    reset(a){ S.cur = -1; S.shown = false; S.winner = null; if (a.tv.isShowing()) a.tv.update({}); },
    // The On TV button: put the current question back up (or the first one)
    showOnTV(a){ api = a; return load(a).then(() => { if (S.cur < 0) S.cur = 0; return a.tv.show(tvData()); }); },

    // TV — draw `data` (whatever api.tv.show / api.tv.update sent). Called when the TV switches to this game and on
    // every new picture. H = TV helpers: esc, sounds (ding, chime, buzzer, fanfare), confetti(), mannyParty().
    tv: {
      render(box, data, H){
        data = data || {};
        if (!data.q) { box.innerHTML = `<div class="tvqq"><div class="tvqq-title retro">Quick Questions</div><div class="tvqq-sub">Get your buzzers ready!</div></div>`; return; }
        box.innerHTML = `<div class="tvqq">
          <div class="tvqq-meta">Question ${data.n} of ${data.total} &middot; ${Number(data.points || 0).toLocaleString()} points</div>
          <div class="tvqq-card"><div class="tvqq-q">${H.esc(data.q)}</div>
            ${data.a !== null && data.a !== undefined ? `<div class="tvqq-a">${H.esc(data.a)}</div>` : ""}</div>
          ${data.winner ? `<div class="tvqq-win"><i style="background:${H.esc(data.winner.color || "#F36F03")}"></i>${H.esc(data.winner.name)} got it!</div>` : ""}
        </div>`;
        if (data.winner && H.isNew) { H.chime(); H.confetti(); }
      },
      css: `
        .tvqq { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3vh; text-align:center; }
        .tvqq-title { font-family:var(--groovy); font-size:14vh; }
        .tvqq-sub, .tvqq-meta { font-family:var(--round); font-weight:700; font-size:3.4vh; letter-spacing:.3vh; text-transform:uppercase; color:var(--cream); }
        .tvqq-card { background:var(--cream); color:var(--ink); border:.7vh solid var(--ink); border-radius:3vh; padding:5vh 5vw; max-width:84vw; box-shadow:1.2vh 1.2vh 0 var(--orange), 1.8vh 1.8vh 0 var(--ink); }
        .tvqq-q { font-family:var(--round); font-weight:700; font-size:7vh; line-height:1.15; }
        .tvqq-a { margin-top:3vh; padding-top:2.4vh; border-top:.5vh dashed var(--ink); font-family:var(--groovy); font-size:8vh; color:var(--leaf); }
        .tvqq-win { display:flex; align-items:center; gap:1.4vw; font-family:var(--round); font-weight:700; font-size:5vh; color:var(--sun); text-transform:uppercase; -webkit-text-stroke:.25vh var(--ink); paint-order:stroke fill; }
        .tvqq-win i { width:4vh; height:4vh; border-radius:50%; border:.45vh solid var(--ink); }`
    },

    // PHONE REMOTE — view() runs on the laptop and returns cards of buttons; a tap calls run(fn, args) on the laptop.
    remote: {
      view(a){
        const it = S.list[S.cur];
        return { cards: [
          { title: it ? "Question " + (S.cur + 1) : "Quick Questions", text: it ? it.q : "Pick a question.", note: it ? "Answer: " + it.a : "",
            buttons: [["Show answer", "reveal"], ["Next question", "next"]] },
          { title: "Who got it?", buttons: a.teams().map(t => ["✓ " + t.name, "right", [t.id]]) }
        ] };
      },
      run(fn, args, a){ api = a; if (fn === "reveal") reveal(); if (fn === "next") ask(Math.min(S.list.length - 1, S.cur + 1)); if (fn === "right") correct(args[0]); }
    },

    // RUN SHEET steps for its round (Go opens the tool, then calls go(api))
    sheet: [
      { key: "tv", title: "Question screen on the TV", text: "Click the first question to put it up.", go: a => a.tv.show({}) },
      { key: "play", title: "Play the questions", text: "Open buzzers &rarr; &#10003; the team that got it &rarr; Next question." }
    ],
    // TUTORIAL — [selector to ring (or null), title, text]
    tour: { name: "Quick Questions", steps: [
      [null, "Quick Questions", "The example game. Questions are typed in <b>Build &rarr; Quick Questions</b>."],
      [".gstage:not([hidden]) .qq-list", "Pick a question", "Click a question to put it on the TV."],
      [".gstage:not([hidden]) .qq-card + .qq-card", "Score it", "Open buzzers, then click the team that got it. Their points go on the scoreboard."]
    ]}
  });

  // laptop styles for this game (only on the laptop page)
  if (KavaGames.page === "host") {
    const css = document.createElement("style");
    css.textContent = `
      .qq { display:grid; grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr); gap:16px; max-width:1100px; width:100%; margin:0 auto; }
      .qq-card { background:var(--panel); border:1px solid var(--line); border-radius:14px; padding:14px 16px; display:flex; flex-direction:column; gap:10px; }
      .qq-h { display:flex; align-items:center; gap:10px; font-size:13px; font-weight:800; letter-spacing:1.4px; text-transform:uppercase; color:var(--accent); }
      .qq-h span, .qq-pts { margin-left:auto; color:var(--muted); letter-spacing:0; text-transform:none; font-weight:600; }
      .qq-pts input { width:90px; margin-left:6px; background:var(--field); color:var(--ink); border:1px solid var(--line); border-radius:7px; padding:5px 7px; }
      .qq-list { display:flex; flex-direction:column; gap:6px; }
      .qq-q { display:flex; gap:10px; text-align:left; background:var(--panel-2); border:1px solid var(--line); color:var(--ink); border-radius:9px; padding:9px 11px; font:600 14px inherit; font-family:inherit; cursor:pointer; }
      .qq-q b { color:var(--muted); } .qq-q.on { border-color:var(--here); }
      .qq-big { font-size:22px; font-weight:700; line-height:1.3; }
      .qq-ans { color:var(--muted); } .qq-ans b { color:var(--ink); }
      .qq-row { display:flex; gap:8px; flex-wrap:wrap; align-items:center; }
      .qq-tag { padding:4px 10px; border-radius:999px; background:#3cdc5a; color:#04210b; font-weight:800; font-size:12px; }
      .qq-first { display:inline-flex; align-items:center; gap:8px; font-weight:800; font-size:16px; }
      .qq-first i { width:12px; height:12px; border-radius:50%; }
      .qq-note { color:var(--muted); font-size:13px; line-height:1.45; }
      .qq-edit { display:grid; grid-template-columns:24px 1.4fr 1fr 32px; gap:8px; align-items:center; }
      .qq-edit b { color:var(--muted); }
      .qq-edit input { background:var(--field); color:var(--ink); border:1px solid var(--line); border-radius:7px; padding:8px; font:14px inherit; font-family:inherit; }`;
    document.head.appendChild(css);
  }
})();
