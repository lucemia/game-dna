// G-12 mini-golf hole checker: plain Node, no browser, no dependencies (a CI job or a level jam can run it).
//
//   node elements/mini-golf/checks/holes.mjs                 the shipped course + physics expectations + mutants -> checks/holes.json
//   node elements/mini-golf/checks/holes.mjs my-holes.json   one hole object, a list, or {holes: [...]} (built-in obstacle types)
//   node elements/mini-golf/checks/holes.mjs game.html       every hole of a game built on the starter: its scripts run with a
//                                                            stub DOM (the game never boots), then GAME.course is checked with
//                                                            GAME.obstacles (custom obstacle types included)
//
// For every hole: the data is valid (validate), the deterministic shot search holes it within par (the proof), a stored
// `solution` replays to the cup within par, the same shot twice ends in the same place, and 240 shots at every power never
// leave the course (no tunnelling). Exit 0 = every hole passes. In the default mode the mutants must each FAIL.
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), EL = path.dirname(HERE);
const MODULE_FILE = path.join(EL, 'module/mini-golf.js'), MODULE_SRC = fs.existsSync(MODULE_FILE) ? fs.readFileSync(MODULE_FILE, 'utf8') : null;   // absent in a combo folder: give a game .html

function loadModule(src) { const ctx = { console }; vm.createContext(ctx); vm.runInContext(src, ctx); return ctx.GameDNA_MiniGolf; }

// a stub browser good enough for the starter's top-level code (it waits for DOMContentLoaded, which never comes)
function stub() {
  const f = function () { return P; };
  const P = new Proxy(f, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : P, apply: () => P, construct: () => P, set: () => true });
  return P;
}
function loadGame(file) {
  const html = fs.readFileSync(file, 'utf8'), scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const S = stub(), doc = { readyState: 'loading', addEventListener() {}, getElementById: () => S, querySelectorAll: () => [], createElement: () => S, documentElement: S };
  const ctx = { console, document: doc, location: { search: '' }, URLSearchParams, addEventListener() {}, matchMedia: () => ({ matches: false }), performance: { now: () => 0 },
    requestAnimationFrame() {}, setTimeout() {}, navigator: {}, devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720 };
  ctx.window = ctx; vm.createContext(ctx);
  scripts.forEach((s, i) => { try { vm.runInContext(s, ctx, { filename: 'script' + i }); } catch (e) { throw new Error('script ' + i + ': ' + e.message); } });
  if (!ctx.GAME || !ctx.GameDNA_MiniGolf) throw new Error('no GAME / GameDNA_MiniGolf in ' + file);
  return { M: ctx.GameDNA_MiniGolf, holes: ctx.GAME.course, types: ctx.GAME.obstacles, params: ctx.GAME.params, shipped: ctx.GAME.shipped };
}

function checkHole(M, hole, types, params) {
  const t0 = Date.now(), row = { id: hole && hole.id, name: hole && hole.name, par: hole && hole.par, problems: [] };
  const c = M.check(hole, { types, params });
  row.problems.push(...c.problems); row.searchStrokes = c.strokes; row.plan = c.plan; row.sims = c.sims;
  if (!c.problems.length || c.plan) {
    const H = M.compile(hole, types, params);
    if (hole.solution) { const r = M.replay(H, hole.solution); row.solution = r.holed ? r.strokes : 'not holed'; if (!r.holed || r.strokes > hole.par) row.problems.push('stored solution does not hole within par'); }
    // determinism: the same shots from the tee twice, compared bit for bit
    const from = { x: hole.tee[0], y: hole.tee[1], frame: 72 };
    let same = true; for (let a = 0; a < 720; a += 45) { const s = [a, 70, 7], p = M.simulate(H, from, s), q = M.simulate(H, from, s); if (p.x !== q.x || p.y !== q.y || p.frame !== q.frame) same = false; }
    if (!same) row.problems.push('the same shot ended in different places');
    // no tunnelling: 240 shots, every frame's ball centre inside the outline and out of every block
    let outside = 0;
    for (let a = 0; a < 720; a += 9) for (const p of [35, 70, 100]) {
      const r = M.simulate(H, from, [a, p, (a * 7) % 40], { path: true }), P2 = r.path;
      for (let i = 0; i < P2.length; i += 2) { if (!inPoly(hole.outline, P2[i], P2[i + 1]) || (hole.blocks || []).some(b => inPoly(b, P2[i], P2[i + 1]))) { outside++; break; } }
    }
    row.tunnel = outside; if (outside) row.problems.push(outside + ' shots left the course (tunnelling)');
  }
  row.ok = !row.problems.length; row.ms = Date.now() - t0;
  return row;
}
function inPoly(poly, x, y) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }

// what the obstacles and zones must do (physics expectations), on the shipped holes
function expectations(M) {
  const hole = id => M.COURSE.find(h => h.id === id), out = {};
  const tee = h => ({ x: h.tee[0], y: h.tee[1], frame: 114 });
  // the windmill blocks its gap at some moments and lets the ball through at others (a straight putt at the gap)
  { const h = hole('mill-lane'), H = M.compile(h); let blocked = 0, through = 0;
    for (let w = 0; w < 48; w += 2) { const r = M.simulate(H, tee(h), [0, 45, w], { bumps: true, path: true }); const hitFirst = r.bumps.length && r.bumps[0].owner === 'windmill-0'; if (hitFirst) blocked++; else if (r.path.some((v, i) => i % 2 === 0 && v > 200)) through++; }
    out.windmill = { blocked, through, ok: blocked > 0 && through > 0 }; }
  // sand: the same putt stops much sooner through the bunker than on the same hole without it
  { const h = hole('bunker-run'), H = M.compile(h), flat = M.compile(Object.assign({}, h, { zones: [] })), s = [0, 30, 0], from = { x: 205, y: 100, frame: 0 };
    const a = M.simulate(H, from, s), b = M.simulate(flat, from, s); out.sand = { inSand: Math.round(a.x - 205), flat: Math.round(b.x - 205), ok: a.x - 205 < 0.6 * (b.x - 205) }; }
  // slope: a putt straight across the tilted green leaves the slope lower (downhill = +y) than it entered
  { const h = hole('tilted-green'), H = M.compile(h), r = M.simulate(H, { x: 60, y: 130, frame: 0 }, [0, 60, 0], { path: true }); let yAt = 130; for (let i = 0; i < r.path.length; i += 2) if (r.path[i] <= 250) yAt = r.path[i + 1]; else break;
    out.slope = { driftAcross: Math.round(yAt - 130), ok: yAt - 130 > 6 }; }
  // water: the demo's pond shot splashes and the ball comes back to where it was hit from
  { const h = hole('lily-pond'), H = M.compile(h), r = M.simulate(H, tee(h), [100, 55, 0]); out.water = { water: !!r.water, back: r.x === h.tee[0] && r.y === h.tee[1], ok: !!r.water && r.x === h.tee[0] }; }
  // bumpers kick: a ball that hits one leaves faster than it arrived along the normal (kick), at least once in a sweep
  { const h = hole('bumper-garden'), H = M.compile(h); let kicked = 0;
    for (let a = 600; a < 720; a += 6) { const r = M.simulate(H, tee(h), [a, 80, 0], { bumps: true }); if (r.bumps.some(b => b.owner.indexOf('bumper') === 0)) kicked++; }
    out.bumper = { shotsHitting: kicked, ok: kicked > 0 }; }
  out.ok = Object.values(out).every(v => v.ok);
  return out;
}

function runCourse(M, holes, types, params) {
  const rows = holes.map(h => checkHole(M, h, types, params));
  return { ok: rows.every(r => r.ok), holes: rows };
}

const arg = process.argv[2];
if (arg) {
  let M = MODULE_SRC && loadModule(MODULE_SRC), holes, types = {}, params = {};
  if (/\.html?$/.test(arg)) { const G = loadGame(arg); M = G.M; holes = G.holes; types = G.types; params = G.params; }
  else { const j = JSON.parse(fs.readFileSync(arg, 'utf8')); holes = Array.isArray(j) ? j : j.holes || [j]; }
  const r = runCourse(M, holes, types, params);
  r.holes.forEach(h => console.log((h.ok ? 'ok  ' : 'FAIL') + ' ' + h.id + ' par ' + h.par + ': search holes it in ' + (h.searchStrokes || '-') + (h.problems.length ? '  ' + h.problems.join('; ') : '') + ' (' + h.ms + ' ms)'));
  console.log(r.ok ? 'every hole can be holed within par' : 'FAIL'); process.exit(r.ok ? 0 : 1);
}

// default: the shipped course, the expectations, then the mutants
const M = loadModule(MODULE_SRC), course = M.COURSE;
const good = runCourse(M, course, {}, {}), exp = expectations(M);
const lily = course.find(h => h.id === 'lily-pond'), sw = course.find(h => h.id === 'switchback'), gate = course.find(h => h.id === 'garden-gate');
const DATA_MUTANTS = {
  'cup walled in (unsolvable)': Object.assign(JSON.parse(JSON.stringify(gate)), { solution: undefined, walls: [[[276, 96], [304, 96], [304, 124], [276, 124], [276, 96]]] }),
  'par below what the hole allows (over par)': Object.assign(JSON.parse(JSON.stringify(sw)), { par: 1, solution: undefined }),
  'tee in the water (invalid data)': Object.assign(JSON.parse(JSON.stringify(lily)), { tee: [180, 60] }),
  'unknown obstacle type': Object.assign(JSON.parse(JSON.stringify(gate)), { obstacles: [{ type: 'trampoline', x: 180, y: 110 }] })
};
const CODE_MUTANTS = {
  'rails skipped by the broadphase (tunnelling)': ['for (k = 0; k < list.length; k++) { s = H.segs[list[k]];', 'for (k = 0; k < list.length; k += 2) { s = H.segs[list[k]];'],
  'a random jitter in the step (not deterministic)': ['b.x += b.vx * h; b.y += b.vy * h;', 'b.x += b.vx * h + (Math.random() - 0.5) * 1e-3; b.y += b.vy * h;'],
  'sails do not collide (windmill never blocks)': ['var sa = A.segs || [], sb', 'var sa = [], sb'],
  'sand ignored': ["if (z.type === 'sand') { g.decel = H.sandDecel; g.sand = true; }", "if (z.type === 'sand') { g.sand = true; }"],
  'slopes ignored': ["else if (z.type === 'slope') { g.ax += z.ax; g.ay += z.ay; g.slope = true; }", "else if (z.type === 'slope') { g.slope = true; }"]
};
const mutants = {};
for (const [name, hole] of Object.entries(DATA_MUTANTS)) { const r = checkHole(M, hole, {}, {}); mutants[name] = { failed: !r.ok, problems: r.problems.slice(0, 2) }; }
for (const [name, [a, b]] of Object.entries(CODE_MUTANTS)) {
  if (!MODULE_SRC.includes(a)) { mutants[name] = { failed: false, problems: ['mutation anchor not found'] }; continue; }
  const MM = loadModule(MODULE_SRC.replace(a, b)), c = runCourse(MM, course.filter(h => ['mill-lane', 'garden-gate', 'bunker-run', 'tilted-green'].includes(h.id)), {}, {}), e = expectations(MM);
  const bad = c.holes.filter(h => !h.ok).map(h => h.id + ': ' + h.problems[0]).concat(Object.entries(e).filter(([k, v]) => k !== 'ok' && !v.ok).map(([k]) => 'expectation ' + k));
  mutants[name] = { failed: !c.ok || !e.ok, problems: bad.slice(0, 3) };
}
const out = { element: 'mini-golf', when: new Date().toISOString().slice(0, 10), course: good, expectations: exp, mutants, ok: good.ok && exp.ok && Object.values(mutants).every(m => m.failed) };
fs.writeFileSync(path.join(HERE, 'holes.json'), JSON.stringify(out, null, 1));
good.holes.forEach(h => console.log((h.ok ? 'ok  ' : 'FAIL') + ' ' + h.id.padEnd(14) + ' par ' + h.par + '  search ' + h.searchStrokes + '  ' + h.sims + ' shots  tunnel ' + h.tunnel + (h.solution ? '  stored ' + h.solution : '') + '  ' + h.ms + ' ms' + (h.problems.length ? '  ' + h.problems.join('; ') : '')));
console.log('expectations', JSON.stringify(exp));
Object.entries(mutants).forEach(([k, v]) => console.log((v.failed ? 'mutant caught: ' : 'MUTANT MISSED: ') + k + '  ' + v.problems.join(' | ')));
console.log(out.ok ? 'ok' : 'FAIL'); process.exit(out.ok ? 0 : 1);
