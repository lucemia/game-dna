# Add one new terrain and one new house to The Tidebreak Isles starter

`index.html` is a complete hex territory war game; build on it. `index.README.md` documents its extension points (read "Extension points"); `hex-territory-war.README.md` documents the module inside `index.html` and the exact terrain and faction formats ("Terrain and factions are data").

Add one new terrain type and one new house to this game, through its documented extension points only (do not edit
the module or the game script above the ADDONS SLOT):
1. A terrain called "Marsh": low, wet ground (it should take the place of some low, wet hexes the map now shows as grass
   or plains), where defenders are clearly harder to dislodge than on plains (a defender edge between hills and mountains),
   drawn so a player can tell it apart at a glance (its own colour and a glyph of its own, e.g. reeds and pools).
2. A fifth house called "Ember Reach" with its own colour (not close to the four existing ones) and one of the built-in crests.
   It must hold regions from the start and take its turns like the others.
Keep `?auto=1` (the computer still plays the war to the result card), `?t=&freeze=1`, every key, tap, drag and pinch working.

Every new name is original (no real game, character, place or brand names).

## Rules

1. **Extension points only:** register both in the ADDONS SLOT `<script>` of `index.html` with the calls the README describes. Never edit the module script block or the game script; outside the ADDONS SLOT the file is unchanged.
2. **Data, not hacks:** the terrain and the house are plain data in the format the README describes. No `Math.random`, clock or DOM in them (a glyph may vary only by the values the draw call receives).
3. **Keep everything working:** `?auto=1`, `?t=<ms>&freeze=1`, `?seed=`, every key, tap, drag, wheel and pinch.

## Checks

- `?auto=1` still plays the war to the result card with no console errors; the new house is in the faction panel, holds regions at the start and takes turns; the terrain legend lists Marsh with its defender edge.
- `?t=9000&freeze=1` shows marsh hexes you can tell apart from grass and plains, and the fifth house's colour on the map.

## Self-check without a browser

- `node --check` your ADDONS SLOT script (copy it to a temp .js). Diff `index.html` against the original: only the ADDONS SLOT changed.
- Say how a player can see each feature (where on the map, which panel).
