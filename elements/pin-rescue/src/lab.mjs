// Level lab: node src/lab.mjs <levels.json> [id] [order]  -> ASCII of the start (and the end of an order), check() stats
import fs from 'fs'; import { createRequire } from 'module';
const require = createRequire(import.meta.url); const PR = require('../module/pin-rescue.js');
const [file, id, order] = process.argv.slice(2);
const levels = JSON.parse(fs.readFileSync(file, 'utf8')).levels;
const CH = { 0: ' ', 1: 's', 2: '~', 3: '%', 4: 'o', 5: '$' };
function dump(sim) {
  const W = sim.W, H = sim.H, rows = [];
  sim.rebuildOcc();
  for (let y = 0; y < H; y++) { let r = ''; for (let x = 0; x < W; x++) { const i = y * W + x;
    r += sim.B.solid[i] ? '#' : sim.pinCover[i] ? '=' : sim.occ[i] ? (sim.occ[i] === 1 ? 'H' : 'F') : (CH[sim.mat[i]] || '?'); } rows.push(String(y).padStart(3) + ' ' + r); }
  return rows.join('\n');
}
for (const L of levels) {
  if (id && L.id !== id) continue;
  const sim = new PR.Sim(L, {});
  if (id) console.log(dump(sim));
  if (order) { const r = PR.simulate(L, order.split(''), {}); console.log(order, r.result, r.cause, r.ms + 'ms', 'col', r.collected, '/', r.need, 'gold', r.gold, 'lost', r.lost, 'foes', JSON.stringify(r.foes.map(f => f.alive))); 
    const s2 = new PR.Sim(L, {}); const b = []; let k = 0; const ord = order.split(''); while (s2.phase === 'play' && s2.step < 3600) { if (s2.quiet * PR.STEP >= 1040 && k < ord.length) { s2.pull(ord[k++]); } s2.tick(); } console.log(dump(s2)); }
  const t0 = Date.now(); const c = PR.check(L, {}); console.log(L.id, L.name, c.ok ? 'OK' : 'FAIL', JSON.stringify(c.problems), JSON.stringify(c.stats), (Date.now() - t0) + 'ms');
}
