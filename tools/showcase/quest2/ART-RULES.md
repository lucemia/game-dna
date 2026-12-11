# The Lantern Road: art rules for the home page stage

One world for all 12 stops. Every new image is generated against these rules and checked against them before it goes in.
The sentences under "World" and "Style lock" go into every image prompt word for word (see `art-gen/*/PROMPT.md`).

## World (what things are made of)

- **Walls:** slate-blue ashlar stone blocks, drawn as clean flat pixel clusters. No speckle noise.
- **Roofs:** steep, dark slate tiles. Domes only in copper green.
- **Wood:** exposed timber frames, doors, fences, carts: one muted umber.
- **Metal:** dark wrought iron. Brass only for instruments (telescope, bell).
- **Lamps:** one family everywhere: a small square wrought-iron lantern with four glass panes and a pointed cap, hanging
  from a hook or chain, or standing on a stone pillar. No paper lanterns, no street lamps of another design.
- **Plants:** ivy and moss in deep teal green; bare or pine trees.
- **Not in this world:** banners with emblems, lettering of any kind, people, animals, anything modern.
- Every object stands on its own flat strip of paving slabs, so it sits on the cobbled road without a seam.

## Style lock (how it is drawn)

- 16-bit era pixel art, one art pixel = one 4x4 block of the generated image; hard edges, no anti-aliasing, no blur,
  dark 1-pixel outlines, limited palette.
- Strict side-on view, base flat along the bottom of the picture.
- **Drawn unlit:** flat, even, mid-tone local colours; lantern glass dark; no cast light, no glow, no ground shadow,
  transparent background. All light on the page comes from the light module at run time, so one sprite works at night
  and at sunrise.
- Pass two existing sprites (`chapel.png`, `atelier.png`) as style references on every call.

## Sizes (art pixels; the view is about 576 x 360 on a laptop)

| kind | size | how |
|---|---|---|
| stop landmark | 340-390 wide, 240-262 tall | fills a 3:2 canvas, sampled at 4 px |
| roadside set piece between stops (well, wagon) | about 190 x 130 | fills a 3:2 canvas, sampled at 8 px (`HALF` in `art.py`) |
| small props | 60-100 | eight on one sheet, sampled at 4 px |
| traveller | 43 x 50 | six poses on one sheet |

## Each stop needs

1. One landmark that says what the family is (a rose window for light, an easel for generated art, a telescope for 3D).
2. Its own mood: sky time, ambient level and tint, lamp strength, weather, far-layer colours, fog (the `mood` block of
   `stops/<family>.json`; the stage blends neighbouring moods by camera position).
   Neighbouring stops must differ at a glance.
3. One thing the catalog does live at that stop (the chapel braziers light when the traveller arrives; the globe by the
   observatory is drawn by the sprite-stacking module).
4. Between two stops: one lit roadside set piece, so the walk has a focal point.

## Lessons from the full road (12 stops, 2026-12-11)

- The two style references carry their parts into new images: the small bell cupola of the workshop is now on five
  buildings and its twin chimney pots on six. When a building should not have them, say so in the brief ("no bell
  cupola, no chimney pots").
- A landmark asked for as "a stall" or "a booth" comes back as a building with the stall in front. That is fine for the
  stage, but say "free-standing, no building behind it" if only the stall is wanted.
- Signboards, books and notice sheets come back blank when the brief says blank twice (in the description and in the
  check line).
- Roadside pieces: ask for the lantern on its own post or bracket at one end; its point then needs no guessing.

## Checks before an image is used

- `art.py` prints the pixel grid it found; a grid far from 4.00 means the image is not on the grid: regenerate.
- `art-check.png` (written by `art.py`): lantern and caption points marked in magenta must sit on the lanterns.
- Corners transparent; no lettering; lantern design matches; base strip present.
- Side by side with the chapel and the workshop at 2x: same block size, same stone, same wood colour.

## Known exceptions

- `chapel.png` was generated before these rules; its stone is a little noisier than the later sprites. It stays because
  the stop was approved as it is; redraw it only together with a second look at that stop.
