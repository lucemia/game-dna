# F-07 demo art: generated golem poses (2026-12-03)

Owner decision 2026-12-03 (BUILD-M22.md): new AI art is allowed for batch 6. Original art only; no real game, studio,
character or brand name in any prompt, file name or record (the brief passed `tools/assets/namecheck.py --require-guard`).

| file | what | made with | reference image (one) |
|---|---|---|---|
| `gen/golem/golem-poses.png` | stone golem, five poses in one row, all facing left: idle, wind-up (fist raised: the cue's tell), drum (both fists pounding: each call note), punch (the strike on an answer beat), stagger (its punch was blocked) | Codex built-in image_gen, a fixed model high, 1 call, `tools/assets/gen.sh` | demo-kit `golem-left.webp` (our own painting) |

- Exact prompt: `prompts/golem-poses.md` (the brief) and `gen/golem/GEN.md` (what Codex sent); `gen/golem/meta.json` proves
  model, effort, the single image_gen call with its reference, and that the PNG came from the generator. `run.log` stays local.
- Cutting: `tools/cut-golem.py` (alpha cleanup + defringe from `tools/assets/postproc.py`; the 5 biggest 2D connected
  parts are the poses; no pixel is repainted; one scale for the sheet). Each pose records its chest-crystal centre (`gem`),
  and the demo anchors every pose on it, so the body does not jump between poses. Output: `sprites/golem-<pose>.webp`,
  `sprites/golem.json`.
- `tools/build-art.py` writes `demo/art.js` (data URIs, so `file://` never taints the canvas). The stagger pose is cut but not
  shipped in the demo: the round 1 critic read it as a kick; a blocked punch recoils in the punch pose instead.
- The hero is the demo-kit L-10 rigged sword hero (guard pose for blocks, jump pose for dodges, hurt for misses); the
  scene is the demo-kit `forge-hall` backdrop. Art direction: warm painted fantasy forge at dusk, readable silhouettes,
  no outlines-on-pastel look; the cue plates are code-drawn dark glass plates with warm (call) and cool (answer) edges.
