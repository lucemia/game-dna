/* Skyward Marbles: the N-07 marble-maze-3d starter game. Built on GameDNA_MarbleMaze3D (pasted above, unchanged).
   Sections are marked "=== n." (see starter/README.md). Addons and new levels plug in through the ADDONS SLOT after this script. */
(function () {
  'use strict';
  var MZ3 = window.GameDNA_MarbleMaze3D, THREE = window.THREE;

  // ======================================================================= 1. Config and content
  var Q = new URLSearchParams(location.search);
  var OPT = {
    t: Q.has('t') ? +Q.get('t') : null, freeze: Q.get('freeze') === '1',
    auto: Q.has('auto') ? Q.get('auto') === '1' : Q.has('t'), touch: Q.get('touch') === '1' || ('ontouchstart' in window),
    level: Q.get('level'), shadows: Q.get('shadows') || 'soft', dpr: Q.has('dpr') ? +Q.get('dpr') : 2, glcheck: Q.get('glcheck') === '1'
  };
  var TEXT = { title: 'SKYWARD MARBLES', sub: 'Tilt the floating gardens. Take every gem. Roll home.', start: 'Press Enter to start', startTouch: 'Tap to start' };
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  // the levels, in order (format: module README "Levels"); LEVELS is levels/levels.json of the element, inlined above
  var LEVEL_LIST = copy(LEVELS);
  // module parameters (any DEFAULTS key may be overridden from the URL, e.g. ?maxTilt=14)
  var PARAMS = { shadows: OPT.shadows, maxDpr: OPT.dpr };
  Object.keys(MZ3.DEFAULTS).forEach(function (k) { if (Q.has(k)) PARAMS[k] = Q.get(k); });

  // ======================================================================= 2. Game object (window.GAME)
  var game = window.GAME = {
    version: '1.0.0', addons: [], levels: LEVEL_LIST, phase: 'title', time: 0, frame: 0, worldFrame: 0, phaseAt: 0,
    levelIndex: 0, results: [], toasts: [], flags: { builtinHud: true, builtinToasts: true },
    autoplay: { on: OPT.auto, decide: null }, clock: { paused: false, frame: 0, worldFrame: 0 }, held: {}, OPT: OPT, params: PARAMS
  };
  function each(hook) {
    var args = Array.prototype.slice.call(arguments, 1), ret;
    for (var i = 0; i < game.addons.length; i++) {
      var a = game.addons[i]; if (!a || typeof a[hook] !== 'function') continue;
      try { var r = a[hook].apply(a, args.concat([game])); if (r !== undefined && ret === undefined) ret = r; } catch (e) { console.error('[addon ' + (a.name || i) + '] ' + hook, e); }
    }
    return ret;
  }
  game.each = each;
  game.toast = function (text, ms, color) { game.toasts.push({ text: text, until: game.time + (ms || 1800), at: game.time, color: color || '#3a2a14' }); if (game.toasts.length > 3) game.toasts.shift(); };
  // content extension point (call it in the ADDONS SLOT, before boot): a level is appended after the shipped ones
  game.addLevel = function (def) {
    if (!def || !def.map || !def.map.length) { console.error('addLevel: a level needs a map (rows of text)'); return null; }
    var d = copy(def); d.id = d.id || 'level' + (LEVEL_LIST.length + 1); d.name = d.name || 'Level ' + (LEVEL_LIST.length + 1);
    var c = MZ3.check(d); if (!c.ok) console.warn('addLevel ' + d.id + ': ' + c.problems.join('; '));
    LEVEL_LIST.push(d); return d;
  };
  game.check = function (def) { return MZ3.check(def); };

  // ======================================================================= 3. World (the module instance)
  var glCanvas = document.getElementById('gl'), ui = document.getElementById('ui'), g = ui.getContext('2d');
  var MZ = MZ3.create({ THREE: THREE, canvas: glCanvas, params: PARAMS, preserve: OPT.glcheck, onEvent: onEvent });
  game.MZ = MZ; game.three = MZ.ok ? { THREE: THREE, scene: MZ.scene, camera: MZ.camera, renderer: MZ.renderer, board: MZ.board } : null;
  game.anchor = function (id) { return MZ.anchor(id || 'marble'); };
  game.worldToScreen = function (x, y, z) { return MZ.project(x, y, z); };
  game.level = function () { return LEVEL_LIST[game.levelIndex]; };
  game.marble = function () { return MZ.sim ? MZ.sim.m : null; };

  // ======================================================================= 4. Events and the level flow
  function onEvent(ev) {
    each('onEvent', ev);
    var t = ev.type;
    if (t === 'gem') { each('onGem', ev); if (game.flags.builtinToasts && ev.got < ev.total) game.toast('Gem ' + ev.got + ' of ' + ev.total, 1500, '#1f7a6e'); }
    else if (t === 'open') { each('onGoalOpen', ev); if (game.flags.builtinToasts) game.toast('The goal cup is open!', 2000, '#2e7d2e'); }
    else if (t === 'checkpoint') { each('onCheckpoint', ev); if (game.flags.builtinToasts) game.toast('Checkpoint', 1500, '#8a5a10'); }
    else if (t === 'fall') each('onFall', ev);
    else if (t === 'respawn') each('onRespawn', ev);
    else if (t === 'board' || t === 'alight') each('onPlatform', ev);
    else if (t === 'bump') each('onBump', ev);
    else if (t === 'goal') each('onGoal', ev);
    else if (t === 'clear') {
      var lv = LEVEL_LIST[game.levelIndex], par = lv.par || null;
      var res = { id: lv.id, name: lv.name, ms: ev.ms, gems: ev.gems, total: MZ.sim.L.gems.length, falls: ev.falls, par: par, stars: 1 + (ev.falls === 0 ? 1 : 0) + (par && ev.ms <= par * 1000 ? 1 : 0) };
      game.results[game.levelIndex] = res; game.lastResult = res; setPhase('clear'); each('onClear', res);
    }
  }
  function setPhase(p) { game.phase = p; game.phaseAt = game.time; each('onPhase', p); if (p === 'end') each('onEnd', { results: game.results.slice(), totalMs: totalMs(), stars: totalStars() }); }
  function totalMs() { return game.results.reduce(function (a, r) { return a + (r ? r.ms : 0); }, 0); }
  function totalStars() { return game.results.reduce(function (a, r) { return a + (r ? r.stars : 0); }, 0); }
  function startLevel(i, ready) {
    game.levelIndex = Math.max(0, Math.min(LEVEL_LIST.length - 1, i)); var def = LEVEL_LIST[game.levelIndex];
    if (MZ.ok) { MZ.load(def, { ready: ready !== false }); MZ.setAuto(false); }
    each('onLevelSetup', def);
  }
  game.startLevel = function (i) { startLevel(i); setPhase('intro'); };
  game.restartLevel = function () { if (!MZ.ok) return; MZ.restart({ ready: false }); game.clock.paused = false; setPhase('play'); each('onRestart', game.levelIndex); };
  function newGame(first) { game.results = []; startLevel(first || 0); setPhase('intro'); each('onNewGame'); }
  function levelFromOpt() {
    if (OPT.level == null) return 0;
    var n = parseInt(OPT.level, 10); if (String(n) === OPT.level) return Math.max(0, Math.min(LEVEL_LIST.length - 1, n - 1));
    for (var i = 0; i < LEVEL_LIST.length; i++) if (LEVEL_LIST[i].id === OPT.level) return i; return 0;
  }

  // ======================================================================= 5. Autoplay (the module's route, or GAME.autoplay.decide)
  function autoStick() {
    if (typeof game.autoplay.decide === 'function') { try { var r = game.autoplay.decide(game); if (r) return r; } catch (e) { console.error(e); } }
    return MZ.autoInput();
  }
  game.setAuto = function (on) { game.autoplay.on = !!on; };

  // ======================================================================= 6. Input
  var queue = [], held = game.held, touchUI = OPT.touch, drag = null, motion = { on: false, x: 0, y: 0, b0: null };
  var KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    Enter: 'ok', Space: 'ok', KeyZ: 'ok', Escape: 'pause', KeyX: 'pause', KeyR: 'restart', KeyP: 'auto' };
  addEventListener('keydown', function (e) {
    var k = KEYS[e.code]; if (!k) return; e.preventDefault();
    if (/^(left|right|up|down)$/.test(k)) { if (!held[k]) queue.push(k); held[k] = true; } else if (!e.repeat) queue.push(k);
  });
  addEventListener('keyup', function (e) { var k = KEYS[e.code]; if (k) held[k] = false; });
  game.virtualKey = function (k, down) { if (down && !held[k]) queue.push(k); held[k] = !!down; };
  game.press = function (k) { queue.push(k); };
  function local(e) { var r = ui.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  ui.addEventListener('pointerdown', function (e) {
    var p = local(e); try { ui.setPointerCapture(e.pointerId); } catch (x) { }
    var b = motionButton(); if (b && Math.hypot(p.x - b.x, p.y - b.y) < b.r + 6) { queue.push({ motion: true }); return; }
    if (game.phase === 'play' && !game.clock.paused) { drag = { x0: p.x, y0: p.y, x: p.x, y: p.y, id: e.pointerId }; queue.push({ drag: true }); }
    else queue.push({ tap: true, x: p.x, y: p.y });
  });
  ui.addEventListener('pointermove', function (e) { if (!drag || e.pointerId !== drag.id) return; var p = local(e); drag.x = p.x; drag.y = p.y; });
  addEventListener('pointerup', function () { drag = null; });
  addEventListener('pointercancel', function () { drag = null; });
  function enableMotion() {
    function on() { motion.on = true; motion.b0 = null; addEventListener('deviceorientation', function (e) { if (e.beta == null) return; if (motion.b0 == null) motion.b0 = e.beta; motion.x = Math.max(-1, Math.min(1, (e.gamma || 0) / 18)); motion.y = Math.max(-1, Math.min(1, (e.beta - motion.b0) / 18)); }); game.toast('Tilt your phone to tilt the board', 2200); }
    try { if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') DeviceOrientationEvent.requestPermission().then(function (s) { if (s === 'granted') on(); }).catch(function () { }); else if (window.DeviceOrientationEvent) on(); } catch (e) { }
  }
  function stickNow() {
    var x = (held.right ? 1 : 0) - (held.left ? 1 : 0), y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
    if (drag) { var R = dragR(); x = Math.max(-1, Math.min(1, (drag.x - drag.x0) / R)); y = Math.max(-1, Math.min(1, (drag.y - drag.y0) / R)); }
    else if (motion.on && !x && !y) { x = motion.x; y = motion.y; }
    return { x: x, y: y };
  }
  function dragR() { return Math.max(46, Math.min(80, Math.min(W, H) * 0.14)); }
  function handleKey(k) {
    if (each('onKey', k) === true) return;
    if (k === 'auto') { game.setAuto(!game.autoplay.on); return; }
    if (k && k.motion) { enableMotion(); return; }
    var tap = k && k.tap;
    if (game.autoplay.on && !OPT.freeze && (/^(left|right|up|down|ok)$/.test(k) || (k && k.drag)) && game.phase === 'play') game.setAuto(false);
    if (game.clock.paused) { pauseKey(k); return; }
    if (game.phase === 'title') { if (k === 'ok' || tap) newGame(0); }
    else if (game.phase === 'intro') { if (k === 'ok' || tap) go(); }
    else if (game.phase === 'play') { if (k === 'pause') { game.clock.paused = true; pauseSel = 0; } else if (k === 'restart') game.restartLevel(); }
    else if (game.phase === 'clear') { if ((k === 'ok' || tap) && game.time - game.phaseAt > 600) next(); else if (k === 'restart') game.restartLevel(); }
    else if (game.phase === 'end') { if ((k === 'ok' || tap) && game.time - game.phaseAt > 900) { setPhase('title'); attract(); } }
  }
  var pauseSel = 0, PAUSE = ['Resume', 'Restart level', 'Quit to title'];
  function pauseKey(k) {
    if (k === 'up') pauseSel = (pauseSel + 2) % 3; else if (k === 'down') pauseSel = (pauseSel + 1) % 3;
    else if (k === 'pause') game.clock.paused = false;
    else if (k === 'ok' || (k && k.tap)) {
      if (k && k.tap) { var hit = -1; pauseRows().forEach(function (r, i) { if (k.x >= r.x && k.x <= r.x + r.w && k.y >= r.y && k.y <= r.y + r.h) hit = i; }); if (hit < 0) return; pauseSel = hit; }
      game.clock.paused = false; if (pauseSel === 1) game.restartLevel(); else if (pauseSel === 2) { setPhase('title'); attract(); }
    }
  }
  function go() { setPhase('play'); if (MZ.ok) MZ.go(); each('onLevelStart', LEVEL_LIST[game.levelIndex]); }
  function next() { if (game.levelIndex + 1 < LEVEL_LIST.length) { startLevel(game.levelIndex + 1); setPhase('intro'); } else setPhase('end'); }
  // the title runs level 1 under the autoplay route behind the logo (attract mode)
  function attract() { startLevel(0, false); if (MZ.ok) MZ.setAuto(true); }

  // ======================================================================= 7. Main step (fixed 60 Hz; also run by the ?t= fast-forward)
  var DT = 1 / 60;
  function step() {
    game.frame++; game.clock.frame = game.frame; game.time += DT * 1000;
    while (queue.length) handleKey(queue.shift());
    var hold = game.clock.paused;
    for (var gi = 0; gi < game.addons.length && !hold; gi++) { var ad = game.addons[gi]; if (ad && typeof ad.gate === 'function') { try { if (ad.gate(game) === false) hold = true; } catch (e) { console.error(e); } } }
    var since = game.time - game.phaseAt;
    if (!hold) {
      if (game.phase === 'title') { if (game.autoplay.on && since > 900) handleKey('ok'); if (MZ.ok && MZ.sim && MZ.sim.phase === 'clear' && MZ.sim.vt - MZ.sim.clearVt > 1.5) MZ.restart(); }
      else if (game.phase === 'intro') { if (since > (game.autoplay.on ? 1500 : 2400)) go(); }
      else if (game.phase === 'clear') { if (game.autoplay.on && since > 3200) next(); }
      else if (game.phase === 'end') { if (game.autoplay.on && since > 10000) { setPhase('title'); attract(); } }
      if (MZ.ok) {
        var inp = null;
        if (game.phase === 'play') inp = game.autoplay.on ? autoStick() : stickNow();
        MZ.step(inp, DT);
        game.worldFrame++; game.clock.worldFrame = game.worldFrame;
        each('onStep', { dt: DT, t: game.time, frame: game.worldFrame });
      }
    }
    each('update', { dt: hold ? 0 : DT * 1000, frozen: !!OPT.freeze, paused: game.clock.paused, t: game.time });
    game.toasts = game.toasts.filter(function (t) { return t.until > game.time; });
    game.toasts.forEach(function (t, i) { var want = i * 44; t.y = t.y == null ? want : t.y + (want - t.y) * 0.2; });   // glide to a slot, never jump
  }
  game.step = function (n) { for (var i = 0; i < (n || 1); i++) step(); };

  // ======================================================================= 8. Drawing (3D render, then the 2D overlay in CSS px)
  var dpr = 1, W = 1, H = 1;
  function resize() {
    var r = glCanvas.parentNode.getBoundingClientRect(); W = Math.max(1, r.width | 0); H = Math.max(1, r.height | 0);
    dpr = Math.min(window.devicePixelRatio || 1, OPT.dpr); ui.width = Math.round(W * dpr); ui.height = Math.round(H * dpr);
    if (MZ.ok) MZ.resize(W, H); else { glCanvas.width = ui.width; glCanvas.height = ui.height; }
  }
  addEventListener('resize', resize);
  var FONT = "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
  function rr(x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
  function card(x, y, w, h, a) {   // parchment card with a brass rim and a soft drop shadow
    g.save(); g.globalAlpha = a == null ? 1 : a;
    g.shadowColor = 'rgba(20,30,60,0.35)'; g.shadowBlur = 18; g.shadowOffsetY = 6; rr(x, y, w, h, 18);
    var gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#fffaf0'); gr.addColorStop(1, '#efe3c6'); g.fillStyle = gr; g.fill();
    g.shadowColor = 'transparent'; g.lineWidth = 3; g.strokeStyle = '#c99a42'; g.stroke();
    rr(x + 6, y + 6, w - 12, h - 12, 13); g.lineWidth = 1.2; g.strokeStyle = 'rgba(160,120,50,0.45)'; g.stroke(); g.restore();
  }
  function bigText(txt, x, y, px, c1, c2) {
    g.save(); g.font = '900 ' + px + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
    g.lineWidth = Math.max(5, px * 0.16); g.strokeStyle = '#3a2a14'; g.strokeText(txt, x, y);
    var gr = g.createLinearGradient(0, y - px * 0.8, 0, y); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillText(txt, x, y);
    var w = g.measureText(txt).width; g.restore(); return w;
  }
  function fit(px, txt, maxW) { g.font = '900 ' + px + 'px ' + FONT; var w = g.measureText(txt).width; return w > maxW ? Math.floor(px * maxW / w) : px; }
  function star(x, y, r, on, k) {
    g.save(); g.translate(x, y); var s = on ? 0.6 + 0.4 * Math.min(1, k) + Math.sin(Math.min(1, k) * Math.PI) * 0.25 : 1; g.scale(s, s);
    g.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * 0.46 : r; g.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } g.closePath();
    if (on) { var gr = g.createLinearGradient(0, -r, 0, r); gr.addColorStop(0, '#fff2a0'); gr.addColorStop(1, '#f0a020'); g.fillStyle = gr; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#8a5a10'; g.stroke(); }
    else { g.fillStyle = 'rgba(120,96,60,0.18)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(120,96,60,0.5)'; g.stroke(); }
    g.restore();
  }
  var rects = [];
  function note(name, x, y, w, h) { rects.push({ name: name, x: x, y: y, w: w, h: h }); }
  function blink() { return Math.floor(game.time / 600) % 2 === 0; }
  function titleScreen() {
    var phone = W < 560, w = Math.min(540, W - 28), h = phone ? 178 : 176, x = W / 2 - w / 2, y = phone ? Math.max(70, H * 0.1) : Math.max(24, H * 0.08);
    card(x, y, w, h);
    var px = fit(phone ? 40 : 54, TEXT.title, w - 40); bigText(TEXT.title, W / 2, y + 30 + px * 0.85, px, '#fff3b0', '#f0a030');
    g.font = '700 ' + (phone ? 14 : 16) + 'px ' + FONT; g.fillStyle = '#5a4020'; g.textAlign = 'center'; g.textBaseline = 'middle';
    var sub = TEXT.sub; if (g.measureText(sub).width > w - 30) { var parts = sub.split('. '); g.fillText(parts[0] + '.', W / 2, y + px + 58); g.fillText(parts.slice(1).join('. '), W / 2, y + px + 78); } else g.fillText(sub, W / 2, y + px + 62);
    g.font = '800 ' + (phone ? 13 : 14) + 'px ' + FONT; g.fillStyle = '#8a5a10'; g.fillText(LEVEL_LIST.length + ' gardens in the sky', W / 2, y + h - 20);
    note('title', x, y, w, h);
    // start prompt and controls under the board view
    var py = H - (phone ? 112 : 96), msg = touchUI ? TEXT.startTouch : TEXT.start;
    g.font = '900 ' + (phone ? 17 : 19) + 'px ' + FONT; var mw = g.measureText(msg).width + 44; card(W / 2 - mw / 2, py, mw, 42, blink() ? 1 : 0.82);
    g.fillStyle = '#3a2a14'; g.fillText(msg, W / 2, py + 22); note('start', W / 2 - mw / 2, py, mw, 42);
    var help = touchUI ? 'Drag anywhere to tilt  |  MOTION: tilt the phone' : 'Arrows / WASD or drag: tilt   Esc: pause   R: restart';
    g.font = '700 ' + (phone ? 13 : 14) + 'px ' + FONT; var hw = Math.min(W - 24, g.measureText(help).width + 28); rr(W / 2 - hw / 2, py + 52, hw, 28, 14); g.fillStyle = 'rgba(20,34,58,0.72)'; g.fill();
    g.fillStyle = '#fff6e0'; g.fillText(help, W / 2, py + 66); note('help', W / 2 - hw / 2, py + 52, hw, 28);
  }
  function introCard() {
    var lv = LEVEL_LIST[game.levelIndex], phone = W < 560, k = Math.min(1, (game.time - game.phaseAt) / 280), w = Math.min(440, W - 28), h = 132, x = W / 2 - w / 2, y = phone ? H * 0.6 : H * 0.62;
    g.save(); g.globalAlpha = k; card(x, y + (1 - k) * 16, w, h);
    g.font = '800 13px ' + FONT; g.fillStyle = '#8a5a10'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GARDEN ' + (game.levelIndex + 1) + ' OF ' + LEVEL_LIST.length, W / 2, y + 26 + (1 - k) * 16);
    var px = fit(phone ? 30 : 36, lv.name.toUpperCase(), w - 36); bigText(lv.name.toUpperCase(), W / 2, y + 70 + (1 - k) * 16, px, '#ffffff', '#ffd25a');
    var gems = MZ.sim ? MZ.sim.L.gems.length : 0, mv = MZ.sim ? MZ.sim.L.movers.length : 0;
    g.font = '700 14px ' + FONT; g.fillStyle = '#5a4020'; g.fillText(gems + ' gem' + (gems === 1 ? '' : 's') + (mv ? '  |  ' + mv + ' platform' + (mv === 1 ? '' : 's') : '') + (lv.par ? '  |  par ' + lv.par + ' s' : ''), W / 2, y + 104 + (1 - k) * 16);
    g.restore(); note('intro', x, y, w, h);
  }
  function clearCard() {
    var r = game.lastResult; if (!r) return; var phone = W < 560, k = Math.min(1, (game.time - game.phaseAt) / 300), w = Math.min(420, W - 28), h = 236, x = W / 2 - w / 2, y = phone ? H - h - 20 : Math.max(80, H * 0.5 - h / 2 + 40);
    g.save(); g.globalAlpha = k; card(x, y, w, h);
    var px = fit(phone ? 32 : 38, 'GARDEN CLEAR!', w - 36); bigText('GARDEN CLEAR!', W / 2, y + 52, px, '#fff3b0', '#58c040');
    var ss = game.time - game.phaseAt; for (var i = 0; i < 3; i++) star(W / 2 + (i - 1) * 56, y + 94, 22, i < r.stars, (ss - 350 - i * 260) / 260);
    g.font = '700 15px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#5a4020';
    var rows = [['Time', MZ3.fmtTime(r.ms) + (r.par ? (r.ms <= r.par * 1000 ? '  (under par)' : '  (par ' + r.par + ' s)') : '')], ['Gems', r.gems + ' / ' + r.total], ['Falls', String(r.falls)]];
    rows.forEach(function (row, i) { var ry = y + 134 + i * 24; g.fillStyle = '#8a6a3a'; g.textAlign = 'left'; g.fillText(row[0], x + 34, ry); g.fillStyle = '#3a2a14'; g.textAlign = 'right'; g.fillText(row[1], x + w - 34, ry); });
    if (ss > 600) { g.font = '800 14px ' + FONT; g.globalAlpha = k * (blink() ? 1 : 0.6); g.textAlign = 'center'; g.fillStyle = '#8a5a10'; g.fillText(game.levelIndex + 1 < LEVEL_LIST.length ? (touchUI ? 'Tap for the next garden' : 'Enter: next garden   R: try again') : (touchUI ? 'Tap to finish' : 'Enter: finish'), W / 2, y + h - 18); }
    g.restore(); note('clear', x, y, w, h);
  }
  function endCard() {
    var phone = W < 560, n = LEVEL_LIST.length, rowH = 26, w = Math.min(480, W - 24), h = 124 + n * rowH + 34, x = W / 2 - w / 2, y = Math.max(16, H / 2 - h / 2), k = Math.min(1, (game.time - game.phaseAt) / 350);
    g.save(); g.globalAlpha = k; card(x, y, w, h);
    var px = fit(phone ? 28 : 34, 'ALL GARDENS CLEARED', w - 36); bigText('ALL GARDENS CLEARED', W / 2, y + 48, px, '#fff3b0', '#f0a030');
    g.font = '700 15px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#5a4020'; g.fillText('Total ' + MZ3.fmtTime(totalMs()) + '   |   ' + totalStars() + ' / ' + n * 3 + ' stars', W / 2, y + 84);
    LEVEL_LIST.forEach(function (lv, i) {
      var r = game.results[i], ry = y + 112 + i * rowH; if (i % 2 === 0) { rr(x + 14, ry - rowH / 2 + 2, w - 28, rowH - 2, 8); g.fillStyle = 'rgba(200,160,80,0.14)'; g.fill(); }
      g.font = '700 14px ' + FONT; g.textAlign = 'left'; g.fillStyle = '#3a2a14'; g.fillText((i + 1) + '. ' + lv.name, x + 26, ry + 1);
      g.textAlign = 'right'; g.fillStyle = '#5a4020'; g.fillText(r ? MZ3.fmtTime(r.ms) : '--', x + w - 96, ry + 1);
      for (var s = 0; s < 3; s++) star(x + w - 74 + s * 20, ry, 8, r && s < r.stars, 1);
    });
    if (game.time - game.phaseAt > 900) { g.font = '800 14px ' + FONT; g.textAlign = 'center'; g.fillStyle = blink() ? '#8a5a10' : '#b08850'; g.fillText(touchUI ? 'Tap for the title' : 'Enter: back to the title', W / 2, y + h - 22); }
    g.restore(); note('end', x, y, w, h);
  }
  function pauseRows() { var w = Math.min(300, W - 40), x = W / 2 - w / 2, y0 = H / 2 - 40; return PAUSE.map(function (p, i) { return { x: x + 16, y: y0 + i * 46, w: w - 32, h: 38 }; }); }
  function pauseMenu() {
    g.fillStyle = 'rgba(16,26,48,0.45)'; g.fillRect(0, 0, W, H);
    var w = Math.min(300, W - 40), h = 230, x = W / 2 - w / 2, y = H / 2 - 112; card(x, y, w, h); bigText('PAUSED', W / 2, y + 50, 30, '#ffffff', '#ffd25a');
    pauseRows().forEach(function (r, i) { rr(r.x, r.y, r.w, r.h, 12); g.fillStyle = i === pauseSel ? 'rgba(240,170,50,0.35)' : 'rgba(200,160,80,0.12)'; g.fill(); if (i === pauseSel) { g.lineWidth = 2; g.strokeStyle = '#c99a42'; g.stroke(); }
      g.font = '800 16px ' + FONT; g.fillStyle = '#3a2a14'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(PAUSE[i], W / 2, r.y + r.h / 2 + 1); });
    note('pause', x, y, w, h);
  }
  function toasts() {   // under the lowest HUD block of the top band (clock, par pill), never over it
    var y0 = 16; rects.forEach(function (r) { if (r.y < H * 0.3 && r.x < W / 2 + 140 && r.x + r.w > W / 2 - 140) y0 = Math.max(y0, r.y + r.h + 8); });
    game.toasts.forEach(function (t, i) {
      var a = Math.min(1, (t.until - game.time) / 220, (game.time - t.at) / 140 + 0.15); if (a <= 0.05) return;
      g.font = '800 15px ' + FONT; var w = g.measureText(t.text).width + 40, y = y0 + (t.y == null ? i * 44 : t.y);
      g.save(); g.globalAlpha = a; rr(W / 2 - w / 2, y, w, 36, 18); var gr = g.createLinearGradient(0, y, 0, y + 36); gr.addColorStop(0, '#fffaf0'); gr.addColorStop(1, '#efe3c6'); g.fillStyle = gr; g.fill(); g.lineWidth = 2; g.strokeStyle = '#c99a42'; g.stroke();
      g.fillStyle = t.color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t.text, W / 2, y + 19); g.restore();
      note('toast' + i, W / 2 - w / 2, y, w, 36);
    });
  }
  function motionButton() { if (!touchUI || game.phase !== 'play' || !window.DeviceOrientationEvent) return null; var r = 30; return { x: W - 14 - r, y: H - 14 - r, r: r }; }
  function touchControls() {
    var b = motionButton();
    if (b) { g.save(); g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fillStyle = motion.on ? 'rgba(240,170,50,0.92)' : 'rgba(255,250,236,0.9)'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#c99a42'; g.stroke(); g.font = '800 11px ' + FONT; g.fillStyle = '#3a2a14'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MOTION', b.x, b.y + 1); g.restore(); note('motion', b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); }
    if (drag) { var R = dragR(), s = stickNow(); g.save(); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(drag.x0, drag.y0, R, 0, Math.PI * 2); g.stroke(); g.fillStyle = 'rgba(255,250,236,0.9)'; g.beginPath(); g.arc(drag.x0 + s.x * R, drag.y0 + s.y * R, 20, 0, Math.PI * 2); g.fill(); g.restore(); }
  }
  // GAME.uiRects(): the rects of THIS frame; under a fast-forward (no draw yet) the overlay layout runs on a 1x1 scratch context
  var rectsFrame = -1, scratch = null;
  game.uiRects = function () {
    if (rectsFrame !== game.frame && MZ.ok) { var keep = g; scratch = scratch || document.createElement('canvas').getContext('2d'); g = scratch; rects = []; try { overlay(); } catch (e) { console.error(e); } g = keep; rectsFrame = game.frame; }
    return rects.slice();
  };
  function overlay() {
    if (game.phase === 'title') titleScreen();
    else if (game.flags.builtinHud) {
      var lv = LEVEL_LIST[game.levelIndex];
      if (game.phase !== 'end') MZ.drawHud(g, W, H, { levelNo: game.levelIndex + 1, levelLabel: lv.name, par: lv.par, gauge: game.phase === 'play' && !game.clock.paused }).forEach(function (r) { rects.push(r); });
      if (game.phase === 'intro') introCard();
      if (game.phase === 'clear') clearCard();
      if (game.phase === 'end') endCard();
      touchControls();
    }
    toasts();
    if (game.clock.paused) pauseMenu();
  }
  function draw() {
    if (!MZ.ok) { MZ.drawFallback && MZ.drawFallback(); return; }
    MZ.render();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); rects = [];
    each('draw', g, 'world');
    overlay(); rectsFrame = game.frame;
    each('draw', g, 'hud');
    each('draw', g, 'overlay');
  }
  game.render = draw;

  // ======================================================================= 9. Boot (called after the ADDONS SLOT)
  window.__state = function () {
    var s = MZ.state(); s.gamePhase = game.phase; s.levelIndex = game.levelIndex; s.levels = LEVEL_LIST.length; s.autoplay = game.autoplay.on; s.paused = game.clock.paused;
    s.cleared = game.results.filter(Boolean).length; s.stars = totalStars(); s.totalMs = totalMs(); return s;
  };
  window.__advance = function (ms) { var n = Math.round(ms / (DT * 1000)); for (var i = 0; i < n; i++) step(); draw(); return window.__state(); };
  game.boot = function () {
    resize();
    if (MZ.ok) { if (OPT.level != null) { startLevel(levelFromOpt()); setPhase('intro'); } else attract(); }
    each('init');
    if (MZ.ok) MZ.precompile();
    if (!MZ.ok) { draw(); window.__frozen = true; return; }
    if (OPT.t != null) {
      var n = Math.round(OPT.t / (DT * 1000)); for (var i = 0; i < n; i++) step();
      draw(); document.documentElement.setAttribute('data-state', JSON.stringify({ phase: game.phase, level: game.levelIndex, t: Math.round(game.time) }));
      if (OPT.freeze) { window.__frozen = true; return; }
    }
    var acc = 0, last = performance.now();
    (function loop(now) { acc += Math.min(100, now - last); last = now; var n2 = 0; while (acc >= DT * 1000 && n2 < 5) { step(); acc -= DT * 1000; n2++; } draw(); requestAnimationFrame(loop); })(last);
  };
  // the ids the starter ships with, recorded BEFORE the ADDONS SLOT runs (a probe compares against them)
  game.shipped = { levels: LEVEL_LIST.map(function (l) { return l.id; }) };
})();
