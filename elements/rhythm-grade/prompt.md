# Add "barely" feedback and a results card to my rhythm actions

**Required:** `{{action}}` = the player action my game already judges with the beat judge (e.g. "the hero's sword swing"); `{{part}}` = what splits a run into sections (e.g. "each wave").
Defaults: `{{barely}}` = 0.7 · `{{superb}}` = 0.85 · `{{ok}}` = 0.6 · `{{challenge}}` = false · `{{hint}}` = "Z: CONTINUE"

---

You are given two finished modules with their READMEs: `beat-judge.js` (`GameDNA_BeatJudge`, the judge) and `rhythm-grade.js` (`GameDNA_RhythmGrade`). **Include both verbatim**, beat-judge first; never rewrite them. If my game does not use the beat judge yet, first add it exactly as its README says. Only ADD code; never remove or rename my functions.

Rhythm-grade adds BARELY (the outer Good window) to each rating, a sound on its beat, a word popping above the player, and a results card: three grades, one comment from the worst section.

**First, read my game** and note: the fixed step and every loop calling it (`?t=&freeze=1`, autoplay); the player's on-screen head position; HUD rects and character rects; where `{{part}}` starts; where a run ends (win AND lose); new game / restart; the last call of the HUD draw.

## Integration points

1. **Create once**, after the beat judge: `const grade = GameDNA_RhythmGrade.create({ judge: beat, rules: { barely: {{barely}}, grades: [{ id: 'superb', label: 'SUPERB', min: {{superb}} }, { id: 'ok', label: 'OK', min: {{ok}} }, { id: 'retry', label: 'TRY AGAIN', min: 0 }] }, params: { challenge: {{challenge}}, title: '<MY GAME> RESULTS', hint: '{{hint}}' }, view: () => ({ x: 0, y: 0, w: <canvas width>, h: <canvas height> }), anchor: () => ({ x: <player centre x>, y: <player top y> - 2 }), uiRects: () => [ /* HUD rects, the beat lane */ ], units: () => [ /* every character's screen rect */ ] });` All in native canvas pixels.
2. **Feed it**: add `onRate: r => grade.rate(r)` and `labels: false` to the beat judge's `create` options (the pops now say the rating).
3. **Fixed step, every scene**: `grade.update(stepMs)` next to `beat.update(stepMs)`.
4. **Sections**: where `{{part}}` starts, `grade.section('<name> ' + n)`.
5. **End**: at every place a run ends (win and lose): `if (!grade.cardOpen()) grade.finish();`. A run with no rated action opens nothing. The end screen's existing continue key or tap: `grade.close()` in the same handler, then continue exactly as before (one press; never add a press for the card).
6. **Draw**: `grade.draw(ctx, { bounds: { x: 0, y: 0, w, h } })` as the LAST call of the HUD pass in play and end scenes.
7. **Restart**: `grade.reset()` next to `beat.reset()` when a new run starts.

## Keep every caller working

`?auto=1` and `?t=` must end exactly as before: autopilot actions never reach `rate`. Never create an AudioContext yourself.

## Self-check without a browser

- Both modules byte-identical, beat-judge loaded first; each `create` once.
- `rate` appears only in the beat judge's `onRate`; `update` in every scene; `finish` at every run end; `draw` last.
- Walk one rating: GOOD with delta +80 ms, Good window 100 ms: 80 >= {{barely}} x 100 -> BARELY; +40 -> GOOD.
- Anchor, uiRects and units are drawn positions (camera applied).

## Acceptance checks (run them)

1. On the beat `{{action}}` pops PERFECT above the player; slightly off GOOD; at the edge BARELY (wobbling, sweat drop); far off MISS. Pops never cover the HUD or a character.
2. At the end the card counts up and lands a grade; its comment names the worst `{{part}}`.
3. `?auto=1` ends exactly as before with no console errors; `?t=<ms>&freeze=1` is deterministic.
