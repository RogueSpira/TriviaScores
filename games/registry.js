// games/registry.js — the games a night can be built from.
//
// Every page (laptop, TV, phone remote) loads this file first. It describes the built-in games (their code lives in
// the pages themselves) and loads the extra games listed in INSTALLED from this folder.
//
// ADDING A GAME: a new file games/<game-id>.js that calls KavaGames.register({...}) (games/super-gamble.js is a full
// example), then add "<game-id>" to INSTALLED. See "Adding a new game" in README.md for everything a game can plug into.
(function () {
  // ↓↓↓ games in this folder to load (file name without .js) ↓↓↓
  const INSTALLED = ["super-gamble", "picture-reveal", "closest-wins"];

  const games = [];
  const listeners = [];
  const ID = /^[a-z0-9][a-z0-9-]{0,29}$/;

  const KavaGames = {
    // Register a game. Required: id (lowercase letters, numbers, dashes), name.
    // round: true = can be picked for Round 1, 2 or 3 in the night planner (the gamble rounds are fixed).
    // See games/super-gamble.js for a complete game (laptop, TV, phone remote, run sheet, tour).
    register(g) {
      if (!g || !ID.test(String(g.id || "")) || !g.name) { console.warn("KavaGames: a game needs an id and a name", g); return; }
      if (games.some(x => x.id === g.id)) { console.warn("KavaGames: two games use the id", g.id); return; }
      games.push(Object.assign({ icon: "\u{1F3B2}", round: true, builtin: false, example: false, library: false }, g));
      listeners.forEach(fn => { try { fn(); } catch (e) { console.warn(e); } });
    },
    list: () => games.slice(),
    get: id => games.find(g => g.id === id) || null,
    // games that can fill Round 1 / 2 / 3
    roundGames: () => games.filter(g => g.round),
    // games from this folder (not built into the pages)
    modules: () => games.filter(g => !g.builtin),
    onChange(fn) { listeners.push(fn); },
    // the default night when nothing is planned
    DEFAULT_ROUNDS: ["jeopardy", "music", "feud"],
    // which page this is: "host" (laptop), "tv" (scores-board.html) or "remote" (phone remote)
    page: /scores-board/.test(location.pathname) ? "tv" : /remote/.test(location.pathname) ? "remote" : "host"
  };
  window.KavaGames = KavaGames;

  // ---------- built-in games (code lives in scores-host.html / scores-board.html / remote.html) ----------
  // view = the laptop tool tab, tvGroup = their group on the On TV strip, library = they have saved sets to pick per night
  KavaGames.register({ id: "jeopardy", name: "Jeopardy", icon: "\u{1F7E6}", builtin: true, view: "jeopardy", tvGroup: "jeopardy",
    library: true, libraryNoun: "board", blurb: "5 categories × 5 questions, phone buzzers, prize questions." });
  KavaGames.register({ id: "music", name: "Music", icon: "\u{1F3B5}", builtin: true, view: "music", tvGroup: "music",
    library: true, libraryNoun: "song set", blurb: "Song clips; teams write title, artist and year." });
  KavaGames.register({ id: "feud", name: "Feud", icon: "\u{1F4CB}", builtin: true, view: "feud", tvGroup: "feud",
    blurb: "Survey on phones, then buzz-in races on the board." });
  // Gamble isn't picked for a round: it always runs after Round 2 and after Round 3
  KavaGames.register({ id: "gamble", name: "Gamble", icon: "\u{1F3B0}", builtin: true, round: false, fixed: true, view: "gamble", tvGroup: "gamble",
    library: true, libraryNoun: "gamble set", blurb: "3 categories, one question each, wagers. Runs after Round 2 and after Round 3." });

  // ---------- games from this folder ----------
  INSTALLED.forEach(name => {
    if (ID.test(name)) document.write('<script src="games/' + name + '.js"><\/script>');
  });
})();
