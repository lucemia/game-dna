// Level generator (author tool, not shipped in the module): seeded rooms, crates scrambled backwards from the solved
// state by random pulls, then the module's own BFS solver measures the minimum moves and pushes. Prints candidates as
// JSON lines; the chosen ones are copied by hand into levels/levels.json (with a name), where checks/levels.mjs proves
// them. usage: node elements/block-push-puzzle/src/gen-levels.mjs <seed0> <count> <cols> <rows> <crates>
import { createRequire } from 'module'; import path from 'path'; import { fileURLToPath } from 'url';
const E = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const M = createRequire(import.meta.url)(path.join(E, 'module/block-push-puzzle.js'));
const [s0 = 1, count = 200, W = 7, H = 6, NC = 3] = process.argv.slice(2).map(Number);
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function room(R) {
  // interior W x H, start full of floor, then drop 2-5 wall blocks (1x1 .. 2x2) and trim corners
  const g = []; for (let y = 0; y < H + 2; y++) { g.push([]); for (let x = 0; x < W + 2; x++) g[y].push(x === 0 || y === 0 || x === W + 1 || y === H + 1 ? '#' : ' '); }
  const n = 3 + Math.floor(R() * 5);
  for (let k = 0; k < n; k++) { const w = 1 + Math.floor(R() * 2), h = 1 + Math.floor(R() * 2), x = 1 + Math.floor(R() * (W - w + 1)), y = 1 + Math.floor(R() * (H - h + 1)); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g[y + j][x + i] = '#'; }
  if (R() < 0.5) g[1][1] = '#'; if (R() < 0.5) g[1][W] = '#'; if (R() < 0.4) g[H][1] = '#'; if (R() < 0.4) g[H][W] = '#';
  return g;
}
function floorCells(g) { const out = []; for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) if (g[y][x] !== '#') out.push([x, y]); return out; }
function connected(g) { const f = floorCells(g); if (!f.length) return false; const seen = new Set([f[0].join()]), q = [f[0]]; while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of D4) { const k = (x + dx) + ',' + (y + dy); if (g[y + dy] && g[y + dy][x + dx] === ' ' && !seen.has(k)) { seen.add(k); q.push([x + dx, y + dy]); } } } return seen.size === f.length; }
function reach(g, hero, crates) { const occ = new Set(crates.map(c => c.join())), seen = new Set([hero.join()]), q = [hero]; while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of D4) { const k = (x + dx) + ',' + (y + dy); if (g[y + dy][x + dx] === ' ' && !occ.has(k) && !seen.has(k)) { seen.add(k); q.push([x + dx, y + dy]); } } } return seen; }
const out = [];
for (let seed = s0; seed < s0 + count; seed++) {
  const R = rng(seed * 7919), g = room(R); if (!connected(g)) continue;
  const f = floorCells(g); if (f.length < NC * 3 + 4) continue;
  const pick = () => f[Math.floor(R() * f.length)];
  const targets = []; while (targets.length < NC) { const p = pick(); if (!targets.some(t => t[0] === p[0] && t[1] === p[1])) targets.push(p); }
  let crates = targets.map(t => t.slice()), hero = null;
  for (let tries = 0; tries < 50 && !hero; tries++) { const p = pick(); if (!crates.some(c => c[0] === p[0] && c[1] === p[1])) hero = p; }
  if (!hero) continue;
  // backwards: random pulls, the hero walking to a random reachable pull spot between them
  for (let k = 0; k < 140; k++) {
    const rs = reach(g, hero, crates), opts = [];
    crates.forEach((c, ci) => D4.forEach(([dx, dy]) => { const hx = c[0] + dx, hy = c[1] + dy, bx = hx + dx, by = hy + dy; if (!rs.has(hx + ',' + hy)) return; if (g[by] && g[by][bx] === ' ' && !crates.some(o => o[0] === bx && o[1] === by)) opts.push([ci, dx, dy]); }));
    if (!opts.length) break;
    const [ci, dx, dy] = opts[Math.floor(R() * opts.length)], c = crates[ci];
    crates[ci] = [c[0] + dx, c[1] + dy]; hero = [c[0] + 2 * dx, c[1] + 2 * dy];
    // wander
    const rs2 = [...reach(g, hero, crates)]; if (R() < 0.5) hero = rs2[Math.floor(R() * rs2.length)].split(',').map(Number);
  }
  if (crates.some(c => targets.some(t => t[0] === c[0] && t[1] === c[1]))) continue;
  const rows = g.map((r, y) => r.map((ch, x) => { const t = targets.some(q => q[0] === x && q[1] === y), c = crates.some(q => q[0] === x && q[1] === y), h = hero[0] === x && hero[1] === y; return c ? (t ? '*' : '$') : h ? (t ? '+' : '@') : t ? '.' : ch; }).join(''));
  const r = M.solve({ id: 's' + seed, map: rows }, null, { maxNodes: 900000 });
  if (!r.solvable) continue;
  out.push({ seed, moves: r.moves, pushes: r.pushes, map: rows });
}
out.sort((a, b) => b.pushes - a.pushes || b.moves - a.moves);
out.slice(0, 12).forEach(o => console.log(JSON.stringify(o)));
