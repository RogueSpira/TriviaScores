// music-lib.js — saved song sets for the Music round (like Jeopardy boards and gamble sets).
//   * Build → Music: save the songs as a set, start a new blank set, duplicate, rename, delete, or load another one.
//     Edits to a loaded set save back to it automatically.
//   * Host → Music: "Tonight's songs" picks the set. The night planner (Build → Night) can pick it ahead of time and
//     it loads by itself, as long as no checkmarks have been given yet.
// Sets live in the generic game library (game "music"); a set = { clip, points, songs }. The loaded set is music.set.
(function () {
  const API = "/.netlify/functions/scores";
  const $ = id => document.getElementById(id);
  const esc = s => { const d = document.createElement("div"); d.textContent = s == null ? "" : s; return d.innerHTML; };
  const say = m => { if (typeof toast === "function") toast(m); };
  const call = async (action, body) => {
    const r = await fetch(API + "?action=" + action, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return r.json().catch(() => ({}));
  };
  let lib = null, loading = false, baseline = null, saving = false;
  const content = () => ({ clip: music.clip, points: music.points, songs: music.songs });
  const ready = () => music.songs.filter(s => s.yt && s.yt.trim()).length;
  const summary = () => music.songs.map(s => [s.title, s.artist].filter(Boolean).join(" — ")).filter(Boolean).slice(0, 3).join(" · ").slice(0, 280);
  const isBuild = () => document.body.classList.contains("build-mode");
  const fmtDay = t => t ? new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";

  async function refresh(){
    loading = true;
    try { const d = await call("glib_list&game=music"); lib = d.sets || []; } catch (e) { lib = lib || []; }
    loading = false; render();
    if (window.NightPlan) NightPlan.libsChanged();
  }
  // has the round started? (checkmarks or points given)
  const started = () => Object.values(music.marks || {}).some(r => r && Object.keys(r).length) || Object.values(music.applied || {}).some(Boolean);

  async function load(id, opts){
    const quiet = opts && opts.quiet;
    if (!quiet && started() && !confirm("Load this song set? Tonight's checkmarks for the music round are cleared.")) { render(); return false; }
    await flush();
    const d = await call("glib_get&id=" + encodeURIComponent(id)).catch(() => ({}));
    if (!d.set || !d.set.data) { if (!quiet) say("Couldn't load that song set"); return false; }
    const m = normalizeMusic(Object.assign({}, d.set.data, { marks: {}, applied: {} }));
    if (typeof playing !== "undefined" && playing && typeof stopClip === "function") { try { stopClip(); } catch (e) {} }   // the clip playing now
    music.songs = m.songs; music.clip = m.clip; music.points = m.points; music.marks = {}; music.applied = {};
    music.set = { id: d.set.id, name: d.set.name };
    baseline = JSON.stringify(content());
    if (typeof renderMusic === "function") renderMusic();
    saveState(); render();
    if (!quiet) say("Loaded ✓");
    return true;
  }
  async function saveNew(name, copy){
    name = String(name || "").trim();
    if (!name) { say("Type a name for the song set first"); return; }
    const data = copy ? content() : { clip: music.clip, points: music.points, songs: defaultMusic().songs };
    const d = await call("glib_save", { game: "music", name, data, summary: copy ? summary() : "", count: copy ? ready() : 0 }).catch(() => ({}));
    if (!d.ok) { say(d.error || "Couldn't save"); return; }
    if (!copy) { music.songs = data.songs; music.marks = {}; music.applied = {}; }
    music.set = { id: d.entry.id, name: d.entry.name };
    baseline = JSON.stringify(content());
    if (typeof renderMusic === "function") renderMusic();
    saveState(); refresh(); say(copy ? "Saved to the library ✓" : "New song set ✓ — add the songs");
  }
  // edits to a loaded set save back to it (checked every couple of seconds)
  async function autosave(){
    if (!music.set || saving) return;
    const now = JSON.stringify(content());
    if (baseline === null) { baseline = now; return; }
    if (now === baseline) return;
    saving = true;
    try {
      const d = await call("glib_save", { game: "music", id: music.set.id, name: music.set.name, data: content(), summary: summary(), count: ready() });
      if (d.ok) { if (d.entry.id !== music.set.id) { music.set.id = d.entry.id; saveState(); } baseline = now; lib = null; }
    } catch (e) {}
    saving = false;
  }
  async function flush(){ saving = false; await autosave(); }
  setInterval(autosave, 2000);

  function options(){
    const cur = music.set ? music.set.id : "";
    return (cur ? "" : `<option value="">${lib && lib.length ? "Pick a song set…" : "No saved song sets yet"}</option>`) +
      (cur && lib && !lib.some(e => e.id === cur) ? `<option value="${esc(cur)}" selected>${esc(music.set.name)}</option>` : "") +
      (lib || []).map(e => `<option value="${esc(e.id)}" ${e.id === cur ? "selected" : ""}>${esc(e.name)} (${e.count || 0} songs)${e.lastPlayed ? " · played " + fmtDay(e.lastPlayed) : ""}</option>`).join("");
  }
  function render(){
    const el = $("musicLib"); if (!el) return;
    if (el.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName)) return;
    if (!lib && !loading) refresh();
    if (!isBuild()) {
      el.innerHTML = `<label class="ml-pick">Tonight's songs <select data-ml="load">${options()}</select></label>`;
      return;
    }
    el.innerHTML = music.set
      ? `<div class="ml-row"><label class="ml-pick">Song set <select data-ml="load">${options()}</select></label>
          <label class="ml-pick">Name <input data-ml="name" value="${esc(music.set.name)}" maxlength="60"></label>
          <span class="ml-note">Edits save to this set automatically.</span></div>
        <div class="ml-row"><input data-ml="newname" maxlength="60" placeholder="New set name (e.g. December 18 — 90s hits)">
          <button class="mbtn" data-ml="new">+ New blank set</button><button class="mbtn" data-ml="dup">Duplicate this set</button><button class="mbtn warn" data-ml="del">Delete this set</button></div>`
      : `<div class="ml-row"><label class="ml-pick">Load a saved set <select data-ml="load">${options()}</select></label></div>
        <div class="ml-row"><b>These songs aren't saved to the library yet.</b>
          <input data-ml="newname" maxlength="60" placeholder="Name them (e.g. December 18 — 90s hits)">
          <button class="mbtn primary" data-ml="saveas">Save to the library</button><button class="mbtn" data-ml="new">or start a new blank set</button></div>`;
  }
  function wire(){
    const el = $("musicLib"); if (!el) return;
    el.addEventListener("change", async e => {
      const k = e.target.dataset.ml;
      if (k === "load") { const id = e.target.value; e.target.blur(); if (id && (!music.set || id !== music.set.id)) await load(id); render(); }
      if (k === "name" && music.set) {
        const n = e.target.value.trim(); if (!n || n === music.set.name) return;
        const d = await call("glib_rename", { game: "music", id: music.set.id, name: n }).catch(() => ({}));
        if (d.ok) { music.set.name = d.entry.name; saveState(); lib = null; render(); }
      }
    });
    el.addEventListener("click", async e => {
      const b = e.target.closest("[data-ml]"); if (!b || b.tagName !== "BUTTON") return;
      const k = b.dataset.ml, nm = (el.querySelector('[data-ml="newname"]') || {}).value || "";
      if (k === "saveas") saveNew(nm, true);
      if (k === "new") {
        if (!music.set && music.songs.some(s => s.yt || s.title) && !confirm("These songs aren't saved. Start a new blank set anyway?")) return;
        saveNew(nm, false);
      }
      if (k === "dup") { await flush(); saveNew(nm.trim() || (music.set.name + " (copy)").slice(0, 60), true); }
      if (k === "del" && music.set && confirm(`Delete "${music.set.name}" from the library? The songs stay on screen, unsaved.`)) {
        await call("glib_delete", { game: "music", id: music.set.id }); music.set = null; saveState(); refresh(); say("Deleted");
      }
    });
  }
  // "Last played": the first clip played on a given day marks the set as played
  function markPlayed(){
    if (!music.set) return;
    const key = "kavaMPlayed:" + music.set.id, day = new Date().toDateString();
    try { if (localStorage.getItem(key) === day) return; localStorage.setItem(key, day); } catch (e) {}
    call("glib_played", { game: "music", id: music.set.id }).then(() => { lib = null; }).catch(() => {});
  }

  // for the night planner (same shape as window.JLib)
  window.MusicLib = { list: () => lib, refresh, current: () => music.set || null, load: (k, id, opts) => load(id, opts), playing: () => started(), render, markPlayed };

  const css = document.createElement("style");
  css.textContent = `
    .music-lib { display:flex; flex-direction:column; gap:8px; margin-bottom:12px; }
    .music-lib:empty { display:none; }
    .ml-row { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
    .ml-pick { display:inline-flex; align-items:center; gap:8px; font-size:11px; font-weight:800; letter-spacing:1.2px; text-transform:uppercase; color:var(--muted); }
    .ml-pick select, .ml-pick input, .ml-row > input { background:var(--field); color:var(--ink); border:1px solid var(--line); border-radius:8px; padding:7px 9px; font:700 14px inherit; font-family:inherit; text-transform:none; letter-spacing:0; min-width:240px; }
    .ml-note { color:var(--muted); font-size:12.5px; }
    body.host-mode .music-lib { flex-direction:row; }`;
  document.head.appendChild(css);
  function init(){ wire(); render(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
