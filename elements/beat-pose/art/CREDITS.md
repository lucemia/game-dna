# E-21 demo art: the festival band (generated, 2026-12-03)

Owner decision 2026-12-03 (BUILD-M22.md): image generation is allowed for this batch, through `tools/assets/gen.sh` only.
Original art only; no real game, studio, character or brand name in any prompt, file name or record (every brief passed
`tools/assets/namecheck.py --require-guard`). Art direction: hand-painted fantasy townsfolk in warm lantern light, thin
warm-brown line art and soft gradients like the demo-kit cast; no thick black outlines, no flat pastel fields.

| file | what | made with | reference image |
|---|---|---|---|
| `gen/drummer/drummer-poses.png` | festival drummer: rest, ready (mallets raised), hit (strike, knees dipped), stumble; facing right | Codex built-in image_gen, a fixed model high, 1 call | `refs/style-ref-keeper.png` (our demo-kit keeper, style only) |
| `gen/dancer/dancer-poses.png` | tambourine dancer, same four poses (second run: the first came back with a semi-transparent cloud background) | same, 1 call | same |
| `gen/lutenist/lutenist-poses.png` | lute player, same four poses (second run after strict critic r1/r2: a clearer strum tell, the same hat in every pose) | same, 1 call | same |

- Exact prompts: `prompts/<key>-poses.md` (the brief) and `gen/<key>/GEN.md` (what Codex sent); `gen/<key>/meta.json` proves
  model, effort, the single image_gen call with its reference, and that the PNG came from the generator.
- Cutting: `tools/cut-poses.py` (alpha cleanup + defringe from `tools/assets/postproc.py`, 2D connected parts, one scale per
  sheet so the rest pose is 300 px tall, anchor = torso centre so a frame change never shifts the body, baseline = lowest
  opaque row). No pixel is repainted. `tools/build-art.py` writes `demo/art.js` (data URIs).
- The crowd (keeper, herbalist, slime, wisp), the campfire and the night market are demo-kit art.
