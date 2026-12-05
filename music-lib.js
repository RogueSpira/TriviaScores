// music-lib.js — saved song sets for the Music round (like Jeopardy boards and gamble sets).
//   * Build → Music: save the songs as a set, start a new blank set, duplicate, rename, delete, or load another one.
//     Edits to a loaded set save back to it automatically.
//   * Host → Music: "Tonight's songs" picks the set. The night planner (Build → Night) can pick it ahead of time and
//     it loads by itself, as long as no checkmarks have been given yet.
// Sets live in the generic game library (game "music"); a set = { clip, points, songs }. The loaded set is music.set.
(function () {
  const API = "/.netlify/functions/scores";
  const $ = id => document.getElementById(id);
  const say = m => { if (typeof toast === "function") toast(m); };
  const call = async (action, body) => {
    const r = await fetch(API + "?action=" + action, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return r.json().catch(() => ({}));
  };
  let lib = null, loading = false, baseline = null, saving = false;
  const content = () => ({ clip: music.clip, points: music.points, songs: music.songs });
  const ready = () => music.songs.filter(s => s.yt && s.yt.trim()).length;
  const summary = () => music.songs.map(s => [s.title, s.artist].filter(Boolean).join(" — ")).filter(Boolean).slice(0, 3).join(" · ").slice(0, 280);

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
      if (d.ok) { if (d.entry.id !== music.set.id) { music.set.id = d.entry.id; saveState(); } baseline = now; refresh(); }
    } catch (e) {}
    saving = false;
  }
  async function flush(){ saving = false; await autosave(); }
  setInterval(autosave, 2000);

  // the shared set bar (set-bar.js) in the Music tool bar
  let bar = null;
  function render(){ if (bar) bar.render(); }
  function wire(){
    const el = $("musicSetBar"); if (!el || !window.SetBar) return;
    bar = SetBar.mount(el, {
      noun: "song set", nouns: "song sets", example: "December 18 — 90s hits", hostLabel: "Tonight's songs",
      list: () => lib, refresh: () => { if (!loading) refresh(); }, cur: () => music.set || null,
      detail: e => (e.count || 0) + " songs",
      hasContent: () => music.songs.some(s => s.yt || s.title),
      load: id => load(id), saveAs: name => saveNew(name, true), newBlank: name => saveNew(name, false),
      duplicate: async name => { await flush(); await saveNew(name, true); },
      rename: async name => {
        const d = await call("glib_rename", { game: "music", id: music.set.id, name }).catch(() => ({}));
        if (d.ok) { music.set.name = d.entry.name; saveState(); refresh(); }
      },
      remove: async () => { await call("glib_delete", { game: "music", id: music.set.id }); music.set = null; saveState(); refresh(); say("Deleted"); }
    });
  }
  // "Last played": the first clip played on a given day marks the set as played
  function markPlayed(){
    if (!music.set) return;
    const key = "kavaMPlayed:" + music.set.id, day = new Date().toDateString();
    try { if (localStorage.getItem(key) === day) return; localStorage.setItem(key, day); } catch (e) {}
    call("glib_played", { game: "music", id: music.set.id }).then(() => refresh()).catch(() => {});
  }

  // for the night planner (same shape as window.JLib)
  window.MusicLib = { list: () => lib, refresh, current: () => music.set || null, load: (k, id, opts) => load(id, opts), playing: () => started(), render, markPlayed };

  function init(){ wire(); render(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
