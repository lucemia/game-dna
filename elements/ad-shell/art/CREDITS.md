# P-00 demo art: generated (2026-12-03)

Owner decision 2026-12-03 (BUILD-M23.md): image generation allowed through `tools/assets/gen.sh` only. Original art; no real
game, studio, character or brand name in any prompt, file name or record (both briefs passed
`tools/assets/namecheck.py --require-guard`). The brands of the demo (Bramblecrumb Bakery, Kettlebloom Tea Room) are invented
and drawn in code as monogram badges; no logo was generated.

| file | what | made with |
|---|---|---|
| `gen/backdrop/bakery-backdrop.png` | sunlit bakery counter, portrait, calm centre for the stack | Codex built-in image_gen, a fixed model high, 1 call, no reference |
| `gen/cake/cake-parts.png` | cake stand, four cake layers, cherry topper, cake splat, one row | Codex built-in image_gen, a fixed model high, 1 call, no reference |

Exact prompts: `prompts/*.md` and `gen/*/GEN.md`; `gen/*/meta.json` proves model, effort and that the PNG came from the
generator (`run.log` stays local). `tools/cut-art.py` cuts the sheet by 2D connected components (no pixel repainted, one
scale for all), cover-crops the backdrop to 720 x 1280 and writes `demo/art.js` (WebP data URIs, so `file://` never taints).
