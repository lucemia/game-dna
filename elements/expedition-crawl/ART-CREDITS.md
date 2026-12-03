# Art credits (A-25 expedition-crawl)

Round 5 and round 6 (2026-12-03): the owner allowed new AI art for these rounds (round 6: the remains a fallen foe leaves in its rank, each generated from that foe's own sprite). Every image below was generated with Codex's built-in `image_gen`
through `tools/assets/gen.sh` (model and effort read back from the Codex session; the prompts passed `tools/assets/namecheck.py --require-guard`).
Original art only: no prompt, file name or metadata names a real game, studio, character or brand. Each run folder in `art-gen/<run>/` keeps
`PROMPT.md` (what Codex received, with the exact image prompt), `GEN.md` (what Codex sent to the tool) and `meta.json` (model, effort, sha256
of each output, the reference images it received). The source PNGs and the reference copies stay local (their sha256 is in meta.json).

| run | output | sha256 (first 12) | model / effort | verified | reference image | used as |
|---|---|---|---|---|---|---|
| `art-gen/warden-full` | `warden-full.png` | `1902a6e1996c` | a fixed model / high | True | the L-10 line-up (`elements/cutout-characters/assets/gen/mother/lineup.png`) | full-body design of the new 4th hero (Brannoc the Warden) |
| `art-gen/warden-parts` | `warden-parts.png` | `e311097ecbcb` | a fixed model / high | True | warden-full.png | cut-out parts sheet; `src/warden-sheet.py` (legs scaled 1.22x) + `make-pack.py src/warden-rig.json` -> `art-build/warden/` -> `starter/art/crawl-art.js` |
| `art-gen/skeleton-poses` | `skeleton-poses.png` | `f0ee1256bfc5` | a fixed model / high | True | demo-kit `skeleton-left.webp` | idle / attack / hit sheet; `src/cut-poses.py` -> `art-build/poses/skeleton-attack.webp`, `-hit.webp` -> `crawl-art.js` |
| `art-gen/cultist-poses` | `cultist-poses.png` | `0746b0c83b9d` | a fixed model / high | True | demo-kit `cultist-left.webp` | idle / attack / hit sheet; `src/cut-poses.py` -> `art-build/poses/cultist-attack.webp`, `-hit.webp` -> `crawl-art.js` |
| `art-gen/imp-poses` | `imp-poses.png` | `f12ce18ce93d` | a fixed model / high | True | demo-kit `imp-left.webp` | idle / attack / hit sheet; `src/cut-poses.py` -> `art-build/poses/imp-attack.webp`, `-hit.webp` -> `crawl-art.js` |
| `art-gen/wolf-poses` | `wolf-poses.png` | `023dc73abecf` | a fixed model / high | True | demo-kit `wolf-left.webp` | idle / attack / hit sheet; `src/cut-poses.py` -> `art-build/poses/wolf-attack.webp`, `-hit.webp` -> `crawl-art.js` |
| `art-gen/wisp-poses` | `wisp-poses.png` | `516f5609b63e` | a fixed model / high | True | demo-kit `wisp.webp` | idle / attack / hit sheet; `src/cut-poses.py` -> `art-build/poses/wisp-attack.webp`, `-hit.webp` -> `crawl-art.js` |
| `art-gen/golem-poses` | `golem-poses.png` | `122a0949ac40` | a fixed model / high | True | demo-kit `golem-left.webp` | idle / attack / hit sheet; `src/cut-poses.py` -> `art-build/poses/golem-attack.webp`, `-hit.webp` -> `crawl-art.js` |
| `art-gen/skeleton-fallen` | `skeleton-fallen.png` | `cb205ccb031d` | a fixed model / high | True | demo-kit `skeleton-left.webp` | round 6: idle + fallen remains sheet; `src/cut-remains.py` -> `art-build/poses/skeleton-fallen.webp` -> `crawl-art.js` (a corpse holding its rank) |
| `art-gen/cultist-fallen` | `cultist-fallen.png` | `ea03d849fcea` | a fixed model / high | True | demo-kit `cultist-left.webp` | round 6: idle + fallen remains sheet; `src/cut-remains.py` -> `art-build/poses/cultist-fallen.webp` -> `crawl-art.js` (a corpse holding its rank) |
| `art-gen/imp-fallen` | `imp-fallen.png` | `e4ff4b8e0117` | a fixed model / high | True | demo-kit `imp-left.webp` | round 6: idle + fallen remains sheet; `src/cut-remains.py` -> `art-build/poses/imp-fallen.webp` -> `crawl-art.js` (a corpse holding its rank) |
| `art-gen/wolf-fallen` | `wolf-fallen.png` | `fd3486b51394` | a fixed model / high | True | demo-kit `wolf-left.webp` | round 6: idle + fallen remains sheet; `src/cut-remains.py` -> `art-build/poses/wolf-fallen.webp` -> `crawl-art.js` (a corpse holding its rank) |
| `art-gen/wisp-fallen` | `wisp-fallen.png` | `f3e5c265737a` | a fixed model / high | True | demo-kit `wisp.webp` | round 6: idle + fallen remains sheet; `src/cut-remains.py` -> `art-build/poses/wisp-fallen.webp` -> `crawl-art.js` (a corpse holding its rank) |

Everything else is reused in-repo art: the L-10 cut-out pack (Duelist, Lancer, Hexbinder), demo-kit painted foes, props and the hamlet scene,
painted-impasto props and normal-maps' lamppost. Scenery, effects and UI are drawn in code (gothic skin).
