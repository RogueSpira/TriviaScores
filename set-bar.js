/* =====================================================================
   SET BAR — one bar, same place and look, for every game's saved sets
   (Jeopardy boards, gamble sets, music song sets, Super Gamble sets and
   any new game with a library).

   Build mode:  [Board ▾ pick]  ✓ Saved · edits save automatically   + New  Rename  Duplicate  Delete
                [Board ▾ pick]  ● Not saved to the library  [name it…] [Save to the library]   + New
   Host mode:   [Tonight's board ▾ pick]

   SetBar.mount(element, adapter) → { render() }
   adapter = {
     noun: "board", nouns: "boards", example: "Oct 16 — Halloween",
     hostLabel: "Tonight's board",
     list(): saved entries [{ id, name, lastPlayed, … }] or null while loading
     refresh(): fetch the list again (call render when it arrives)
     cur(): the loaded saved set { id, name } or null (not saved)
     detail(e): optional short text after a name in the picker ("18 of 25 clues")
     suggest(): optional starting name when saving
     load(id), saveAs(name), newBlank(name), duplicate(name), remove(), rename(name): do the thing (async ok)
     extra(): optional HTML for more buttons at the end (build mode)
   }
   ===================================================================== */
(function () {
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const isBuild = () => document.body.classList.contains("build-mode");
  const day = t => t ? new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  function mount(el, A) {
    function options() {
      const lib = A.list(), c = A.cur(), cur = c ? c.id : "";
      if (!lib) return `<option value="">Loading&hellip;</option>`;
      const first = cur ? "" : `<option value="">${esc(lib.length ? (isBuild() ? "Load a saved " + A.noun + "…" : "Pick tonight's " + A.noun + "…") : "No saved " + A.nouns + " yet" + (isBuild() ? "" : " — make one in Build"))}</option>`;
      const orphan = cur && !lib.some(e => e.id === cur) ? `<option value="${esc(cur)}" selected>${esc(c.name)}</option>` : "";
      return first + orphan + lib.map(e => {
        const d = A.detail ? A.detail(e) : "";
        return `<option value="${esc(e.id)}" ${e.id === cur ? "selected" : ""}>${esc(e.name)}${d ? " · " + esc(d) : ""}${e.lastPlayed ? " · played " + day(e.lastPlayed) : ""}</option>`;
      }).join("");
    }
    function render() {
      if (!el) return;
      const a = document.activeElement;
      if (el.contains(a) && /INPUT|SELECT/.test(a.tagName)) return;   // don't redraw under the cursor
      if (!A.list() && A.refresh) A.refresh();
      const c = A.cur();
      if (!isBuild()) {
        el.className = "setbar host";
        el.innerHTML = `<label class="sb-pick"><span class="sb-k">${esc(A.hostLabel || "Tonight's " + A.noun)}</span><select data-sb="load">${options()}</select></label>`;
        return;
      }
      el.className = "setbar " + (c ? "saved" : "unsaved");
      el.innerHTML = `<label class="sb-pick"><span class="sb-k">${esc(cap(A.noun))}</span><select data-sb="load">${options()}</select></label>` +
        (c
          ? `<span class="sb-st ok" title="Edits save to this ${esc(A.noun)} automatically">&#10003; Saved &middot; edits save automatically</span>`
          : `<span class="sb-st no">&#9679; Not saved to the library</span>
             <input class="sb-name" data-sb="name" maxlength="60" placeholder="Name it (e.g. ${esc(A.example || "")})" value="${esc(A.suggest ? A.suggest() || "" : "")}">
             <button class="mbtn primary" data-sb="save">Save to the library</button>`) +
        `<span class="sb-sp"></span>
         <button class="mbtn" data-sb="new" title="Start a new, empty ${esc(A.noun)}">+ New</button>` +
        (c ? `<button class="mbtn" data-sb="rename">Rename</button>
              <button class="mbtn" data-sb="dup" title="Save a copy and switch to it">Duplicate</button>
              <button class="mbtn warn" data-sb="del">Delete</button>` : "") +
        (A.extra ? A.extra() : "");
    }
    el.addEventListener("change", async e => {
      if (e.target.dataset.sb !== "load") return;
      const id = e.target.value, c = A.cur(); e.target.blur();
      if (id && (!c || id !== c.id)) await A.load(id);
      render();
    });
    el.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.dataset.sb === "name") { e.preventDefault(); el.querySelector('[data-sb="save"]').click(); } });
    el.addEventListener("click", async e => {
      const b = e.target.closest("button[data-sb]"); if (!b || b.disabled) return;
      const k = b.dataset.sb, c = A.cur();
      if (k === "save") {
        const n = (el.querySelector('[data-sb="name"]') || {}).value || "";
        if (!n.trim()) { const i = el.querySelector('[data-sb="name"]'); if (i) i.focus(); return; }
        await A.saveAs(n.trim());
      } else if (k === "new") {
        if (!c && A.hasContent && A.hasContent() && !confirm(`This ${A.noun} isn't saved to the library. Start a new one anyway? (Save it first if you want to keep it.)`)) return;
        const n = prompt(`Name the new ${A.noun}` + (A.example ? ` (e.g. ${A.example})` : ""), "");
        if (n == null) return;
        const name = n.trim().slice(0, 60) || "New " + A.noun;
        await A.newBlank(name);
      } else if (k === "rename" && c) {
        const n = prompt(`Rename "${c.name}"`, c.name);
        if (n && n.trim() && n.trim() !== c.name) await A.rename(n.trim().slice(0, 60));
      } else if (k === "dup" && c) {
        const n = prompt("Name the copy", (c.name + " (copy)").slice(0, 60));
        if (n && n.trim()) await A.duplicate(n.trim().slice(0, 60));
      } else if (k === "del" && c) {
        if (!confirm(`Delete "${c.name}" from the library? This can't be undone. It stays on screen, unsaved.`)) return;
        await A.remove();
      } else if (A.onExtra) await A.onExtra(k);
      render();
    });
    render();
    return { render };
  }

  const css = document.createElement("style");
  css.textContent = `
  .setbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; flex: 1 1 0; }
  .setbar.host { flex: 0 1 auto; }
  body.build-mode .sub > .setbar { flex-basis: 100%; }   /* Build: the set bar gets its own row, the tool's own controls go under it */
  .setbar:empty { display: none; }
  .setbar .sb-pick { display: inline-flex; align-items: center; gap: 8px; margin: 0; }
  .setbar .sb-k { font-size: 11px; font-weight: 800; letter-spacing: 1.2px; text-transform: uppercase; color: var(--muted); white-space: nowrap; }
  .setbar select, .setbar .sb-name { background: var(--field); color: var(--ink); border: 1px solid var(--line); border-radius: 8px;
    padding: 7px 9px; font: 700 14px/1.2 inherit; font-family: inherit; min-width: 220px; max-width: 340px; }
  .setbar select:focus, .setbar .sb-name:focus { outline: none; border-color: var(--accent); }
  .setbar .sb-st { font-size: 12.5px; font-weight: 700; white-space: nowrap; padding: 4px 10px; border-radius: 999px; }
  .setbar .sb-st.ok { color: var(--good-ink); background: var(--good-soft); }
  .setbar .sb-st.no { color: var(--gold); background: var(--gold-soft); }
  .setbar .sb-sp { flex: 1 1 0; }
  .setbar .mbtn { padding: 7px 12px; }`;
  document.head.appendChild(css);

  window.SetBar = { mount };
})();
