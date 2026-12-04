// Writes levels/levels.json (the shipped tower floors). Cells: the grid is 64 x 100, 4 world px each; the tower's outer
// walls stand at x 6-7 and 56-57 (the pins' ring handles poke out over the sea), the roof at y 2-3, the floor at y 96-97.
// hero / foes: {x: centre column, y: the row their feet stand in}. Pins are two cells thick; `out` is the side the handle is on.
import fs from 'fs';
const shell = () => [[6, 2, 2, 96], [56, 2, 2, 96], [6, 2, 52, 2], [6, 96, 52, 2]];
const levels = [];
const add = L => levels.push(Object.assign({ w: 64, h: 100 }, L));
const pile = (mat, x, y, w, h, lean) => { const r = []; for (let k = 0; k < h; k += 2) { const ww = Math.max(2, w - k * (lean === 'both' ? 2 : 1)); r.push({ mat, rect: [lean === 'left' ? x + w - ww : lean === 'both' ? x + k : x, y - k - 2, ww, 2] }); } return r; };

add({ id: '1', name: 'First Light', tutorial: true, need: 0.5,
  hint: 'Pull the pin under the sunstones. Leave the lava where it is!',
  walls: shell().concat([[30, 4, 4, 42]]),
  pins: [{ id: 'a', x: 8, y: 44, len: 22, axis: 'h', out: 'left' }, { id: 'b', x: 34, y: 44, len: 22, axis: 'h', out: 'right' }],
  fill: [{ mat: 'gold', rect: [9, 30, 20, 14] }, { mat: 'lava', rect: [34, 26, 22, 18] }],
  hero: { x: 20, y: 95 }, foes: [], solution: ['a'], bait: ['b', 'a'] });

add({ id: '2', name: 'Cool It Down', need: 0.5,
  hint: 'Water turns lava to stone. Cool the lava before anything else falls.',
  walls: shell().concat([[30, 4, 4, 30], [8, 70, 24, 2]]),
  pins: [{ id: 'a', x: 8, y: 34, len: 22, axis: 'h', out: 'left' }, { id: 'b', x: 32, y: 70, len: 24, axis: 'h', out: 'right' }, { id: 'c', x: 34, y: 34, len: 22, axis: 'h', out: 'right' }],
  fill: [{ mat: 'water', rect: [8, 20, 22, 14] }, { mat: 'gold', rect: [35, 20, 20, 14] }, { mat: 'lava', rect: [8, 66, 48, 4] }],
  hero: { x: 20, y: 95 }, foes: [], solution: ['a', 'c', 'b'], bait: ['c', 'a', 'b'] });

add({ id: '3', name: 'Bramble Guest', need: 0.4,
  hint: 'The imp wants your sunstones. Deal with it before you open the gate.',
  walls: shell().concat([[8, 4, 18, 36], [26, 4, 2, 78], [28, 4, 18, 36], [40, 94, 2, 2]]),
  pins: [{ id: 'a', x: 26, y: 82, len: 14, axis: 'v', out: 'up' }, { id: 'b', x: 46, y: 30, len: 10, axis: 'h', out: 'right' }],
  fill: [{ mat: 'lava', rect: [49, 26, 5, 4] }].concat(pile('gold', 28, 96, 10, 10, 'right')),
  hero: { x: 15, y: 95 }, foes: [{ x: 50, y: 95, dir: 'left' }], solution: ['b', 'a'], bait: ['a', 'b'] });

add({ id: '4', name: 'Steam Stack', need: 0.45,
  hint: 'Top to bottom is not always right. What should touch the lava first?',
  walls: shell().concat([[8, 70, 24, 2]]),
  pins: [{ id: 'a', x: 8, y: 24, len: 48, axis: 'h', out: 'right' }, { id: 'b', x: 8, y: 46, len: 48, axis: 'h', out: 'left' }, { id: 'c', x: 32, y: 70, len: 24, axis: 'h', out: 'right' }],
  fill: [{ mat: 'gold', rect: [14, 14, 36, 10] }, { mat: 'water', rect: [8, 39, 48, 7] }, { mat: 'lava', rect: [8, 64, 48, 6] }],
  hero: { x: 20, y: 95 }, foes: [], solution: ['b', 'c', 'a'], bait: ['a', 'b', 'c'] });

add({ id: '5', name: 'Sandbag', need: 0.4,
  hint: 'Sand can bury an imp. Keep the lava pin for last - or never.',
  walls: shell().concat([[26, 4, 2, 78], [28, 4, 16, 36], [8, 4, 18, 14]]),
  pins: [{ id: 'a', x: 44, y: 30, len: 12, axis: 'h', out: 'right' }, { id: 'b', x: 26, y: 82, len: 14, axis: 'v', out: 'up' }, { id: 'c', x: 8, y: 30, len: 18, axis: 'h', out: 'left' }],
  fill: [{ mat: 'sand', rect: [44, 8, 12, 22] }, { mat: 'lava', rect: [8, 20, 18, 10] }].concat(pile('gold', 28, 96, 14, 12, 'right')),
  hero: { x: 15, y: 95 }, foes: [{ x: 50, y: 95, dir: 'left' }], solution: ['a', 'b'], bait: ['b', 'a'] });

add({ id: '6', name: 'Two Guests', need: 0.4,
  hint: 'One pour of sand can stop two imps. The lava only ruins the sunstones.',
  walls: shell().concat([[8, 4, 18, 36], [26, 4, 2, 78], [28, 4, 4, 30], [44, 4, 2, 30], [32, 4, 12, 6]]),
  pins: [{ id: 'a', x: 28, y: 34, len: 16, axis: 'h', out: 'left' }, { id: 'b', x: 46, y: 34, len: 10, axis: 'h', out: 'right' }, { id: 'c', x: 26, y: 82, len: 14, axis: 'v', out: 'up' }],
  fill: [{ mat: 'lava', rect: [32, 24, 12, 10] }, { mat: 'sand', rect: [46, 12, 10, 22] }].concat(pile('gold', 28, 96, 8, 8, 'right')),
  hero: { x: 15, y: 95 }, foes: [{ x: 51, y: 95, dir: 'left' }, { x: 43, y: 95, dir: 'left' }], solution: ['b', 'c'], bait: ['a', 'b', 'c'] });

add({ id: '7', name: 'Hot Floor', need: 0.4,
  hint: 'She has to drop down sometime. Make the landing safe first.',
  walls: shell().concat([[26, 4, 2, 48], [8, 4, 18, 4]]),
  pins: [{ id: 'a', x: 28, y: 30, len: 28, axis: 'h', out: 'right' }, { id: 'b', x: 8, y: 50, len: 18, axis: 'h', out: 'left' }, { id: 'c', x: 8, y: 18, len: 18, axis: 'h', out: 'left' }],
  fill: [{ mat: 'water', rect: [28, 18, 28, 12] }, { mat: 'lava', rect: [8, 90, 18, 6] }, { mat: 'lava', rect: [8, 8, 18, 10] }].concat(pile('gold', 42, 96, 14, 8, 'left')),
  hero: { x: 16, y: 49 }, foes: [], solution: ['a', 'b'], bait: ['b', 'a'] });

add({ id: '8', name: 'Sunstone Rain', need: 0.4,
  hint: 'Everything here falls toward the imp. Use that.',
  walls: shell().concat([[26, 40, 2, 42], [8, 36, 18, 4], [20, 4, 2, 24], [42, 4, 2, 24], [42, 94, 2, 2]]),
  pins: [{ id: 'a', x: 8, y: 28, len: 12, axis: 'h', out: 'left' }, { id: 'b', x: 44, y: 28, len: 12, axis: 'h', out: 'right' }, { id: 'c', x: 26, y: 82, len: 14, axis: 'v', out: 'up' }, { id: 'd', x: 22, y: 28, len: 20, axis: 'h', out: 'left' }],
  fill: [{ mat: 'lava', rect: [8, 18, 12, 10] }, { mat: 'lava', rect: [46, 22, 8, 6] }, { mat: 'gold', rect: [23, 14, 19, 14] }],
  hero: { x: 15, y: 95 }, foes: [{ x: 50, y: 95, dir: 'left' }], solution: ['b', 'c', 'd'], bait: ['d', 'c', 'b'] });

// wall decorations as data: placed once here (deterministic) where a 10 x 10 cell patch is empty wall at the start (no
// wall, pin, material or character there), at least 15 cells apart; kinds rotate per floor. Drawn behind everything.
const KINDS = ['lamp', 'porthole', 'shelf', 'rope', 'arch', 'chart', 'net', 'ring'];
levels.forEach((L, li) => {
  if (L.decor) return;
  const W = 64, H = 100, bad = new Uint8Array(W * H), mark = (x, y, w, h) => { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (xx >= 0 && yy >= 0 && xx < W && yy < H) bad[yy * W + xx] = 1; };
  L.walls.forEach(r => mark(...r)); L.fill.forEach(f => mark(f.rect[0], f.rect[1] - 2, f.rect[2], f.rect[3] + 2));
  L.pins.forEach(p => p.axis === 'h' ? mark(p.x - 4, p.y - 3, p.len + 8, 8) : mark(p.x - 3, p.y - 4, 8, p.len + 8));
  [L.hero].concat(L.foes || []).forEach(a => mark(a.x - 8, a.y - 16, 17, 18));
  const out = []; let k = li % KINDS.length;
  for (let y = 8; y < 90 && out.length < 4; y += 3) for (let x = 12; x < 52 && out.length < 4; x += 3) {
    let ok = true; for (let yy = y - 5; yy <= y + 5 && ok; yy++) for (let xx = x - 5; xx <= x + 5; xx++) if (xx < 0 || yy < 0 || bad[yy * W + xx]) { ok = false; break; }
    if (!ok || out.some(d => Math.max(Math.abs(d.x - x), Math.abs(d.y - y)) < 15)) continue;
    const kind = KINDS[k++ % KINDS.length]; out.push({ kind, x, y, s: kind === 'arch' ? 1.25 : 1 });
  }
  L.decor = out;
});

fs.writeFileSync(new URL('../levels/levels.json', import.meta.url), JSON.stringify({ format: 'gamedna-pin-rescue/1', grid: { w: 64, h: 100, cell: 4 }, levels }, null, 1));
console.log(levels.length, 'levels');
