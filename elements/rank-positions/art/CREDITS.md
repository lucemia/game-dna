# A-24 demo art: generated poses (round 5, 2026-12-03)

Owner decision 2026-12-03: new AI art is allowed for this round. Original art only; no real game, studio, character or
brand name in any prompt, file name or record (every brief passed `tools/assets/namecheck.py --require-guard`).

| file(s) | what | made with | reference image (only one per call) |
|---|---|---|---|
| `gen/skeleton/skeleton-poses.png` | skeleton archer: idle, attack (release), hit, fallen; facing left | Codex built-in image_gen, a fixed model high, 1 call, `tools/assets/gen.sh` | demo-kit `skeleton-left.webp` (our own) |
| `gen/cultist/cultist-poses.png` | hooded cultist: idle, attack (dagger lunge), hit, fallen; facing left | same | demo-kit `cultist-left.webp` |
| `gen/wolf/wolf-poses.png` | dusk wolf: idle, attack (leap), hit, fallen; facing left | same | demo-kit `wolf-left.webp` |
| `gen/imp/imp-poses.png` | ember imp: idle, attack (fire throw), hit, fallen; facing left | same | demo-kit `imp-left.webp` |
| `gen/archer/archer-poses.png` | archer: idle, attack (full draw), hit, fallen; facing right | same | demo-kit `archer.webp` |

- Exact prompts: `prompts/<key>-poses.md` (the brief) and `gen/<key>/GEN.md` (what Codex sent); `gen/<key>/meta.json`
  proves model, effort, the single image_gen call with its reference, and that the PNG came from the generator.
- Cutting: `tools/cut-poses.py` (alpha cleanup + defringe from `tools/assets/postproc.py`, split by column gaps or 2D
  parts, one scale per sheet so the idle pose matches the kit sprite's body height, anchor = foot centre / box centre for
  the fallen pose). `--drop-loose` (skeleton, imp) leaves out the released arrow and the thrown fireball: the demo flies
  its own projectile. No pixel is repainted. Output: `sprites/<key>-<pose>.webp`, `sprites.jsonl`.
- `tools/build-poses.py` writes `demo/rank-poses.js` (data URIs). The idle pose in the demo stays the demo-kit sprite.
- Facing checked on a preview sheet: every foe pose faces left, every archer pose faces right; a fighter facing the
  other way (walking aside while making way) uses the kit sprite, never a mirrored pose.
- Gothic mood, no gore: the fallen poses lie still, no blood.
