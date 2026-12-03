# Add a new cue type and an 8-bar part to The Night Forge starter

`index.html` is a complete one-button rhythm game; build on it. `index.README.md` documents its extension points (read
"Extension points"); `rhythm-stage.README.md` documents the module inside `index.html`, the chart format and the cue type
format ("Charts and cue types are data").

Add one new cue type and one new part to this game, through its documented extension points only (do not edit the
modules or the game script above the ADDONS SLOT):
1. A new cue type with a name of your own: a rhythm figure the shipped cues (tap, double, triplet, heavy) do not have,
   with its own colour on the rail and a sound (a built-in voice or your own). The master calls it and the player answers
   it like the others.
2. A fifth part (8 bars = 4 phrases) with a name and a results tip of your own that uses the new cue in every phrase.
   It must pass the game's chart checker: `GAME.check().ok` is true (every tell at least one beat ahead, at least 150 ms
   between two player actions, no call inside an answer).
Keep `?auto=1` (the computer still plays the whole song, your part too, perfectly, and reaches the results card),
`?t=&freeze=1`, every key, tap and hold working.

Every new name is original (no real game, character, song, place or brand names).

## Rules

1. **Extension points only:** register both in the ADDONS SLOT `<script>` of `index.html` with the calls the README describes. Never edit the module script blocks or the game script; outside the ADDONS SLOT the file is unchanged.
2. **Data, not hacks:** the cue type and the part are plain data in the formats the READMEs describe. No `Math.random`, clock or DOM in a custom sound function (it may use only the values it receives).
3. **Keep everything working:** `?auto=1`, `?t=<ms>&freeze=1`, `?section=`, every key, tap and hold.

## Checks

- `?auto=1` still plays all five parts with every answer PERFECT and reaches the results card (the top grade) with no console errors.
- `?section=<your part id>&t=6000&freeze=1` shows your cue on the rail (its own colour) and the master calling it.
- `GAME.check()` gives `ok: true` with your part in the chart.

## Self-check without a browser

- `node --check` your ADDONS SLOT script (copy it to a temp .js). Diff `index.html` against the original: only the ADDONS SLOT changed.
- Walk one phrase of your part by hand: the beats of her call, the beats of your answer one bar later, the gap between your two closest presses in ms (104 bpm: one beat = 577 ms).
- Say how a player can see each feature (which part, which bar).
