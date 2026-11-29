/* GameDNA meta-progression (G-09) v1.0.1 - currency per run, a between-runs hub with a permanent unlock tree, bonuses
 * applied once at the next run's start, and a run-end summary that counts up the earnings.
 * One plain script, no dependencies, no import/export, ASCII only. One global: GameDNA_MetaProgression.
 *
 *   var meta = GameDNA_MetaProgression.create({ view: {x, y, w, h}, key: 'my-game', nodes: [...], params: {...} });
 *   run start:  var r = meta.beginRun(); if (r.fresh) applyBonus(r.bonus);     // fresh only once per run
 *   run end:    meta.endRun([{label: 'Foes felled', count: kills, rate: 0.05}, {label: 'Victory', amount: 30}]);
 *   between:    meta.openHub();  every step: meta.update(ms);  draw pass: meta.draw(ctx);  keys: meta.key(k) / meta.pointer(type, x, y)
 *
 * Rules are enforced here (costs, prerequisites, ranks); the game only reads bonuses. Storage: its own localStorage key
 * (every call guarded, memory fallback, never read or written on a ?freeze=1 page) or none (the game saves serialize()).
 */
(function (root) {
  'use strict';
  var VERSION = '1.0.1', FORMAT = 'gamedna-meta/1', CODE = 'GDNAMETA1';
  var SERIF = 'Georgia, "Palatino Linotype", "Book Antiqua", "Times New Roman", serif';
  var SANS = '"Trebuchet MS", "Segoe UI", "Helvetica Neue", Arial, sans-serif';
  var DEFAULTS = {
    title: 'THE EMBER HALL', subtitle: 'Boons kindled here last for every run', currency: 'Embers', currencyIcon: 'ember',
    buyVerb: 'KINDLE', theme: 'ember', summaryTitle: 'SPOILS OF THE RUN', earnLabel: 'Boon bonus', countMs: 420, lineGap: 360,
    banner: 'on', bannerMs: 2900, autoStepMs: 420, dim: 0.72, flow: 'on', layout: 'auto', costScale: 1, store: 'local',
    reduced: 'off', entryLabel: 'HALL', entryKey: 'X', labels: 'on', storeLabel: 'IN THE HALL'
  };
  var THEMES = {
    ember:   { top: '#2c1c15', bot: '#110a09', well: 'rgba(8,4,3,0.55)', accent: '#ffb24a', accent2: '#ff6a2a', glow: '255,170,70', disc: '#4c2410', discHi: '#d0702a', text: '#f7ead2', dim: '#c3ad90', faint: '#86705c', good: '#a6e48e', bad: '#ff8a72' },
    frost:   { top: '#172331', bot: '#0a0f17', well: 'rgba(2,6,10,0.55)', accent: '#8fd8ff', accent2: '#4aa8ff', glow: '140,210,255', disc: '#123048', discHi: '#3f8fc6', text: '#eaf4fb', dim: '#a8bccb', faint: '#6c8193', good: '#a6e8b0', bad: '#ff9c8a' },
    verdant: { top: '#16251b', bot: '#08110b', well: 'rgba(2,8,4,0.55)', accent: '#c4ef6e', accent2: '#5fd06a', glow: '190,240,110', disc: '#1d3a1a', discHi: '#6aa83a', text: '#eef6e2', dim: '#b2c2a0', faint: '#6f8262', good: '#c4ef6e', bad: '#ff9c80' },
    royal:   { top: '#231a37', bot: '#0d0a18', well: 'rgba(4,2,10,0.55)', accent: '#e7b9ff', accent2: '#b06cff', glow: '220,170,255', disc: '#2e1a4a', discHi: '#8a52c8', text: '#f3ecfb', dim: '#bfb0d2', faint: '#7c6e92', good: '#a6e48e', bad: '#ff8f8f' }
  };
  var GOLD = ['#fff0bf', '#e4b25a', '#9a6420', '#5a360c'], STEEL = ['#eef3f8', '#a4afbd', '#5c6676', '#2e3440'], IRON = ['#6e655c', '#4a423c', '#2c2622', '#17120f'];
  var DEFAULT_NODES = [
    { id: 'hearth', name: 'Hearth Oil', icon: 'heart', cost: 20, col: 0, row: 1.5, effects: { maxHp: 20 }, text: '+{value} max HP at the start of every run.' },
    { id: 'stride', name: 'Swift Stride', icon: 'boot', cost: 35, col: 1, row: 0.5, requires: ['hearth'], effects: { speed: 0.1 }, text: '+{value} move speed.' },
    { id: 'lodestone', name: 'Lodestone', icon: 'magnet', cost: 35, col: 1, row: 2.5, requires: ['hearth'], effects: { magnet: 0.3 }, text: '+{value} pickup reach.' },
    { id: 'whetstone', name: 'Whetstone', icon: 'sword', cost: [50, 80, 120], ranks: 3, col: 2, row: 0, requires: ['stride'], effects: { might: 0.08 }, text: '+{value} damage per rank.' },
    { id: 'tithe', name: 'Ember Tithe', icon: 'coin', cost: 60, col: 2, row: 1.5, requires: ['stride', 'lodestone'], effects: { earn: 0.25 }, text: '+{value} embers from every run.' },
    { id: 'aegis', name: 'Old Aegis', icon: 'shield', cost: 70, col: 2, row: 3, requires: ['lodestone'], effects: { armor: 2 }, text: 'Blocks {value} damage per hit.' },
    { id: 'heart', name: 'Vigil Heart', icon: 'potion', cost: 140, col: 3, row: 1.5, requires: ['tithe'], effects: { maxHp: 40 }, text: '+{value} more max HP.' }
  ];
  var KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down',
    KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', z: 'ok', Z: 'ok', KeyZ: 'ok', Enter: 'ok', ' ': 'ok', Space: 'ok',
    x: 'back', X: 'back', KeyX: 'back', Escape: 'back', Backspace: 'back' };

  function num(v, d) { return v == null || v === '' || isNaN(+v) ? d : +v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(u) { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }
  function eout(u) { u = clamp(u, 0, 1); return 1 - (1 - u) * (1 - u) * (1 - u); }
  function eback(u) { u = clamp(u, 0, 1); var c = 1.9; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function fnv(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ('0000000' + h.toString(16)).slice(-8); }
  function b64e(s) { if (typeof root.btoa === 'function') return root.btoa(s); return Buffer.from(s, 'binary').toString('base64'); }
  function b64d(s) { if (typeof root.atob === 'function') return root.atob(s); return Buffer.from(s, 'base64').toString('binary'); }
  function inR(r, x, y) { return r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
  function hit(a, b, m) { m = m || 0; return a.x < b.x + b.w + m && a.x + a.w + m > b.x && a.y < b.y + b.h + m && a.y + a.h + m > b.y; }
  function area(a, b) { var w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return w > 0 && h > 0 ? w * h : 0; }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function fmtNum(v) { var n = Math.round(v); return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fmtAbs(v) { v = Math.abs(v); return Math.round(v) === v ? String(v) : Math.round(v * 100) + '%'; }
  function fmtVal(v) { return (v < 0 ? '-' : '+') + fmtAbs(v); }
  function words(k) { return String(k).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase(); }

  /* ---------------- rules: pure functions over (nodes, state), exported for checks ---------------- */
  var R = {
    blank: function () { return { wallet: 0, owned: {}, runs: 0, earned: 0, spent: 0 }; },
    index: function (nodes) { var m = {}; for (var i = 0; i < nodes.length; i++) m[nodes[i].id] = nodes[i]; return m; },
    ranks: function (n) { return Math.max(1, Math.floor(num(n && n.ranks, 1))); },
    cost: function (n, rank, scale) {
      var c = Array.isArray(n.cost) ? num(n.cost[Math.min(rank, n.cost.length - 1)], 0) : num(n.cost, 0);
      return Math.max(0, Math.round(c * num(scale, 1)));
    },
    status: function (nodes, st, id, scale) {
      var I = R.index(nodes), n = I[id]; if (!n) return { state: 'unknown', id: id };
      var r = st.owned[id] | 0, max = R.ranks(n), req = n.requires || [];
      var missing = req.filter(function (q) { return !((st.owned[q] | 0) > 0); });
      if (r >= max) return { state: 'max', id: id, rank: r, max: max, missing: [] };
      var c = R.cost(n, r, scale);
      if (missing.length) return { state: 'locked', id: id, rank: r, max: max, cost: c, missing: missing };
      return { state: st.wallet >= c ? 'affordable' : 'short', id: id, rank: r, max: max, cost: c, need: Math.max(0, c - st.wallet), missing: [] };
    },
    buy: function (nodes, st, id, scale) {
      var s = R.status(nodes, st, id, scale);
      if (s.state !== 'affordable') return { ok: false, id: id, reason: s.state === 'short' ? 'cost' : s.state, cost: s.cost, need: s.need, missing: s.missing };
      var before = st.wallet; st.wallet -= s.cost; st.spent += s.cost; st.owned[id] = s.rank + 1;
      return { ok: true, id: id, cost: s.cost, rank: s.rank + 1, max: s.max, walletBefore: before, wallet: st.wallet };
    },
    effectAt: function (v, rank) {   // the value of ranks 1..rank summed
      if (Array.isArray(v)) { var t = 0; for (var i = 0; i < rank; i++) t += num(v[Math.min(i, v.length - 1)], 0); return t; }
      return isNum(v) ? v * rank : v;
    },
    bonuses: function (nodes, st) {
      var b = {};
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i], r = st.owned[n.id] | 0; if (r <= 0) continue;
        var e = n.effects || {};
        for (var k in e) {
          var v = e[k];
          if (isNum(v) || Array.isArray(v)) b[k] = Math.round(((b[k] || 0) + R.effectAt(v, r)) * 1e6) / 1e6;
          else if (v != null && v !== false) { if (!Array.isArray(b[k])) b[k] = []; if (b[k].indexOf(v) < 0) b[k].push(v); }
        }
      }
      return b;
    },
    earn: function (lines, bonus) {
      var out = [], base = 0;
      (lines || []).forEach(function (L) {
        if (!L) return;
        var amt = L.amount != null ? num(L.amount, 0) : Math.floor(Math.max(0, num(L.count, 0)) * num(L.rate, 1) + 1e-9);
        amt = Math.max(0, Math.floor(amt));
        var detail = L.detail != null ? String(L.detail) : (L.amount == null && L.count != null ? fmtNum(num(L.count, 0)) + (num(L.rate, 1) !== 1 ? ' x ' + num(L.rate, 1) : '') : '');
        out.push({ label: String(L.label == null ? '' : L.label).slice(0, 28), detail: detail.slice(0, 18), amount: amt }); base += amt;
      });
      var pct = isNum(bonus && bonus.earn) ? Math.max(0, bonus.earn) : 0, extra = Math.floor(base * pct + 1e-9);
      return { lines: out, base: base, pct: pct, extra: extra, total: base + extra };
    },
    valid: function (nodes, d) {   // a stored / imported state, normalised; null when it is not one
      if (!d || typeof d !== 'object') return null;
      var I = R.index(nodes), st = R.blank();
      st.wallet = Math.max(0, Math.floor(num(d.wallet, 0))); st.runs = Math.max(0, Math.floor(num(d.runs, 0)));
      st.earned = Math.max(0, Math.floor(num(d.earned, 0))); st.spent = Math.max(0, Math.floor(num(d.spent, 0)));
      var o = d.owned && typeof d.owned === 'object' ? d.owned : {};
      for (var k in o) if (I[k]) { var r = Math.floor(num(o[k], 0)); if (r > 0) st.owned[k] = Math.min(r, R.ranks(I[k])); }
      var changed = true;   // drop anything whose prerequisites are not owned (a hand-edited save cannot skip the tree)
      while (changed) { changed = false; for (k in st.owned) { var req = I[k].requires || []; for (var j = 0; j < req.length; j++) if (!(st.owned[req[j]] > 0)) { delete st.owned[k]; changed = true; break; } } }
      return st;
    },
    encode: function (key, data) { var json = JSON.stringify({ f: FORMAT, k: key, d: data }); return CODE + '.' + b64e(json) + '.' + fnv(json); },
    decode: function (key, text) {
      var s = String(text || '').replace(/\s+/g, ''), p = s.split('.');
      if (p.length !== 3 || p[0] !== CODE) return { ok: false, error: 'not a code' };
      var json; try { json = b64d(p[1]); } catch (e) { return { ok: false, error: 'bad code' }; }
      if (fnv(json) !== p[2]) return { ok: false, error: 'checksum' };
      var o; try { o = JSON.parse(json); } catch (e) { return { ok: false, error: 'bad code' }; }
      if (!o || o.f !== FORMAT) return { ok: false, error: 'format' };
      if (key && o.k !== key) return { ok: false, error: 'another game' };
      return { ok: true, data: o.d };
    }
  };

  /* ---------------- built-in icons: drawn in a 1x1 box, gradient bodies, dark outline, highlights ---------------- */
  function lg(g, x0, y0, x1, y1, stops) { var gr = g.createLinearGradient(x0, y0, x1, y1); for (var i = 0; i < stops.length; i++) gr.addColorStop(i / (stops.length - 1), stops[i]); return gr; }
  function rg(g, x, y, r0, r1, stops) { var gr = g.createRadialGradient(x, y, r0, x, y, r1); for (var i = 0; i < stops.length; i++) gr.addColorStop(i / (stops.length - 1), stops[i]); return gr; }
  function ol(g, fill, w) { g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = w || 0.075; g.strokeStyle = 'rgba(16,8,4,0.92)'; g.stroke(); g.fillStyle = fill; g.fill(); }
  var ICONS = {
    ember: function (g) {
      g.beginPath(); g.moveTo(0.52, 0.04); g.bezierCurveTo(0.6, 0.24, 0.88, 0.36, 0.84, 0.64); g.bezierCurveTo(0.81, 0.86, 0.66, 0.96, 0.5, 0.96);
      g.bezierCurveTo(0.33, 0.96, 0.17, 0.86, 0.16, 0.66); g.bezierCurveTo(0.15, 0.5, 0.26, 0.4, 0.33, 0.3); g.bezierCurveTo(0.36, 0.42, 0.42, 0.46, 0.46, 0.44);
      g.bezierCurveTo(0.42, 0.3, 0.46, 0.16, 0.52, 0.04); g.closePath(); ol(g, lg(g, 0, 1, 0, 0, ['#b8240e', '#ff6a1e', '#ffc04a']));
      g.beginPath(); g.moveTo(0.52, 0.42); g.bezierCurveTo(0.58, 0.56, 0.7, 0.62, 0.68, 0.76); g.bezierCurveTo(0.66, 0.88, 0.58, 0.9, 0.5, 0.9);
      g.bezierCurveTo(0.4, 0.9, 0.32, 0.84, 0.33, 0.74); g.bezierCurveTo(0.34, 0.64, 0.46, 0.58, 0.52, 0.42); g.fillStyle = lg(g, 0, 0.9, 0, 0.42, ['#ffd25a', '#fff6c8']); g.fill();
    },
    heart: function (g) {
      g.beginPath(); g.moveTo(0.5, 0.9); g.bezierCurveTo(0.1, 0.62, 0.04, 0.4, 0.15, 0.24); g.bezierCurveTo(0.27, 0.08, 0.46, 0.12, 0.5, 0.3);
      g.bezierCurveTo(0.54, 0.12, 0.73, 0.08, 0.85, 0.24); g.bezierCurveTo(0.96, 0.4, 0.9, 0.62, 0.5, 0.9); g.closePath(); ol(g, lg(g, 0.2, 0.1, 0.7, 0.9, ['#ff8a8a', '#e0303c', '#7e0f1c']));
      g.beginPath(); g.ellipse(0.31, 0.3, 0.09, 0.055, -0.7, 0, Math.PI * 2); g.fillStyle = 'rgba(255,235,235,0.85)'; g.fill();
    },
    boot: function (g) {
      g.beginPath(); g.moveTo(0.3, 0.1); g.lineTo(0.6, 0.1); g.lineTo(0.6, 0.52); g.quadraticCurveTo(0.64, 0.6, 0.78, 0.64); g.quadraticCurveTo(0.93, 0.68, 0.93, 0.8);
      g.lineTo(0.93, 0.9); g.lineTo(0.24, 0.9); g.lineTo(0.24, 0.62); g.quadraticCurveTo(0.24, 0.5, 0.3, 0.42); g.closePath(); ol(g, lg(g, 0.2, 0, 0.9, 0.9, ['#d79a5c', '#9a5a2a', '#5a2e12']));
      g.beginPath(); g.rect(0.27, 0.1, 0.36, 0.11); ol(g, lg(g, 0, 0.1, 0, 0.21, ['#f0d08a', '#b8863a']), 0.05);
      g.beginPath(); g.rect(0.24, 0.84, 0.69, 0.07); g.fillStyle = '#2a160a'; g.fill();
      g.beginPath(); g.moveTo(0.3, 0.3); g.bezierCurveTo(0.12, 0.2, 0.04, 0.3, 0.02, 0.44); g.bezierCurveTo(0.12, 0.38, 0.18, 0.44, 0.1, 0.52); g.bezierCurveTo(0.2, 0.52, 0.26, 0.48, 0.3, 0.44); g.closePath();
      ol(g, lg(g, 0, 0.2, 0.3, 0.5, ['#ffffff', '#cfe0ee']), 0.05);
    },
    magnet: function (g) {
      g.lineCap = 'butt'; g.beginPath(); g.moveTo(0.24, 0.84); g.lineTo(0.24, 0.46); g.arc(0.5, 0.46, 0.26, Math.PI, 0); g.lineTo(0.76, 0.84);
      g.lineWidth = 0.3; g.strokeStyle = 'rgba(16,8,4,0.92)'; g.stroke(); g.lineWidth = 0.17; g.strokeStyle = lg(g, 0, 0.2, 0, 0.8, ['#ff8a7a', '#d8302c', '#8a1414']); g.stroke();
      g.beginPath(); g.rect(0.155, 0.68, 0.17, 0.17); g.rect(0.675, 0.68, 0.17, 0.17); ol(g, lg(g, 0, 0.68, 0, 0.85, ['#ffffff', '#aab4c0']), 0.05);
      g.beginPath(); g.arc(0.5, 0.46, 0.26, Math.PI * 1.15, Math.PI * 1.45); g.lineWidth = 0.05; g.strokeStyle = 'rgba(255,220,210,0.8)'; g.stroke();
    },
    coin: function (g) {
      g.beginPath(); g.arc(0.5, 0.5, 0.42, 0, Math.PI * 2); ol(g, lg(g, 0.2, 0.1, 0.8, 0.9, ['#fff1b0', '#e8b040', '#9a6214']));
      g.beginPath(); g.arc(0.5, 0.5, 0.31, 0, Math.PI * 2); g.lineWidth = 0.05; g.strokeStyle = 'rgba(110,64,10,0.75)'; g.stroke();
      g.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 0.1 : 0.22; g.lineTo(0.5 + Math.cos(a) * rr, 0.5 + Math.sin(a) * rr); } g.closePath();
      g.fillStyle = '#b07a1c'; g.fill(); g.beginPath(); g.ellipse(0.36, 0.3, 0.1, 0.05, -0.6, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,230,0.8)'; g.fill();
    },
    sword: function (g) {
      g.save(); g.translate(0.5, 0.5); g.rotate(Math.PI / 4); g.translate(-0.5, -0.5);
      g.beginPath(); g.moveTo(0.5, 0.0); g.lineTo(0.585, 0.12); g.lineTo(0.585, 0.64); g.lineTo(0.415, 0.64); g.lineTo(0.415, 0.12); g.closePath(); ol(g, lg(g, 0.4, 0, 0.6, 0, ['#ffffff', '#c4ccd8', '#6c7686']));
      g.beginPath(); g.moveTo(0.5, 0.06); g.lineTo(0.5, 0.62); g.lineWidth = 0.025; g.strokeStyle = 'rgba(80,90,110,0.6)'; g.stroke();
      g.beginPath(); g.rect(0.27, 0.63, 0.46, 0.08); ol(g, lg(g, 0, 0.63, 0, 0.71, ['#ffe7a0', '#b8822a']), 0.05);
      g.beginPath(); g.rect(0.45, 0.71, 0.1, 0.17); ol(g, lg(g, 0.45, 0, 0.55, 0, ['#8a4a26', '#4a220e']), 0.05);
      g.beginPath(); g.arc(0.5, 0.92, 0.06, 0, Math.PI * 2); ol(g, '#e4b25a', 0.05); g.restore();
    },
    shield: function (g) {
      g.beginPath(); g.moveTo(0.5, 0.06); g.quadraticCurveTo(0.7, 0.16, 0.88, 0.14); g.quadraticCurveTo(0.9, 0.62, 0.5, 0.95); g.quadraticCurveTo(0.1, 0.62, 0.12, 0.14);
      g.quadraticCurveTo(0.3, 0.16, 0.5, 0.06); g.closePath(); ol(g, lg(g, 0, 0, 0, 1, ['#ffe7a0', '#c8902e', '#7a4c12']));
      g.beginPath(); g.moveTo(0.5, 0.15); g.quadraticCurveTo(0.66, 0.23, 0.79, 0.22); g.quadraticCurveTo(0.79, 0.58, 0.5, 0.84); g.quadraticCurveTo(0.21, 0.58, 0.21, 0.22);
      g.quadraticCurveTo(0.34, 0.23, 0.5, 0.15); g.closePath(); g.fillStyle = lg(g, 0.2, 0.2, 0.8, 0.8, ['#6a9ad8', '#2c5a9a', '#163262']); g.fill();
      g.beginPath(); g.arc(0.5, 0.45, 0.1, 0, Math.PI * 2); ol(g, rg(g, 0.47, 0.42, 0.01, 0.11, ['#fff6d0', '#e4b25a', '#8a5a18']), 0.04);
      g.beginPath(); g.moveTo(0.27, 0.27); g.quadraticCurveTo(0.38, 0.27, 0.46, 0.22); g.lineWidth = 0.04; g.strokeStyle = 'rgba(220,235,255,0.7)'; g.stroke();
    },
    gem: function (g) {
      g.beginPath(); g.moveTo(0.28, 0.16); g.lineTo(0.72, 0.16); g.lineTo(0.92, 0.4); g.lineTo(0.5, 0.92); g.lineTo(0.08, 0.4); g.closePath(); ol(g, lg(g, 0, 0.1, 0, 0.9, ['#9ef0ff', '#28a8c8', '#0c4a6a']));
      g.beginPath(); g.moveTo(0.08, 0.4); g.lineTo(0.92, 0.4); g.moveTo(0.28, 0.16); g.lineTo(0.38, 0.4); g.lineTo(0.5, 0.16); g.lineTo(0.62, 0.4); g.lineTo(0.72, 0.16);
      g.moveTo(0.38, 0.4); g.lineTo(0.5, 0.92); g.lineTo(0.62, 0.4); g.lineWidth = 0.03; g.strokeStyle = 'rgba(220,255,255,0.75)'; g.stroke();
      g.beginPath(); g.moveTo(0.3, 0.2); g.lineTo(0.36, 0.36); g.lineTo(0.16, 0.38); g.closePath(); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fill();
    },
    scroll: function (g) {
      g.save(); g.translate(0.5, 0.5); g.rotate(-0.22); g.beginPath(); g.rect(-0.3, -0.36, 0.5, 0.68); ol(g, lg(g, 0, -0.4, 0, 0.4, ['#e8d4a8', '#b49464']), 0.06); g.restore();
      g.save(); g.translate(0.56, 0.52); g.rotate(0.14); g.beginPath(); g.rect(-0.25, -0.36, 0.5, 0.7); ol(g, lg(g, 0, -0.36, 0, 0.36, ['#fff4da', '#d8bc88']), 0.06);
      g.beginPath(); g.rect(-0.18, -0.28, 0.36, 0.3); g.fillStyle = lg(g, 0, -0.28, 0, 0.02, ['#5a8ad0', '#24467a']); g.fill();
      g.beginPath(); g.moveTo(-0.16, 0.1); g.lineTo(0.16, 0.1); g.moveTo(-0.16, 0.18); g.lineTo(0.1, 0.18); g.lineWidth = 0.035; g.strokeStyle = 'rgba(90,60,30,0.7)'; g.stroke(); g.restore();
    },
    hourglass: function (g) {
      g.beginPath(); g.moveTo(0.26, 0.16); g.lineTo(0.74, 0.16); g.quadraticCurveTo(0.72, 0.42, 0.54, 0.5); g.quadraticCurveTo(0.72, 0.58, 0.74, 0.84); g.lineTo(0.26, 0.84);
      g.quadraticCurveTo(0.28, 0.58, 0.46, 0.5); g.quadraticCurveTo(0.28, 0.42, 0.26, 0.16); g.closePath(); ol(g, 'rgba(200,230,255,0.35)', 0.05);
      g.beginPath(); g.moveTo(0.36, 0.3); g.lineTo(0.64, 0.3); g.quadraticCurveTo(0.6, 0.42, 0.5, 0.48); g.quadraticCurveTo(0.4, 0.42, 0.36, 0.3); g.closePath(); g.fillStyle = '#f0c060'; g.fill();
      g.beginPath(); g.moveTo(0.5, 0.62); g.quadraticCurveTo(0.66, 0.7, 0.68, 0.82); g.lineTo(0.32, 0.82); g.quadraticCurveTo(0.34, 0.7, 0.5, 0.62); g.fillStyle = '#e0a840'; g.fill();
      g.beginPath(); g.rect(0.18, 0.08, 0.64, 0.09); g.rect(0.18, 0.83, 0.64, 0.09); ol(g, lg(g, 0, 0, 0, 1, ['#c88a4a', '#6a3818']), 0.05);
    },
    bolt: function (g) {
      g.beginPath(); g.moveTo(0.6, 0.04); g.lineTo(0.2, 0.56); g.lineTo(0.46, 0.56); g.lineTo(0.36, 0.96); g.lineTo(0.82, 0.4); g.lineTo(0.55, 0.4); g.lineTo(0.68, 0.04); g.closePath();
      ol(g, lg(g, 0, 0, 0, 1, ['#fffbd0', '#ffd23a', '#e08a10']));
    },
    crown: function (g) {
      g.beginPath(); g.moveTo(0.12, 0.76); g.lineTo(0.08, 0.3); g.lineTo(0.32, 0.5); g.lineTo(0.5, 0.18); g.lineTo(0.68, 0.5); g.lineTo(0.92, 0.3); g.lineTo(0.88, 0.76); g.closePath();
      ol(g, lg(g, 0, 0.2, 0, 0.8, ['#fff0b0', '#e4ae40', '#8a5810']));
      g.beginPath(); g.rect(0.12, 0.72, 0.76, 0.12); ol(g, lg(g, 0, 0.72, 0, 0.84, ['#ffe090', '#a8701c']), 0.05);
      [[0.3, 0.78, '#e03040'], [0.5, 0.78, '#3080e0'], [0.7, 0.78, '#30c070']].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 0.04, 0, Math.PI * 2); g.fillStyle = p[2]; g.fill(); });
    },
    leaf: function (g) {
      g.beginPath(); g.moveTo(0.14, 0.86); g.bezierCurveTo(0.1, 0.4, 0.4, 0.1, 0.9, 0.1); g.bezierCurveTo(0.9, 0.6, 0.6, 0.9, 0.14, 0.86); g.closePath();
      ol(g, lg(g, 0.1, 0.9, 0.9, 0.1, ['#2e7a2a', '#5cc04a', '#bdf27a']));
      g.beginPath(); g.moveTo(0.14, 0.86); g.quadraticCurveTo(0.5, 0.5, 0.78, 0.22); g.lineWidth = 0.035; g.strokeStyle = 'rgba(230,255,200,0.8)'; g.stroke();
    },
    potion: function (g) {
      g.beginPath(); g.moveTo(0.42, 0.12); g.lineTo(0.58, 0.12); g.lineTo(0.58, 0.34); g.bezierCurveTo(0.8, 0.4, 0.88, 0.56, 0.86, 0.7); g.bezierCurveTo(0.84, 0.86, 0.68, 0.94, 0.5, 0.94);
      g.bezierCurveTo(0.32, 0.94, 0.16, 0.86, 0.14, 0.7); g.bezierCurveTo(0.12, 0.56, 0.2, 0.4, 0.42, 0.34); g.closePath(); ol(g, 'rgba(210,235,255,0.4)');
      g.beginPath(); g.moveTo(0.18, 0.62); g.bezierCurveTo(0.36, 0.56, 0.62, 0.68, 0.82, 0.6); g.bezierCurveTo(0.86, 0.82, 0.7, 0.9, 0.5, 0.9); g.bezierCurveTo(0.3, 0.9, 0.16, 0.82, 0.18, 0.62);
      g.fillStyle = lg(g, 0, 0.56, 0, 0.9, ['#ff6a7a', '#c0182e']); g.fill();
      g.beginPath(); g.rect(0.39, 0.05, 0.22, 0.1); ol(g, '#a8743a', 0.05);
      g.beginPath(); g.ellipse(0.34, 0.5, 0.05, 0.1, 0.4, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,0.75)'; g.fill();
    },
    lantern: function (g) {
      g.beginPath(); g.arc(0.5, 0.58, 0.44, 0, Math.PI * 2); g.fillStyle = rg(g, 0.5, 0.58, 0.02, 0.44, ['rgba(255,214,110,0.7)', 'rgba(255,150,50,0)']); g.fill();
      g.beginPath(); g.arc(0.5, 0.13, 0.085, Math.PI * 0.9, Math.PI * 2.1); g.lineWidth = 0.1; g.strokeStyle = 'rgba(16,8,4,0.92)'; g.stroke(); g.lineWidth = 0.05; g.strokeStyle = '#d8a850'; g.stroke();
      g.beginPath(); g.moveTo(0.3, 0.3); g.lineTo(0.38, 0.2); g.lineTo(0.62, 0.2); g.lineTo(0.7, 0.3); g.closePath(); ol(g, lg(g, 0, 0.2, 0, 0.3, ['#f2c46a', '#8a5418']), 0.05);
      g.beginPath(); g.moveTo(0.32, 0.3); g.quadraticCurveTo(0.22, 0.55, 0.34, 0.8); g.lineTo(0.66, 0.8); g.quadraticCurveTo(0.78, 0.55, 0.68, 0.3); g.closePath();
      ol(g, rg(g, 0.5, 0.6, 0.02, 0.3, ['#fffbe0', '#ffd270', '#e88a28']), 0.06);
      g.beginPath(); g.moveTo(0.5, 0.42); g.bezierCurveTo(0.58, 0.52, 0.6, 0.6, 0.56, 0.68); g.bezierCurveTo(0.53, 0.72, 0.47, 0.72, 0.44, 0.68); g.bezierCurveTo(0.4, 0.6, 0.43, 0.52, 0.5, 0.42); g.fillStyle = '#ff7a20'; g.fill();
      g.beginPath(); g.moveTo(0.5, 0.52); g.bezierCurveTo(0.54, 0.58, 0.54, 0.64, 0.5, 0.67); g.bezierCurveTo(0.46, 0.64, 0.46, 0.58, 0.5, 0.52); g.fillStyle = '#fff6c0'; g.fill();
      g.beginPath(); g.moveTo(0.27, 0.8); g.lineTo(0.73, 0.8); g.lineTo(0.68, 0.9); g.lineTo(0.32, 0.9); g.closePath(); ol(g, lg(g, 0, 0.8, 0, 0.9, ['#d89a48', '#6a3c12']), 0.05);
    },
    star: function (g) {
      g.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 0.2 : 0.45; g.lineTo(0.5 + Math.cos(a) * rr, 0.54 + Math.sin(a) * rr); } g.closePath();
      ol(g, lg(g, 0, 0.1, 0, 1, ['#fff6c0', '#ffc840', '#c07810']));
      g.beginPath(); g.moveTo(0.5, 0.18); g.lineTo(0.42, 0.42); g.lineTo(0.5, 0.4); g.closePath(); g.fillStyle = 'rgba(255,255,255,0.75)'; g.fill();
    },
    key: function (g) {
      g.beginPath(); g.arc(0.32, 0.32, 0.2, 0, Math.PI * 2); g.moveTo(0.45, 0.45); g.lineTo(0.86, 0.86); g.lineWidth = 0.2; g.strokeStyle = 'rgba(16,8,4,0.92)'; g.stroke();
      g.lineWidth = 0.11; g.strokeStyle = lg(g, 0, 0, 1, 1, ['#fff0b0', '#d89a30', '#8a5810']); g.stroke();
      g.beginPath(); g.moveTo(0.66, 0.66); g.lineTo(0.56, 0.76); g.moveTo(0.78, 0.78); g.lineTo(0.68, 0.88); g.lineWidth = 0.08; g.stroke();
    },
    eye: function (g) {
      g.beginPath(); g.moveTo(0.06, 0.5); g.quadraticCurveTo(0.5, 0.1, 0.94, 0.5); g.quadraticCurveTo(0.5, 0.9, 0.06, 0.5); g.closePath(); ol(g, '#f4ecdc');
      g.beginPath(); g.arc(0.5, 0.5, 0.19, 0, Math.PI * 2); g.fillStyle = rg(g, 0.5, 0.5, 0.02, 0.19, ['#9ae0ff', '#2a7ab0', '#0c3050']); g.fill();
      g.beginPath(); g.arc(0.5, 0.5, 0.08, 0, Math.PI * 2); g.fillStyle = '#0a1420'; g.fill(); g.beginPath(); g.arc(0.45, 0.44, 0.04, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
    }
  };
  ICONS.card = ICONS.scroll; ICONS.hp = ICONS.heart; ICONS.speed = ICONS.boot; ICONS.gold = ICONS.coin; ICONS.coins = ICONS.coin; ICONS.blade = ICONS.sword;
  ICONS.guard = ICONS.shield; ICONS.ward = ICONS.shield; ICONS.might = ICONS.sword; ICONS.time = ICONS.hourglass; ICONS.light = ICONS.lantern; ICONS.crystal = ICONS.gem;
  function drawIcon(g, key, x, y, s) {
    var f = ICONS[key] || ICONS.gem;
    g.save(); g.translate(x, y); g.scale(s, s); try { f(g); } catch (e) { } g.restore();
  }

  /* ---------------- the instance ---------------- */
  function create(o) {
    o = o || {};
    var P = {}, warned = {}, clock = 0, view = { x: 0, y: 0, w: 640, h: 360 }, nodes = [], I = {};
    var st = R.blank(), session = { active: false, run: 0, locked: null, endedRun: -1 };
    var stats = { begins: 0, fresh: 0, dupBegins: 0, ends: 0, refusedEnds: 0, earned: 0, buys: 0, refused: 0, opens: 0, autoOpens: 0, closes: 0,
      autoBuys: 0, saves: 0, memSaves: 0, loads: 0, loadFail: 0, imports: 0, importFail: 0, granted: 0, storageErrors: 0, draws: 0, updates: 0 };
    var hub = { open: false, closing: false, t: 0, ct: 0, sel: null, selX: 0, selY: 0, hover: null, auto: false, bot: { wait: 600, target: null }, deny: 0, denyId: null, msg: null, msgT: 0 };
    var fx = [], anim = {}, walletShown = 0, sum = null, ban = null, entry = { on: false, x: 8, y: 8, align: 'left' }, drawn = [], texts = [];
    var rng = mulberry((num(o.seed, 7) * 2654435761) >>> 0), mem = null, mode = 'none', autoFn = o.autoplay;
    var Q = (root.location && root.location.search) || '';
    var FROZEN = /[?&]freeze=1(&|$)/.test(Q), FRESH = FROZEN || /[?&]metaFresh=1(&|$)/.test(Q) || o.fresh === true;
    var SK = null; try { if (o.skin !== false && root.GameDNA_Skin && root.GameDNA_Skin.resolve) SK = root.GameDNA_Skin.resolve(o.skin); } catch (e) { SK = null; }
    var BODY = SANS; try { var sf = SK && SK.fonts && (SK.fonts.ui || SK.fonts.body); if (sf && sf.family && !(SK.meta && SK.meta.pixel)) BODY = sf.family + ', ' + SANS; } catch (e) { }

    function dbg(e) { if (typeof o.debug === 'function') { try { o.debug(e); } catch (x) { } } }
    function warn(k, m) { if (warned[k]) return; warned[k] = 1; try { console.warn('GameDNA_MetaProgression: ' + m); } catch (e) { } }
    function call(fn, a, b, c) { if (typeof fn === 'function') { try { return fn(a, b, c); } catch (x) { warn('cb' + String(x).slice(0, 30), 'a game callback threw: ' + x); } } return undefined; }
    function isAuto() { return typeof autoFn === 'function' ? !!call(autoFn) : !!autoFn; }
    function reduced() { return P.reduced === 'on'; }
    function T() { return THEMES[P.theme] || THEMES.ember; }

    function setParams(p) {
      p = p || {};
      for (var k in p) if (Object.prototype.hasOwnProperty.call(DEFAULTS, k) && p[k] != null && p[k] !== '') P[k] = p[k];
      for (k in DEFAULTS) if (P[k] == null) P[k] = DEFAULTS[k];
      for (k in DEFAULTS) if (typeof DEFAULTS[k] === 'number') P[k] = num(P[k], DEFAULTS[k]);
      P.costScale = clamp(P.costScale, 0, 100); P.dim = clamp(P.dim, 0, 0.95); P.autoStepMs = clamp(P.autoStepMs, 60, 5000);
      P.countMs = clamp(P.countMs, 0, 5000); P.lineGap = clamp(P.lineGap, 0, 5000); P.bannerMs = clamp(P.bannerMs, 0, 20000);
      if (!THEMES[P.theme]) P.theme = 'ember';
    }
    function setView(v) { if (!v) return; view = { x: num(v.x, 0), y: num(v.y, 0), w: Math.max(120, num(v.w, 640)), h: Math.max(90, num(v.h, 360)) }; }
    function setNodes(list) {
      var src = Array.isArray(list) && list.length ? list : DEFAULT_NODES, seen = {}; nodes = [];
      src.forEach(function (n, i) {
        if (!n || n.id == null) { warn('noid', 'a node without an id was skipped'); return; }
        var id = String(n.id); if (seen[id]) { warn('dup' + id, 'duplicate node id ' + id); return; } seen[id] = 1;
        nodes.push({ id: id, name: String(n.name || id), icon: n.icon || 'gem', text: n.text || '', cost: n.cost == null ? 10 : n.cost, ranks: R.ranks(n),
          requires: (Array.isArray(n.requires) ? n.requires : n.requires ? [n.requires] : []).map(String), effects: n.effects || {},
          col: num(n.col, i), row: num(n.row, 0), apply: n.apply });
      });
      I = R.index(nodes);
      nodes.forEach(function (n) { n.requires = n.requires.filter(function (q) { if (!I[q]) warn('req' + q, n.id + ' requires unknown node ' + q); return !!I[q] && q !== n.id; }); });
      st = R.valid(nodes, st) || R.blank();
    }
    setParams(o.params); setView(o.view); setNodes(o.nodes);

    /* ---------- storage ---------- */
    function skey() { return 'gamedna-meta/' + String(o.key || 'game'); }
    function data() { return { wallet: st.wallet, owned: copy(st.owned), runs: st.runs, earned: st.earned, spent: st.spent }; }
    function save() {
      if (mode !== 'local') { dbg({ event: 'save', stored: mode }); return mode; }
      var s = JSON.stringify({ format: FORMAT, version: num(o.version, 1), data: data() }); s = s + '#' + fnv(s);
      try { root.localStorage.setItem(skey(), s); stats.saves++; dbg({ event: 'save', stored: 'local' }); return 'local'; }
      catch (e) { mem = s; stats.memSaves++; stats.storageErrors++; dbg({ event: 'save', stored: 'memory', error: String(e) }); return 'memory'; }
    }
    function load() {
      var raw = null; try { raw = root.localStorage.getItem(skey()); } catch (e) { stats.storageErrors++; raw = mem; }
      if (!raw) return false;
      var cut = raw.lastIndexOf('#'), body = raw.slice(0, cut), env = null;
      if (cut < 0 || fnv(body) !== raw.slice(cut + 1)) { stats.loadFail++; warn('dmg', 'stored progress is damaged; starting fresh (the old value is kept under ' + skey() + '-damaged)'); try { root.localStorage.setItem(skey() + '-damaged', raw); } catch (e) { } dbg({ event: 'load', ok: false, error: 'checksum' }); return false; }
      try { env = JSON.parse(body); } catch (e) { env = null; }
      var v = env && env.format === FORMAT ? R.valid(nodes, env.data) : null;
      if (!v) { stats.loadFail++; dbg({ event: 'load', ok: false, error: 'format' }); return false; }
      st = v; stats.loads++; dbg({ event: 'load', ok: true }); return true;
    }
    var want = String(o.store || P.store);
    mode = want === 'none' ? 'none' : FROZEN ? 'none' : 'local';
    if (mode === 'local') { try { root.localStorage.getItem('gamedna-meta-probe'); } catch (e) { mode = 'memory'; stats.storageErrors++; } }
    if (mode === 'local' && !FRESH) load();
    (function () { var m = /[?&]metaCode=([^&]+)/.exec(Q); if (m) { var r = R.decode(String(o.key || 'game'), decodeURIComponent(m[1])); var v = r.ok && R.valid(nodes, r.data); if (v) st = v; } })();
    walletShown = st.wallet;

    /* ---------- layout ---------- */
    function L() {
      var v = view, portrait = P.layout === 'portrait' || (P.layout !== 'landscape' && v.h > v.w * 1.05);
      var S = portrait ? Math.min(v.w / 360, v.h / 560) : Math.min(v.w / 640, v.h / 360); S = Math.max(0.5, S);
      var pad = 10 * S, pn = { x: v.x + pad, y: v.y + pad, w: v.w - 2 * pad, h: v.h - 2 * pad }, head = 42 * S, foot = 24 * S, tree, det;
      if (portrait) {
        var dh = Math.min(170 * S, pn.h * 0.36);
        det = { x: pn.x + 12 * S, y: pn.y + pn.h - foot - dh - 6 * S, w: pn.w - 24 * S, h: dh };
        tree = { x: pn.x + 12 * S, y: pn.y + head + 4 * S, w: pn.w - 24 * S, h: det.y - pn.y - head - 14 * S };
      } else {
        var dw = Math.min(184 * S, pn.w * 0.34);
        det = { x: pn.x + pn.w - dw - 12 * S, y: pn.y + head + 4 * S, w: dw, h: pn.h - head - foot - 10 * S };
        tree = { x: pn.x + 12 * S, y: pn.y + head + 4 * S, w: det.x - pn.x - 22 * S, h: pn.h - head - foot - 10 * S };
      }
      var c0 = 1e9, c1 = -1e9, r0 = 1e9, r1 = -1e9;
      nodes.forEach(function (n) { c0 = Math.min(c0, n.col); c1 = Math.max(c1, n.col); r0 = Math.min(r0, n.row); r1 = Math.max(r1, n.row); });
      if (!nodes.length) { c0 = c1 = r0 = r1 = 0; }
      var cols = c1 - c0 + 1, rows = r1 - r0 + 1, pos = {};
      var along = portrait ? tree.h : tree.w, across = portrait ? tree.w : tree.h, gapA = along / cols, gapB = across / rows;
      var R0 = clamp(Math.min(gapA * 0.27, gapB * 0.3), 11 * S, 19 * S);
      nodes.forEach(function (n) {
        var a = (n.col - c0 + 0.5) * gapA, b = (n.row - r0 + 0.5) * gapB - (portrait ? 0 : 5 * S);
        pos[n.id] = portrait ? { x: tree.x + b, y: tree.y + a - 6 * S } : { x: tree.x + a, y: tree.y + b };
      });
      var close = { x: pn.x + pn.w - 30 * S, y: pn.y + 11 * S, w: 20 * S, h: 20 * S };
      var btn = { x: det.x + 10 * S, y: det.y + det.h - 34 * S, w: det.w - 20 * S, h: 25 * S };
      return { S: S, portrait: portrait, panel: pn, head: head, foot: foot, tree: tree, det: det, pos: pos, R: R0, close: close, btn: btn,
        wallet: { x: close.x - 112 * S, y: pn.y + 10 * S, w: 104 * S, h: 23 * S }, lane: { x: close.x - 112 * S - 62 * S, y: pn.y + 8 * S, w: 58 * S, h: 27 * S } };
    }

    /* ---------- rules on this instance ---------- */
    function statusOf(id) { return R.status(nodes, st, id, P.costScale); }
    function nodeState(id) { var s = statusOf(id); return s.state === 'max' ? 'max' : (st.owned[id] | 0) > 0 ? (s.state === 'affordable' ? 'owned-up' : 'owned') : s.state; }
    function bonuses() { return R.bonuses(nodes, st); }
    function children(id) { return nodes.filter(function (n) { return n.requires.indexOf(id) >= 0; }); }
    function buy(id, how) {
      var before = copy(st.owned), r = R.buy(nodes, st, id, P.costScale);
      dbg({ event: 'buy', id: id, ok: r.ok, reason: r.reason, cost: r.cost, rank: r.rank, walletBefore: r.walletBefore, wallet: st.wallet, auto: how === 'auto' });
      if (!r.ok) { stats.refused++; return r; }
      stats.buys++; if (how === 'auto') stats.autoBuys++;
      var n = I[id], Lx = L(), p = Lx.pos[id] || { x: 0, y: 0 };
      anim[id] = { lit: 0 };
      if (!reduced()) {
        fx.push({ k: 'burst', x: p.x, y: p.y, t: 0, dur: 760 });
        for (var i = 0; i < 16; i++) { var a = rng() * Math.PI * 2, sp = 50 + rng() * 120; fx.push({ k: 'spark', x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, dur: 520 + rng() * 380 }); }
      }
      children(id).forEach(function (c, j) {
        var wasLocked = c.requires.some(function (q) { return !(before[q] > 0); }), nowOpen = c.requires.every(function (q) { return st.owned[q] > 0; });
        fx.push({ k: 'ignite', from: id, to: c.id, t: -120 - j * 70, dur: reduced() ? 1 : 520 });
        if (wasLocked && nowOpen) anim[c.id] = { pop: -620 - j * 70 };
      });
      fx.push({ k: 'float', text: '-' + fmtNum(r.cost), t: 0, dur: 1000 });
      call(n.apply, r.rank, copy(st)); call(o.onBuy, { id: id, name: n.name, rank: r.rank, cost: r.cost, wallet: st.wallet, auto: how === 'auto' });
      save(); call(o.onChange, data());
      return r;
    }
    function deny(id, r) {
      hub.deny = 0; hub.denyId = id;
      hub.msg = r.reason === 'cost' ? 'NEED ' + fmtNum(r.need) + ' MORE' : r.reason === 'locked' ? 'REQUIRES ' + r.missing.map(function (q) { return I[q] ? I[q].name.toUpperCase() : q; }).join(' + ') : r.reason === 'max' ? 'FULLY KINDLED' : '';
      hub.msgT = 0;
    }

    /* ---------- run lifecycle ---------- */
    function beginRun(opts) {
      stats.begins++;
      if (session.active) { stats.dupBegins++; dbg({ event: 'begin', run: session.run, fresh: false }); warn('dupbegin', 'beginRun() called again before endRun(): bonuses must be applied once per run (fresh is false now)'); return { run: session.run, fresh: false, bonus: copy(session.locked) }; }
      session.active = true; st.runs++; session.run = st.runs; session.locked = bonuses(); stats.fresh++;
      if (hub.open) closeHub(); sum = null;
      var chips = chipList(session.locked);
      if (P.banner === 'on' && chips.length && !(opts && opts.banner === false)) ban = { t: 0, run: session.run, chips: chips };
      save(); dbg({ event: 'begin', run: session.run, fresh: true, bonus: copy(session.locked) }); call(o.onRunStart, copy(session.locked), session.run);
      return { run: session.run, fresh: true, bonus: copy(session.locked) };
    }
    function endRun(lines, opts) {
      opts = opts || {};
      if (!session.active) { stats.refusedEnds++; warn('noend', 'endRun() without a beginRun() for this run is ignored (once per run)'); dbg({ event: 'end', ok: false, run: session.run }); return null; }
      var e = R.earn(lines, session.locked || {}), from = st.wallet;
      st.wallet += e.total; st.earned += e.total; session.active = false; session.endedRun = session.run; stats.ends++; stats.earned += e.total;
      sum = { t: 0, title: String(opts.title || P.summaryTitle), lines: e.lines, base: e.base, pct: e.pct, extra: e.extra, total: e.total, from: from, to: st.wallet, rect: opts.rect || null };
      ban = null; save();
      dbg({ event: 'end', ok: true, run: session.run, earned: e.total, base: e.base, extra: e.extra, wallet: st.wallet });
      call(o.onChange, data());
      return { run: session.run, earned: e.total, base: e.base, extra: e.extra, wallet: st.wallet, lines: copy(e.lines) };
    }
    function sumTiming() {
      if (!sum) return null;
      var n = sum.lines.length + (sum.extra > 0 ? 1 : 0), lineAt = function (i) { return 260 + i * P.lineGap; };
      var totalAt = lineAt(n) + 80, walletAt = totalAt + P.countMs + 260, done = walletAt + P.countMs + 300;
      return { lineAt: lineAt, totalAt: totalAt, walletAt: walletAt, done: done, n: n };
    }
    function chipList(b) {
      var out = [], labels = o.labels || {};
      for (var k in b) {
        var v = b[k], src = nodes.filter(function (n) { return (st.owned[n.id] | 0) > 0 && n.effects && n.effects[k] != null; })[0];
        var lab = labels[k] != null ? String(labels[k]) : words(k);
        if (Array.isArray(v)) v.forEach(function (x) { out.push({ icon: src ? src.icon : 'star', text: lab.toUpperCase() + ' ' + String(x).replace(/[-_]+/g, ' ').toUpperCase() }); });
        else if (v) out.push({ icon: src ? src.icon : 'star', text: fmtVal(v) + ' ' + lab.toUpperCase() });
      }
      return out.slice(0, 6);
    }

    /* ---------- hub ---------- */
    function firstSel() {
      var order = nodes.slice().sort(function (a, b) { return a.col - b.col || a.row - b.row; });
      var pick = order.filter(function (n) { return statusOf(n.id).state === 'affordable'; })[0] || order.filter(function (n) { var s = statusOf(n.id).state; return s === 'short'; })[0] || order[0];
      return pick ? pick.id : null;
    }
    function openHub(opts) {
      if (hub.open && !hub.closing) return false;
      hub.open = true; hub.closing = false; hub.t = 0; hub.ct = 0; hub.sel = (opts && opts.select && I[opts.select]) ? opts.select : firstSel(); hub.msg = null;
      hub.armed = null; hub.auto = isAuto(); hub.bot = { wait: 700, target: null, idle: 0 };
      var p = L().pos[hub.sel]; if (p) { hub.selX = p.x; hub.selY = p.y; }
      sum = null; stats.opens++; if (hub.auto) stats.autoOpens++;
      dbg({ event: 'open', auto: hub.auto }); call(o.onOpen); return true;
    }
    function closeHub() { if (!hub.open || hub.closing) return false; hub.closing = true; hub.ct = 0; stats.closes++; dbg({ event: 'close', auto: isAuto() }); return true; }
    function nav(dir) {
      var Lx = L(), p = Lx.pos[hub.sel]; if (!p) { hub.sel = firstSel(); return; }
      var u = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir]; if (!u) return;
      var best = null, bs = 1e9;
      nodes.forEach(function (n) {
        if (n.id === hub.sel) return; var q = Lx.pos[n.id], dx = q.x - p.x, dy = q.y - p.y, a = dx * u[0] + dy * u[1];
        if (a <= 4 * Lx.S) return; var perp = Math.abs(dx * u[1] - dy * u[0]); if (perp > a * 1.8) return; var s = Math.hypot(dx, dy) + perp * 0.8; if (s < bs) { bs = s; best = n.id; }
      });
      if (best) { hub.sel = best; hub.msg = null; }
    }
    function tryBuy(id, how) {
      var r = buy(id, how);
      if (!r.ok) deny(id, r); else hub.msg = null;
      return r;
    }
    function key(k, down) {
      if (down === false) return false;
      var c = typeof k === 'string' ? (KEYS[k] || k) : null;
      if (!hub.open) return false;
      if (hub.closing) return c !== 'auto';
      if (c === 'left' || c === 'right' || c === 'up' || c === 'down') { nav(c); return true; }
      if (c === 'ok') { if (hub.sel) tryBuy(hub.sel, 'key'); return true; }
      if (c === 'back') { closeHub(); return true; }
      return c !== 'auto';
    }
    function nodeAt(x, y) { var Lx = L(), best = null; nodes.forEach(function (n) { var p = Lx.pos[n.id]; if (Math.hypot(x - p.x, y - p.y) <= Lx.R + 6 * Lx.S) best = n.id; }); return best; }
    function pointer(type, x, y) {
      x = num(x, -1); y = num(y, -1);
      if (!hub.open) {
        if (type === 'down' && entry.on && entry.rect && inR(entry.rect, x, y)) { openHub(); return true; }
        return false;
      }
      if (hub.closing) return true;
      var Lx = L(), id = nodeAt(x, y);
      if (type === 'move') { hub.hover = id; if (id && id !== hub.sel) { hub.sel = id; hub.armed = id; hub.msg = null; } return true; }
      if (type !== 'down') return true;
      if (inR(Lx.close, x, y)) { closeHub(); return true; }
      if (inR(Lx.btn, x, y) && hub.sel) { tryBuy(hub.sel, 'tap'); return true; }
      if (id) { if (id === hub.sel && hub.armed === id) tryBuy(id, 'tap'); else { hub.sel = id; hub.armed = id; hub.msg = null; } }
      return true;
    }
    function botStep(dt) {
      var B = hub.bot; B.wait -= dt; if (B.wait > 0) return;
      if (fx.some(function (f) { return f.k === 'ignite' && f.t < f.dur; })) { B.wait = 80; return; }
      var opts = nodes.filter(function (n) { return statusOf(n.id).state === 'affordable'; })
        .sort(function (a, b) { return statusOf(a.id).cost - statusOf(b.id).cost || a.col - b.col || a.row - b.row; });
      if (!opts.length) { if (B.idle++ >= 1) closeHub(); B.wait = 600; return; }
      var t = opts[0].id;
      if (hub.sel !== t) { hub.sel = t; hub.msg = null; B.wait = P.autoStepMs; return; }
      tryBuy(t, 'auto'); B.wait = P.autoStepMs + 520;
    }

    /* ---------- update: the only clock ---------- */
    function update(dt) {
      dt = num(dt, 0); if (!(dt > 0)) return; dt = Math.min(dt, 100); clock += dt; stats.updates++;
      var d = st.wallet - walletShown;
      if (Math.abs(d) < 0.5) walletShown = st.wallet; else walletShown += d * Math.min(1, dt / 160) + (d > 0 ? 1 : -1) * Math.min(Math.abs(d), dt * 0.02);
      if (sum) sum.t += dt;
      if (ban) { ban.t += dt; if (ban.t > P.bannerMs + 500) ban = null; }
      if (hub.open) {
        hub.t += dt; hub.msgT += dt; hub.deny += dt;
        if (hub.closing) { hub.ct += dt; if (hub.ct >= 220) { hub.open = false; hub.closing = false; fx = []; call(o.onClose); } }
        else {
          if (isAuto()) botStep(dt);
          var p = L().pos[hub.sel];
          if (p) { var k = 1 - Math.exp(-dt / 65); hub.selX += (p.x - hub.selX) * k; hub.selY += (p.y - hub.selY) * k; }
        }
      }
      for (var i = fx.length - 1; i >= 0; i--) {
        var f = fx[i]; f.t += dt;
        if (f.k === 'spark' && f.t > 0) { var dr = Math.exp(-dt / 260); f.vx *= dr; f.vy *= dr; f.vy += 40 * dt / 1000; f.x += f.vx * dt / 1000; f.y += f.vy * dt / 1000; }
        if (f.t > f.dur + 40) fx.splice(i, 1);
      }
      for (var id in anim) { var A = anim[id]; if (A.lit != null) A.lit += dt; if (A.pop != null) A.pop += dt; if ((A.lit == null || A.lit > 1600) && (A.pop == null || A.pop > 1200)) delete anim[id]; }
    }

    /* ---------- drawing helpers ---------- */
    function rr(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function font(px, w, fam) { return (w || '400') + ' ' + px.toFixed(2) + 'px ' + (fam || BODY); }
    function txt(g, s, x, y, f) {
      s = String(s); g.font = font(f.size, f.weight, f.fam); g.textAlign = f.align || 'left'; g.textBaseline = 'alphabetic';
      if ('letterSpacing' in g) g.letterSpacing = (f.spacing || 0) + 'px';
      var w = g.measureText(s).width;
      if (f.maxW && w > f.maxW) { var sz = f.size; while (w > f.maxW && sz > f.size * 0.7) { sz -= 0.25; g.font = font(sz, f.weight, f.fam); w = g.measureText(s).width; }
        if (w > f.maxW) { while (s.length > 1 && g.measureText(s + '...').width > f.maxW) s = s.slice(0, -1).replace(/\s+$/, ''); s += '...'; w = g.measureText(s).width; } }
      if (f.shadow !== false) { g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillText(s, x, y + Math.max(1, f.size * 0.09)); }
      g.fillStyle = f.color || '#fff'; g.fillText(s, x, y);
      if ('letterSpacing' in g) g.letterSpacing = '0px';
      var x0 = f.align === 'center' ? x - w / 2 : f.align === 'right' ? x - w : x;
      if (f.track !== false) texts.push({ x: x0, y: y - f.size * 0.78, w: w, h: f.size * 1.0, s: s.slice(0, 24) });
      return w;
    }
    function icon(g, k, x, y, s, gray) {
      if (gray) { g.save(); if ('filter' in g) g.filter = 'grayscale(0.85) brightness(0.85)'; g.globalAlpha *= 0.7; }
      var ok = call(o.icon, g, k, x, y, s);
      if (ok !== true) drawIcon(g, k, x, y, s);
      if (gray) g.restore();
    }
    var noiseCache = null;
    function noise(g) {
      if (!noiseCache && root.document) {
        var c = root.document.createElement('canvas'); c.width = c.height = 96; var x = c.getContext('2d'), r = mulberry(99);
        for (var i = 0; i < 900; i++) { var v = r(); x.fillStyle = v > 0.5 ? 'rgba(255,240,220,' + (0.03 + r() * 0.06) + ')' : 'rgba(0,0,0,' + (0.05 + r() * 0.08) + ')'; x.fillRect(Math.floor(r() * 96), Math.floor(r() * 96), 1 + Math.floor(r() * 2), 1); }
        noiseCache = c;
      }
      return noiseCache ? g.createPattern(noiseCache, 'repeat') : null;
    }
    function frame(g, r, S, kind) {
      var Th = T();
      if (call(o.frame, g, r, kind) === true) return;
      var rad = (kind === 'panel' ? 12 : 8) * S;
      g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 16 * S; g.shadowOffsetY = 5 * S; rr(g, r.x, r.y, r.w, r.h, rad); g.fillStyle = Th.bot; g.fill(); g.restore();
      g.save(); rr(g, r.x, r.y, r.w, r.h, rad); g.clip();
      g.fillStyle = lg(g, 0, r.y, 0, r.y + r.h, kind === 'panel' ? [Th.top, Th.bot] : ['rgba(40,30,26,0.97)', 'rgba(14,10,10,0.98)']); g.fillRect(r.x, r.y, r.w, r.h);
      if (kind !== 'panel') { g.fillStyle = lg(g, 0, r.y, 0, r.y + r.h, [Th.top, Th.bot]); var ga = g.globalAlpha; g.globalAlpha = ga * 0.65; g.fillRect(r.x, r.y, r.w, r.h); g.globalAlpha = ga; }
      var pt = noise(g); if (pt) { g.fillStyle = pt; g.fillRect(r.x, r.y, r.w, r.h); }
      g.fillStyle = rg(g, r.x + r.w / 2, r.y - r.h * 0.1, 0, r.w * 0.7, ['rgba(' + Th.glow + ',0.16)', 'rgba(' + Th.glow + ',0)']); g.fillRect(r.x, r.y, r.w, r.h);
      g.restore();
      rr(g, r.x + 0.5 * S, r.y + 0.5 * S, r.w - S, r.h - S, rad); g.lineWidth = 2.6 * S; g.strokeStyle = 'rgba(6,3,2,0.95)'; g.stroke();
      rr(g, r.x + 2.4 * S, r.y + 2.4 * S, r.w - 4.8 * S, r.h - 4.8 * S, rad - 2 * S); g.lineWidth = 1.5 * S; g.strokeStyle = lg(g, 0, r.y, 0, r.y + r.h, [GOLD[0], GOLD[1], GOLD[2], GOLD[1]]); g.stroke();
      rr(g, r.x + 5 * S, r.y + 5 * S, r.w - 10 * S, r.h - 10 * S, rad - 4 * S); g.lineWidth = 0.8 * S; g.strokeStyle = 'rgba(255,226,160,0.16)'; g.stroke();
      if (kind === 'panel' || kind === 'summary') { corner(g, r.x, r.y, 1, 1, S); corner(g, r.x + r.w, r.y, -1, 1, S); corner(g, r.x, r.y + r.h, 1, -1, S); corner(g, r.x + r.w, r.y + r.h, -1, -1, S); }
    }
    function corner(g, x, y, sx, sy, S) {
      var cx = x + sx * 7 * S, cy = y + sy * 7 * S, L1 = 22 * S;
      g.save(); g.lineCap = 'round';
      for (var pass = 0; pass < 2; pass++) {
        g.beginPath(); g.moveTo(cx + sx * 4 * S, cy); g.quadraticCurveTo(cx + sx * L1 * 0.5, cy - sy * 3 * S, cx + sx * L1, cy + sy * 1.5 * S);
        g.moveTo(cx, cy + sy * 4 * S); g.quadraticCurveTo(cx - sx * 3 * S, cy + sy * L1 * 0.5, cx + sx * 1.5 * S, cy + sy * L1);
        g.lineWidth = pass ? 1.3 * S : 3 * S; g.strokeStyle = pass ? GOLD[1] : 'rgba(10,5,2,0.9)'; g.stroke();
      }
      g.beginPath(); g.moveTo(cx, cy - 4 * S); g.lineTo(cx + 4 * S, cy); g.lineTo(cx, cy + 4 * S); g.lineTo(cx - 4 * S, cy); g.closePath();
      g.lineWidth = 1.2 * S; g.strokeStyle = 'rgba(10,5,2,0.95)'; g.stroke(); g.fillStyle = lg(g, cx, cy - 4 * S, cx, cy + 4 * S, [GOLD[0], GOLD[1], GOLD[2]]); g.fill();
      g.restore();
    }
    function keycap(g, x, y, label, S) {   // returns width
      g.font = font(8.5 * S, '700'); var w = Math.max(15 * S, g.measureText(label).width + 9 * S), h = 14 * S;
      rr(g, x, y + 1.5 * S, w, h, 3 * S); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fill();
      rr(g, x, y, w, h, 3 * S); g.fillStyle = lg(g, 0, y, 0, y + h, ['#f4ead6', '#bfae92']); g.fill(); g.lineWidth = 0.8 * S; g.strokeStyle = 'rgba(40,24,10,0.9)'; g.stroke();
      txt(g, label, x + w / 2, y + 10.2 * S, { size: 8.5 * S, weight: '700', color: '#2a1a0c', align: 'center', shadow: false, track: false });
      return w;
    }
    function lockGlyph(g, x, y, s) {
      g.save(); g.lineWidth = s * 0.16; g.strokeStyle = 'rgba(10,6,4,0.95)'; g.beginPath(); g.arc(x, y - s * 0.12, s * 0.28, Math.PI, 0); g.stroke();
      g.lineWidth = s * 0.08; g.strokeStyle = '#cfd6de'; g.stroke();
      rr(g, x - s * 0.42, y - s * 0.12, s * 0.84, s * 0.62, s * 0.1); g.fillStyle = lg(g, 0, y - s * 0.12, 0, y + s * 0.5, ['#f4cf72', '#9a6420']); g.fill(); g.lineWidth = s * 0.08; g.strokeStyle = 'rgba(10,6,4,0.95)'; g.stroke();
      g.beginPath(); g.arc(x, y + s * 0.14, s * 0.08, 0, Math.PI * 2); g.fillStyle = '#3a2208'; g.fill(); g.restore();
    }
    function check(g, x, y, s, color) { g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - s * 0.4, y); g.lineTo(x - s * 0.1, y + s * 0.3); g.lineTo(x + s * 0.45, y - s * 0.35); g.lineWidth = s * 0.34; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.stroke(); g.lineWidth = s * 0.18; g.strokeStyle = color; g.stroke(); g.restore(); }
    function arrow(g, x, y, s, color) { g.save(); g.beginPath(); g.moveTo(x - s * 0.5, y); g.lineTo(x + s * 0.2, y); g.moveTo(x - s * 0.05, y - s * 0.32); g.lineTo(x + s * 0.4, y); g.lineTo(x - s * 0.05, y + s * 0.32); g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = s * 0.16; g.strokeStyle = color; g.stroke(); g.restore(); }
    function pip(g, x, y, s, on, Th) { g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); g.fillStyle = on ? Th.accent : 'rgba(30,20,14,0.95)'; g.fill(); g.lineWidth = Math.max(0.7, s * 0.35); g.strokeStyle = on ? 'rgba(255,240,200,0.9)' : 'rgba(150,130,100,0.6)'; g.stroke(); }

    function bez(a, b, portrait) {
      var pts = [], dx = b.x - a.x, dy = b.y - a.y, c1, c2;
      if (portrait) { c1 = { x: a.x, y: a.y + dy * 0.55 }; c2 = { x: b.x, y: b.y - dy * 0.55 }; } else { c1 = { x: a.x + dx * 0.55, y: a.y }; c2 = { x: b.x - dx * 0.55, y: b.y }; }
      for (var i = 0; i <= 24; i++) { var u = i / 24, m = 1 - u; pts.push({ x: m * m * m * a.x + 3 * m * m * u * c1.x + 3 * m * u * u * c2.x + u * u * u * b.x, y: m * m * m * a.y + 3 * m * m * u * c1.y + 3 * m * u * u * c2.y + u * u * u * b.y }); }
      return pts;
    }
    function trim(pts, r0, r1) {   // cut the ends inside the two discs
      var out = pts.filter(function (p) { return Math.hypot(p.x - pts[0].x, p.y - pts[0].y) > r0 && Math.hypot(p.x - pts[pts.length - 1].x, p.y - pts[pts.length - 1].y) > r1; });
      return out.length > 1 ? out : pts;
    }
    function path(g, pts, u) { var n = Math.max(1, Math.round((pts.length - 1) * clamp(u, 0, 1))); g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (var i = 1; i <= n; i++) g.lineTo(pts[i].x, pts[i].y); }
    function at(pts, u) { var f = clamp(u, 0, 1) * (pts.length - 1), i = Math.floor(f), k = f - i, a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)]; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; }

    /* ---------- the hub ---------- */
    function drawHub(g) {
      var Lx = L(), S = Lx.S, Th = T(), t = clock / 1000;
      var k = hub.closing ? 1 - ease(hub.ct / 220) : eout(hub.t / 260), kk = hub.closing ? k : eback(hub.t / 340);
      g.save(); g.globalAlpha = k;
      g.fillStyle = 'rgba(6,4,8,' + P.dim + ')'; g.fillRect(view.x, view.y, view.w, view.h);
      g.fillStyle = rg(g, view.x + view.w / 2, view.y + view.h / 2, view.h * 0.2, view.w * 0.75, ['rgba(0,0,0,0)', 'rgba(0,0,0,0.55)']); g.fillRect(view.x, view.y, view.w, view.h);
      var pn = Lx.panel, cx = pn.x + pn.w / 2, cy = pn.y + pn.h / 2, sc = 0.94 + 0.06 * kk;
      g.translate(cx, cy); g.scale(sc, sc); g.translate(-cx, -cy);
      frame(g, pn, S, 'panel'); drawn.push({ kind: 'panel', x: pn.x, y: pn.y, w: pn.w, h: pn.h });
      // header
      var ty = pn.y + 27 * S;
      var laneX = Lx.portrait ? Lx.wallet.x - 8 * S : Lx.lane.x - 6 * S;   // the spend pop's lane: no header text right of this
      var tw = txt(g, P.title, pn.x + 18 * S, ty, { size: 17 * S, weight: '700', fam: SERIF, color: '#f8e2a6', spacing: 1.6 * S, maxW: laneX - pn.x - 18 * S });
      if (!Lx.portrait && laneX - (pn.x + 30 * S + tw) >= 90 * S) txt(g, P.subtitle, pn.x + 30 * S + tw, ty - 1 * S, { size: 9 * S, color: Th.dim, maxW: laneX - (pn.x + 30 * S + tw) });
      g.beginPath(); g.moveTo(pn.x + 14 * S, pn.y + Lx.head - 2 * S); g.lineTo(pn.x + pn.w - 14 * S, pn.y + Lx.head - 2 * S);
      g.strokeStyle = lg(g, pn.x, 0, pn.x + pn.w, 0, ['rgba(228,178,90,0)', 'rgba(228,178,90,0.75)', 'rgba(228,178,90,0)']); g.lineWidth = 1 * S; g.stroke();
      drawWallet(g, Lx, S, Th);
      drawClose(g, Lx.close, S);
      // tree well
      var tr = Lx.tree; g.save(); rr(g, tr.x, tr.y, tr.w, tr.h, 9 * S); g.fillStyle = Th.well; g.fill(); g.clip();
      g.fillStyle = 'rgba(255,230,190,0.05)';
      for (var gx = tr.x + 8 * S; gx < tr.x + tr.w; gx += 16 * S) for (var gy = tr.y + 8 * S; gy < tr.y + tr.h; gy += 16 * S) g.fillRect(gx, gy, 1.1 * S, 1.1 * S);
      var mcx = tr.x + tr.w / 2, mcy = tr.y + tr.h / 2;
      g.strokeStyle = 'rgba(' + Th.glow + ',0.06)'; g.lineWidth = 1 * S;
      for (var ring = 1; ring <= 3; ring++) { g.beginPath(); g.arc(mcx, mcy, Math.min(tr.w, tr.h) * 0.16 * ring, 0, Math.PI * 2); g.stroke(); }
      g.restore();
      rr(g, tr.x, tr.y, tr.w, tr.h, 9 * S); g.lineWidth = 1 * S; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.stroke();
      rr(g, tr.x + 1 * S, tr.y + 1 * S, tr.w - 2 * S, tr.h - 2 * S, 8 * S); g.strokeStyle = 'rgba(255,220,170,0.08)'; g.stroke();
      // links, then nodes
      nodes.forEach(function (n) { n.requires.forEach(function (q) { drawLink(g, Lx, q, n.id, t, Th); }); });
      nodes.forEach(function (n) { drawNode(g, Lx, n, t, Th); });
      drawReticle(g, Lx, t, Th);
      drawFx(g, Lx, Th);
      drawDetail(g, Lx, Th);
      drawFooter(g, Lx, Th);
      var w = Lx.wallet;
      fx.forEach(function (f) {
        if (f.k !== 'float' || f.t < 0) return; var u = f.t / f.dur;
        g.save(); g.globalAlpha *= 1 - ease((u - 0.5) * 2); var P2 = Lx.portrait, fy = P2 ? w.y + w.h + 13 * S + eout(u) * 6 * S : w.y + w.h * 0.72 - eout(u) * 6 * S;
        g.font = font(11 * S, '700'); var fw = g.measureText(f.text).width + 12 * S, fxr = P2 ? w.x + w.w - 4 * S : Lx.lane.x + Lx.lane.w; if (!P2) fw = Math.min(fw, Lx.lane.w); rr(g, fxr - fw, fy - 10 * S, fw, 14 * S, 7 * S); g.fillStyle = 'rgba(10,6,4,0.85)'; g.fill();
        txt(g, f.text, fxr - 6 * S, fy, { size: 11 * S, weight: '700', color: Th.bad, align: 'right', shadow: false, maxW: P2 ? undefined : Lx.lane.w - 12 * S }); g.restore();
      });
      g.restore();
    }
    function drawWallet(g, Lx, S, Th) {
      var w = Lx.wallet, pulse = fx.some(function (f) { return f.k === 'float' && f.t < 400; }) ? 1 : 0;
      rr(g, w.x, w.y, w.w, w.h, w.h / 2); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fill(); g.lineWidth = 1.2 * S; g.strokeStyle = pulse ? Th.accent : 'rgba(228,178,90,0.7)'; g.stroke();
      icon(g, P.currencyIcon, w.x + 4 * S, w.y + 2 * S, w.h - 4 * S);
      txt(g, fmtNum(walletShown), w.x + w.w - 10 * S, w.y + w.h * 0.7, { size: 13 * S, weight: '700', color: '#fff3d6', align: 'right', maxW: w.w - w.h - 12 * S });
      drawn.push({ kind: 'wallet', x: w.x, y: w.y, w: w.w, h: w.h });
    }
    function drawClose(g, r, S) {
      var cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      g.beginPath(); g.arc(cx, cy, r.w / 2, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fill(); g.lineWidth = 1.2 * S; g.strokeStyle = 'rgba(228,178,90,0.8)'; g.stroke();
      g.beginPath(); g.moveTo(cx - 4 * S, cy - 4 * S); g.lineTo(cx + 4 * S, cy + 4 * S); g.moveTo(cx + 4 * S, cy - 4 * S); g.lineTo(cx - 4 * S, cy + 4 * S);
      g.lineCap = 'round'; g.lineWidth = 2 * S; g.strokeStyle = '#f2dcb0'; g.stroke();
    }
    function drawLink(g, Lx, a, b, t, Th) {
      var S = Lx.S, pa = Lx.pos[a], pb = Lx.pos[b]; if (!pa || !pb) return;
      var pts = trim(bez(pa, pb, Lx.portrait), Lx.R + 3 * S, Lx.R + 3 * S), oa = (st.owned[a] | 0) > 0, ob = (st.owned[b] | 0) > 0;
      var ig = null; fx.forEach(function (f) { if (f.k === 'ignite' && f.from === a && f.to === b) ig = f; });
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      path(g, pts, 1); g.lineWidth = 6 * S; g.strokeStyle = 'rgba(0,0,0,0.55)'; g.stroke();
      var u = ig ? clamp(ig.t / ig.dur, 0, 1) : 1;
      if (oa && ob && !(ig && u < 1)) {
        path(g, pts, 1); g.shadowColor = 'rgba(' + Th.glow + ',0.9)'; g.shadowBlur = 8 * S; g.lineWidth = 2.8 * S; g.strokeStyle = Th.accent; g.stroke(); g.shadowBlur = 0;
        path(g, pts, 1); g.lineWidth = 1 * S; g.strokeStyle = 'rgba(255,248,225,0.85)'; g.stroke();
        if (P.flow === 'on' && !reduced()) for (var q = 0; q < 2; q++) { var p = at(pts, ((t * 0.45 + q / 2) % 1)); g.beginPath(); g.arc(p.x, p.y, 2.4 * S, 0, Math.PI * 2); g.fillStyle = rg(g, p.x, p.y, 0, 2.4 * S, ['rgba(255,255,240,0.95)', 'rgba(' + Th.glow + ',0)']); g.fill(); }
      } else if (oa) {
        path(g, pts, 1); g.lineWidth = 2 * S; g.setLineDash([5 * S, 4 * S]); g.lineDashOffset = reduced() ? 0 : -t * 14 * S; g.strokeStyle = 'rgba(' + Th.glow + ',0.62)'; g.stroke(); g.setLineDash([]);
      } else {
        path(g, pts, 1); g.lineWidth = 1.5 * S; g.setLineDash([1.5 * S, 4 * S]); g.strokeStyle = 'rgba(190,170,140,0.32)'; g.stroke(); g.setLineDash([]);
      }
      if (ig && ig.t > 0 && u < 1) {
        path(g, pts, u); g.shadowColor = 'rgba(' + Th.glow + ',1)'; g.shadowBlur = 10 * S; g.lineWidth = 3 * S; g.strokeStyle = Th.accent; g.stroke(); g.shadowBlur = 0;
        var hp = at(pts, u); g.beginPath(); g.arc(hp.x, hp.y, 7 * S, 0, Math.PI * 2); g.fillStyle = rg(g, hp.x, hp.y, 0, 7 * S, ['rgba(255,255,255,1)', 'rgba(' + Th.glow + ',0.6)', 'rgba(' + Th.glow + ',0)']); g.fill();
      }
      g.restore();
    }
    function drawNode(g, Lx, n, t, Th) {
      var S = Lx.S, p = Lx.pos[n.id], Rr = Lx.R, s = statusOf(n.id), r = st.owned[n.id] | 0, owned = r > 0, A = anim[n.id] || {};
      var x = p.x, y = p.y, sel = n.id === hub.sel, state = s.state;
      if (hub.denyId === n.id && hub.deny < 320) x += Math.sin(hub.deny / 22) * 3 * S * (1 - hub.deny / 320);
      var pop = A.pop != null && A.pop > 0 && A.pop < 520 ? 1 + 0.2 * Math.sin(Math.PI * A.pop / 520) : 1;
      var lit = A.lit != null && A.lit < 900 ? 1 - A.lit / 900 : 0;
      var Rn = Rr * pop * (1 + 0.12 * lit);
      g.save();
      g.beginPath(); g.ellipse(x, y + Rn * 0.9, Rn * 0.95, Rn * 0.32, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fill();
      if (owned) { var br = 0.75 + 0.25 * Math.sin(t * 2.2 + n.col); g.beginPath(); g.arc(x, y, Rn * 2.1, 0, Math.PI * 2); g.fillStyle = rg(g, x, y, Rn * 0.6, Rn * 2.1, ['rgba(' + Th.glow + ',' + (0.42 * br + 0.4 * lit) + ')', 'rgba(' + Th.glow + ',0)']); g.fill(); }
      if (state === 'affordable' && !reduced()) { var ph = (t * 0.9) % 1; g.beginPath(); g.arc(x, y, Rn * (1.15 + ph * 0.55), 0, Math.PI * 2); g.lineWidth = 1.6 * S; g.strokeStyle = 'rgba(' + Th.glow + ',' + (0.75 * (1 - ph)) + ')'; g.stroke(); }
      var M = owned || state === 'affordable' ? GOLD : state === 'short' ? STEEL : IRON;
      g.beginPath(); g.arc(x, y, Rn, 0, Math.PI * 2); g.fillStyle = lg(g, x - Rn, y - Rn, x + Rn, y + Rn, [M[0], M[1], M[2], M[3]]); g.fill();
      g.lineWidth = 1.3 * S; g.strokeStyle = 'rgba(8,4,2,0.95)'; g.stroke();
      var ir = Rn * 0.76; g.beginPath(); g.arc(x, y, ir, 0, Math.PI * 2);
      g.fillStyle = owned ? rg(g, x, y - ir * 0.3, ir * 0.1, ir * 1.1, [Th.discHi, Th.disc, '#120806']) : state === 'locked' ? rg(g, x, y - ir * 0.3, ir * 0.1, ir * 1.1, ['#2a2420', '#14100e', '#0a0807']) : rg(g, x, y - ir * 0.3, ir * 0.1, ir * 1.1, ['#3a3430', '#1c1714', '#0c0908']);
      g.fill(); g.lineWidth = 1 * S; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.stroke();
      g.beginPath(); g.arc(x, y, ir - 1.2 * S, Math.PI * 1.08, Math.PI * 1.7); g.lineWidth = 1.2 * S; g.strokeStyle = 'rgba(255,255,255,' + (owned ? 0.35 : 0.14) + ')'; g.stroke();
      var is = ir * 1.36; icon(g, n.icon, x - is / 2, y - is / 2, is, state === 'locked');
      if (lit > 0) { g.globalCompositeOperation = 'lighter'; g.beginPath(); g.arc(x, y, ir, 0, Math.PI * 2); g.fillStyle = 'rgba(255,240,200,' + (0.55 * lit) + ')'; g.fill(); g.globalCompositeOperation = 'source-over'; }
      if (n.ranks > 1) { var pw = 6.2 * S, px0 = x - (n.ranks - 1) * pw / 2; for (var i = 0; i < n.ranks; i++) pip(g, px0 + i * pw, y - Rn - 1 * S, 2.3 * S, i < r, Th); }
      var lockA = state === 'locked' ? 1 : (A.pop != null && A.pop > -620 && A.pop < 300 ? 1 - clamp((A.pop + 0) / 300, 0, 1) : 0);
      if (lockA > 0) { g.save(); g.globalAlpha *= lockA; var lsz = 9 * S * (1 + (state === 'locked' ? 0 : (1 - lockA) * 0.6)); lockGlyph(g, x + Rn * 0.68, y + Rn * 0.62, lsz); g.restore(); }
      // tag under the node: cost, or a check when fully kindled
      var tagY = y + Rn + 4 * S;
      if (state === 'max') {
        g.beginPath(); g.arc(x, tagY + 5 * S, 6 * S, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fill(); g.lineWidth = 1 * S; g.strokeStyle = Th.accent; g.stroke(); check(g, x, tagY + 5 * S, 7 * S, Th.good);
        drawn.push({ kind: 'tag', x: x - 6 * S, y: tagY - 1 * S, w: 12 * S, h: 12 * S });
      } else {
        var c = fmtNum(s.cost); g.font = font(9.5 * S, '700'); var cw = g.measureText(c).width + 18 * S, ch = 13 * S, tx = x - cw / 2;
        rr(g, tx, tagY, cw, ch, ch / 2); g.fillStyle = 'rgba(8,5,4,0.82)'; g.fill(); g.lineWidth = 0.9 * S;
        g.strokeStyle = state === 'affordable' ? Th.accent : state === 'short' ? 'rgba(255,96,80,0.7)' : 'rgba(150,130,110,0.35)'; g.stroke();
        icon(g, P.currencyIcon, tx + 2.5 * S, tagY + 1.5 * S, 10 * S, state === 'locked');
        txt(g, c, tx + cw - 5 * S, tagY + 9.9 * S, { size: 9.5 * S, weight: '700', align: 'right', color: state === 'affordable' ? '#fff0cf' : state === 'short' ? '#ff5a4a' : Th.faint, shadow: false });
        drawn.push({ kind: 'tag', x: tx, y: tagY, w: cw, h: ch });
      }
      if (P.labels === 'on' && sel) {
        var lab = n.name.toUpperCase(); g.font = font(8.5 * S, '700'); var lmax = Math.max(60 * S, Math.min(110 * S, Lx.R * 5)); if (g.measureText(lab).width > lmax) { while (lab.length > 1 && g.measureText(lab + '...').width > lmax) lab = lab.slice(0, -1).replace(/\s+$/, ''); lab += '...'; } var lw = g.measureText(lab).width + 12 * S, lx = clamp(x - lw / 2, Lx.tree.x + 3 * S, Lx.tree.x + Lx.tree.w - lw - 3 * S), ly = y - Rn - (n.ranks > 1 ? 24 : 20) * S; if (ly - 2 * S < Lx.tree.y + 2 * S) ly = y + Rn + 22 * S;
        rr(g, lx, ly - 2 * S, lw, 12 * S, 6 * S); g.fillStyle = 'rgba(10,6,4,0.88)'; g.fill(); g.lineWidth = 0.8 * S; g.strokeStyle = 'rgba(228,178,90,0.65)'; g.stroke();
        txt(g, lab, lx + lw / 2, ly + 7 * S, { size: 8.5 * S, weight: '700', align: 'center', color: '#fbe9c6', shadow: false, spacing: 0.4 * S });
        drawn.push({ kind: 'label', x: lx, y: ly - 2 * S, w: lw, h: 12 * S });
      }
      drawn.push({ kind: 'node', id: n.id, state: state, x: x - Rn, y: y - Rn, w: Rn * 2, h: Rn * 2 });
      g.restore();
    }
    function drawReticle(g, Lx, t, Th) {
      if (!hub.sel || !Lx.pos[hub.sel]) return;
      var S = Lx.S, x = hub.selX, y = hub.selY, r = Lx.R + 5 * S + (reduced() ? 0 : Math.sin(t * 4) * 1.2 * S);
      g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.lineWidth = 1.2 * S; g.strokeStyle = 'rgba(255,236,190,0.55)'; g.stroke();
      for (var i = 0; i < 2; i++) {
        var sx = i ? 1 : -1, bx = x + sx * (r + 2 * S), h2 = 7 * S;
        g.beginPath(); g.moveTo(bx - sx * 3 * S, y - h2); g.lineTo(bx, y - h2 + 2 * S); g.lineTo(bx, y + h2 - 2 * S); g.lineTo(bx - sx * 3 * S, y + h2);
        g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = 3.6 * S; g.strokeStyle = 'rgba(8,4,2,0.9)'; g.stroke(); g.lineWidth = 1.8 * S; g.strokeStyle = GOLD[0]; g.stroke();
        g.beginPath(); g.moveTo(bx + sx * 2.5 * S, y - 3 * S); g.lineTo(bx + sx * 6 * S, y); g.lineTo(bx + sx * 2.5 * S, y + 3 * S); g.closePath(); g.fillStyle = GOLD[1]; g.fill(); g.lineWidth = 0.8 * S; g.strokeStyle = 'rgba(8,4,2,0.9)'; g.stroke();
      }
      g.restore();
    }
    function drawFx(g, Lx, Th) {
      var S = Lx.S;
      g.save(); g.globalCompositeOperation = 'lighter';
      fx.forEach(function (f) {
        if (f.t < 0) return; var u = f.t / f.dur;
        if (f.k === 'burst') {
          if (u < 0.3) { var fu = u / 0.3; g.beginPath(); g.arc(f.x, f.y, Lx.R * (1 + fu * 0.6), 0, Math.PI * 2); g.fillStyle = 'rgba(255,250,235,' + (0.85 * (1 - fu)) + ')'; g.fill(); }
          g.beginPath(); g.arc(f.x, f.y, Lx.R * (1 + eout(u) * 1.9), 0, Math.PI * 2); g.lineWidth = 3 * S * (1 - u) + 0.5; g.strokeStyle = 'rgba(' + Th.glow + ',' + (0.9 * (1 - u)) + ')'; g.stroke();
        } else if (f.k === 'spark') {
          var a = 1 - u; g.beginPath(); g.arc(f.x, f.y, (1.1 + 1.6 * a) * S, 0, Math.PI * 2); g.fillStyle = 'rgba(255,' + Math.round(200 + 50 * a) + ',' + Math.round(120 + 100 * a) + ',' + a + ')'; g.fill();
        }
      });
      g.restore();
    }
    function wrap(g, s, maxW, f) {
      g.font = font(f.size, f.weight); var out = [], line = '';
      String(s).split(/\s+/).forEach(function (w) { var tryL = line ? line + ' ' + w : w; if (g.measureText(tryL).width > maxW && line) { out.push(line); line = w; } else line = tryL; });
      if (line) out.push(line); return out;
    }
    function rich(g, s, x, y, f, Th) {   // numbers and percentages drawn in the accent colour
      var parts = String(s).split(/([+-]?\d+(?:\.\d+)?%?)/), cx = x;
      parts.forEach(function (p, i) { if (!p) return; var isN = i % 2 === 1; cx += txt(g, p, cx, y, { size: f.size, weight: isN ? '700' : f.weight, color: isN ? Th.accent : f.color, shadow: false, track: false }); });
      texts.push({ x: x, y: y - f.size * 0.78, w: cx - x, h: f.size, s: String(s).slice(0, 24) });
    }
    function nodeText(n, rank) {
      var keys = Object.keys(n.effects || {}), k0 = keys[0], v = k0 != null ? n.effects[k0] : null, nextRank = Math.min(rank + 1, n.ranks);
      var val = v == null ? '' : isNum(v) || Array.isArray(v) ? fmtVal(R.effectAt(v, nextRank) - R.effectAt(v, nextRank - 1)) : String(v);
      var tot = v == null ? '' : isNum(v) || Array.isArray(v) ? fmtVal(R.effectAt(v, nextRank)) : String(v);
      var s = n.text || keys.map(function (k) { var e = n.effects[k]; return (isNum(e) || Array.isArray(e) ? fmtVal(R.effectAt(e, 1)) + ' ' : '') + words((o.labels || {})[k] || k) + (isNum(e) || Array.isArray(e) ? '' : ': ' + e); }).join(', ') + '.';
      return s.replace(/\{value\}/g, val.replace(/^[+-]/, '')).replace(/\{total\}/g, tot.replace(/^[+-]/, ''));
    }
    function drawDetail(g, Lx, Th) {
      var S = Lx.S, d = Lx.det, n = I[hub.sel]; frame(g, d, S, 'card'); drawn.push({ kind: 'detail', x: d.x, y: d.y, w: d.w, h: d.h });
      if (!n) return;
      var s = statusOf(n.id), r = st.owned[n.id] | 0, x = d.x + 12 * S, w = d.w - 24 * S, y = d.y + 14 * S;
      var ib = 34 * S, iy = y;
      g.beginPath(); g.arc(x + ib / 2, iy + ib / 2, ib / 2, 0, Math.PI * 2); g.fillStyle = rg(g, x + ib / 2, iy + ib * 0.35, 1, ib * 0.6, [r > 0 ? Th.discHi : '#3a3430', '#120806']); g.fill();
      g.lineWidth = 1.4 * S; g.strokeStyle = r > 0 || s.state === 'affordable' ? GOLD[1] : '#6e655c'; g.stroke();
      icon(g, n.icon, x + ib * 0.14, iy + ib * 0.14, ib * 0.72, s.state === 'locked');
      var nx = x + ib + 8 * S, nw = w - ib - 8 * S;
      var nameLines = wrap(g, n.name.toUpperCase(), nw, { size: 11.5 * S, weight: '700' }).slice(0, 2);
      nameLines.forEach(function (ln, i) { txt(g, ln, nx, iy + (nameLines.length > 1 ? 10.5 : 17) * S + i * 12 * S, { size: (nameLines.length > 1 ? 10.5 : 11.5) * S, weight: '700', fam: SERIF, color: '#fbe7bf', spacing: 0.5 * S, maxW: nw }); });
      var rankTxt = n.ranks > 1 ? 'RANK ' + r + ' / ' + n.ranks : s.state === 'max' ? 'KINDLED' : s.state === 'locked' ? 'SEALED' : 'NOT YET KINDLED';
      txt(g, rankTxt, nx, iy + ib + 1 * S, { size: 8.5 * S, weight: '700', color: s.state === 'max' || r > 0 ? Th.good : Th.faint, spacing: 0.6 * S, maxW: nw });
      y = iy + ib + 14 * S;
      g.beginPath(); g.moveTo(x, y - 4 * S); g.lineTo(x + w, y - 4 * S); g.lineWidth = 0.8 * S; g.strokeStyle = 'rgba(228,178,90,0.35)'; g.stroke();
      var body = nodeText(n, r), lines = wrap(g, body, w, { size: 10 * S, weight: '400' }), lh = 13 * S, maxBodyY = Lx.btn.y - 34 * S;
      for (var i = 0; i < lines.length && y + 10 * S < maxBodyY; i++) { rich(g, lines[i], x, y + 9 * S, { size: 10 * S, weight: '400', color: Th.text }, Th); y += lh; }
      y += 4 * S;
      if (n.requires.length && y + 10 * S < Lx.btn.y - 6 * S) {
        txt(g, 'REQUIRES', x, y + 8 * S, { size: 8 * S, weight: '700', color: Th.faint, spacing: 0.8 * S }); y += 12 * S;
        n.requires.forEach(function (q) {
          if (y + 10 * S > Lx.btn.y - 4 * S) return; var ok = (st.owned[q] | 0) > 0;
          if (ok) check(g, x + 5 * S, y + 5 * S, 8 * S, Th.good); else lockGlyph(g, x + 5 * S, y + 4 * S, 8 * S);
          txt(g, I[q] ? I[q].name : q, x + 14 * S, y + 8.5 * S, { size: 9.5 * S, weight: ok ? '400' : '700', color: ok ? Th.dim : Th.bad, maxW: w - 16 * S }); y += 12 * S;
        });
      }
      // the change this boon makes to its stat for the next run
      var ek = Object.keys(n.effects || {})[0], ev = ek != null ? n.effects[ek] : null;
      if (s.state !== 'max' && (isNum(ev) || Array.isArray(ev)) && y + 30 * S < Lx.btn.y - 60 * S) {
        var cur = bonuses()[ek] || 0, aft = Math.round((cur + R.effectAt(ev, r + 1) - R.effectAt(ev, r)) * 1e6) / 1e6, lab2 = words((o.labels || {})[ek] || ek).toUpperCase();
        y += 6 * S; txt(g, 'NEXT RUN, WITH THIS BOON', x, y + 8 * S, { size: 8 * S, weight: '700', color: Th.faint, spacing: 0.8 * S, maxW: w });
        rr(g, x, y + 13 * S, w, 18 * S, 9 * S); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fill(); g.lineWidth = 0.8 * S; g.strokeStyle = 'rgba(' + Th.glow + ',0.4)'; g.stroke();
        icon(g, n.icon, x + 3 * S, y + 15 * S, 14 * S);
        var cx3 = x + 21 * S; cx3 += txt(g, cur ? fmtVal(cur) : '0', cx3, y + 25.5 * S, { size: 10 * S, weight: '700', color: Th.dim, shadow: false }) + 5 * S;
        arrow(g, cx3 + 5 * S, y + 22 * S, 9 * S, Th.accent); cx3 += 14 * S;
        cx3 += txt(g, fmtVal(aft), cx3, y + 25.5 * S, { size: 10 * S, weight: '700', color: Th.accent, shadow: false }) + 5 * S;
        txt(g, lab2, cx3, y + 25.5 * S, { size: 9 * S, weight: '700', color: '#f3dfb8', shadow: false, maxW: x + w - cx3 - 6 * S });
        y += 36 * S;
      }
      // what the next run gets: every kindled boon, summed
      var chips = chipList(bonuses()), cols2 = Lx.portrait ? 3 : 2, top = Lx.btn.y - 20 * S - Math.ceil(chips.length / cols2) * 16 * S;
      if (chips.length && top >= y + 2 * S) {
        g.beginPath(); g.moveTo(x, top - 2 * S); g.lineTo(x + w, top - 2 * S); g.lineWidth = 0.8 * S; g.strokeStyle = 'rgba(228,178,90,0.3)'; g.stroke();
        txt(g, 'NEXT RUN STARTS WITH', x, top + 9 * S, { size: 8 * S, weight: '700', color: Th.faint, spacing: 0.8 * S, maxW: w });
        var cw2 = (w - 6 * S * (cols2 - 1)) / cols2;
        chips.forEach(function (c, i) {
          var cx2 = x + (i % cols2) * (cw2 + 6 * S), cy2 = top + 14 * S + Math.floor(i / cols2) * 16 * S; if (cy2 + 14 * S > Lx.btn.y - 4 * S) return;
          rr(g, cx2, cy2, cw2, 14 * S, 7 * S); g.fillStyle = 'rgba(0,0,0,0.42)'; g.fill(); g.lineWidth = 0.7 * S; g.strokeStyle = 'rgba(' + Th.glow + ',0.45)'; g.stroke();
          icon(g, c.icon, cx2 + 2 * S, cy2 + 1.5 * S, 11 * S);
          txt(g, c.text, cx2 + 15 * S, cy2 + 10 * S, { size: 8.3 * S, weight: '700', color: '#f3dfb8', shadow: false, maxW: cw2 - 18 * S });
        });
      }
      // the action button
      var b = Lx.btn, can = s.state === 'affordable', shake = hub.denyId === n.id && hub.deny < 320 ? Math.sin(hub.deny / 22) * 3 * S * (1 - hub.deny / 320) : 0;
      var bx = b.x + shake;
      rr(g, bx, b.y + 2 * S, b.w, b.h, 6 * S); g.fillStyle = 'rgba(0,0,0,0.55)'; g.fill();
      rr(g, bx, b.y, b.w, b.h, 6 * S);
      g.fillStyle = can ? lg(g, 0, b.y, 0, b.y + b.h, ['#ffcf7a', '#e08a2a', '#9a4a12']) : s.state === 'max' ? lg(g, 0, b.y, 0, b.y + b.h, ['#4c6a3e', '#24361c']) : lg(g, 0, b.y, 0, b.y + b.h, ['#4a423c', '#221c18']);
      g.fill(); g.lineWidth = 1.2 * S; g.strokeStyle = can ? '#fff0c0' : 'rgba(180,160,130,0.5)'; g.stroke();
      if (can && !reduced()) { g.save(); rr(g, bx, b.y, b.w, b.h, 6 * S); g.clip(); var sx = bx + ((clock / 1600) % 1.6) * b.w - b.w * 0.3; g.fillStyle = lg(g, sx, 0, sx + b.w * 0.3, 0, ['rgba(255,255,255,0)', 'rgba(255,255,255,0.35)', 'rgba(255,255,255,0)']); g.fillRect(bx, b.y, b.w, b.h); g.restore(); }
      var by = b.y + b.h * 0.66, label, col = can ? '#2a1404' : s.state === 'max' ? '#d8f2c6' : Th.dim;
      if (hub.msg && hub.denyId === n.id && hub.msgT < 1800) { label = hub.msg; col = Th.bad; }
      else label = s.state === 'max' ? 'FULLY KINDLED' : s.state === 'locked' ? 'SEALED' : s.state === 'short' ? 'NEED ' + fmtNum(s.need) + ' MORE' : P.buyVerb;
      var showCost = s.state === 'affordable' || s.state === 'short';
      var kw = (!Lx.portrait && can) ? keycap(g, bx + 7 * S, b.y + (b.h - 14 * S) / 2, 'Z', S) + 6 * S : 0;
      var tx = bx + kw + (b.w - kw - (showCost ? 44 * S : 0)) / 2;
      txt(g, label, tx + (kw ? 4 * S : 0), by, { size: 10.5 * S, weight: '700', color: col, align: 'center', shadow: can ? false : undefined, spacing: 0.8 * S, maxW: b.w - kw - (showCost ? 52 * S : 14 * S) });
      if (showCost) {
        g.beginPath(); g.moveTo(bx + b.w - 46 * S, b.y + 5 * S); g.lineTo(bx + b.w - 46 * S, b.y + b.h - 5 * S); g.lineWidth = 0.8 * S; g.strokeStyle = can ? 'rgba(80,30,0,0.5)' : 'rgba(200,180,150,0.25)'; g.stroke();
        icon(g, P.currencyIcon, bx + b.w - 42 * S, b.y + (b.h - 13 * S) / 2, 13 * S);
        txt(g, fmtNum(s.cost), bx + b.w - 7 * S, by, { size: 10.5 * S, weight: '700', color: can ? '#2a1404' : Th.bad, align: 'right', shadow: can ? false : undefined });
      }
      drawn.push({ kind: 'button', x: b.x, y: b.y, w: b.w, h: b.h });
    }
    function drawFooter(g, Lx, Th) {
      var S = Lx.S, pn = Lx.panel, y = pn.y + pn.h - Lx.foot + 3 * S, x = pn.x + 18 * S;
      if (Lx.portrait) { txt(g, 'TAP A BOON TO READ IT, TAP AGAIN TO ' + P.buyVerb, pn.x + pn.w / 2, y + 11 * S, { size: 8.5 * S, weight: '700', color: Th.faint, align: 'center', spacing: 0.6 * S, maxW: pn.w - 30 * S }); return; }
      [['<>', 'CHOOSE'], ['Z', P.buyVerb], ['X', 'LEAVE']].forEach(function (k) {
        var kw = keycap(g, x, y, k[0] === '<>' ? '\u2190\u2192' : k[0], S); x += kw + 5 * S;
        x += txt(g, k[1], x, y + 10.5 * S, { size: 8.5 * S, weight: '700', color: Th.dim, spacing: 0.6 * S }) + 14 * S;
      });
      var own = nodes.filter(function (n) { return (st.owned[n.id] | 0) > 0; }).length;
      txt(g, own + ' / ' + nodes.length + ' BOONS  \u00b7  ' + (st.runs ? 'RUN ' + st.runs : 'FIRST RUN AHEAD'), pn.x + pn.w - 18 * S, y + 10.5 * S, { size: 8.5 * S, weight: '700', color: Th.faint, align: 'right', spacing: 0.6 * S });
    }

    /* ---------- the run-end summary and the run-start banner (not modal) ---------- */
    function obstacles() { var r = call(o.uiRects); return Array.isArray(r) ? r.filter(function (q) { return q && isNum(q.x) && isNum(q.y) && isNum(q.w) && isNum(q.h); }) : []; }
    function place(w, h, cands, S) {
      var obs = obstacles(), best = null, bs = 1e18;
      cands.forEach(function (c) {
        var r = { x: c[0], y: c[1], w: w, h: h }; if (r.x < view.x || r.y < view.y || r.x + w > view.x + view.w || r.y + h > view.y + view.h) return;
        var a = 0; obs.forEach(function (q) { a += area(r, { x: q.x - 6 * S, y: q.y - 6 * S, w: q.w + 12 * S, h: q.h + 12 * S }); });
        if (a < bs) { bs = a; best = r; }
      });
      best = best || { x: view.x + (view.w - w) / 2, y: view.y + (view.h - h) / 2, w: w, h: h }; best.overlap = bs; return best;
    }
    function drawSummary(g) {
      var Lx = L(), S = Lx.S, Th = T(), tm = sumTiming(), n = sum.lines.length, lh = 19 * S;
      var w0 = Math.min(Lx.portrait ? view.w - 24 * S : 240 * S, view.w - 16 * S), h = 40 * S + n * lh + (sum.extra > 0 ? lh : 0) + 72 * S, r = null;
      if (sum.rect && isNum(sum.rect.x)) r = { x: sum.rect.x, y: sum.rect.y, w: num(sum.rect.w, w0), h: h };
      else if (sum.at && sum.t > 320) r = sum.at;            // the place is chosen while it fades in, then it stays put
      else {
        var vx = view.x, vy = view.y, vw = view.w, vh = view.h;
        [w0, 204 * S, 176 * S].forEach(function (w) {
          if (w > w0 + 0.1 || (r && r.overlap === 0)) return;
          var m = (w < w0 ? 6 : 12) * S, q = place(w, h, [[vx + vw - w - m, vy + (vh - h) / 2], [vx + m, vy + (vh - h) / 2], [vx + (vw - w) / 2, vy + vh - h - m], [vx + (vw - w) / 2, vy + m], [vx + vw - w - m, vy + m], [vx + vw - w - m, vy + vh - h - m], [vx + m, vy + vh - h - m], [vx + (vw - w) / 2, vy + (vh - h) / 2]], S);
          if (!r || q.overlap < r.overlap - 1) r = q;
        });
        sum.at = r;
      }
      var w = r.w, narrow = w < 220 * S; var k = eout(sum.t / 280);
      g.save(); g.globalAlpha *= k; g.translate(0, (1 - k) * 10 * S);
      frame(g, r, S, 'summary'); drawn.push({ kind: 'summary', x: r.x, y: r.y, w: r.w, h: r.h });
      var x = r.x + 14 * S, xr = r.x + w - 14 * S, y = r.y + 24 * S;
      txt(g, sum.title, r.x + w / 2, y, { size: 13 * S, weight: '700', fam: SERIF, color: '#f8e2a6', align: 'center', spacing: 1.2 * S, maxW: w - 30 * S });
      y += 9 * S; g.beginPath(); g.moveTo(x, y); g.lineTo(xr, y); g.strokeStyle = lg(g, x, 0, xr, 0, ['rgba(228,178,90,0)', 'rgba(228,178,90,0.8)', 'rgba(228,178,90,0)']); g.lineWidth = 1 * S; g.stroke();
      y += 5 * S;
      var rows = sum.lines.map(function (L0) { return { label: L0.label, detail: L0.detail, amount: L0.amount }; });
      if (sum.extra > 0) rows.push({ label: P.earnLabel, detail: '+' + Math.round(sum.pct * 100) + '%', amount: sum.extra, bonus: true });
      rows.forEach(function (row, i) {
        var t0 = tm.lineAt(i), u = (sum.t - t0) / 220; if (u <= 0) return;
        var a = clamp(u, 0, 1), cu = clamp((sum.t - t0) / Math.max(1, P.countMs), 0, 1), val = Math.floor(row.amount * eout(cu) + 1e-9), yy = y + i * lh + 13 * S;
        g.save(); g.globalAlpha *= a; var dx = (1 - eout(a)) * -12 * S;
        if (row.bonus) { rr(g, x - 6 * S, yy - 12 * S, w - 16 * S, lh - 2 * S, 4 * S); g.fillStyle = 'rgba(' + Th.glow + ',0.12)'; g.fill(); }
        txt(g, row.label + (narrow && row.bonus ? ' ' + row.detail : ''), x + dx, yy, { size: 10.5 * S, weight: row.bonus ? '700' : '400', color: row.bonus ? Th.accent : Th.text, maxW: narrow ? w - 78 * S : w * 0.44 });
        if (row.detail && !narrow) txt(g, row.detail, xr - 58 * S, yy, { size: 9 * S, color: Th.faint, align: 'right', maxW: w * 0.24 });
        icon(g, P.currencyIcon, xr - 12 * S, yy - 10 * S, 12 * S);
        txt(g, '+' + fmtNum(val), xr - 15 * S, yy, { size: 11 * S, weight: '700', color: '#fff0cf', align: 'right' });
        g.restore();
      });
      y += rows.length * lh + 6 * S;
      g.beginPath(); g.moveTo(x, y); g.lineTo(xr, y); g.strokeStyle = 'rgba(228,178,90,0.45)'; g.lineWidth = 0.8 * S; g.stroke();
      var cx = r.x + w / 2; g.beginPath(); g.moveTo(cx, y - 3 * S); g.lineTo(cx + 3 * S, y); g.lineTo(cx, y + 3 * S); g.lineTo(cx - 3 * S, y); g.closePath(); g.fillStyle = GOLD[1]; g.fill();
      var tu = clamp((sum.t - tm.totalAt) / Math.max(1, P.countMs), 0, 1), tv = Math.floor(sum.total * eout(tu) + 1e-9), done = sum.t >= tm.totalAt + P.countMs;
      if (sum.t >= tm.totalAt) {
        var ty2 = y + 26 * S;
        txt(g, 'TOTAL', x, ty2 - 2 * S, { size: 10 * S, weight: '700', color: Th.dim, spacing: 1.2 * S });
        if (done && !reduced()) { var gl = clamp(1 - (sum.t - tm.totalAt - P.countMs) / 900, 0, 1); g.save(); g.globalCompositeOperation = 'lighter'; g.beginPath(); g.arc(xr - 30 * S, ty2 - 7 * S, 26 * S, 0, Math.PI * 2); g.fillStyle = rg(g, xr - 30 * S, ty2 - 7 * S, 0, 26 * S, ['rgba(' + Th.glow + ',' + (0.2 + 0.4 * gl) + ')', 'rgba(' + Th.glow + ',0)']); g.fill(); g.restore(); }
        icon(g, P.currencyIcon, xr - 18 * S, ty2 - 17 * S, 18 * S);
        txt(g, '+' + fmtNum(tv), xr - 22 * S, ty2, { size: 19 * S, weight: '700', fam: SERIF, color: done ? Th.accent : '#fff0cf', align: 'right' });
      }
      if (sum.t >= tm.walletAt) {
        var wu = clamp((sum.t - tm.walletAt) / Math.max(1, P.countMs), 0, 1), wv = Math.round(sum.from + (sum.to - sum.from) * eout(wu)), wy = y + 50 * S;
        rr(g, x - 4 * S, wy - 12 * S, w - 20 * S, 17 * S, 8 * S); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fill();
        txt(g, narrow ? P.storeLabel : String(P.currency).toUpperCase() + ' ' + P.storeLabel, x + 4 * S, wy, { size: 8.5 * S, weight: '700', color: Th.faint, spacing: 0.6 * S, maxW: w * 0.42 });
        var vx2 = xr - 6 * S; txt(g, fmtNum(wv), vx2, wy, { size: 10.5 * S, weight: '700', color: '#fff3d6', align: 'right' });
        g.font = font(10.5 * S, '700'); var vw = g.measureText(fmtNum(sum.to)).width;
        arrow(g, vx2 - vw - 10 * S, wy - 3.5 * S, 9 * S, Th.accent);
        txt(g, fmtNum(sum.from), vx2 - vw - 18 * S, wy, { size: 10.5 * S, weight: '400', color: Th.dim, align: 'right' });
      }
      g.restore();
    }
    function drawBanner(g) {
      var Lx = L(), S = Lx.S, Th = T(), u = ban.t, k = u < 300 ? eout(u / 300) : u > P.bannerMs ? 1 - ease((u - P.bannerMs) / 500) : 1;
      if (k <= 0) return;
      g.save(); g.font = font(9.5 * S, '700');
      var chips = ban.chips.map(function (c) { return { c: c, w: g.measureText(c.text).width + 26 * S }; }), gap = 6 * S;
      var maxRow = view.w - 40 * S, rows = [[]], rw = [0];
      chips.forEach(function (c) { var i = rows.length - 1; if (rw[i] + c.w + (rows[i].length ? gap : 0) > maxRow && rows[i].length) { rows.push([]); rw.push(0); i++; } rw[i] += c.w + (rows[i].length ? gap : 0); rows[i].push(c); });
      var w = Math.min(view.w - 16 * S, Math.max(200 * S, Math.max.apply(null, rw) + 28 * S)), h = 30 * S + rows.length * 21 * S;
      var r = place(w, h, [[view.x + (view.w - w) / 2, view.y + 14 * S], [view.x + (view.w - w) / 2, view.y + 54 * S], [view.x + (view.w - w) / 2, view.y + view.h * 0.3], [view.x + (view.w - w) / 2, view.y + view.h - h - 14 * S]], S);
      g.globalAlpha *= k; g.translate(0, (1 - k) * -10 * S);
      frame(g, r, S, 'card'); drawn.push({ kind: 'banner', x: r.x, y: r.y, w: r.w, h: r.h });
      txt(g, 'RUN ' + ban.run + '  \u00b7  BOONS KINDLED', r.x + w / 2, r.y + 18 * S, { size: 11 * S, weight: '700', fam: SERIF, color: '#f8e2a6', align: 'center', spacing: 1.2 * S, maxW: w - 20 * S });
      rows.forEach(function (row, ri) {
        var x = r.x + (w - rw[ri]) / 2, y = r.y + 26 * S + ri * 21 * S;
        row.forEach(function (c, ci) {
          var cu = clamp((u - 260 - (ri * 3 + ci) * 110) / 260, 0, 1); if (cu <= 0) { x += c.w + gap; return; }
          g.save(); g.globalAlpha *= cu; var sc = 0.86 + 0.14 * eout(cu), cx = x + c.w / 2, cy = y + 8 * S; g.translate(cx, cy); g.scale(sc, sc); g.translate(-cx, -cy);
          rr(g, x, y, c.w, 16 * S, 8 * S); g.fillStyle = 'rgba(10,6,4,0.85)'; g.fill(); g.lineWidth = 1 * S; g.strokeStyle = Th.accent; g.stroke();
          icon(g, c.c.icon, x + 3 * S, y + 2 * S, 12 * S);
          txt(g, c.c.text, x + 18 * S, y + 11.5 * S, { size: 9.5 * S, weight: '700', color: '#fbe7c2', shadow: false });
          g.restore(); x += c.w + gap;
        });
      });
      g.restore();
    }
    function drawEntry(g) {
      var Lx = L(), S = Lx.S, Th = T(), lab = P.entryLabel;
      g.save(); g.font = font(11 * S, '700'); var nw = g.measureText(fmtNum(walletShown)).width; g.font = font(8.5 * S, '700'); var lw = g.measureText(lab).width;
      var w = 30 * S + nw + 14 * S + 22 * S + lw, h = 22 * S, x = entry.align === 'right' ? entry.x - w : entry.align === 'center' ? entry.x - w / 2 : entry.x, y = entry.y;
      entry.rect = { x: x, y: y, w: w, h: h };
      rr(g, x, y, w, h, h / 2); g.fillStyle = 'rgba(10,6,4,0.82)'; g.fill(); g.lineWidth = 1.2 * S; g.strokeStyle = 'rgba(228,178,90,0.85)'; g.stroke();
      icon(g, P.currencyIcon, x + 4 * S, y + 2 * S, h - 4 * S);
      txt(g, fmtNum(walletShown), x + 26 * S, y + 15 * S, { size: 11 * S, weight: '700', color: '#fff3d6' });
      var kx = x + 30 * S + nw; keycap(g, kx, y + 4 * S, P.entryKey, S);
      txt(g, lab, kx + 19 * S, y + 14.5 * S, { size: 8.5 * S, weight: '700', color: Th.dim, spacing: 0.6 * S });
      if (nodes.some(function (n) { return statusOf(n.id).state === 'affordable'; })) { var pu = 0.6 + 0.4 * Math.sin(clock / 220); g.beginPath(); g.arc(x + w - 3 * S, y + 3 * S, 3.5 * S, 0, Math.PI * 2); g.fillStyle = 'rgba(' + Th.glow + ',' + pu + ')'; g.fill(); }
      drawn.push({ kind: 'entry', x: x, y: y, w: w, h: h });
      g.restore();
    }

    function draw(g) {
      if (!g || !g.save) return; drawn = []; texts = []; stats.draws++;
      g.save();
      try {
        if (entry.on && !hub.open) drawEntry(g);
        if (sum && !hub.open) drawSummary(g);
        if (ban && !hub.open) drawBanner(g);
        if (hub.open) drawHub(g);
      } catch (e) { warn('draw', 'draw failed: ' + e); }
      g.restore();
    }

    function selfTest() {
      var res = { ok: true, checks: {} }, scale = P.costScale;
      function chk(name, v) { res.checks[name] = !!v; if (!v) res.ok = false; }
      try {
        var s0 = { wallet: 0, owned: {}, runs: 0, earned: 0, spent: 0 }, roots = nodes.filter(function (n) { return !n.requires.length; });
        var locked = nodes.filter(function (n) { return n.requires.length; })[0];
        if (roots.length) {
          var c = R.cost(roots[0], 0, scale), a = copy(s0); a.wallet = Math.max(0, c - 1);
          chk('short', c === 0 || R.buy(nodes, a, roots[0].id, scale).ok === false); a.wallet = c + 5;
          var b = R.buy(nodes, a, roots[0].id, scale); chk('charged', b.ok && a.wallet === 5 && a.owned[roots[0].id] === 1);
        }
        if (locked) { var z = copy(s0); z.wallet = 1e9; chk('locked', R.buy(nodes, z, locked.id, scale).ok === false); }
        var code = R.encode(String(o.key || 'game'), data()), back = R.decode(String(o.key || 'game'), code);
        chk('roundTrip', back.ok && JSON.stringify(R.valid(nodes, back.data)) === JSON.stringify(R.valid(nodes, data())));
        chk('walletOk', st.wallet >= 0 && Math.floor(st.wallet) === st.wallet);
        chk('treeOk', Object.keys(st.owned).every(function (id) { return I[id] && I[id].requires.every(function (q) { return st.owned[q] > 0; }) && st.owned[id] <= I[id].ranks; }));
      } catch (e) { res.ok = false; res.error = String(e); }
      return res;
    }

    var inst = {
      version: VERSION,
      update: update, draw: draw, key: key, pointer: pointer,
      openHub: openHub, closeHub: closeHub, isOpen: function () { return hub.open; }, busy: function () { return hub.open; },
      beginRun: beginRun, endRun: endRun, runActive: function () { return session.active; }, run: function () { return session.run; },
      hideSummary: function () { sum = null; }, summaryActive: function () { return !!sum; },
      summaryDone: function () { var tm = sumTiming(); return !sum || sum.t >= tm.done; },
      showEntry: function (on, pos) { entry.on = !!on; if (pos) { entry.x = num(pos.x, entry.x); entry.y = num(pos.y, entry.y); entry.align = pos.align || entry.align; } if (!on) entry.rect = null; },
      buy: function (id) { return buy(String(id), 'api'); }, status: function (id) { return statusOf(String(id)); },
      canBuy: function (id) { return statusOf(String(id)).state === 'affordable'; },
      select: function (id) { if (I[id]) { hub.sel = id; hub.msg = null; } }, selected: function () { return hub.sel; },
      bonuses: function () { return bonuses(); }, runBonus: function () { return session.locked ? copy(session.locked) : null; },
      wallet: function () { return st.wallet; }, owned: function () { return copy(st.owned); },
      grant: function (n) { n = Math.max(0, Math.floor(num(n, 0))); st.wallet += n; stats.granted += n; save(); dbg({ event: 'grant', n: n }); return st.wallet; },
      serialize: function () { return data(); },
      deserialize: function (d) { var v = R.valid(nodes, d); if (!v) { dbg({ event: 'load', ok: false, error: 'format' }); return false; } st = v; walletShown = st.wallet; stats.loads++; dbg({ event: 'load', ok: true, host: true }); save(); return true; },
      exportText: function () { return R.encode(String(o.key || 'game'), data()); },
      importText: function (text) { var r = R.decode(String(o.key || 'game'), text), v = r.ok && R.valid(nodes, r.data);
        if (!v) { stats.importFail++; dbg({ event: 'import', ok: false, error: r.error || 'format' }); return { ok: false, error: r.error || 'format' }; }
        st = v; walletShown = st.wallet; stats.imports++; save(); dbg({ event: 'import', ok: true }); call(o.onChange, data()); return { ok: true }; },
      reset: function () { st = R.blank(); walletShown = 0; session = { active: false, run: 0, locked: null, endedRun: -1 }; sum = null; ban = null; fx = []; anim = {}; save(); call(o.onChange, data()); },
      save: save, storageMode: function () { return mode; }, setAuto: function (v) { autoFn = v; },
      setParams: setParams, params: function () { return copy(P); }, setView: setView, setNodes: setNodes, nodes: function () { return copy(nodes.map(function (n) { var c = Object.assign({}, n); delete c.apply; return c; })); },
      layout: function () { var Lx = L(); return { view: copy(view), S: Lx.S, portrait: Lx.portrait, panel: Lx.panel, tree: Lx.tree, detail: Lx.det, button: Lx.btn, close: Lx.close, pos: Lx.pos, R: Lx.R }; },
      state: function () {
        var tm = sumTiming();
        return { open: hub.open, closing: hub.closing, sel: hub.sel, auto: hub.open && isAuto(), msg: hub.msg, wallet: st.wallet, walletShown: Math.round(walletShown), owned: copy(st.owned), runs: st.runs,
          active: session.active, run: session.run, earned: st.earned, spent: st.spent, fx: fx.length,
          summary: sum ? { t: Math.round(sum.t), total: sum.total, done: sum.t >= tm.done, shownTotal: sum.t >= tm.totalAt } : null, banner: ban ? { run: ban.run, chips: ban.chips.length } : null, entry: entry.on, store: mode };
      },
      stats: function () { return copy(stats); }, lastDrawn: function () { return drawn.slice(); }, lastTexts: function () { return texts.slice(); },
      selfTest: selfTest
    };
    return inst;
  }

  root.GameDNA_MetaProgression = { version: VERSION, create: create, rules: R, icons: Object.keys(ICONS), drawIcon: drawIcon, themes: Object.keys(THEMES), DEFAULT_NODES: DEFAULT_NODES, FORMAT: FORMAT };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.GameDNA_MetaProgression;
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this);
