# J-10 torch-meter demo: generated art (round 5, 2026-12-03)

Owner decision 2026-12-03: new AI art allowed for this round. Original art only; prompts pass
`tools/assets/namecheck.py --require-guard`. Generated with `tools/assets/gen.sh` (Codex built-in image_gen,
a fixed model; model and generation verified from the session, see each `meta.json`).

| file in the demo | source run | prompt | reference image |
|---|---|---|---|
| `demo/art/flyer-attack.webp`, `demo/art/flyer-hurt.webp` (the winged lurker's attack and hurt poses, facing left) | `art/gen/flyer-poses/` (`flyer-poses.png`, sha256 in meta.json) | `art/prompts/flyer-poses.md` (exact text sent: `art/gen/flyer-poses/GEN.md`) | our demo-kit winged lurker, left-facing painting (`demo-kit/assets/sprites/harpy-left.webp`) |
| `demo/art/spark-attack.webp`, `demo/art/spark-hurt.webp` (the ghost-light lurker's attack and hurt poses, facing left) | `art/gen/spark-poses/` (`spark-poses.png`) | `art/prompts/spark-poses.md` (`art/gen/spark-poses/GEN.md`) | our demo-kit ghost light (`demo-kit/assets/sprites/wisp.webp`) |

Post-processing: each sheet (idle, attack, hurt in one row) was split at its two widest empty column runs, trimmed;
`postproc.py alpha --defringe 3`, `resize --h` (320 / 130 / 180 px), `export --quality 88`. The idle pose is used only
to measure `rel` (pose height / idle height) and `cy` (where the idle body's middle sits in the pose), written into
`demo/art/build-art.py`, which builds `demo/art.js` (data URIs, so file:// pages never taint the canvas).
Both sheets face left as asked (checked on the sheet); the right-facing flight uses the kit's idle painting.
Source PNGs, refs and run logs stay local (not committed).
