# Add Call-and-response cues to my game

Add the game element below to MY existing game, which you have not seen. It is a finished module file given with this prompt:

- `call-response.js` (one global, `GameDNA_CallResponse`), API reference `call-response.README.md`

README example names are placeholders.

## Shared premises

1. **Include each module file verbatim; never edit it.** Load it with its own `<script src>` before the game's script, or paste it unchanged into its own `<script>` tag. If a module seems to need a change, adapt my game around it and tell me.
2. **Resolution:** keep my game's native resolution and integer scaling as they are. Call module draw functions on my 2D context inside the same transform as my sprites (one module pixel = one game pixel), and keep my game's own image-smoothing setting (off for pixel art, on for smooth or HD games; never switch it).
3. **Time:** drive every module from one fixed 60 Hz step (1000 / 60 ms). If my loop uses variable delta time, accumulate it and run whole steps (at most 250 ms per frame).
4. **Coordinates:** native screen pixels (world minus camera) unless a section says tiles.
5. **Art and names:** anything new you draw or name is original (no real game, character, place or brand names); English UI text; do not restyle my game.
6. **Hook, don't replace:** add calls or change bodies; never delete or rename a function.
7. **Keep every other caller working.** Find every caller and reader of what you change (turn order, input, moves, menus, HUD): autopilot/AI, test hooks, URL parameters such as `?auto=1`, `?t=` and `?freeze=1`, keyboard shortcuts, end-turn buttons. Update each one. My game's own autoplay must still finish a whole game. Keep existing HUD info (HP bars, max HP) and existing commands.

## Order of work

1. **Read the game first.** Write down (file, function) where these live: loop/update step; draw pass and its order (background, actors, effects, HUD); input; where damage/HP changes are applied; where turns, actions or selections are chosen and played; HUD windows and their rects; camera; battle/scene start and end; and every caller from premise 7.
2. **Check the prerequisites** below against those notes. If one is missing, add the smallest working version and tell me.
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) Call-and-response cues [ui].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **Call-and-response cues:** the game's fixed update step in every scene where cues run (also ?t= fast-forward and ?auto=1); the moment an attack (or any call) starts: cr.cue(pattern); onResolve(slot): the game's own result per answer beat (hit, block, dodge) with the game's own numbers; the answer key's input event (keydown / pointerdown); caller and answerer screen points above their heads; HUD rects.

## Element 1: Call-and-response cues (`call-response.js`, `GameDNA_CallResponse`)

Call-and-response rhythm cues: a caller shows a rhythm on the beat (a tell icon at least one beat early, a lamp and a sound per note) and the player repeats it a few beats later (answer gap: data); each answer socket fills Perfect / Good / Miss. Patterns are plain data. The game resolves every answer beat with its own hit, block or dodge rule.

**Parameters chosen:** `patterns` = single,double,triple,offbeat, `bpm` = 120, `gap` = data, `good` = 100, `align` = beat, `style` = auto, `labels` = on.

**Where it goes** (by role; find these places in my game):

1. *Once, after the canvas exists (a variable declared before the first step):* `cr = GameDNA_CallResponse.create({beat: <the Beat judge instance if any>, view: {w: VIEW_W, h: VIEW_H}, params: {bpm: 120, gap: 'data', good: 100, align: 'beat', style: 'auto', labels: 'on', autoplay: <the ?auto=1 flag>}, caller: () => <the calling character: {x, y} canvas px above its head, camera applied>, answerer: () => <the player character, same>, uiRects: () => [<HUD rects>], avoid: () => [<character boxes, canvas px>], onResolve: slot => <slot.rating === 'miss' ? the attack's existing hit (its number split over the answers) : the game's existing block / guard / dodge>})`.
2. *Where the calling character's attack starts:* `cr.cue(<next id of single,double,triple,offbeat>, {who: <id>})`; that attack now resolves per answer in `onResolve` (keep its code for the other paths). Real-time game: start a cue only when an enemy's existing attack starts (wind-up or contact), at most one cue per caller; only that caller pauses its own attack while its cue runs. The player, the autopilot and other enemies keep moving and attacking during a cue (never make the autopilot wait for `cr.pending()`); `?auto=1` should take no more than about 1.5x as long as before.
3. *The fixed step (also reached by ?t= fast-forward and ?auto=1):* `cr.update(STEP_MS);` in every scene. Turn-based: keep the caller's turn open while `cr.pending()`, then continue as before.
4. *Answer key / tap handler:* `const r = cr.press(event);` (`cr.press(event, 'alt')` for a second action); `null` = nothing due: the key keeps its old action.
5. *Draw, after the world, with the HUD transform:* `cr.draw(ctx)`
6. *New game / restart / end screens:* `cr.clear()`.

**Common mistakes** (symptom -> fix):

- Plates far from the characters -> `caller` / `answerer` in world px; they need canvas px (camera applied).
- A cue never ends in a turn-based game -> `cr.update` is not reached in that phase; call it in every scene.
- Damage numbers changed -> `onResolve` must call the attack's existing hit with its existing number (split over the answers).
- The answer key stops working outside cues -> use the old action when `cr.press()` returns null.
- `?auto=1` stalls -> pass `params.autoplay: true` when the game autoplays (the module answers itself).
- `?auto=1` takes several times longer (real-time game) -> the autopilot or every enemy waits for `cr.pending()`; keep them running, pause only the caller.

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [Call-and-response cues] An enemy attack shows a tell icon, lamps on the beat, then answer sockets with sweeping rings over the player; pressing on each beat fills them and the game's block happens; no press: MISS and the game's own hit.
- [Call-and-response cues] Keys work as before outside a cue; `?auto=1` still ends; `?t=<ms>&freeze=1` is deterministic.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `call-response.js` sha256 `ec999934d672a429...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [Call-and-response cues] `cr.update` is in the ONE fixed step and `cr` exists before the first step; `onResolve` runs once per answer.
- [Call-and-response cues] Walk one cue at 120 bpm: tell 0 ms, calls 500 / 1000 / 1500, answers 2500 / 3000 / 3500; a press at 2530 is perfect.
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
