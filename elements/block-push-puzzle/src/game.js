/* The Lantern Vaults: the B-18 block-push starter. Eight vaults; push every crate onto a plate to light the vault, undo as
   much as you like (hold Z to rewind), restart, see how close you came to the fewest moves. Built on GameDNA_BlockPush.
   Search for the "=== n." banners: config and content, the game object (extension points), the level instance and the
   event site, scenes and windows, the main tick, drawing, input, boot. */
(function () {
  'use strict';
  /* =================================================================================================
     === 1. Config and content ======================================================================= */
  var qs = new URLSearchParams(location.search);
  var STEP = 1000 / 60;
  var FREEZE_AT = qs.has('t') ? Math.max(0, +qs.get('t') || 0) : null;
  var FROZEN = FREEZE_AT !== null && qs.get('freeze') === '1';
  var AUTO = qs.get('auto') === '1' || (FROZEN && qs.get('auto') !== '0');
  var REDUCED = qs.get('reduced') === '1' || (!!window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var BP = GameDNA_BlockPush;
/*@@LEVELS@@*/
  // the game's own tiles (added to the module's built-ins: wall, floor, target, void); GAME.addTile adds more
  var TILES = {};
  var PARAMS = { walkMs: 150, slideMs: 70, rewindMs: 120, restartMs: 900, deadHints: 'on', showMin: 'on', botMistake: 'off' };
  ['walkMs', 'slideMs', 'rewindMs', 'restartMs', 'deadHints', 'showMin', 'botMistake'].forEach(function (k) { if (qs.has(k)) PARAMS[k] = qs.get(k); });
  var START_LEVEL = qs.has('level') ? qs.get('level') : null;

  /* =================================================================================================
     === 2. Game object: the public surface and the extension points (see README) ===================== */
  var canvas = document.getElementById('screen'), g = canvas.getContext('2d');
  var world = document.createElement('canvas'), wg = world.getContext('2d');
  var cssW = 960, cssH = 540, dpr = 1, K = 1, KD = 1, worldOx = 0, worldOy = 0;
  var ui = { window: function (ctx, id, rect, fn) { return fn(); }, row: function (ctx, id, k, fn) { return fn(); }, glide: function (key, rect) { return rect; }, number: function (key, v) { return v; } };
  var game = {
    addons: [], flags: { builtinCards: true, builtinBanner: false, builtinHud: true },
    scene: 'title', menu: null, C: null, level: null, levelIndex: 0, results: [], lastEnd: null,
    clock: { frame: 0, paused: false, hitStop: 0 },
    autoplay: { on: AUTO },
    held: {},
    levels: LEVELS, tiles: TILES, params: PARAMS, progress: {},
    shipped: null,
    addLevel: function (def) { if (!def || !def.map) return null; def.id = def.id != null ? String(def.id) : String(LEVELS.length + 1); LEVELS.push(def); return def.id; },
    addTile: function (id, def) { if (!id || !def) return null; TILES[id] = def; return id; },
    solve: function (lv, o) { var L = typeof lv === 'object' ? lv : LEVELS[levelIdx(lv)]; return L ? BP.solve(L, TILES, o) : null; },
    // windows, rows, highlights and numbers go through these four calls: a UI-motion addon replaces them (GAME.setUI)
    ui: ui,
    setUI: function (o) { for (var k in o) if (typeof o[k] === 'function') ui[k] = o[k]; },
    view: function () { return { w: cssW, h: cssH, scale: K, ox: worldOx, oy: worldOy }; },
    worldToScreen: function (x, y) { return { x: worldOx + x * K, y: worldOy + y * K }; },
    cellRect: function (cx, cy) { return { x: worldOx + cx * 16 * K, y: worldOy + cy * 16 * K, w: 16 * K, h: 16 * K }; },
    fieldRect: function () { var C = game.C; if (!C) return { x: 0, y: 0, w: cssW, h: cssH }; var R = C.layout(game.view()); return { x: R.field.x, y: R.field.y, w: R.field.w, h: R.field.h }; },
    anchor: function (id) {
      var C = game.C; if (!C || (game.scene !== 'play' && game.scene !== 'clear')) return null;
      var a = C.anchor(id); if (!a) return null;
      return { x: worldOx + a.x * K, y: worldOy + a.y * K, top: worldOy + a.top * K, left: worldOx + a.left * K, w: a.w * K, h: a.h * K, footY: worldOy + a.footY * K, world: a };
    },
    unitRects: function () {
      var C = game.C, out = []; if (!C || (game.scene !== 'play' && game.scene !== 'clear')) return out;
      var h = game.anchor('hero'); if (h) out.push({ id: 'hero', kind: 'hero', x: h.left, y: h.top, w: h.w, h: h.h });
      C.state().crates.forEach(function (c) { var a = game.anchor(c.id); if (a) out.push({ id: c.id, kind: 'crate', x: a.left, y: a.top, w: a.w, h: a.h }); });
      return out;
    },
    uiRects: function () {
      var out = [];
      if ((game.scene === 'play' || game.scene === 'clear') && game.C && game.flags.builtinHud) out = out.concat(game.C.uiRects(game.view()).filter(function (r) { return game.scene === 'play' || (cssW >= 760 && r.name !== 'undo' && r.name !== 'restart'); }));
      winRects.forEach(function (r) { out.push(r); });
      return out;
    },
    pause: function (on) { game.clock.paused = !!on; },
    hitStop: function (frames) { game.clock.hitStop = Math.max(game.clock.hitStop, frames | 0); },
    holdBoot: function () { bootHolds++; var done = false; return function () { if (done) return; done = true; bootHolds--; if (!bootHolds && bootWaiting) boot(); }; },
    state: function () {
      var s = game.C ? game.C.state() : null;
      return { scene: game.scene, menu: game.menu ? game.menu.id : null, frame: game.clock.frame, auto: game.autoplay.on, level: game.level ? game.level.id : null, index: game.levelIndex,
        puzzle: s, solvedLevels: Object.keys(game.progress).length, levels: LEVELS.length, results: game.results.slice() };
    }
  };
  window.GAME = game;
  game.shipped = { levels: LEVELS.map(function (l) { return String(l.id); }), tiles: Object.keys(BP.TILES).concat(Object.keys(TILES)) };
  function each(hook, args) {
    var out = false;
    game.addons.forEach(function (a) { if (!a || typeof a[hook] !== 'function') return; try { if (a[hook].apply(a, args) === true) out = true; } catch (e) { console.error('addon ' + (a.name || '?') + '.' + hook + ': ' + e.message); } });
    return out;
  }
  function levelIdx(id) { for (var i = 0; i < LEVELS.length; i++) if (String(LEVELS[i].id) === String(id)) return i; return -1; }

  /* =================================================================================================
     === 3. The level instance and the event site ===================================================== */
  var NAMED = { level: 'onLevel', move: 'onMove', push: 'onPush', bump: 'onBump', undo: 'onUndo', restart: 'onRestart', solved: 'onSolved', dead: 'onDead', enter: 'onEnter', slide: 'onSlide', onTarget: 'onTarget' };
  function eventSite(ev) {
    if (ev.kind === 'solved') { var L = game.level, prev = game.progress[L.id]; game.progress[L.id] = prev == null ? ev.moves : Math.min(prev, ev.moves); }
    each('onEvent', [ev, game]);
    if (NAMED[ev.kind]) each(NAMED[ev.kind], [ev, game]);
  }
  function makeLevel(L, auto) {
    return BP.create({ level: L, tiles: TILES, params: PARAMS, auto: auto, banner: game.flags.builtinBanner, onEvent: eventSite });
  }
  function startLevel(i) {
    i = Math.max(0, Math.min(LEVELS.length - 1, i | 0));
    game.levelIndex = i; game.level = LEVELS[i];
    try { game.C = makeLevel(game.level, game.autoplay.on); }
    catch (e) { console.error('level ' + game.level.id + ': ' + e.message); game.C = null; setScene('select'); return; }
    game.menu = null; setScene('play'); fit();
    each('onNewGame', [game]);
  }

  /* =================================================================================================
     === 4. Scenes and windows: title -> select (vault list) -> play (pause menu) -> clear card -> ... -> end === */
  var sceneT = 0, attract = null, winRects = [], openWins = {};
  function setScene(s) { var was = game.scene; game.scene = s; sceneT = 0; if (s !== 'play') game.menu = null; if (was !== s) each('onScene', [s, game]); }
  function openWindow(id) { if (!openWins[id]) { openWins[id] = 1; each('onWindow', [{ id: id, open: true }, game]); } }
  function closeWindow(id) { if (openWins[id]) { delete openWins[id]; each('onWindow', [{ id: id, open: false }, game]); } }
  var sel = { cur: 0 };
  function firstUnsolved() { for (var i = 0; i < LEVELS.length; i++) if (game.progress[LEVELS[i].id] == null) return i; return 0; }
  function unlocked(i) { return i === 0 || game.progress[LEVELS[i - 1].id] != null || game.progress[LEVELS[i].id] != null || qs.has('unlock'); }
  function openSelect() { sel.cur = Math.min(firstUnsolved(), LEVELS.length - 1); setScene('select'); }
  var PAUSE = ['Resume', 'Restart vault', 'Vault list', 'Title'], CLEAR = ['Next vault', 'Replay', 'Vault list'];
  function newGame() { game.progress = {}; game.results = []; openSelect(); }
  function sceneAuto() {
    if (!game.autoplay.on) return;
    if (game.scene === 'title' && sceneT > 90) newGame();
    else if (game.scene === 'select' && sceneT > 50 && sceneT % 14 === 0) { var want = firstUnsolved(); if (sel.cur !== want) sel.cur += want > sel.cur ? 1 : -1; else if (sceneT > 70) chooseLevel(); }
    else if (game.scene === 'clear' && sceneT > 110) clearPick(0);
    else if (game.scene === 'end' && sceneT > 600) { game.progress = {}; setScene('title'); }
  }
  function chooseLevel() { if (unlocked(sel.cur)) startLevel(sel.cur); }
  function clearPick(k) {
    var name = CLEAR[k];
    if (name === 'Next vault') { if (game.levelIndex + 1 >= LEVELS.length) endGame(); else startLevel(game.levelIndex + 1); }
    else if (name === 'Replay') startLevel(game.levelIndex);
    else openSelect();
  }
  function pausePick(k) {
    var name = PAUSE[k]; game.menu = null;
    if (name === 'Restart vault') game.C.key('restart');
    else if (name === 'Vault list') openSelect();
    else if (name === 'Title') setScene('title');
  }
  function endGame() {
    var total = 0, min = 0; LEVELS.forEach(function (l) { total += game.progress[l.id] || 0; min += l.min || 0; });
    game.lastEnd = { moves: total, min: min, levels: Object.keys(game.progress).length };
    game.results.push('end'); setScene('end'); each('onEnd', [game.lastEnd, game]);
  }

  /* =================================================================================================
     === 5. The main tick (fixed 60 Hz; ?t= fast-forwards through the same function) =================== */
  var keyQ = [];
  function tick() {
    game.clock.frame++; sceneT++;
    var stop = game.clock.paused || game.clock.hitStop > 0, dt = stop ? 0 : STEP;
    if (game.clock.hitStop > 0) game.clock.hitStop--;
    while (keyQ.length) {
      var k = keyQ.shift();
      if (each('onKey', [k, game])) continue;
      if (k === 'auto') { game.autoplay.on = !game.autoplay.on; if (game.C) game.C.setAuto(game.autoplay.on); continue; }
      if (game.autoplay.on && (typeof k === 'string' || (k && (k.tap || k.swipe)))) { game.autoplay.on = false; if (game.C) game.C.setAuto(false); }
      sceneKey(k);
    }
    sceneAuto();
    if (game.scene === 'title') { if (!attract) attract = makeAttract(); if (attract && dt) attract.update(dt); }
    if ((game.scene === 'play' || game.scene === 'clear') && game.C) {
      if (dt && !game.menu) game.C.update(dt);
      if (game.scene === 'play' && game.C.solved() && game.C.solvedMs() > 1350 && game.flags.builtinCards) { setScene('clear'); game.clear = { cur: 0 }; }
    }
    each('update', [game, { dt: dt, frozen: !dt }]);
  }
  function makeAttract() { var i = Math.min(6, LEVELS.length - 1); try { return BP.create({ level: LEVELS[i], tiles: TILES, params: PARAMS, auto: true, banner: false, scenery: true }); } catch (e) { return null; } }   // no event site: the attract vault behind the title is scenery
  function sceneKey(k) {
    var s = game.scene;
    if (k && k.hold) { if (s === 'play' && game.C && !game.menu) game.C.setHeld(k.hold, k.on); return; }
    if (k && k.tap) { tapAt(k.x, k.y); return; }
    if (k && k.swipe) { if (s === 'play' && game.C && !game.menu) game.C.key(k.swipe); else sceneKey(k.swipe); return; }
    if (s === 'title') { if (k === 'ok' || k === 'undo') newGame(); return; }
    if (s === 'select') {
      var cols = selLayout().cols, n = LEVELS.length;
      if (k === 'left') sel.cur = Math.max(0, sel.cur - 1); else if (k === 'right') sel.cur = Math.min(n - 1, sel.cur + 1);
      else if (k === 'up') sel.cur = Math.max(0, sel.cur - cols); else if (k === 'down') sel.cur = Math.min(n - 1, sel.cur + cols);
      else if (k === 'ok' || k === 'undo') chooseLevel(); else if (k === 'back') setScene('title');
      return;
    }
    if (s === 'play') {
      if (!game.C) return;
      if (game.menu) {
        var M = game.menu;
        if (k === 'up') M.cur = (M.cur + PAUSE.length - 1) % PAUSE.length; else if (k === 'down') M.cur = (M.cur + 1) % PAUSE.length;
        else if (k === 'ok' || k === 'undo') pausePick(M.cur); else if (k === 'back') game.menu = null;
        return;
      }
      if (k === 'back') { game.menu = { id: 'pause', cur: 0 }; game.C.setHeld('undo', false); ['up', 'down', 'left', 'right'].forEach(function (d) { game.C.setHeld(d, false); }); return; }
      if (k === 'ok') return;
      game.C.key(k);
      return;
    }
    if (s === 'clear') {
      var c = game.clear || (game.clear = { cur: 0 });
      if (k === 'up' || k === 'left') c.cur = (c.cur + CLEAR.length - 1) % CLEAR.length; else if (k === 'down' || k === 'right') c.cur = (c.cur + 1) % CLEAR.length;
      else if ((k === 'ok' || k === 'undo') && sceneT > 20) clearPick(c.cur); else if (k === 'restart') clearPick(1); else if (k === 'back') clearPick(2);
      return;
    }
    if (s === 'end') { if ((k === 'ok' || k === 'undo') && sceneT > 40) { game.progress = {}; setScene('title'); } }
  }
  function tapAt(x, y) {
    var s = game.scene, inR = function (r) { return r && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h; };
    if (s === 'title') { newGame(); return; }
    if (s === 'select') { var L = selLayout(); for (var i = 0; i < LEVELS.length; i++) if (inR(L.cards[i])) { if (sel.cur === i) chooseLevel(); else sel.cur = i; return; } return; }
    if (s === 'end') { if (sceneT > 40) { game.progress = {}; setScene('title'); } return; }
    if (s === 'clear') { var CL = clearLayout(); for (var j = 0; j < CLEAR.length; j++) if (inR(CL.rows[j])) { clearPick(j); return; } return; }
    if (s === 'play' && game.C) {
      if (game.menu) { var PL = pauseLayout(); for (var m = 0; m < PAUSE.length; m++) if (inR(PL.rows[m])) { pausePick(m); return; } if (!inR(PL.win)) game.menu = null; return; }
      if (game.C.tapUI(x, y, game.view())) return;
      game.C.tapCell(Math.floor((x - worldOx) / (16 * K)), Math.floor((y - worldOy) / (16 * K)));
    }
  }

  /* =================================================================================================
     === 6. Drawing: the world at native px on an offscreen canvas, scaled by a whole number of device px;
     the HUD and windows at CSS px ===================================================================== */
  var FONT = '"Trebuchet MS", "Segoe UI", system-ui, -apple-system, sans-serif';
  function fit() {
    var stage = document.getElementById('stage'); canvas.style.width = '0px';
    var avail = stage ? stage.clientWidth : (document.documentElement.clientWidth || 960), vw = Math.min(avail, 1600);
    var vh = (window.innerHeight || 600) - (window.innerWidth < 760 ? 40 : 56);
    cssW = Math.max(300, Math.floor(vw)); cssH = Math.max(420, Math.min(Math.floor(vh), Math.round(cssW * 1.9)));
    if (cssW >= 760) cssH = Math.max(420, Math.min(Math.floor(vh), Math.round(cssW * 0.5625)));
    dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    if (stage) stage.style.minHeight = cssH + 'px';
    layoutWorld();
  }
  function layoutWorld() {
    var C = game.scene === 'title' ? attract : game.C; if (!C) return;
    var sz = C.size(), R = C.layout(game.view()), fw = R.field.w - 16, fh = R.field.h - 8;
    if (game.scene === 'title') { R = { field: titleLayout().field }; fw = R.field.w - 16; fh = R.field.h - 8; }
    var wW = sz.w, wH = sz.h + 8;                      // 8 px headroom: the hero's hood over the top row
    KD = Math.max(1, Math.floor(Math.min(fw * dpr / wW, fh * dpr / wH)));
    K = KD / dpr;
    var ox = R.field.x + (R.field.w - wW * K) / 2, oy = R.field.y + (R.field.h - wH * K) / 2 + 8 * K;
    // the clear card: the room glides aside (left on wide screens, up on phones) so the card sits next to the lit vault
    if (game.scene === 'clear' && game.C) {
      var cs = clearSize(), q = Math.min(1, sceneT / 21), e = q * q * (3 - 2 * q), rw = wW * K, rh = wH * K;
      if (cssW >= 760) { var gw = rw + 28 + cs.w, tx = Math.max(16, (cssW - gw) / 2); if (gw <= cssW - 24) ox += (tx - ox) * e; }
      else { var gh = rh + 14 + cs.h, ty = Math.max(10, (cssH - gh) / 2) + 8 * K; if (gh <= cssH - 16) oy += (ty - oy) * e; }
    }
    worldOx = Math.round(ox * dpr) / dpr;
    worldOy = Math.round(oy * dpr) / dpr;
  }
  function clearSize() { return { w: cssW >= 760 ? 360 : Math.min(cssW - 24, 380), h: 190 + CLEAR.length * 46 }; }
  function drawBackground(ctx) {
    var gr = ctx.createRadialGradient(cssW / 2, cssH * 0.45, 40, cssW / 2, cssH * 0.5, Math.max(cssW, cssH) * 0.75);
    gr.addColorStop(0, '#2a2036'); gr.addColorStop(0.6, '#171220'); gr.addColorStop(1, '#0a070e');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, cssW, cssH);
    // faint brick courses in the dark
    ctx.fillStyle = 'rgba(255,240,220,0.025)';
    for (var y = 0, r = 0; y < cssH; y += 22, r++) { ctx.fillRect(0, y, cssW, 1); for (var x = (r & 1) * 30; x < cssW; x += 60) ctx.fillRect(x, y, 1, 22); }
    // dust motes drifting up through the lantern light (deterministic by frame)
    var f = game.clock.frame;
    for (var i = 0; i < 28; i++) {
      var hx = (Math.sin(i * 12.9898) * 43758.5453) % 1, hy = (Math.sin(i * 78.233) * 12345.678) % 1; hx = hx < 0 ? hx + 1 : hx; hy = hy < 0 ? hy + 1 : hy;
      var px = hx * cssW + Math.sin((f + i * 40) / 90) * 8, py = (hy * cssH - f * (0.15 + (i % 5) * 0.05)) % cssH; if (py < 0) py += cssH;
      ctx.fillStyle = 'rgba(255,220,160,' + (0.08 + (i % 4) * 0.04).toFixed(3) + ')'; ctx.fillRect(Math.round(px), Math.round(py), i % 3 ? 2 : 3, i % 3 ? 2 : 3);
    }
  }
  function drawWorldOf(C) {
    var sz = C.size(), wW = sz.w, wH = sz.h + 8;
    if (world.width !== wW || world.height !== wH) { world.width = wW; world.height = wH; } else wg.clearRect(0, 0, wW, wH);
    wg.imageSmoothingEnabled = false;
    C.drawWorld(wg, 0, 8);
    if (C === game.C) { wg.save(); wg.translate(0, 8); each('draw', [wg, 'world', game]); wg.restore(); }
    // a soft shadow under the room, then the room at a whole number of device px per art px
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    g.drawImage(world, Math.round(worldOx * dpr), Math.round((worldOy - 8 * K) * dpr), wW * KD, wH * KD);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); }
  function panel(ctx, r, o) {
    o = o || {};
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; rr(ctx, r.x + 2, r.y + 5, r.w, r.h, 12); ctx.fill();
    var gr = ctx.createLinearGradient(0, r.y, 0, r.y + r.h); gr.addColorStop(0, o.top || '#2e2240'); gr.addColorStop(1, o.bottom || '#1a1226');
    ctx.fillStyle = gr; rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
    ctx.strokeStyle = o.edge || '#c9a46a'; ctx.lineWidth = 2.5; rr(ctx, r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3, 11); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,236,200,0.16)'; ctx.lineWidth = 1; rr(ctx, r.x + 6, r.y + 6, r.w - 12, r.h - 12, 8); ctx.stroke();
    // brass corner studs
    ctx.fillStyle = '#e8c068'; [[r.x + 9, r.y + 9], [r.x + r.w - 9, r.y + 9], [r.x + 9, r.y + r.h - 9], [r.x + r.w - 9, r.y + r.h - 9]].forEach(function (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 2.2, 0, Math.PI * 2); ctx.fill(); });
    ctx.restore();
  }
  function text(ctx, s, x, y, o) {
    o = o || {}; var size = o.size || 14; ctx.font = (o.weight || 700) + ' ' + size + 'px ' + (o.font || FONT); ctx.textAlign = o.align || 'left'; ctx.textBaseline = 'alphabetic';
    if (o.max) while (ctx.measureText(s).width > o.max && size > (o.size || 14) * 0.7) { size -= 0.5; ctx.font = (o.weight || 700) + ' ' + size + 'px ' + (o.font || FONT); }
    if (o.shadow !== false) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText(s, x, y + (o.sd || 2)); }
    ctx.fillStyle = o.color || '#f6ecd6'; ctx.fillText(s, x, y); return ctx.measureText(s).width;
  }
  function star(ctx, x, y, r, on) {
    ctx.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath();
    ctx.fillStyle = on ? '#f6cc58' : 'rgba(255,240,220,0.14)'; ctx.fill(); ctx.strokeStyle = on ? '#8a5a14' : 'rgba(255,240,220,0.3)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  function starsFor(moves, min) { if (moves == null) return 0; if (!min) return 3; return moves <= min ? 3 : moves <= Math.ceil(min * 1.35) ? 2 : 1; }
  function keyHint(ctx, x, y, cap, label, align) {
    ctx.font = '800 13px ' + FONT; var cw = Math.max(22, ctx.measureText(cap).width + 12), lw = ctx.measureText(label).width, tw = cw + 6 + lw, x0 = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
    ctx.fillStyle = '#e8dcc0'; rr(ctx, x0, y - 16, cw, 21, 4); ctx.fill(); ctx.fillStyle = '#a8946e'; ctx.fillRect(x0 + 2, y + 2, cw - 4, 2);
    ctx.fillStyle = '#2a1a22'; ctx.textAlign = 'center'; ctx.fillText(cap, x0 + cw / 2, y - 1);
    ctx.textAlign = 'left'; ctx.fillStyle = '#e8dcc0'; ctx.fillText(label, x0 + cw + 6, y - 1);
    return tw;
  }
  // a thumbnail of a level map (cached per level)
  var THUMB = {};
  function thumb(L) {
    // an earlier prototype's own pixel art, drawn once by a throwaway instance (the same code as play), scaled down in the card
    var key = L.id + ':' + L.map.join('|'); if (THUMB[key]) return THUMB[key];
    var c = null;
    try { var T = BP.create({ level: L, tiles: TILES, computeMin: false, scenery: true }), sz = T.size(); c = document.createElement('canvas'); c.width = sz.w; c.height = sz.h + 8; var x = c.getContext('2d'); x.imageSmoothingEnabled = false; T.drawWorld(x, 0, 8); } catch (e) { c = null; }
    return (THUMB[key] = c);
  }
  function selLayout() {
    var narrow = cssW < 620, n = LEVELS.length, cols = narrow ? 2 : 4, rows = Math.ceil(n / cols);
    var ww = Math.min(cssW - 24, 860), head = narrow ? 64 : 74, foot = narrow ? 40 : 46;
    var gap = narrow ? 8 : 12, ch = Math.min(narrow ? 128 : 150, Math.floor((cssH - 40 - head - foot - (rows - 1) * gap) / rows));
    var wh = head + rows * ch + (rows - 1) * gap + foot, win = { x: Math.round((cssW - ww) / 2), y: Math.max(10, Math.round((cssH - wh) / 2)), w: ww, h: wh };
    var cw = Math.floor((ww - 32 - (cols - 1) * gap) / cols), cards = [];
    for (var i = 0; i < n; i++) cards.push({ x: win.x + 16 + (i % cols) * (cw + gap), y: win.y + head + Math.floor(i / cols) * (ch + gap), w: cw, h: ch });
    return { win: win, cards: cards, cols: cols, head: head };
  }
  function pauseLayout() { var w = Math.min(cssW - 32, 300), rh = 44, h = 70 + PAUSE.length * rh + 14, win = { x: Math.round((cssW - w) / 2), y: Math.round((cssH - h) / 2), w: w, h: h }, rows = []; for (var i = 0; i < PAUSE.length; i++) rows.push({ x: win.x + 18, y: win.y + 62 + i * rh, w: w - 36, h: rh - 6 }); return { win: win, rows: rows }; }
  // the clear card sits beside the lit vault when there is room (the lit plates and lanterns stay in view), else over it
  function clearLayout() {
    var cs = clearSize(), w = cs.w, rh = 46, h = cs.h, sz = game.C ? game.C.size() : { w: 0, h: 0 }, rw = sz.w * K, rhh = (sz.h + 8) * K, x, y;
    if (cssW >= 760) { x = Math.round(worldOx + rw + 28); y = Math.round(Math.max(12, (cssH - h) / 2)); if (x + w > cssW - 8) x = Math.round((cssW - w) / 2); }
    else { x = Math.round((cssW - w) / 2); y = Math.round(worldOy - 8 * K + rhh + 14); if (y + h > cssH - 6) y = Math.round(Math.max(12, cssH - h - 6)); }
    var win = { x: x, y: y, w: w, h: h }, rows = [];
    for (var i = 0; i < CLEAR.length; i++) rows.push({ x: win.x + 20, y: win.y + 174 + i * rh, w: w - 40, h: rh - 8 });
    return { win: win, rows: rows };
  }
  function drawRow(ctx, id, k, r, label, on, sub) {
    ui.row(ctx, id, k, function () {
      ctx.fillStyle = on ? 'rgba(124,240,220,0.0)' : 'rgba(255,240,220,0.05)'; rr(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
      text(ctx, label, r.x + 18, r.y + r.h / 2 + 6, { size: 17, weight: 800, color: on ? '#10262a' : '#f6ecd6', shadow: !on, max: r.w - 30 });
      if (sub) text(ctx, sub, r.x + r.w - 14, r.y + r.h / 2 + 5, { size: 13, weight: 700, color: on ? '#1a3a3a' : '#b8a88c', align: 'right', shadow: !on });
    }, r);
  }
  function highlight(ctx, key, r) {
    var h = ui.glide(key, r) || r;
    var gr = ctx.createLinearGradient(0, h.y, 0, h.y + h.h); gr.addColorStop(0, '#a8f8e8'); gr.addColorStop(1, '#5cd8c4');
    ctx.fillStyle = gr; rr(ctx, h.x, h.y, h.w, h.h, 8); ctx.fill(); ctx.strokeStyle = '#e8fffa'; ctx.lineWidth = 1.5; rr(ctx, h.x + 0.75, h.y + 0.75, h.w - 1.5, h.h - 1.5, 7.5); ctx.stroke();
  }
  function drawSelect(ctx) {
    var L = selLayout(), W = L.win; winRects.push({ name: 'select', x: W.x, y: W.y, w: W.w, h: W.h });
    ui.window(ctx, 'select', W, function () {
      panel(ctx, W);
      text(ctx, 'THE LANTERN VAULTS', W.x + 24, W.y + 36, { size: cssW < 620 ? 19 : 24, weight: 900, color: '#f2c858', max: W.w - 48 });
      var lit = Object.keys(game.progress).length;
      text(ctx, lit + ' of ' + LEVELS.length + ' vaults lit', W.x + 24, W.y + (cssW < 620 ? 56 : 60), { size: 13, weight: 700, color: '#b8a88c' });
      var c = L.cards[sel.cur]; if (c) { var hc = ui.glide('select', c) || c; ctx.save(); ctx.shadowColor = 'rgba(124,240,220,0.7)'; ctx.shadowBlur = 14; ctx.strokeStyle = '#8cf4e2'; ctx.lineWidth = 3; rr(ctx, hc.x - 3, hc.y - 3, hc.w + 6, hc.h + 6, 11); ctx.stroke(); ctx.restore(); }
      LEVELS.forEach(function (lv, i) {
        var r = L.cards[i], open = unlocked(i), best = game.progress[lv.id];
        ui.row(ctx, 'select', i, function () {
          ctx.fillStyle = i === sel.cur ? '#3a2c4e' : '#251c32'; rr(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
          ctx.strokeStyle = best != null ? '#5fd8c4' : 'rgba(201,164,106,0.55)'; ctx.lineWidth = 1.5; rr(ctx, r.x + 0.75, r.y + 0.75, r.w - 1.5, r.h - 1.5, 8.5); ctx.stroke();
          var th = thumb(lv), ta = { x: r.x + 8, y: r.y + 8, w: r.w - 16, h: r.h - 46 };
          if (th && ta.h > 10) { var s = Math.min(ta.w / th.width, ta.h / th.height), tw = th.width * s, tht = th.height * s; ctx.save(); ctx.imageSmoothingEnabled = s < 1; ctx.imageSmoothingQuality = 'high'; ctx.globalAlpha = open ? 1 : 0.28; ctx.drawImage(th, Math.round(ta.x + (ta.w - tw) / 2), Math.round(ta.y + (ta.h - tht) / 2), Math.round(tw), Math.round(tht)); ctx.restore(); }
          text(ctx, (i + 1) + '  ' + lv.name, r.x + 10, r.y + r.h - 20, { size: 14, weight: 800, color: open ? '#f6ecd6' : '#8a7e74', max: r.w - 20 });
          if (!open) { lock(ctx, r.x + r.w / 2, ta.y + ta.h / 2); text(ctx, 'Light vault ' + i + ' first', r.x + 10, r.y + r.h - 5, { size: 12, weight: 700, color: '#8a7e74', max: r.w - 20 }); }
          else if (best != null) { var st = starsFor(best, lv.min); for (var q = 0; q < 3; q++) star(ctx, r.x + 17 + q * 17, r.y + r.h - 9, 6.5, q < st); text(ctx, best + ' moves', r.x + r.w - 10, r.y + r.h - 4, { size: 12, weight: 700, color: '#9ff0e0', align: 'right' }); }
          else text(ctx, 'Fewest: ' + (lv.min != null ? lv.min : '?') + ' moves', r.x + 10, r.y + r.h - 4, { size: 12, weight: 700, color: '#b8a88c', max: r.w - 20 });
        }, r);
      });
      var fy = W.y + W.h - 16;
      if (cssW < 620) text(ctx, 'Tap a vault, tap it again to enter', W.x + 24, fy, { size: 13, weight: 700, color: '#b8a88c', max: W.w - 48 });
      else { keyHint(ctx, W.x + 24, fy, 'Arrows', 'choose'); keyHint(ctx, W.x + 160, fy, 'Z', 'enter'); }
    }, { selected: sel.cur, dim: true });
  }
  function lock(ctx, x, y) { ctx.save(); ctx.fillStyle = '#c9a46a'; rr(ctx, x - 10, y - 4, 20, 16, 3); ctx.fill(); ctx.strokeStyle = '#c9a46a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y - 5, 6, Math.PI, 0); ctx.stroke(); ctx.fillStyle = '#3a2a1c'; ctx.fillRect(x - 1.5, y + 1, 3, 6); ctx.restore(); }
  function drawPause(ctx) {
    var L = pauseLayout(), W = L.win; winRects.push({ name: 'pause', x: W.x, y: W.y, w: W.w, h: W.h });
    ui.window(ctx, 'pause', W, function () {
      panel(ctx, W);
      text(ctx, 'PAUSED', W.x + W.w / 2, W.y + 40, { size: 22, weight: 900, align: 'center', color: '#f2c858' });
      highlight(ctx, 'pause', L.rows[game.menu.cur]);
      PAUSE.forEach(function (p, i) { drawRow(ctx, 'pause', i, L.rows[i], p, i === game.menu.cur); });
    }, { selected: game.menu.cur, dim: true });
  }
  function drawClear(ctx) {
    var L = clearLayout(), W = L.win, st = game.C.state(), lv = game.level, stars = starsFor(st.moves, lv.min), c = game.clear || { cur: 0 };
    winRects.push({ name: 'clear', x: W.x, y: W.y, w: W.w, h: W.h });
    ui.window(ctx, 'clear', W, function () {
      panel(ctx, W, { top: '#1f3a3e', bottom: '#14202a', edge: '#7cf0dc' });
      text(ctx, 'VAULT LIT', W.x + W.w / 2, W.y + 44, { size: 28, weight: 900, align: 'center', color: '#dffff6' });
      text(ctx, (game.levelIndex + 1) + '. ' + lv.name, W.x + W.w / 2, W.y + 68, { size: 14, weight: 700, align: 'center', color: '#9ff0e0', max: W.w - 40 });
      for (var q = 0; q < 3; q++) { var pop = Math.max(0, Math.min(1, (sceneT - 8 - q * 9) / 10)); if (pop > 0 || q >= stars) star(ctx, W.x + W.w / 2 + (q - 1) * 44, W.y + 104, (q < stars ? 15 * (0.6 + 0.4 * pop) : 15), q < stars && pop > 0); }
      var mv = ui.number('clear-moves', st.moves);
      text(ctx, mv + ' moves  /  ' + st.pushes + ' pushes', W.x + W.w / 2, W.y + 144, { size: 16, weight: 800, align: 'center', color: '#f6ecd6' });
      text(ctx, lv.min != null ? (st.moves <= lv.min ? 'The fewest possible!' : 'Fewest possible: ' + lv.min) : '', W.x + W.w / 2, W.y + 164, { size: 13, weight: 700, align: 'center', color: '#f2c858' });
      highlight(ctx, 'clear', L.rows[c.cur]);
      CLEAR.forEach(function (p, i) { drawRow(ctx, 'clear', i, L.rows[i], p === 'Next vault' && game.levelIndex + 1 >= LEVELS.length ? 'Finish' : p, i === c.cur, ['Z', 'R', 'X'][i]); });
    }, { selected: c.cur, dim: true });
  }
  // the title card sits beside the attract vault (wide) or under it (phones): the vault the bot is playing stays in view
  function titleLayout() {
    if (cssW < 760) { var h = 300, card = { x: 12, y: cssH - h - 14, w: cssW - 24, h: h }; return { card: card, field: { x: 0, y: 8, w: cssW, h: card.y - 16 } }; }
    var w = Math.min(460, Math.round(cssW * 0.4)), h2 = 300, cw = cssW - w - 48;
    return { card: { x: cw + 16, y: Math.round((cssH - h2) / 2), w: w, h: h2 }, field: { x: 16, y: 16, w: cw - 16, h: cssH - 32 } };
  }
  var TITLE_ART = null;
  function titleArt() {
    if (TITLE_ART) return TITLE_ART;
    var c = document.createElement('canvas'); c.width = 52; c.height = 26; var x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    BP.drawCrate(x, 30, 9, 1); BP.drawHero(x, 21, 24, 'right', 'push', 1);
    return (TITLE_ART = c);
  }
  function drawTitle(ctx) {
    var TL = titleLayout(), W = TL.card, w = W.w, h = W.h;
    winRects.push({ name: 'title', x: W.x, y: W.y, w: W.w, h: W.h });
    ui.window(ctx, 'title', W, function () {
      panel(ctx, W);
      var art = titleArt(), as = 3; ctx.save(); ctx.imageSmoothingEnabled = false;
      var glow = ctx.createRadialGradient(W.x + W.w / 2 + 12, W.y + 52, 4, W.x + W.w / 2 + 12, W.y + 52, 70); glow.addColorStop(0, 'rgba(124,240,220,0.28)'); glow.addColorStop(1, 'rgba(124,240,220,0)');
      ctx.fillStyle = glow; ctx.fillRect(W.x + 10, W.y + 10, W.w - 20, 90);
      ctx.drawImage(art, Math.round(W.x + W.w / 2 - art.width * as / 2), W.y + 18, art.width * as, art.height * as); ctx.restore();
      var ty = W.y + 136;
      text(ctx, 'THE LANTERN VAULTS', W.x + W.w / 2, ty, { size: 30, weight: 900, align: 'center', color: '#f2c858', max: W.w - 40 });
      text(ctx, 'Push every crate onto a plate to light the vault.', W.x + W.w / 2, ty + 30, { size: 15, weight: 700, align: 'center', color: '#e8dcc0', max: W.w - 36 });
      text(ctx, 'Undo as much as you like: every move rewinds.', W.x + W.w / 2, ty + 52, { size: 14, weight: 700, align: 'center', color: '#b8a88c', max: W.w - 36 });
      ctx.globalAlpha = REDUCED ? 1 : 0.55 + 0.45 * Math.abs(Math.sin(game.clock.frame / 40));   // a slow pulse, never gone
      text(ctx, cssW < 760 ? 'Tap to start' : 'Press Z or Enter to start', W.x + W.w / 2, ty + 90, { size: 18, weight: 900, align: 'center', color: '#9ff0e0' }); ctx.globalAlpha = 1;
      var y = W.y + h - 22;
      if (cssW >= 760) { var kw = 0; ctx.font = '800 13px ' + FONT; [['Arrows', 'move'], ['Z', 'undo'], ['R', 'restart'], ['X', 'menu']].forEach(function (q) { kw += Math.max(22, ctx.measureText(q[0]).width + 12) + 6 + ctx.measureText(q[1]).width + 14; });
        var x = W.x + (W.w - kw + 14) / 2; x += keyHint(ctx, x, y, 'Arrows', 'move') + 14; x += keyHint(ctx, x, y, 'Z', 'undo') + 14; x += keyHint(ctx, x, y, 'R', 'restart') + 14; keyHint(ctx, x, y, 'X', 'menu'); }
      else text(ctx, 'Swipe or tap to move; Undo and Restart sit under the vault.', W.x + W.w / 2, y, { size: 13, weight: 700, align: 'center', color: '#b8a88c', max: W.w - 24 });
    }, { dim: false });
  }
  function drawEnd(ctx) {
    var w = Math.min(cssW - 32, 460), h = 290, W = { x: Math.round((cssW - w) / 2), y: Math.round((cssH - h) / 2), w: w, h: h }, E = game.lastEnd || { moves: 0, min: 0 };
    winRects.push({ name: 'end', x: W.x, y: W.y, w: W.w, h: W.h });
    ui.window(ctx, 'end', W, function () {
      panel(ctx, W, { top: '#1f3a3e', bottom: '#14202a', edge: '#7cf0dc' });
      var art = titleArt(); ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(art, Math.round(W.x + W.w / 2 - art.width * 1.5), W.y + 16, art.width * 3, art.height * 3); ctx.restore();
      [-1, 1].forEach(function (q) { star(ctx, W.x + W.w / 2 + q * 120, W.y + 52, 9, true); });
      text(ctx, 'ALL VAULTS LIT', W.x + W.w / 2, W.y + 136, { size: cssW < 620 ? 26 : 32, weight: 900, align: 'center', color: '#dffff6', max: W.w - 40 });
      text(ctx, LEVELS.length + ' vaults in ' + ui.number('end-moves', E.moves) + ' moves', W.x + W.w / 2, W.y + 174, { size: 17, weight: 800, align: 'center', color: '#f6ecd6', max: W.w - 40 });
      text(ctx, 'The fewest possible: ' + E.min, W.x + W.w / 2, W.y + 200, { size: 14, weight: 700, align: 'center', color: '#f2c858' });
      if (sceneT > 40) text(ctx, cssW < 620 ? 'Tap for the title' : 'Press Z for the title', W.x + W.w / 2, W.y + 250, { size: 16, weight: 900, align: 'center', color: '#9ff0e0' });
    }, { dim: true });
  }
  function render() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = true;
    winRects = [];
    drawBackground(g);
    var s = game.scene;
    if (s === 'title' && attract) { layoutWorld(); drawWorldOf(attract); g.fillStyle = 'rgba(10,7,14,0.5)'; g.fillRect(0, 0, cssW, cssH); }
    if ((s === 'play' || s === 'clear') && game.C) {
      layoutWorld(); drawWorldOf(game.C);
      each('draw', [g, 'fx', game]);
      if (game.flags.builtinHud && !(s === 'clear' && cssW < 760)) game.C.drawUI(g, game.view(), { label: 'Vault ' + (game.levelIndex + 1) + ' of ' + LEVELS.length, num: ui.number, buttons: s === 'play' });
      each('draw', [g, 'hud', game]);
      if (game.menu) { g.fillStyle = 'rgba(8,5,12,0.5)'; g.fillRect(0, 0, cssW, cssH); drawPause(g); }
      if (s === 'clear') drawClear(g);
    }
    if (s === 'title') drawTitle(g);
    if (s === 'select') drawSelect(g);
    if (s === 'end') { if (game.C) { layoutWorld(); drawWorldOf(game.C); g.fillStyle = 'rgba(10,7,14,0.45)'; g.fillRect(0, 0, cssW, cssH); } drawEnd(g); }
    // windows that are open this frame (for UI addons): open / close events
    var now = {}; winRects.forEach(function (r) { now[r.name] = 1; });
    for (var id in openWins) if (!now[id]) closeWindow(id);
    for (var id2 in now) openWindow(id2);
    each('draw', [g, 'overlay', game]);
    each('drawUI', [g, game]);
  }

  /* =================================================================================================
     === 7. Input: a key queue (a 0 ms tap still counts), held directions and undo, taps and swipes ===== */
  var KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', a: 'left', s: 'down', d: 'right', W: 'up', A: 'left', S: 'down', D: 'right',
    z: 'undo', Z: 'undo', u: 'undo', U: 'undo', Backspace: 'undo', Enter: 'ok', ' ': 'ok', r: 'restart', R: 'restart', x: 'back', X: 'back', Escape: 'back', p: 'auto', P: 'auto' };
  var HOLD = { up: 1, down: 1, left: 1, right: 1, undo: 1 };
  addEventListener('keydown', function (e) { game.held[e.key] = true; var k = KEYS[e.key]; if (!k) return; e.preventDefault(); if (e.repeat) return; keyQ.push(k); if (HOLD[k]) keyQ.push({ hold: k, on: true }); });
  addEventListener('keyup', function (e) { game.held[e.key] = false; var k = KEYS[e.key]; if (k && HOLD[k]) keyQ.push({ hold: k, on: false }); });
  addEventListener('blur', function () { for (var k in game.held) game.held[k] = false; Object.keys(HOLD).forEach(function (d) { keyQ.push({ hold: d, on: false }); }); });
  var touch = null;
  canvas.addEventListener('pointerdown', function (e) { e.preventDefault(); var r = canvas.getBoundingClientRect(); touch = { x: (e.clientX - r.left) * cssW / r.width, y: (e.clientY - r.top) * cssH / r.height, id: e.pointerId }; });
  canvas.addEventListener('pointerup', function (e) {
    if (!touch || touch.id !== e.pointerId) return; var r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) * cssW / r.width, y = (e.clientY - r.top) * cssH / r.height, dx = x - touch.x, dy = y - touch.y;
    if (Math.abs(dx) + Math.abs(dy) > 28 && game.scene === 'play') keyQ.push({ swipe: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up') });
    else keyQ.push({ tap: true, x: touch.x, y: touch.y });
    touch = null;
  });
  canvas.addEventListener('pointercancel', function () { touch = null; });
  addEventListener('resize', function () { fit(); if (FROZEN && booted) render(); });

  /* =================================================================================================
     === 8. Boot ======================================================================================== */
  var booted = false, bootHolds = 0, bootWaiting = false;
  function boot() {
    if (booted) return;
    if (bootHolds > 0) { bootWaiting = true; return; }
    booted = true;
    fit();
    if (START_LEVEL != null && levelIdx(START_LEVEL) >= 0) startLevel(levelIdx(START_LEVEL)); else setScene('title');
    if (FROZEN) {
      var n = Math.floor(FREEZE_AT / STEP);
      for (var i = 0; i < n; i++) tick();
      fit(); render();
      document.documentElement.setAttribute('data-state', JSON.stringify(game.state()));
      window.__frozen = true;
      return;
    }
    var last = performance.now(), acc = 0;
    (function loop(now) {
      acc += Math.min(250, now - last); last = now;
      while (acc >= STEP) { tick(); acc -= STEP; }
      render();
      requestAnimationFrame(loop);
    })(last);
  }
  // text state for checks and critics: the hero and the crates in canvas CSS px (top-down: up / down frames have no side)
  window.__state = function () {
    var acts = [];
    if (game.C && (game.scene === 'play' || game.scene === 'clear')) game.C.actors().forEach(function (a) {
      var o = {}; for (var k in a) o[k] = a[k]; o.x = +(worldOx + a.x * K).toFixed(1); o.y = +(worldOy + a.y * K).toFixed(1); acts.push(o);
    });
    return { t: Math.round(game.clock.frame * STEP), scene: game.scene, level: game.level ? game.level.id : null, puzzle: game.C ? game.C.state() : null, view: { k: K, ox: worldOx, oy: worldOy, w: cssW, h: cssH }, actors: acts };
  };
  game.boot = boot;
  game.step = function (n) { for (var i = 0; i < (n || 1); i++) tick(); };
  game.render = render;
  game.press = function (k) { keyQ.push(k); };
  game.tick = tick;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { if (!bootHolds) boot(); else bootWaiting = true; }); else setTimeout(function () { if (!bootHolds) boot(); else bootWaiting = true; }, 0);
})();
