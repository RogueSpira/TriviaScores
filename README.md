# Kava & Co. — Team Scores & Wheel (hosted)

Your wheel spinner + scoreboard, now with a backend so scores survive refreshes,
crashes, and a sleeping laptop — plus a separate auto-updating leaderboard screen
for the TV.

Separate site from voting and feud — deploy on its own.

## Files
```
trivia-scores/
├── scores-host.html               ← your control tool (laptop): teams & scores, Jeopardy, Gamble, Music, Feud, Wheel
├── scores-board.html              ← TV: standings, reveal, wheel, Song card, QR cards, titles, boards, prize screen, games
├── remote.html + remote-host.js   ← phone remote (and the laptop side that answers it)
├── buzz.html + kava-buzz.js       ← team phones: buzzer + bet screen (Firebase)
├── buzz-host.js                   ← the laptop side of the phone buzzers
├── host-help.js                   ← Host / Build modes, run sheet, tutorials
├── gacha-host.js                  ← gachapon prize machine (inventory, free / bought pulls)
├── music-lib.js                   ← saved song sets for the Music round
├── set-bar.js                     ← the one "saved set" bar every game uses (pick / save / new / rename / duplicate / delete)
├── games/registry.js              ← the list of games a night can use (add new games here)
├── games/night-host.js            ← night planner + Host mode following tonight's plan + the toolkit games use
├── games/super-gamble.js          ← Super Gamble
├── games/picture-reveal.js        ← Picture Reveal
├── games/closest-wins.js          ← Closest Wins
├── assets/manny-teacher.png       ← teacher Manny (cap, scarf, pointer): Picture Reveal and the Gamble board
├── firebase-rules.json            ← paste into Firebase → Realtime Database → Rules (after editing the PIN)
├── assets/                        ← Mandarin logo, background pattern, Manny
├── netlify.toml
├── package.json
└── netlify/functions/scores.mjs   ← backend (teams, scores, boards, sets, night plans, prizes)
```

## Deploy (GitHub → Netlify, same as the others)
1. New GitHub repo with these files.
2. Netlify → Add new site → Import from GitHub → pick the repo.
3. Blank build command, publish directory `.`. Deploy.

URLs:
- Control: `your-site.netlify.app/scores-host.html`
- TV standings: `your-site.netlify.app/scores-board.html`

## What's new vs. your old tool
- **Scores persist.** Every change saves to the backend automatically (you'll see
  a brief "Saved ✓" flash). Refresh, crash, or reopen — it reloads right where you
  were. No more lost nights.
- **Separate leaderboard screen.** Put scores-board.html on the TV. It updates on
  its own as you score from the laptop — no need to toggle a mode. (The old in-app
  Leaderboard toggle still works too, if you ever want the single-screen view.)
- **New night button.** Clears teams and scores for a fresh start each week.

Everything else — the wheel, +/- scoring, direct score edits, the gamble/bid
(Won/Lost/All in) mechanic, colors, sort/shuffle/restore — works exactly as before.

## Running it
1. Open scores-host.html on the laptop. Type tonight's team names (they name
   themselves — just enter what they give you). Set colors if you like.
2. Put scores-board.html on the TV.
3. Score through the night. Everything saves automatically and shows on the TV.
4. Next week: hit **New night (clear teams)** and start fresh.

## Note for later
Each team now carries a stable ID behind the scenes. That's groundwork so a future
buzz-in tool (or the Feud/voting tools) could share the same teams — a team could
buzz in and be recognized here without re-entering anything. Not active yet; just
built so it's possible without a rewrite.

## Music round (Music button, top left)
- **Song sets** (Dec 4): the songs are saved as sets, like Jeopardy boards. Build → Music: **Save to the library**,
  **+ New blank set**, **Duplicate**, **Delete**, rename, or load another set; edits save to the loaded set by
  themselves. Host → Music: **Tonight's songs** picks the set (the night plan can pick it ahead of time; it loads by
  itself before any checkmarks are given).
- **Play on: TV / This laptop** (next to Edit songs). **TV** (default): the cast TV tab plays the clips,
  so the sound comes out of the TV; the laptop shows the countdown and ■ stops it early. Click the TV
  screen once per night so it's allowed to play sound. **This laptop**: the old way (the YouTube player on
  the laptop). Use it if a song ever won't play on the TV. The choice is remembered on that laptop.
- **Edit songs**: paste each YouTube link, set where the clip starts (a link with
  `&t=65` fills it in), and type the title, artist and year. Songs save to the backend.
- **▶** plays the clip (default 30 sec, change "Clip") and stops on its own. Press it
  again to stop early. If YouTube won't allow an upload to play outside YouTube, the
  song is flagged so you can swap in a different upload.
- Grade each team's sheet down its column: **T**itle / **A**rtist / **Y**ear, 100 each
  (change "Each correct"). The team's round total shows under its name.
- **Add +N** puts that team's points on the scoreboard (logged as "music" in history,
  undo works). Change a checkmark afterwards and the button offers just the
  difference. **Add all to scores** does every team at once.
- **New round** clears the checkmarks for another music round; songs stay.
- **TV:** pressing ▶ puts a big "Song N" card on scores-board.html (with dots for
  the songs played so far). It stays up until you pick something else in the
  **On TV** bar (e.g. Leaderboard).

## Feud: one turn per team per question
When a team's turn ends (4 guesses or 3 strikes), that team is locked out for the rest of that question: after
**Next race** their phone shows "Locked" and only the other teams can buzz. The laptop and phone remote list who
has already had their turn. Loading the next question (or Clear board / Reset for tonight) unlocks everyone.

## Reset for tonight (team panel → ⋯ Night setup)
**Reset for tonight** — for the start of the night. After a confirm it: puts both Jeopardy boards
back to hidden categories and unused questions (nothing open), covers every answer on the loaded Feud board and
clears strikes / any turn, closes the buzzers, stops music, and puts **Starting Soon** on the TV.
Teams and scores stay (that's what **New night** is for). Questions, saved boards and Feud
surveys aren't deleted.

## Team panel
- Each team is two lines: name + total on top, points and bid controls below.
  When the roster is too tall for the screen, rows tighten automatically.
- Score history lives behind the **History** button instead of under the list.

## Feud (Feud button, top left)
All three Feud tabs (Surveys, Build Boards, Play) now run from this page. They talk
to the Feud site's backend, so surveys and boards live there as before, and
**feud-host.html / feud-screen.html still work on their own as a backup**.

- **Links** (Feud → Surveys): the Feud site address.
- **On TV bar** (header, every screen) has the Feud buttons:
  - **Survey QR** — full-screen "Scan to take the survey" card.
  - **Feud board** — the board, strikes, big X and buzzer sound, in Mandarin
    branding (feud-screen.html on the Feud site keeps the old look as a backup). With no board loaded it shows the survey screen.
- **Load to TV** puts the board on this TV page automatically.
- **Teams & scoring** uses the teams on this page: +1 / −1 correct, then
  **Add N to score** puts the points straight on the scoreboard (logged as "feud"
  in history, undo works).
- The TV's sound button needs one click on the TV the first time, so the strike
  buzzer can play (browsers block sound until someone clicks the page).

The Feud site needs its own small update deployed first (it now allows this site
to talk to it). Without it, the Feud tab shows "Can't reach the Feud site."

## Header (laptop)
- **Tools** — what this laptop shows: **Wheel · Jeopardy · Music · Feud**. Switching tools never
  changes the TV.
- **On TV** — what the TV shows, grouped left to right in the order a night runs:
  - **Start:** Starting Soon · Trivia Night
  - **Jeopardy:** Board
  - **Scores:** Leaderboard · Wheel (any time)
  - **Music:** Song N (playing a clip puts it up automatically)
  - **Feud:** Survey QR → Buzzer QR → Feud board
  - **Finale:** Reveal
  The highlighted button is what the TV is showing right now. Hover any button for a
  one-line hint on when to use it.

## Points
- Each team has three lines: name + total, then points (type an amount and +/−, or
  one-click **+250 / +500 / +1,000**), then the bid line.
- The bid line also has the two gachapon buttons (**🎁 Free**, **🎁 −500**): see "Gachapon" below.

## Leaderboard reveal
- **Reveal** in the On TV bar puts every team face-down on the TV ("? ? ?").
- A Reveal row appears under the bar: **Reveal 5th place → … → Reveal the winner!**
  flips one team at a time from last place up. The winner gets confetti and a glow,
  and the title changes to "Champions!".
- **Show all** flips the rest at once; **Start over** hides everyone again (and picks
  up any score changes). **Leaderboard** goes back to the normal view.

## TV look
- Mandarin branding: jungle green and sunset orange over the Mandarin pattern, the
  Kava & Co. Mandarin logo, Shrikhand / Fredoka / DM Sans per the brand guide.
  The Feud board uses the same branding (cream answer cards, orange number tabs,
  green counts, cream strikes bar, red big X).
- Manny hides in the bottom-right corner and pops up for a wiggle every ~48 seconds.
  When you reveal 1st place he jumps out, bounces, does a spin and cheers for a few
  seconds, then ducks back into his corner.
- The scores page (laptop) uses its original teal colors.

## Jeopardy (Jeopardy tool) — board, scoring, gamble round
Buzzing uses the phone buzzers (see Phone buzzers below).

**Boards** (since Dec 4 the Jeopardy board and the gamble board are separate tools: see "Modular nights" at the end)
- **Round 1** — 5 categories x 5 questions, buzz-in.
- **Gamble round** — 3 categories, one question each, wagers. It's one board for the whole
  night: the category played at the midpoint gamble stays greyed out, so the final
  gamble picks from the other two. **Reset board** clears it for next week.

**Edit questions**
- Every question has a **Clue** and a **Correct response**. Each one has its own type:
  **Text · Picture · Audio / Video** (like Buzzinga).
  - **Text:** type it.
  - **Picture:** paste a picture straight in (Ctrl+V / ⌘V), drag one on, **Choose
    picture**, or paste a picture link. Optional words under the picture.
    Pictures are shrunk on the laptop and stored on this site.
  - **Audio / Video:** paste a YouTube link (or an .mp3 / .mp4 link). **Start at**
    fills in from a link with &t=42 (editable). **Show video on TV** on = the clip
    plays with its video; off = sound only (the TV shows music bars instead).
    .mp3 links start as sound only. Optional words on screen.
- Round 1: board name and the five values are editable (the buzz-in timer is under Buzz-in answer time);
  category tabs show 3/5 etc.
- Gamble round: all 3 categories on one page.
- Everything saves automatically. Questions saved before this update carry over
  (Round 1 keeps its first 5 categories; the old full-grid gamble board isn't used).

**Board switch:** replaced Dec 4 by separate **Jeopardy** and **Gamble** tool tabs (the phone remote keeps its Round 1 / Gamble switch).

**Saved boards (Jeopardy → Saved boards tab)**
- A library of every board you've built: name, Round 1 + Gamble categories, how many clues are
  written, when it was last edited and last played. Search by name or category.
- The **loaded** board (shown at the top of the Jeopardy tool) is what you edit and play. Edits in
  Edit questions save back to its library copy automatically (every couple of seconds).
- **+ New blank board** (type a name first) to build ahead; it opens Edit questions.
- **Load** a board for tonight (or to look back at an old one). Loading starts play fresh: categories
  hidden, nothing greyed out. Buzzer settings and timers are your own settings, not part of a board.
- **Duplicate** (start from an old board), rename the loaded board in the box at the top, **Delete**.
- Opening the first clue of the night marks the loaded board "last played" today.
- A board that isn't in the library yet shows "Save it to the library" with a name box.

**Play — Round 1**
- **Reveal 1st category … Reveal all / Hide all** — categories appear on the TV one
  at a time (hidden ones show the logo).
- Click a value: the clue goes on the TV, and the board steps aside so the question console sits at
  the top of the laptop screen. Only you see the response until it's revealed: **Correct** (adds the
  points and shows the answer) or **Nobody knows** (shows the answer). See "Phone buzzers" below.
  If the buzzers aren't connected, a plain **Show answer on TV** button appears instead.
  A text answer appears as a green banner (a playing clip keeps going); a picture or clip answer
  replaces the clue, labelled "Answer".
- The clip buttons show what's happening: **▶ Playing on TV** lights up green after Play; **❚❚ Paused**
  lights up yellow after Pause (Play then reads Resume).
- Clips: **Play on TV / Pause / Restart** control whichever clip is on the TV (clue
  clip, or the answer clip once shown). Click the TV screen once at the start of the
  night so it's allowed to play sound (it shows a reminder).
- **+400 Team** buttons add the value to that team (history + undo).
- **Done — back to board** greys the question out; **Back without using it** doesn't.

**Play — Gamble round (midpoint and final)**
1. Reveal the 3 categories.
2. The team you pick chooses one: click that category. The TV shows the category
   and **"Place your wagers!"** — the question stays hidden.
3. Collect wagers and enter each on the team's **Bid** line.
4. **Reveal question on TV** → (optional **Start answer timer**, length set by "Gamble answer
   timer" in Edit questions) → **Show answer on TV** → score with Won / Lost on the Bid line.
   (**Back to wagers screen** hides the question again.)
5. **Done** greys that category out.
6. For the final gamble, pick **Gamble round** again and reveal: the midpoint's category
   shows greyed out, so only the other two can be chosen.


### Prize questions (gachapon)
- Edit questions → each Round 1 question has a **🎁 Prize** switch under its value.
- Prize questions show a 🎁 in the bottom-right of their tile (laptop and phone remote) and a
  "Prize question" badge when open. The TV board doesn't show it.
- When a prize question is marked **Correct**, the TV flashes Correct, then puts up a **Prize!** screen
  with the team's name ("Come grab your gachapon prize!") and a fanfare for about 8 seconds.
- **Show prize again** (laptop answer panel or phone) brings it back; **Done** takes it down. If you
  added the points by hand, use **Show prize screen**.

## Phone buzzers (replaces Buzzinga)
Teams scan the **Join QR**, type a team name, and their phone becomes a buzzer. Firebase
(project `kava-and-company-trivia`) only carries the buzzer: who joined, who's connected,
who buzzed and when. Questions, answers and scores stay on Netlify.

**Files:** `buzz.html` (phone page), `kava-buzz.js` (Firebase connection + config),
`buzz-host.js` (laptop side), `firebase-rules.json` (security rules to paste into Firebase).

**One-time Firebase setup**
1. Authentication → Sign-in method → **Anonymous** → Enable.
2. Realtime Database → **Rules** tab → paste `firebase-rules.json`, change
   `CHANGE-THIS-HOST-PIN` to your own PIN (letters/numbers, 6+ characters) → **Publish**.
3. On the laptop: Jeopardy tool → **Buzzers** bar → type the PIN → Connect. The laptop
   remembers it. Only a device with the PIN can open/close buzzers or remove teams.

**During the night**
- **On TV → Jeopardy → Join QR**: teams scan and join; their names pop up on the TV and they're
  added to the scoreboard automatically.
- **One phone per team.** The phone that creates a team is its only buzzer. There's no "switch team",
  and another phone typing that team's name is turned away (the Firebase rules enforce this too).
  Refreshing or reopening the page on the same phone goes straight back to its buzzer.
- Green dot next to a team = its phone is connected; grey = dropped off (they just reopen the page).
- **Phone died / new phone?** Click the team's dot → Release. The dot turns amber, the old phone stops
  working, and the new phone takes over by tapping the team on the join screen (or typing its name).
  Points stay.
- **Test buzzers**: everyone taps BUZZ; you get a check per team. **Done testing** when happy.
- **New night (clear teams)** with buzzers connected also clears joined phones and starts with no
  teams (they rejoin with the QR). Deleting a team sends its phones back to the join screen.

**Jeopardy (Round 1)**
- Clicking a clue starts a fresh buzz round. Buzzers are **closed** until you press **Open
  buzzers** (or turn on "Open buzzers as soon as a clue goes up" in Edit questions).
- A team that buzzes **before** you open is locked out for the **Early-buzz lockout**
  (Edit questions, default 0.5 s). Tapping **again** while still locked = spamming: that phone is
  locked for **5 seconds** ("Slow down!" with a countdown), even if you open the buzzers meanwhile.
  Refreshing the page doesn't get around it.
- Once the buzzers are open, the big button becomes **Nobody knows**: it closes the buzzers and shows
  the answer on the TV.
- First buzz shows on your panel (with the order and time gaps), on the TV clue card, and on the
  phones ("First!", "#2"…). **Correct** adds the points, stops the timer, closes the buzzers and shows
  the answer, all in one tap. **Wrong** locks that team out of this clue and reopens for everyone else.
  **Reset buzzers** clears buzzes and lockouts. Then **Done** (big) goes back to the board.
- **Correct / Wrong on screen:** Correct flashes a big green check, "Correct!", the team and the points
  on the TV with a chime; Wrong flashes a big red X and "Wrong!" with the buzzer sound. The team's phone
  shows "Correct! +200" or "Wrong"; the other phones show "Root Down got it!" or "Kava Kats was wrong —
  buzz in!". Clears after about 3 seconds. (TV sound needs the one click on the TV screen.)
- **Buzz-in timer:** the moment a team buzzes, a countdown starts (Edit questions → **Buzz-in answer
  time**, default 10 s; 0 turns it off). It shows on your panel, next to the team name on the TV and on
  the buzzing team's phone, all in sync. **Pause / Resume** and **Restart** are on your panel. At zero
  the TV shows "Time!" with the buzzer sound. **Wrong** gives the next team a fresh timer; **Correct**
  stops it. Feud races have **no** countdown (the turn runs on guesses and strikes).
- Gamble rounds don't use buzzers.

**Feud races** (Feud board on the TV): **Open buzzers** → the first team to buzz gets the turn and keeps
guessing until **4 guesses** or **3 strikes**. Right answer: **✓ Correct** next to it (on the laptop's board
or the phone) reveals it and adds the points per answer straight to that team (history/undo as "feud").
Wrong: **✗ Wrong — strike** (TV big X, buzzer, angry Manny). When the turn ends: **Next race** resets the
buzzers and strikes. With no turn going, answers just have **Reveal** (no points) and Strike is a plain strike.
The old per-team "correct" tally on the laptop still works for anything you want to add by hand.

The Buzzinga Buzzer QR is gone from the On TV bar (the Join QR replaces it).
Firebase free plan: 100 phones connected at once, far more than a trivia night needs.

## Phone remote (remote.html)
Run the night from your phone while the laptop stays open (scores page, buzzers connected with the PIN).
Open **Phone remote** from the laptop's Buzzers bar, or go to `/remote.html` on your phone, and enter the
same host PIN. Bookmark it. The header shows "Laptop connected" when the laptop is listening.

The phone presses buttons; the laptop does the work, so points, history and the TV stay in one place
(the laptop switches to whatever tool the phone is using). Scoring and building boards stay on the laptop.
- **TV:** the On TV buttons (Starting Soon, Trivia Night, Join QR, Board, Leaderboard, Wheel, Song card,
  Survey QR, Feud board). The lit one is on the TV now.
- **Jeopardy:** Round 1 / Gamble, reveal categories, tap a value to open it. You see the clue and the
  correct response. Open buzzers → Nobody knows; who buzzed with the countdown (Pause / Resume / Restart);
  Correct (adds the points on the laptop) / Wrong; Reset; clip Play / Pause / Restart; Done / Back. Gamble:
  tap the category → Reveal question → Show answer (timer, Back to wagers).
- **Music:** ▶ / ■ for each song (plays wherever the laptop's Play on is set; TV by default).
- **Feud:** pick a survey and question → Load to TV, Reveal answers, **Strike**, Reset strikes, Re-hide,
  Clear board.

Questions and answers reach the phone through a PIN-only spot in Firebase (`hostonly`), so players' phones
can't read them. **Firebase rules changed for this:** re-paste `firebase-rules.json` (with your PIN).

## Angry Manny
On a Jeopardy **Wrong** or a Feud **strike**, Manny swaps to his X-sign picture (assets/manny-no.png),
pops up from his corner, grows and shakes, then goes back to normal.

## Performance notes (Oct 10 cleanup)
- The TV polls a slim status (`?action=status&view=tv`, ~1–2 KB instead of the full state with the audit
  log and music round) and never starts a new poll while the last one is still out.
- TV timers only touch the page when the number changes; timer bars glide with a CSS transition instead of
  being redrawn many times a second. Glow effects (buzzers open, champion) animate opacity only.
- The laptop only builds and sends the phone remote's view while a phone remote is open (it pings every 5 s),
  at most every 120 ms.
- Removed leftovers: Buzzinga link, Feud countdown pieces, unused CSS, the unused server `reset` action.

## After the first real night (Oct 15)
- **Buzzes can't vanish:** every screen (laptop, TV, phones, phone remote) keeps each buzz it has seen for the
  question, with its first time, so a buzz never drops off or moves. Extra taps after buzzing do nothing.
  The laptop keeps a short buzzer log (type `Buzz.log` in the laptop browser's console) in case it ever happens again.
- **Feud shows your place:** buzzers stay open after the first buzz (like Jeopardy), so the other teams see #2,
  #3. The turn still goes to the first team. The laptop and phone remote show the buzz order.
- **Feud TV:** "Kava Kats' turn" / "Buzzers open!" now sits in the bottom strip next to the strikes, never over
  the question.
- **Feud Build Boards:** the question tabs show the question text, and the question sits above the answers while
  you edit the board.
- **Arrange the Jeopardy board** (Edit questions → Arrange the board): drag a question onto another to swap them
  (new point value and/or category; the prize switch goes with the question); drag a category name onto another
  to swap whole columns; click a tile to jump to it in the editor.
- **Clip sound from the laptop** (default): Play / Pause / Restart play the clip on the laptop, so it comes out of
  the laptop's Bluetooth speaker. The TV only shows the video (muted) for "Show video on TV" clips, or the music
  animation for sound-only clips (no player on the TV at all). Switch with **Sound from: This laptop / TV** in the
  clip controls (remembered on this laptop). A shown video may drift slightly from the laptop's sound because of
  cast lag.

## Header layout (Oct 22)
Top to bottom, the laptop header now reads in one direction:
1. **On TV** strip — what the room sees (same buttons as before, in night order).
2. **Laptop** tabs — tonight's games in night order (see "Modular nights"), then Wheel.
3. **Tool bar** for that tool, attached under its tab, same look for every tool:
   - Jeopardy / Gamble: Play / Edit questions / Saved boards (or gamble sets), then the saved board / set name.
   - Music: Play on TV / This laptop, clip length and points, Edit songs, New round.
   - Feud: 1 Surveys / 2 Build boards / 3 Play.
   - Wheel: a one-line hint.
- Colors (Oct 22): each part of the night has its own color — Start teal, Jeopardy blue, Scores/Wheel green,
  Music purple, Feud gold, Finale pink — on the On TV captions and as a dot on each laptop tab. Orange means
  "you are here": the open tool's tab and its tool bar, and the category you're editing in Jeopardy (tab + its
  column in Arrange the board).
- Fixed: clicking a question in Arrange the board (or focusing a field) could scroll the whole page and push the
  header off the top. The page itself can't scroll now; only the panel inside it does.
- **Open ↗** (under "On TV", top left): opens the audience view (scores-board.html) in its own tab, ready to
  cast. Clicking it again goes back to that same tab instead of opening another.

## Host / Build modes, Run sheet, Tutorials (Oct 23) — host-help.js
- **Host / Build** switch: first thing in the laptop header, before the tool tabs. The mode decides what you see:
  - **Host** (running tonight): only tonight's games (from the night plan). Jeopardy = the board plus **Tonight's
    board**; Gamble = the gamble board plus **Tonight's gamble set**; Music = the player plus **Tonight's songs**. TV
    strip, scoreboard, buzzers bar and Wheel are all here.
  - **Build** (making things ahead of time): Jeopardy opens straight into **Edit questions** (tabs: Edit questions
    / Saved boards — no Play). Music opens straight into the song editor and its song sets. Also: 📅 Night (the
    planner), every game (to prepare future nights) and 🎁 Prizes. No scoreboard, no buzzers bar, no Wheel — the
    editor gets the full width. The **On TV** strip is hidden in Build (the TV is run from Host); Feud keeps it.
  - **Feud** has its own steps, so it ignores the mode (switch greyed out; everything shown, scoreboard back).
  - Remembered per laptop; `?mode=build` / `?mode=host` in the address opens in that mode.
- **Run sheet & help**: a tab on the left edge slides out the run sheet — Tutorials at the top, then the night as a
  checklist built from tonight's plan (Before doors → Round 1 → Round 2 → Midpoint gamble → Round 3 → Final gamble &
  finale). **Go** does the step
  (switching to Host if needed), **Show me** starts its tutorial. Ticks are remembered for the day. Click outside to
  close.
- **Tutorials**: Getting set up, tonight's games, Gambling, Scores & the finale — they dim the page and
  ring the real button. The TV step says to use the bookmark on the TV (or Open ↗ and cast).
- Colors (Oct 23): teal for buttons, **gold** for "you are here" (Host/Build, the open tool, the selected
  category). The per-section rainbow colors were removed.
- Layout adapts to the window: the scoreboard narrows on smaller laptops (360–420px), the On TV strip slides
  sideways instead of wrapping, and under 820px wide everything stacks and the page scrolls.
- The phone remote switches the laptop to Host mode if it was left in Build.


## December 2026 changes (Dec 4)

### Buzzer fix — "You buzzed in first" when they weren't
The phone showed its own buzz the moment it was tapped, with a time it guessed, before it heard about faster teams, and
kept that guess. Now the phone shows **Sent…** until the server confirms the buzz, then its real place from the server's
times. A buzz the server turns down is dropped. (Laptop, TV and remote always had the right order.)

### Gachapon prize machine — gacha-host.js
Replaces the physical machine: a pull picks a random prize from the inventory, takes one off the count, and plays a
gachapon animation on the TV (crank, capsule drops, wiggles, pops open with the prize and the team's name).
- **Inventory — Build → 🎁 Prizes**: each prize and how many (+ / − or type it); **Paste a list** (one per line:
  `Sticker pack x 10`, `Free kava shell, 3`, `Keychain 5`; no number = 1). Every capsule is equally likely, so a prize
  with 10 left comes up 10× as often as one with 1 (the % shows each one's chance). **Recent pulls** with **Put back**
  (undo; a bought pull also gets its points back). **Price to buy a pull** (default 500). **Test on TV** (nothing used up).
- **Prize questions** (🎁 switch on Jeopardy and Super Gamble questions): answered right = a pull, with the **right
  answer big across the top** of the prize screen. "Show prize again" re-shows the same prize.
- **On each team** (Host, bottom line, left of the Bid box): **🎁 Free** = a free pull; **🎁 −500** = the team buys
  one: the price comes off its score ("gachapon" in Score history) and the TV shows the math (total floats in, a red
  −500 hits it, it counts down to the new total). Greyed out when the team can't afford it or the machine is empty.
- **🎁 Prizes** (team panel toolbar): capsules left; click for the last pull (**Show again**, **Put back**, **Edit prizes**).
  The prize screen goes away by itself after ~19 s.
- Empty machine: no points are taken; a prize question still plays and ends in "Mystery prize — see the host".
- Phone remote, TV tab: **🎁 Free pull** / **🎁 Buy** → tap the team; Show again / Put back.
- The Bids on/off toggle was removed; the Bid box is always on each team.

### Modular nights — games/registry.js, games/night-host.js
Each night is built from games: **Round 1, 2 and 3** are picked per night; the **gamble rounds are fixed** (after
Round 2 and after Round 3, every night).
- **Build → 📅 Night**: plan nights by date. Pick each round's game and what it plays (Jeopardy board, song set,
  Super Gamble question set) and tonight's **gamble set**. A game can be in one round only (picking it again swaps).
  Notes, **Copy this night to** another date, **Delete this plan**, past nights listed underneath. "Tonight" runs until
  6 am. A night with no plan uses Jeopardy · Music · Feud.
- **Host mode follows the plan**: tool tabs numbered **1 · 2 · G · 3** then Wheel; the On TV strip shows tonight's
  groups in night order (**Join QR** is under Start); the run sheet and tutorials follow the plan; the phone remote's tabs
  and TV buttons too. The "Tonight …" chip under the tabs opens the planner. Tonight's planned board / gamble set /
  song set / question set **load by themselves** as long as nothing in that game has been played yet.
- **Gamble is its own tool**, with its own saved **gamble sets** (Build → Gamble → Saved gamble sets). Jeopardy boards
  are Round 1 only. The Gamble tab (or **Gamble board** on the On TV strip) switches the board in play; Jeopardy /
  **Board** switches back, so the laptop and TV always agree. One time, automatically: every saved board's gamble
  questions became a gamble set named "<board> — gamble", and the loaded one stays linked.

### Adding a new game (games are written with Claude)
A game is one file, `games/<game-id>.js`, that calls `KavaGames.register({ id, name, ... })`, plus its id in `INSTALLED`
at the top of `games/registry.js`. `games/super-gamble.js` is a complete example. The game then shows up in the planner,
and on nights it's planned it gets a tool tab, an On TV button, a phone-remote tab, run-sheet steps and a tutorial.
- A game can define: `open(el, api)` (its laptop area, Host and Build), `tv.render(box, data, H)` + `tv.css` (the TV),
  `showOnTV(api)`, `remote.view(api)` / `remote.run(fn, args, api)` (phone remote), `sheet` (run-sheet steps), `tour`,
  `reset(api)` (Reset for tonight), `library: true` + `libraryNoun` (saved sets picked per night),
  `readiness(entry)` → `{ text, full, zero }` (the "how finished" line under its picker in the planner).
- The toolkit (`api`): `teams()`, `addPoints(teamId, points, note)`, `tv.show / tv.update / tv.isShowing`,
  `data.load / data.save`, `lib.list / get / save / del / rename / played`, `pick()`, `buzz()` (phone buzzers, incl.
  `wagerAsk / wagerLock / wagerClear / bidFor` for bets on phones), `onBuzz(fn)`, `gacha(team, answer, cat, value)`,
  `toast(msg)`, `esc(text)`, `mode()`, `setBar(adapter)` (the shared saved-set bar in the game's tool bar — see
  set-bar.js), `takeEdit()` (the planner's **Edit** asked to open this saved set). Nothing to add on the server: `gdata`, `glib_*` and `gplay` cover any game.

### 💰 Super Gamble — games/super-gamble.js
Multiple choice with a bet, ~10 questions a round.
1. Click a question number: the question goes on the TV ("Buzz in!") and the phone buzzers open.
2. The **first team to buzz** plays it (buzzers close). No buzzers? Click the team. Everyone else sits it out.
3. **The team bets on its phone**: its buzzer turns into a bet screen (−100 / +100 / +500 / 0 / Half / All in, steps of
   100, up to its max) → **Send bet**. It fills in on the laptop ("Their phone sent 600"); the host checks it and
   **Lock bet** (or Enter). The host can always type a different number. Max bet = the team's points, or the
   **minimum ceiling** (default 500, set in Build) for teams below it. The phone then shows "Bet locked".
4. The answers appear on the TV, colour-coded: **A red, B blue, C yellow, D green**. Click the answer the team gives.
5. Right = **+ bet**, wrong = **− bet** (a score can go below 0). The TV lights the right answer, marks a wrong pick
   with ✗ and shows the score math. **Undo result** fixes a misclick. 🎁 prize questions: right = a gachapon pull.
6. **Next question**. Played numbers are crossed out; "Nobody / skip" shows the answer with no points.
7. **Resets** (same as Jeopardy): click a crossed-out number → **Play it again** or **Reset this question** (unplayed
   again); **Reset board** (bottom right) makes every question unplayed and puts the title back on the TV. Resets never
   change scores.
- **Build → Super Gamble**: saved **question sets** (save, new blank, duplicate, delete, rename). Each question: text,
  answers A–D (C and D optional), click a coloured letter for the right one, 🎁 Prize switch, move up/down.
- **Phone remote**: pick a question, who buzzed, bet buttons and Lock, A–D answer buttons, Next.
- **50/50 (later)**: the game can already take two wrong answers off the board (`fiftyFifty()`); there's no button for
  it until it's decided how teams earn one.

**Firebase rules (needed for bets on phones):** `firebase-rules.json` has a new `wagerBids` section: only the team being
asked can send a bet, only while it's being asked, only a multiple of 100 up to its max. Paste the whole file into
Firebase → Realtime Database → Rules (put your host PIN back in place of `CHANGE-THIS-HOST-PIN`) and **Publish**.
Until then, bets still work the old way: the team says it and the host types it.

### Cleanup
Removed things that no longer did anything: "Take prize screen off TV", the old Prize-screen code from before the
Gachapon, the Bids on/off toggle, the Jeopardy/Gambling board switch (now tool tabs), the Quick Questions example game,
and a few unused exports. The repo also has an old copy of the whole tool in a `scores/` folder; the site doesn't use
it. Delete that folder (and `games/example.js`, if you uploaded it) in GitHub if you don't want them.

## Laptop redesign (Dec 4)
**Two looks.** Host mode is dark charcoal + orange (for the room); Build mode is white + teal (for making things).
All colours are theme variables at the top of scores-host.html (`:root` = Host, `body.build-mode` = Build).

**The rail (left).** Replaces the tool tabs and the Tonight chip.
- Host: tonight's date (**Change the plan** jumps to the planner), then **Tonight's rounds** in order — 1, 2, Midpoint
  gamble, 3, Final gamble — each with what's loaded, then **Tools** (Wheel). Click a step to open it.
- Build: **Plan → Nights**, the **Library** (Jeopardy boards, Gamble sets, Music song sets, Feud, Super Gamble question
  sets) and **Prizes → Prize inventory**.
- At the bottom: **Buzzers** (connection + teams online; click it for connect / Join QR / test), **Open the TV screen**,
  and **Run sheet & help** (the old slide-out tab).

**On TV strip.** One compact line: round numbers instead of words, Soon / Title / Join QR, Scores / Wheel, Reveal.
Fits at 1280, 1366 and 1440 wide. Hidden in Build (except Feud, which works the same in both modes).

**⋯ Night setup** (team panel). Reset for tonight, Reset scores (now asks first) and New night moved into this menu,
in red, away from Sort / Shuffle. The Prizes button is the same style as the rest of the toolbar.

**One saved-set bar for every game** (set-bar.js), always at the top of the tool:
- Build: `[Board ▾]  ✓ Saved · edits save automatically   + New  Rename  Duplicate  Delete` — or, when the thing on
  screen isn't saved yet, `● Not saved to the library  [name it]  Save to the library`. Jeopardy, Gamble, Music and
  Super Gamble all use it (and any new game, through `api.setBar`). Jeopardy's list of every board is **All boards**.
- Host: just `Tonight's board ▾` / `Tonight's songs ▾` / `Tonight's set ▾`.

**One button system.** Primary (filled), plain, quiet, and destructive (red text, red on hover) — Feud's buttons now
use the same shapes as everything else.

**How-to notes behind "?".** The explanation lines in each tool bar and around the editors are hidden; the **?** at
the right of the tool bar shows them (remembered on that laptop).

**Night planner.** Under each pick: how finished it is ("18 of 25 clues written", "2 of 3 categories written",
"6 songs with links", "10 questions ready"), plus **Edit** (opens that saved set in its editor) and **+ New** (opens
the editor and starts a new one).

**Jeopardy editor.** The board grid is the navigator: click a category or question to edit it. The duplicate
category tabs are gone.

**Music.** Empty rows read "Song 3: no link yet" (or "answers not written yet") instead of dashes; the legend and
"Press ▶" lines are behind **?**.

## 🖼️ Picture Reveal — games/picture-reveal.js (Dec 4)
A picture uncovers bit by bit on the TV; the earlier a team buzzes, the more it's worth.
- **Build → Picture Reveal**: a saved set of pictures (same set bar as the other games). Per picture: drop / paste /
  choose a file (or a picture link), the answer, how it uncovers — **Tiles flip away**, **Blur clears** or **Zooms out**
  (click the picture to pick where the close-up starts) — and 🎁 Prize picture. Drop several pictures on
  "Add a picture" to add them all at once. Set settings: start points, end points, number of steps, seconds per step
  (points drop 100 a step from the start value, never below 100; default 1,000 → 100 over 10 steps, 3 seconds each).
- **Host**: click a picture → it goes on the TV almost hidden, the buzzers open and it uncovers a step every few
  seconds, points dropping each step. The first buzz pauses it at the points showing. **Right** gives the points
  (🎁 pictures also pull a prize); **Wrong** locks that team out of this picture and the reveal carries on. Also:
  Pause / Resume, Next step now, Nobody → show answer, Undo result, Reset this picture / Reset board.
  Without phone buzzers, click the team that calls out first.
- Pick it for a round in the night planner like any game ("10 pictures ready" under its picker).
- The TV page now uses the right green for "+points" in Super Gamble and Picture Reveal (it was showing white).

## Tweaks (Dec 5)
- **Reset this picture / Reset this question** sit next to **Reset board** in Picture Reveal and Super Gamble, always in
  the same place. It works on the one that's on now (back to the start, off the TV) or a played one you clicked.
  Scores don't change (Undo result first to take points back).
- **Picture Reveal tiles** are smaller (12 × 8 instead of 6 × 4) and uncover slowly at first: about 4 tiles on the
  first step, a third halfway, the rest near the end.
- **Leaderboard with lots of teams**: 7 teams = slimmer rows; 8–12 = two columns (1st place down the left, then the
  right) at full size; 13+ = two columns, slimmer. The end-of-night reveal works the same way.
- **Host ↔ Build switch** now redraws the screen you're on (Super Gamble, Picture Reveal and Gamble stayed on the
  other mode's screen until you clicked away and back).
- **Picture Reveal points** drop exactly 100 a step (no more 150s). Settings are now start points, number of steps and
  seconds per step; the editor shows where it ends. New sets default to 1,000 → 100 over 10 steps.

## 🎯 Closest Wins — games/closest-wins.js (Dec 5)
A number question; every team types a guess on their phone. The closer, the more points.
- **Build → Closest Wins**: a saved set of questions (same set bar as the other games). Per question: the question,
  the answer (a number), **Shown as** (feet, steps, $, % …), **A year** (no commas), **Scores within ±** (how far off
  still scores; blank = ±20 for a year, a quarter of the answer otherwise) and an optional fun fact for the reveal.
  Set settings: points for an exact guess (default 1,000) and seconds to answer (default 30).
- **Host**: click a question → it goes on the TV with a countdown and every phone shows a number box. Guesses fill
  in on the laptop as they arrive (📱); type one in for a team without a phone (✎ — it wins over their phone).
  **Lock guesses now** / **+15s** / **Reveal the answer**. When the clock runs out the guesses lock by themselves.
- **Scoring**: exact = full points; otherwise points drop with distance (in 100s) down to 0 at the range. The closest
  team always gets at least 100. An exact guess also pulls a gachapon prize (after the reveal).
- **TV reveal**: every guess drops onto a number line, the real answer slides in, the closest lights up with the
  points, then the fun fact. Way-off guesses sit at the ends with an arrow.
- **Phones**: new number-guess screen (buzz.html) with the question, the countdown and Send guess; it locks at
  time-up and shows "Watch the TV". Laptop side: `Buzz.askOpen / askMore / askLock / askClear / answerFor`.
- **⚠️ Firebase rules changed**: `firebase-rules.json` has a new `game/answers` rule (a team's own number, once,
  only while a question is open). Publish it in Firebase (Realtime Database → Rules), with your
  host PIN in place of CHANGE-THIS-HOST-PIN, or phone guesses won't go through.
- Also fixed: in the Closest Wins and Picture Reveal editors, leaving a box no longer redraws the page (it could drop
  what you'd started typing in the next box).

## Fixes (Dec 5, afternoon)
- **Closest Wins guesses lock in once sent.** The phone button is **Lock in my guess**; after it goes through the
  phone shows "Locked in ✓" and the number, with no way to change it (the Firebase rule also refuses a second answer).
  The host can still fix a team's guess on the laptop.
- **Guesses that didn't send**: the phone used to flash ✓ and reset when the server refused the guess, with no
  message. Now a refused guess stays typed with the reason on screen ("tell the host your number"), and a dropped
  connection tries once more by itself. The rule no longer checks the clock (the laptop locks the question when time
  is up), which removes the case where a phone or laptop clock being off made the server refuse a guess.
- **No explanation text on the game TV screens**: the rule lines on the Super Gamble, Picture Reveal and Closest
  Wins title screens and the "Type your guess on your phone!" line are gone; the host explains it.
- **"Not on the TV" banner (Host)**: when the tool open on the laptop isn't what the TV is showing, a bar under the
  tool bar says what the TV is showing, with a **Put … on the TV** button. It disappears once the TV matches.
- **Closest Wins automatic range** (when "Scores within ±" is blank): ±20 for a question marked **A year**, and a
  quarter of the answer for everything else (was half the answer for both — a year like 1991 let guesses ~1,000
  years off score).
- **Phones stuck on the Closest Wins screen** after moving to another game (without pressing Next question): any
  game that opens the buzzers now clears a leftover Closest Wins question first (`dropAsk` in buzz-host.js), and the
  phones show the buzzer whenever the buzzers are open, even if an old guess screen is still around.

## Next question + prize timing (Dec 5)
- **Next question / Next picture goes straight to the next one** (the next unplayed, in order) in Super Gamble,
  Picture Reveal and Closest Wins — on the TV and started, no picking it first. After the last one the button reads
  **Done — back to the questions**.
- **Nothing starts under a prize animation.** The laptop knows when a prize pull is on the TV (~19.5 s; 10 s for
  "show again"). Starting a question then — Next or clicking one — shows "Question 4 starts when the prize is off the
  TV — 12s" with **Start now** / cancel, and starts it by itself when the TV is clear (Closest Wins also waits for an
  exact-guess prize that's about to be pulled). `api.prizeLeft()` / `Gacha.busyLeft()` give the time left.

## Teacher Manny (Dec 5)
- **Picture Reveal (TV)**: teacher Manny stands at the lower right of the picture with his pointer on the board, slowly
  pointing to different spots on it (a gentle sway every ~10 s), with a little hop when a team gets it right. He's on
  the Picture Reveal title screen too, pointing at the logo. The usual peeking Manny is hidden on Picture Reveal (he
  still shows over a prize pull).
- **Gamble board (TV)**: the peeking Manny is teacher Manny on the Gamble screens — the categories, "Place your
  wagers!" and the question. Jeopardy and every other screen keep the regular Manny.
- New file: **assets/manny-teacher.png** (upload it with the rest).
