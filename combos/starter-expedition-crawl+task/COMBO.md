# Add one class and one enemy to The Sunken Abbey starter

`index.html` is a complete gothic expedition crawl; build on it. `index.README.md` documents its extension points (read "Extension points", item 9 "Content", and "Adding a class and an enemy"); `expedition-crawl.README.md` documents the module inside `index.html` and the exact class, skill, enemy and pack formats ("Content is data"). Every rank rule is `rank-positions.js` (A-24): a skill's `from` ranks say where its user must stand, its `hits` ranks whom it can reach. Add, **through the extension points only**:

1. **A new class** with an original name and id (not one already in the game or in the README examples) and **four new skills** (original names and ids) with rank limits: between them the four skills must be usable from every rank 1-4 (`from`), and at least two must differ in `from`. Give it `art` (one of `sword spear mage warden`), `hp`, `spd`, `dodge`, `prot`. Put it in the party in place of one shipped hero (`GAME.addClass(id, def, {replace: '<shipped class id>', name: '<hero name>'})`).
2. **A new enemy** with an original name and id: `art` one of `skeleton cultist imp wolf wisp` with your own `tint` (a CSS colour, e.g. `'rgba(40,90,160,0.9)'`), its own `hp`, `spd`, `dodge`, `prot`, `gold` and skills (existing enemy skills or new ones with `w` weights). Make the party meet it: add it to at least one tier-1 pack (`GAME.addPack(1, [...])`) and to the boss fight (`GAME.setPacks('boss', [['colossus', '<your enemy>', 'wisp']])`).

Every new name is original (no real game, character, place or brand names).

## Rules

1. **Extension points only:** register everything in the ADDONS SLOT `<script>` of `index.html` with `GAME.addSkill`, `GAME.addClass`, `GAME.addEnemy`, `GAME.addPack`, `GAME.setPacks`. Never edit `GameDNA_ExpeditionCrawl` (the module script block), `rank-positions.js`, `art/` or the game script; outside the ADDONS SLOT the file is unchanged.
2. **Data, not hacks:** plain objects in the README's formats. No `Math.random`, clock or DOM in them; never write rank rules yourself (A-24 decides).
3. **Fair:** the expedition must stay winnable and must end: `?auto=1` (seed 13) still plays to the results scene (a win or a loss), and `checkContent` stays `ok`.
4. **Keep everything working:** `?auto=1`, `?t=<ms>&freeze=1`, `?seed=`, P (autoplay), Z, X, Esc, T, 1-4, M, F, arrows / WASD, taps and the touch walk arrows.

## Checks

- `?auto=1` plays an expedition to the results with no console errors; your hero walks with the party, takes turns and uses your skills (greyed out when its rank does not allow them); your enemy appears in a fight with its tint, acts and can be killed.
- `GameDNA_ExpeditionCrawl.checkContent(GAME.content)` in the console returns `ok: true` (every class has a skill usable from every rank).

## Self-check without a browser

- `node --check` your ADDONS SLOT script (copy it to a temp .js). Diff `index.html` against the original: only the ADDONS SLOT changed.
- For each of your four skills say from which ranks it can be used and which ranks it hits; say which skill your hero can use from rank 1 and from rank 4.
- Say where the party meets your enemy (which pack, the boss fight).
