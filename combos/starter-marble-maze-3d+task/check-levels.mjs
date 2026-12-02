// N-07 marble-maze-3d level checker: plain Node, no browser, no dependencies (a CI job or a level jam can run it).
//
//   node elements/marble-maze-3d/checks/levels.mjs                 the shipped levels + mutants -> checks/levels.json
//   node elements/marble-maze-3d/checks/levels.mjs my-level.json   one level object, a list, or {levels: [...]}
//   node elements/marble-maze-3d/checks/levels.mjs game.html       every level of a game built on the starter: its scripts run
//                                                                  with a stub DOM (the game never boots), then GAME.levels
//
// For every level: the static rules (one start, one goal, known map characters, platforms on one row or column over open sky,
// not too fast), the autoplay route (grid search over floor and platforms: every gem, then the goal), then the route is RUN on
// the real physics (the same fixed-step code the game uses) and must reach the goal with every gem, never inside a wall, the
// marble never off its support (gap <= 1 mm), and two runs bit-identical. Exit 0 = every level passes. In the default mode the
// mutants must each FAIL (and the script fails if one passes).
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), EL = path.dirname(HERE);
const MODULE_FILE = path.join(EL, 'module/marble-maze-3d.js');

function loadModule(src) { const ctx = { console }; vm.createContext(ctx); vm.runInContext(src, ctx); return ctx.GameDNA_MarbleMaze3D; }
function stub() {
  const f = function () { return P; };
  const P = new Proxy(f, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : P, apply: () => P, construct: () => P, set: () => true });
  return P;
}
// a game built on the starter: run its inline scripts with a stub browser (no WebGL: the module falls back), read GAME.levels
function loadGame(file) {
  const html = fs.readFileSync(file, 'utf8'), scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const S = stub(), doc = { readyState: 'loading', addEventListener() {}, getElementById: () => S, querySelectorAll: () => [], createElement: () => S, documentElement: S };
  const ctx = { console: { log() {}, warn() {}, error() {}, info() {} }, document: doc, location: { search: '' }, URLSearchParams, addEventListener() {}, matchMedia: () => ({ matches: false }),
    performance: { now: () => 0 }, requestAnimationFrame() {}, setTimeout() {}, navigator: {}, devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720 };
  ctx.window = ctx; vm.createContext(ctx);
  scripts.forEach((s, i) => { if (/GAME\.boot\(\)/.test(s) && s.length < 40) return; try { vm.runInContext(s, ctx, { filename: 'script' + i }); } catch (e) { throw new Error('script ' + i + ': ' + e.message); } });
  if (!ctx.GAME || !ctx.GameDNA_MarbleMaze3D) throw new Error('no GAME / GameDNA_MarbleMaze3D in ' + file);
  return { M: ctx.GameDNA_MarbleMaze3D, levels: ctx.GAME.levels, shipped: ctx.GAME.shipped };
}
function row(M, def) {
  const t0 = Date.now(), c = M.check(def, { maxSec: 150 });
  return { id: c.id, name: c.name, ok: c.ok, problems: c.problems, route: c.route, auto: c.auto, ms: Date.now() - t0 };
}

const args = process.argv.slice(2), out = { element: 'marble-maze-3d', checkedAt: new Date().toISOString().slice(0, 10), levels: [], mutants: [] };
let M, levels, shipped = null;
if (args[0] && /\.html?$/.test(args[0])) { const g = loadGame(args[0]); M = g.M; levels = g.levels; shipped = g.shipped; out.source = args[0]; }
else {
  M = loadModule(fs.readFileSync(MODULE_FILE, 'utf8'));
  const src = args[0] || path.join(EL, 'levels/levels.json'), data = JSON.parse(fs.readFileSync(src, 'utf8'));
  levels = Array.isArray(data) ? data : data.levels || [data]; out.source = path.relative(process.cwd(), src);
}
levels.forEach(def => { const r = row(M, def); if (shipped) r.new = shipped.levels.indexOf(def.id) < 0; out.levels.push(r); });

if (!args.length) {
  // mutants: each is a broken copy of a shipped level that the checker must reject
  const byId = id => JSON.parse(JSON.stringify(levels.find(l => l.id === id)));
  const MUT = [];
  { const d = byId('first-tilt'); d.map = d.map.map((r, i) => i === 6 ? '#..o..o##' : i === 5 ? '#*.....##' : r); MUT.push(['goal walled off (impossible level)', d]); }
  { const d = byId('sky-ferry'); d.movers = []; MUT.push(['the platform removed: a gap nobody can cross', d]); }
  { const d = byId('sky-ferry'); d.movers[0].path = [[6, 3], [8, 3]]; MUT.push(['a platform that stops short of the far side', d]); }
  { const d = byId('sky-ferry'); d.movers[0].pause = 0; d.movers[0].period = 4.2; MUT.push(['a platform that never stops (no time to board)', d]); }
  { const d = byId('drifting-isles'); d.movers[0].path = [[4, 4], [5, 6]]; MUT.push(['a platform moving diagonally', d]); }
  { const d = byId('hole-garden'); d.map = d.map.map((r, i) => i === 1 ? '#S..#...o.#' : i === 2 ? '#.o.#.oo*o#' : r); MUT.push(['a gem ringed by holes (unreachable)', d]); }
  { const d = byId('first-tilt'); d.map = d.map.map((r, i) => i === 1 ? '#S.....*G' : r); MUT.push(['two goals', d]); }
  { const d = byId('cloud-spiral'); d.par = 10; MUT.push(['a par time the route cannot make', d]); }
  MUT.forEach(([name, def]) => { const r = row(M, def); out.mutants.push({ mutant: name, rejected: !r.ok, problems: r.problems }); });
}
out.ok = out.levels.every(r => r.ok) && out.mutants.every(m => m.rejected);
if (!args.length) fs.writeFileSync(path.join(HERE, 'levels.json'), JSON.stringify(out, null, 1));
out.levels.forEach(r => console.log((r.ok ? 'ok   ' : 'FAIL ') + (r.new ? '(new) ' : '') + r.id + (r.auto ? '  auto ' + (r.auto.ms / 1000).toFixed(1) + ' s, gems ' + r.auto.gems + '/' + r.auto.total + ', falls ' + r.auto.falls + ', rides ' + r.auto.rides + ', max gap ' + r.auto.maxGapMm + ' mm' : '') + (r.problems.length ? '  ' + r.problems.join('; ') : '')));
out.mutants.forEach(m => console.log((m.rejected ? 'caught  ' : 'MISSED  ') + m.mutant + '  ' + m.problems.join('; ')));
console.log(out.ok ? 'ok' : 'FAIL'); process.exit(out.ok ? 0 : 1);
