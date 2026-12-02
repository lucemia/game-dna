/* GameDNA_BlockPush (B-18 block-push puzzle, system) - one plain script, no dependencies, one global.
 *
 * A top-down crate-pushing puzzle on a tile grid: the hero walks one tile per key press and pushes one crate at a time
 * (never pulls, never two in a row) onto target plates; when every target holds a crate the level is solved and all
 * plates light together. Unlimited undo with a visible rewind (the last moves play backwards, quickly, faster while the
 * key is held), restart (a fast rewind to the start), a move and push counter, dead-crate hints (a crate that can never
 * reach a target is marked). Levels are text maps (plain data); tiles are data too (a tile may slide: whoever enters it
 * keeps moving until blocked). A breadth-first solver gives the minimum number of moves; the same rules run the game,
 * the solver, the bot and the checks.
 *
 *   var P = GameDNA_BlockPush.create({ level: {id, name, map: ['#####', '#@$.#', '#####']}, tiles, params, onEvent, onSolved });
 *   P.update(16.67); P.key('left' | 'right' | 'up' | 'down' | 'undo' | 'restart'); P.setHeld('left' | ... | 'undo', on);
 *   P.drawWorld(ctx, ox, oy);   // world px (16 per tile), the host scales it by a whole number
 *   P.drawUI(ctx, view);        // CSS px HUD: counters, Undo / Restart buttons, rewind pill, hints, solved banner
 *   GameDNA_BlockPush.solve(level, tiles) -> {solvable, moves, path}   (node or browser; API in module/README.md)
 *
 * Map characters: '#' wall, ' ' or '-' floor, '.' target, '$' crate, '*' crate on a target, '@' hero, '+' hero on a
 * target, '_' nothing (outside the room). Other characters are tiles from the tiles table (GameDNA_BlockPush.TILES plus
 * your own: {name, ch, solid, hero, crate, slide, target, color, draw}).
 *
 * Deterministic: the rules, the animation, the bot and the hints read only the level, the inputs and the update() clock
 * (no Math.random, no Date). ASCII only. Rules, solver and checks run headless in node; drawing needs a document.
 */
(function (root) {
  'use strict';
  var VERSION = '1.0.0';

  /* ---------- small helpers ---------- */
  function num(v, d) { if (v == null || v === '') return d; v = +v; return isFinite(v) ? v : d; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hsh(x, y, s) { var n = Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663) ^ Math.imul((s | 0) + 1, 83492791); n = Math.imul(n ^ (n >>> 13), 0x5bd1e995); n ^= n >>> 15; return (n >>> 0) / 4294967296; }
  function warn(where, e) { try { if (typeof console !== 'undefined') console.warn('[block-push] ' + where + ': ' + (e && e.message || e)); } catch (x) { } }
  function safe(fn, args, where) { if (typeof fn !== 'function') return undefined; try { return fn.apply(null, args || []); } catch (e) { warn(where, e); return undefined; } }
  var DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  var DIR_NAMES = ['up', 'down', 'left', 'right'];
  var LETTER = { up: 'u', down: 'd', left: 'l', right: 'r' }, FROM_LETTER = { u: 'up', d: 'down', l: 'left', r: 'right' };
  var OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };

  /* ---------- tiles: plain data. A tile: name, ch (its map character), solid (nobody enters), hero / crate (false = that one
     may not enter), slide (whoever enters keeps moving the same way until the next tile is blocked or not sliding), target
     (a plate: the level is solved when every plate holds a crate), color (floor colour), draw(ctx, x, y, info) (your own
     look, world px; info = {cx, cy, hash, t, same: {up, down, left, right}}). ---------- */
  var TILES = {
    wall: { name: 'Wall', ch: '#', solid: true },
    floor: { name: 'Floor', ch: ' ' },
    target: { name: 'Target plate', ch: '.', target: true },
    void: { name: 'Nothing', ch: '_', solid: true, void: true }
  };
  var ENTITY = { '$': ['floor', 'crate'], '*': ['target', 'crate'], '@': ['floor', 'hero'], '+': ['target', 'hero'], '-': ['floor', null] };

  // a tiles table = the built-ins plus the game's own; returns {byId, byCh}
  function tileTable(extra) {
    var byId = {}, byCh = {}, k;
    for (k in TILES) byId[k] = TILES[k];
    if (extra) for (k in extra) if (extra[k]) byId[k] = extra[k];
    for (k in byId) { var d = byId[k]; if (d && typeof d.ch === 'string' && d.ch.length === 1 && !ENTITY[d.ch]) byCh[d.ch] = k; }
    return { byId: byId, byCh: byCh };
  }

  /* ---------- parse a level (text map) into a board: w, h, tile ids per cell, targets, hero, crates ---------- */
  // level = {id, name, map: [rows] | 'rows\nrows', hero: [x, y], crates: [[x, y], ...], min, legend: {ch: {tile, crate, hero}}}
  function parse(level, tiles) {
    var T = tiles && tiles.byId ? tiles : tileTable(tiles), rows = level && level.map;
    if (typeof rows === 'string') rows = rows.split('\n');
    if (!Array.isArray(rows) || !rows.length) throw new Error('level ' + (level && level.id) + ': no map');
    rows = rows.map(function (r) { return String(r); });
    var h = rows.length, w = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
    var cells = new Array(w * h), crates = [], hero = -1, i, x, y, legend = level.legend || {};
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var ch = x < rows[y].length ? rows[y].charAt(x) : '_', id = null, ent = null;
      if (legend[ch]) { var L = legend[ch]; id = L.tile || 'floor'; ent = L.crate ? 'crate' : L.hero ? 'hero' : null; }
      else if (ch === '#') id = 'wall'; else if (ch === ' ') id = 'floor'; else if (ch === '.') id = 'target'; else if (ch === '_') id = 'void';
      else if (ENTITY[ch]) { id = ENTITY[ch][0]; ent = ENTITY[ch][1]; }
      else if (T.byCh[ch]) id = T.byCh[ch];
      else throw new Error('level ' + level.id + ': unknown map character "' + ch + '" at ' + x + ',' + y);
      if (!T.byId[id]) throw new Error('level ' + level.id + ': unknown tile "' + id + '"');
      cells[y * w + x] = id;
      if (ent === 'crate') crates.push(y * w + x); else if (ent === 'hero') { if (hero >= 0) throw new Error('level ' + level.id + ': two heroes'); hero = y * w + x; }
    }
    if (Array.isArray(level.crates)) level.crates.forEach(function (c) { crates.push(c[1] * w + c[0]); });
    if (Array.isArray(level.hero)) hero = level.hero[1] * w + level.hero[0];
    if (hero < 0) throw new Error('level ' + level.id + ': no hero (@ or +)');
    // cells outside the room (reachable from the border through floor-like tiles without crossing a wall) become void
    var outside = new Array(w * h), q = [];
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (x === 0 || y === 0 || x === w - 1 || y === h - 1) { i = y * w + x; if (!T.byId[cells[i]].solid || cells[i] === 'void') { outside[i] = 1; q.push(i); } }
    while (q.length) { i = q.pop(); var cx = i % w, cy = (i / w) | 0; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var nx = cx + d[0], ny = cy + d[1]; if (nx < 0 || ny < 0 || nx >= w || ny >= h) return; var j = ny * w + nx; if (outside[j] || (T.byId[cells[j]].solid && cells[j] !== 'void')) return; outside[j] = 1; q.push(j); }); }
    for (i = 0; i < w * h; i++) if (outside[i] && i !== hero && crates.indexOf(i) < 0) cells[i] = 'void';
    var targets = [];
    for (i = 0; i < w * h; i++) if (T.byId[cells[i]].target) targets.push(i);
    crates.sort(function (a, b) { return a - b; });
    return { id: level.id, name: level.name || level.id, w: w, h: h, cells: cells, tiles: T, hero: hero, crates: crates, targets: targets, level: level };
  }

  /* ---------- the rules, pure: the game, the solver, the bot and the checks call these ---------- */
  function def(B, i) { return B.tiles.byId[B.cells[i]]; }
  function blocks(B, i, who) { var d = def(B, i); return !d || !!d.solid || (who === 'hero' ? d.hero === false : d.crate === false); }
  function nextCell(B, i, dir) { var v = DIRS[dir], x = i % B.w + v[0], y = ((i / B.w) | 0) + v[1]; return x < 0 || y < 0 || x >= B.w || y >= B.h ? -1 : y * B.w + x; }
  var rules = {
    // one key press. crates = sorted array (or any array) of cell indices. Returns {ok, bump, hero, crates (new array),
    // heroPath [cells], crate (index in the new array) | -1, cratePath [cells], push, slid}. Never mutates its input.
    move: function (B, hero, crates, dir) {
      var n = nextCell(B, hero, dir);
      if (n < 0 || blocks(B, n, 'hero')) return { ok: false, bump: 'wall', hero: hero, crates: crates };
      var ci = crates.indexOf(n), cratePath = null, out = crates, slid = false;
      if (ci >= 0) {
        var c = nextCell(B, n, dir);
        if (c < 0 || blocks(B, c, 'crate') || crates.indexOf(c) >= 0) return { ok: false, bump: 'crate', hero: hero, crates: crates, blockedCrate: n };
        cratePath = [n, c];
        while (def(B, c).slide) { var c2 = nextCell(B, c, dir); if (c2 < 0 || blocks(B, c2, 'crate') || crates.indexOf(c2) >= 0) break; c = c2; cratePath.push(c); slid = true; }
        out = crates.slice(); out[ci] = c;
      }
      var heroPath = [hero, n], h = n;
      while (def(B, h).slide) { var h2 = nextCell(B, h, dir); if (h2 < 0 || blocks(B, h2, 'hero') || out.indexOf(h2) >= 0) break; h = h2; heroPath.push(h); slid = true; }
      var sorted = out === crates ? crates : out.slice().sort(function (a, b) { return a - b; });
      return { ok: true, hero: h, crates: sorted, heroPath: heroPath, cratePath: cratePath, crateFrom: cratePath ? n : -1, crateTo: cratePath ? cratePath[cratePath.length - 1] : -1, push: !!cratePath, slid: slid };
    },
    solved: function (B, crates) {
      if (!B.targets.length) return false;
      for (var i = 0; i < B.targets.length; i++) if (crates.indexOf(B.targets[i]) < 0) return false;
      return true;
    },
    onTarget: function (B, i) { var d = def(B, i); return !!(d && d.target); },
    // static dead cells: a lone crate there can never reach a target, even with every other crate gone, the hero anywhere
    // and a sliding crate free to stop on any tile of its slide (all optimistic, so a "dead" answer is always right)
    liveCells: function (B) {
      if (B._live) return B._live;
      var N = B.w * B.h, live = new Array(N), i;
      for (var s = 0; s < N; s++) {
        live[s] = false; if (blocks(B, s, 'crate')) continue;
        var seen = {}, q = [s]; seen[s] = 1;
        while (q.length) {
          var c = q.shift(); if (def(B, c).target) { live[s] = true; break; }
          for (var k = 0; k < 4; k++) {
            var dir = DIR_NAMES[k], back = nextCell(B, c, OPP[dir]), to = nextCell(B, c, dir);
            if (back < 0 || blocks(B, back, 'hero') || to < 0 || blocks(B, to, 'crate')) continue;
            var stops = [to];
            while (def(B, to).slide) { var t2 = nextCell(B, to, dir); if (t2 < 0 || blocks(B, t2, 'crate')) break; to = t2; stops.push(to); }
            for (i = 0; i < stops.length; i++) if (!seen[stops[i]]) { seen[stops[i]] = 1; q.push(stops[i]); }
          }
        }
      }
      B._live = live; return live;
    },
    // a dead state: some crate can never reach a target (static dead cell), or crates are frozen in a 2x2 block of crates
    // and walls with one of them off its plate. Returns {dead, crates: [cells], why}
    dead: function (B, crates) {
      var live = rules.liveCells(B), out = [], why = null, i, set = {};
      for (i = 0; i < crates.length; i++) set[crates[i]] = 1;
      for (i = 0; i < crates.length; i++) if (!live[crates[i]] && !def(B, crates[i]).target) { out.push(crates[i]); why = why || 'stuck'; }
      var hard = function (c) { return c < 0 || set[c] || (def(B, c).solid); };
      for (i = 0; i < crates.length; i++) {
        var c = crates[i];
        for (var dy = -1; dy <= 0; dy++) for (var dx = -1; dx <= 0; dx++) {
          var x0 = c % B.w + dx, y0 = ((c / B.w) | 0) + dy; if (x0 < 0 || y0 < 0 || x0 + 1 >= B.w || y0 + 1 >= B.h) continue;
          var sq = [y0 * B.w + x0, y0 * B.w + x0 + 1, (y0 + 1) * B.w + x0, (y0 + 1) * B.w + x0 + 1];
          if (!sq.every(hard)) continue;
          var loose = sq.filter(function (q) { return set[q] && !def(B, q).target; });
          if (loose.length) { loose.forEach(function (q) { if (out.indexOf(q) < 0) out.push(q); }); why = why || 'frozen'; }
        }
      }
      return { dead: out.length > 0, crates: out, why: why };
    },
    key: function (hero, crates) { var s = String.fromCharCode(hero + 32); for (var i = 0; i < crates.length; i++) s += String.fromCharCode(crates[i] + 32); return s; }
  };

  /* ---------- breadth-first solver: minimum moves (key presses that change the state; slides count as one) ----------
     solve(levelOrBoard, tiles, {maxNodes, prune, from: {hero, crates}}) -> {solvable, moves, pushes, path: 'udlr..', nodes, capped}.
     prune (default true) skips dead states (the dead test is exact-safe, so the minimum is unchanged; checks/ proves it). */
  function solve(level, tiles, o) {
    o = o || {}; var B = level && level.cells ? level : parse(level, tiles);
    var max = num(o.maxNodes, 600000), prune = o.prune !== false;
    var h0 = o.from ? o.from.hero : B.hero, c0 = (o.from ? o.from.crates : B.crates).slice().sort(function (a, b) { return a - b; });
    if (rules.solved(B, c0)) return { solvable: true, moves: 0, pushes: 0, path: '', nodes: 1, capped: false };
    if (prune && rules.dead(B, c0).dead) return { solvable: false, moves: -1, path: null, nodes: 1, capped: false, deadAtStart: true };
    var k0 = rules.key(h0, c0), seen = new Map(), qh = [h0], qc = [c0], qk = [k0], head = 0;
    seen.set(k0, null);
    while (head < qh.length) {
      if (seen.size > max) return { solvable: false, moves: -1, path: null, nodes: seen.size, capped: true };
      var h = qh[head], cs = qc[head], kk = qk[head]; head++;
      for (var d = 0; d < 4; d++) {
        var r = rules.move(B, h, cs, DIR_NAMES[d]); if (!r.ok) continue;
        var key = rules.key(r.hero, r.crates); if (seen.has(key)) continue;
        if (r.push && prune && rules.dead(B, r.crates).dead) { seen.set(key, -1); continue; }
        seen.set(key, [kk, LETTER[DIR_NAMES[d]], r.push ? 1 : 0]);
        if (r.push && rules.solved(B, r.crates)) {
          var path = '', pushes = 0, cur = key;
          while (true) { var e = seen.get(cur); if (!e) break; path = e[1] + path; pushes += e[2]; cur = e[0]; }
          return { solvable: true, moves: path.length, pushes: pushes, path: path, nodes: seen.size, capped: false };
        }
        qh.push(r.hero); qc.push(r.crates); qk.push(key);
      }
    }
    return { solvable: false, moves: -1, path: null, nodes: seen.size, capped: false };
  }
