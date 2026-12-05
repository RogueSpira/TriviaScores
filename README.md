# Kava & Co. — Team Scores & Wheel (hosted)

Your wheel spinner + scoreboard, now with a backend so scores survive refreshes,
crashes, and a sleeping laptop — plus a separate auto-updating leaderboard screen
for the TV.

Separate site from voting and feud — deploy on its own.

## Files
```
trivia-scores/
├── scores-host.html               ← your control tool (laptop): wheel, scoring, bids, music round
├── scores-board.html              ← TV: standings, reveal, wheel, "Song N" card, QR cards, title screens, Feud board
├── assets/                        ← Mandarin logo, background pattern, Manny
├── netlify.toml
├── package.json
└── netlify/functions/scores.mjs   ← backend (persists teams + scores)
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

## Reset for tonight (team panel toolbar)
**Reset for tonight (hide all)** — for the start of the night. After a confirm it: puts both Jeopardy boards
back to hidden categories and unused questions (nothing open), covers every answer on the loaded Feud board and
clears strikes / any turn, closes the buzzers, stops music, and puts **Starting Soon** on the TV.
Teams and scores stay (that's what **New night (clear teams)** is for). Questions, saved boards and Feud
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
- (The Bids on/off toggle was removed Dec 4: the bid line is always shown.)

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
2. **Laptop** tabs — Jeopardy · Music · Feud · Wheel (night order). Opens on the tool you used last.
3. **Tool bar** for that tool, attached under its tab, same look for every tool:
   - Jeopardy: Play / Edit questions / Saved boards, then Board: Jeopardy / Gambling, then the saved-board name.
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
  - **Host** (running tonight): Jeopardy = the board plus Board: Jeopardy / Gambling and **Tonight's board** (pick a
    saved board — no section tabs). Music = the player (Play on TV / This laptop, New round). TV strip, scoreboard,
    buzzers bar and Wheel are all here.
  - **Build** (making things ahead of time): Jeopardy opens straight into **Edit questions** (tabs: Edit questions
    / Saved boards — no Play). Music opens straight into the song editor (clip length / points). No scoreboard, no
    buzzers bar, no Wheel — the editor gets the full width. The **On TV** strip always stays.
  - **Feud** has its own steps, so it ignores the mode (switch greyed out; everything shown, scoreboard back).
  - Remembered per laptop; `?mode=build` / `?mode=host` in the address opens in that mode.
- **Run sheet & help**: a tab on the left edge slides out the run sheet — Tutorials at the top, then the night as a
  checklist (Before doors → Jeopardy → Midpoint gamble → Music → Feud → Final gamble & finale). **Go** does the step
  (switching to Host if needed), **Show me** starts its tutorial. Ticks are remembered for the day. Click outside to
  close.
- **Tutorials**: Getting set up, Jeopardy, Gambling, Music round, Feud, Scores & the finale — they dim the page and
  ring the real button. The TV step says to use the bookmark on the TV (or Open ↗ and cast).
- Colors (Oct 23): teal for buttons, **gold** for "you are here" (Host/Build, the open tool, the selected
  category). The per-section rainbow colors were removed.
- Layout adapts to the window: the scoreboard narrows on smaller laptops (360–420px), the On TV strip slides
  sideways instead of wrapping, and under 820px wide everything stacks and the page scrolls.
- The phone remote switches the laptop to Host mode if it was left in Build.


## Buzzer fix (Dec 4) — "You buzzed in first" when they weren't
- Cause: the phone showed its own buzz the instant it was tapped, using a time the phone guessed for itself, before
  it had heard about faster teams. The "keep every buzz" safety net then kept that guess forever instead of the
  server's real time, so the phone could say "First!" while the laptop and TV (correctly) showed another team.
  If the server turned a buzz down (buzzers just closed, team locked), the phone could also keep a buzz that
  never counted.
- Fix: the phone shows **Sent…** until the server confirms the buzz (usually a fraction of a second), then shows its
  real place using the server's times. A turned-down buzz is dropped and the button frees up. Every screen now keeps
  the server's time for each buzz. Laptop, TV and phone remote behave the same as before.

## Gachapon prize machine (Dec 4) — gacha-host.js
Replaces the physical gachapon machine: a pull picks a random prize from your inventory, takes one off the list and
plays a gachapon animation on the TV.

**Prize inventory — Build → 🎁 Prizes** (the tab sits next to Feud, where Wheel is in Host mode)
- Type each prize and how many you have (+ / − or type the number). **Paste a list** takes one prize per line,
  e.g. `Sticker pack x 10`, `Free kava shell, 3`, `Keychain 5` (no number = 1). A name already on the list adds to it.
- Every capsule is equally likely, like a real machine: a prize with 10 left comes up 10× as often as one with 1 left.
  The % next to each prize is its chance on the next pull. Prizes at 0 are skipped.
- **Recent pulls** lists who got what. **Put back** undoes a pull (wrong team, accidental tap): the prize goes back in.
- **Test on TV** plays the animation with a random prize from the list without using anything up.
- The inventory is saved on its own on the server, so the regular scoreboard autosave can never undo a pull.

**Prize questions (Jeopardy)** — the 🎁 Prize switch in Edit questions works as before. When one is marked **Correct**,
the TV shows the Correct flash, then the Gachapon screen: the **correct answer stays big across the top**, the machine
cranks, a capsule drops out, wiggles and pops open with the prize and the team's name (about 6 seconds, then it stays up
~13 more seconds). The laptop's answer panel says "Shell Shocked pulled: Keychain" with **Show prize again** (same prize,
nothing else used up). Points added by hand instead? The panel shows **Pull prize for <team>**.

**Free and bought pulls (Dec 4, later) — on each team** (Host mode, bottom line of every team, left of the Bid box)
- **🎁 Free** — a free pull for that team (lowest score, a great moment…). The TV plays the pull over whatever it's showing,
  with "Bonus Gachapon!" on top.
- **🎁 −500** — the team buys a pull: the price comes off its score right away (Score history: "gachapon"), then the TV
  plays the pull. Across the top, in the Jeopardy point-value font (no box): the team's total floats in, a red "−500"
  flies in and hits it, the total shakes and counts down, then the new total pops in. Greyed out when the team doesn't have enough points.
- The price is set in **Build → Prizes → Price to buy a pull** (default 500).
- **🎁 Prizes** (team panel toolbar, where Bids on/off was) shows how many capsules are left. Click it for the last pull:
  **Show again**, **Put back** (a bought pull gets its points back: "prize refund" in Score history), **Edit prizes**.
  The prize screen goes away on its own (~19 s); Put back also takes it off the TV.
- Out of prizes: both buttons grey out. A prize question still plays, ending in "Mystery prize! — see the host".
- The **Bids on/off** toggle is gone: the Bid box is always on each team (it now says "Bid" inside the box).

**Phone remote** — TV tab: **🎁 Free pull** or **🎁 Buy (−500)** → tap the team; Show again / Put back. Jeopardy tab: a prize
question shows who pulled what, or **Pull prize for <team>**.

Run sheet: "Check the prize inventory" is under Before doors. Tutorials (Jeopardy, Scores & the finale) cover both kinds
of pull. **Reset for tonight** starts prize questions fresh but keeps the inventory.
Server actions: `gacha` (GET), `gacha_save`, `gacha_pull`, `gacha_show`, `gacha_return`.

## Cleanup (Dec 4)
Removed things that no longer did anything: the "Take prize screen off TV" buttons (laptop, Jeopardy panel, phone) and the
server's `gacha_hide`, the old Prize-screen code from before the Gachapon (`jplay` prize field), the Bids on/off toggle and
its leftover label style, and two unused page exports (`jShowPrize`, `showRunSheet`).
Note: the repo also has an old copy of the whole tool in a `scores/` folder. The site doesn't use it; delete that folder in
GitHub if you don't want it (uploading files can't remove it).


## Modular nights (Dec 4) — games/registry.js, games/night-host.js
Each night is now built from games: **Round 1, Round 2, Round 3** are picked per night; the **gamble rounds are fixed**
(after Round 2 and after Round 3, every night).

**Plan nights — Build → 📅 Night**
- **+ Plan a night** (pick a date). For each round pick a game, and for games with saved sets (Jeopardy boards) pick which
  one. The midpoint gamble picks tonight's **gamble set** (the final gamble uses the same set's 2 categories left).
- A game can only be in one round (picking it again swaps the two rounds). "No game this round" is allowed.
- Notes per night, **Copy this night to** another date, **Delete this plan**. Past nights are listed underneath.
- "Tonight" runs until 6 am, so a night that goes past midnight keeps its plan. A night with no plan uses
  Jeopardy · Music · Feud.

**On the night — Host mode follows the plan**
- Tool tabs show tonight's games in order, numbered: **1 · 2 · G (Gamble) · 3**, then Wheel. The chip under the tabs
  ("Tonight Thu Dec 10: …") opens the planner.
- The **On TV** strip shows only tonight's groups, in night order (Start · round 1 · round 2 · Gamble · round 3 · Scores ·
  Finale). **Join QR** moved to Start (any game can use the phone buzzers).
- Tonight's planned Jeopardy board and gamble set **load by themselves** when Host mode opens, as long as nothing's been
  played yet (otherwise it tells you to pick it in Tonight's board / gamble set).
- The **run sheet** is built from the plan (Before doors → Round 1 → Round 2 → Midpoint gamble → Round 3 → Final gamble &
  finale), and the **tutorials** list tonight's games.
- The **phone remote**'s tabs and TV buttons follow tonight's plan too.
- **Build** mode shows every game (to prepare future nights), plus Night and Prizes.

**Gamble is its own tool now**
- **Gamble** tab (Host): the 3-category board, played exactly as before. Clicking the Gamble tab (or **Gamble board** on the
  On TV strip) switches the board in play; clicking Jeopardy / **Board** switches back. The laptop and TV always agree.
- Gamble questions live in **gamble sets** (Build → Gamble → Saved gamble sets), separate from Jeopardy boards, so a night
  without Jeopardy still has its gambles. **Jeopardy boards are Round 1 only** now.
- **Moved automatically (once):** every saved Jeopardy board that had gamble questions got a gamble set named
  "<board> — gamble", and the gamble board that was loaded is linked to its set. Nothing to do.

## Adding a new game
A game is one file in the **games** folder (games are written with Claude). `games/super-gamble.js` is a complete example.
1. Make `games/<game-id>.js` that calls `KavaGames.register({ id, name, ... })`.
2. Add `"<game-id>"` to `INSTALLED` at the top of `games/registry.js`.
3. Upload both files. The game appears in the night planner, and on nights it's planned it gets a tool tab, an On TV
   button, a phone-remote tab, run-sheet steps and a tutorial.

What a game file can define (all optional except id/name):
- `open(el, api)` — draws the game's tool area on the laptop (Host and Build; `api.mode()` says which).
- `tv.render(box, data, H)` + `tv.css` — draws the TV. `data` is whatever the laptop sent with `api.tv.show(data)`.
  `H` has `esc`, sounds (`ding`, `chime`, `buzzer`, `fanfare`), `confetti()`, `mannyParty()`, `isNew`, `teams()`.
- `showOnTV(api)` — what its On TV button does (default: switch the TV to the game).
- `remote.view(api)` / `remote.run(fn, args, api)` — phone-remote cards of buttons, and what a tap does.
- `sheet: [{ key, title, text, go(api) }]` — run-sheet steps for its round. `tour: { name, steps: [[selector, title, text]] }`.
- `reset(api)` — what **Reset for tonight** does for it. `library: true` + `libraryNoun` — saved sets picked per night.

The toolkit (`api`) every game gets: `teams()`, `addPoints(teamId, points, note)` (Score history + undo), `tv.show / tv.update /
tv.isShowing`, `data.load / data.save` (the game's own storage), `lib.list / get / save / del / rename / played` (saved
sets), `pick()` (tonight's planned set), `buzz()` (phone buzzers: `newQuestion`, `open`, `close`, `order`…), `onBuzz(fn)`,
`gacha(team, answer, cat, value)` (with an answer it's a prize-question pull showing that answer), `toast(msg)`, `esc(text)`,
`mode()`. Server side there's nothing to add: games store their data with `gdata`, saved sets with `glib_*`, and their TV
picture with `gplay` (all in scores.mjs).

## 💰 Super Gamble (Dec 4) — games/super-gamble.js
Multiple choice with a bet, ~10 questions a round. Pick it for a round in Build → Night (with tonight's question set).

**Playing it (Host → Super Gamble)**
1. Click a question number: the question goes on the TV ("Buzz in!") and the phone buzzers open (no countdown).
2. The **first team to buzz** plays it; the buzzers close. (No buzzers? Click the team.) Everyone else sits it out.
3. Type the team's bet (or **25% / Half / All in**). Max bet = their points; teams below the **minimum ceiling**
   (default 500, set in Build) can still bet up to that. A bigger number is capped. **Lock bet** (or Enter).
4. The answers appear on the TV, colour-coded: **A red, B blue, C yellow, D green**. Click the answer the team gives.
5. Right = **+ bet**, wrong = **− bet** (a score can go below 0). The TV lights the right answer, marks a wrong pick with ✗
   and shows the score math. **Undo result** takes the points back if you clicked the wrong one.
6. 🎁 **Prize questions** (marked in Build, only the host sees the 🎁): answered right = a gachapon pull, with the right
   answer shown on the prize screen.
7. **Next question**. Played numbers are crossed out. "Nobody / skip" shows the answer with no points.

**Making questions (Build → Super Gamble)** — saved **question sets** (save, new blank, duplicate, delete, rename). Each
question: text, answers A–D (C and D optional: leave them empty for a 2-answer question), click a coloured letter to mark
the right one, 🎁 Prize switch, move up/down. Edits save to the set automatically.

**Phone remote**: the Super Gamble tab follows along: pick a question, who buzzed, bet buttons (+100 / +500 / +1,000 /
Half / All in / Clear) and Lock, the A–D answer buttons, Next.

**50/50 (later)**: the game already supports taking two wrong answers off the board (`fiftyFifty()` in the file; the TV,
laptop and phone skip hidden answers). There's no button for it until we decide how teams earn one.

Quick Questions (the earlier example game) was removed. If `games/example.js` is still in GitHub, it's no longer loaded;
delete it there if you like.
