/* The Night Forge: the F-06 rhythm-stage starter. The master smith hammers a pattern on her anvil (her CALL); the
   apprentice - the player - answers it one bar later on his own anvil. One key (Z / Space / tap), held for a heavy blow.
   Search for the "=== n." banners: config and content, the game object (extension points), the stage instance and the
   event site, scenes and windows, the main tick, drawing, input, boot. */
(function () {
  'use strict';
  /* =================================================================================================
     === 1. Config and content ======================================================================= */
  var qs = new URLSearchParams(location.search);
  var FREEZE_AT = qs.has('t') ? Math.max(0, +qs.get('t') || 0) : null;
  var FROZEN = FREEZE_AT !== null && qs.get('freeze') === '1';
  var AUTO = qs.get('auto') === '1' || (FROZEN && qs.get('auto') !== '0');
  var AUTO_MODE = qs.get('automode') || 'perfect';           // perfect | late | random | beat1 (checks)
  var REDUCED = qs.get('reduced') === '1' || (!!window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var STEP = 1000 / 60, W = 960, H = 540, FLOOR = 486;        // the world: 960 x 540 logical px, feet on y = 486
  // the song's chart (charts/night-shift.json of the element, inlined): sections of phrases, "cue@position" tokens
  var CHART = /*@@CHART@@*/;
  // the backing track for F-03 chip-music (charts/night-shift.song.json, inlined)
  var SONG = /*@@SONG@@*/;
  var CUES = {};          // the starter's extra cue types (none: the module's tap, double, triplet, heavy); GAME.addCue adds more
  var GRADES = [
    { id: 'superb', name: 'Superb!', min: 0.85 },
    { id: 'ok', name: 'Not bad', min: 0.6 },
    { id: 'try', name: 'Try again', min: 0 }
  ];
  var PARAMS = { perfect: 45, good: 100, lead: 1, echo: null, volume: 0.8 };
  ['perfect', 'good', 'lead', 'echo', 'volume', 'lookahead'].forEach(function (k) { if (qs.has(k)) PARAMS[k] = +qs.get(k); });
  if (qs.has('mutant')) PARAMS._mutant = qs.get('mutant');        // checks only: a deliberately broken variant
  var AUTO_OPTS = { seed: +(qs.get('seed') || 7), late: qs.has('autolate') ? +qs.get('autolate') : 70 };
  var ART = window.GameDNA_ForgeArt || null;
  var DEMO = !!window.RS_DEMO;                                // the element demo: no title, the song loops
  if (qs.has('superb')) GRADES[0].min = +qs.get('superb');

  /* =================================================================================================
     === 2. Game object: the public surface and the extension points (see README) ===================== */
  var canvas = document.getElementById('screen'), ctx = canvas.getContext('2d');
  var cssW = 960, cssH = 540, dpr = 1, WR = { x: 0, y: 0, w: 960, h: 540, k: 1 }, LAY = { stack: false, rail: { x: 0, y: 0, w: 0, h: 0 }, bar: { x: 0, y: 0, w: 0, h: 0 } };
  var keyQ = [], ui = { window: function (g, id, r, fn) { fn(g, r); }, number: function (key, v) { return v; } };
  var game = window.GAME = {
    addons: [], held: {}, scene: 'boot', autoplay: { on: AUTO, mode: AUTO_MODE }, clock: { frame: 0 },
    flags: { builtinSparks: true, builtinPops: true, builtinBob: true, builtinBanner: true, builtinResults: true },
    params: PARAMS, chart: CHART, cues: CUES, grades: GRADES, results: [], lastEnd: null,
    // what this file ships (a probe compares against it to find new content)
    shipped: { cues: ['tap', 'double', 'triplet', 'heavy'], sections: CHART.sections.map(function (s) { return s.id; }), chart: CHART.id },
    addCue: function (id, def) { CUES[id] = def; return true; },
    addSection: function (def, at) { if (at == null || at >= CHART.sections.length) CHART.sections.push(def); else CHART.sections.splice(Math.max(0, at), 0, def); return true; },
    check: function () { return GameDNA_RhythmStage.check(CHART, CUES, PARAMS); },
    setUI: function (o) { for (var k in o) if (typeof o[k] === 'function') ui[k] = o[k]; },
    ui: { window: function (g, id, r, fn) { return ui.window(g, id, r, fn); }, number: function (key, v) { return ui.number(key, v); } },
    view: function () { return { w: cssW, h: cssH, world: { x: WR.x, y: WR.y, w: WR.w, h: WR.h, scale: WR.k }, stack: LAY.stack }; },
    worldToScreen: function (x, y) { return { x: WR.x + x * WR.k, y: WR.y + y * WR.k }; },
    fieldRect: function () { return { x: WR.x, y: WR.y, w: WR.w, h: WR.h }; },
    uiRects: function () { return uiRects(); },
    unitRects: function () { return ['master', 'apprentice', 'anvil-master', 'anvil-apprentice'].map(function (id) { var a = anchor(id); return { id: id, x: a.left, y: a.top, w: a.w, h: a.h }; }); },
    anchor: function (id) { return anchor(id); },
    shake: function (px, frames) { fx.shake = Math.max(fx.shake, px || 0); fx.shakeF = Math.max(fx.shakeF, frames || 8); },
    flash: function (color, frames, alpha) { fx.flash = { c: color || '#fff', f: frames || 6, n: frames || 6, a: alpha == null ? 0.35 : alpha }; },
    holdBoot: function () { bootHolds++; var done = false; return function () { if (done) return; done = true; bootHolds--; if (!bootHolds && bootWaiting) boot(); }; },
    state: function () { return stateObj(); }
  };
  // drawActor(g, id, footX, footY, drawFn, game): the first addon that returns true has drawn the sprite (calling drawFn once)
  function actorHook(g, id, fx0, fy0, fn) {
    for (var i = 0; i < game.addons.length; i++) { var a = game.addons[i]; if (!a || typeof a.drawActor !== 'function') continue; try { if (a.drawActor(g, id, fx0, fy0, fn, game) === true) return true; } catch (e) { console.error('addon ' + (a.name || '?') + '.drawActor: ' + e.message); } }
    return false;
  }
  // update(game, info): the documented order (game first, like every starter's update hook)
  function hookUpdate(info) {
    game.addons.forEach(function (a) { if (!a || typeof a.update !== 'function') return; try { a.update(game, info); } catch (e) { console.error('addon ' + (a.name || '?') + '.update: ' + e.message); } });
  }
  function hook(name) {
    var args = Array.prototype.slice.call(arguments, 1), out = false; args.push(game);
    game.addons.forEach(function (a) { if (!a || typeof a[name] !== 'function') return; try { if (a[name].apply(a, args) === true) out = true; } catch (e) { console.error('addon ' + (a.name || '?') + '.' + name + ': ' + e.message); } });
    return out;
  }

  /* =================================================================================================
     === 3. The stage instance and the event site ====================================================== */
  var music = null, beat = null, stage = null;
  function makeAudio() {
    // ?t=&freeze=1 runs every tick synchronously: no audio clock there (offline instances follow the game time only).
    // ?clock=game (or window.RS_GAME_CLOCK, set by test harnesses that fake the page clock) does the same: silent, game time.
    var GAME_CLOCK = FROZEN || qs.get('clock') === 'game' || !!window.RS_GAME_CLOCK;
    music = GameDNA_ChipMusic.create({ params: { volume: 0.55 }, offline: GAME_CLOCK });
    music.addSong('night-shift', SONG);
    music.channels({ p1: 0.7, p2: 0.45, tri: 0.9, noise: 0.55 });
    beat = GameDNA_BeatJudge.create({ music: music, offline: GAME_CLOCK, params: { perfect: PARAMS.perfect, good: PARAMS.good, labels: false }, hints: { tap: 'Z OR TAP', cancel: 'X: CANCEL' } });
    game.music = music; game.beat = beat;
  }
  function makeStage() {
    stage = GameDNA_RhythmStage.create({ beat: beat, music: music, chart: CHART, cues: CUES, grades: GRADES, params: PARAMS, onEvent: eventSite });
    game.stage = stage;
    return stage;
  }
  // every stage event passes here: built-in feedback, then the addons (onEvent, then the named hook). Read-only.
  var NAMED = { start: 'onSongStart', count: 'onCount', go: 'onGo', section: 'onSection', tell: 'onTell', call: 'onCall', rate: 'onRate', hit: 'onHitNote', miss: 'onMiss', stray: 'onStray', phrase: 'onPhrase', end: 'onSongEnd' };
  function eventSite(ev) {
    ev.scene = game.scene;
    if (ev.kind === 'call') builtinCall(ev);
    if (ev.kind === 'hit') builtinHit(ev);
    if (ev.kind === 'miss') builtinMiss(ev);
    if (ev.kind === 'stray') builtinStray(ev);
    if (ev.kind === 'section' && game.flags.builtinBanner) banner = { name: ev.name, at: ev.t, index: ev.index };
    if (ev.kind === 'end') { game.lastEnd = ev; game.results.push(ev.grade); }
    hook('onEvent', ev);
    if (NAMED[ev.kind]) hook(NAMED[ev.kind], ev);
    // the hit site for impact addons: a blow that lands on an anvil (the master's calls and the apprentice's hits)
    if (ev.kind === 'call' && !isHoldPress(ev)) hook('onHit', hitInfo('anvil-master', ev, false));
    if (ev.kind === 'hit' && !(ev.action === 'press' && isHoldCue(ev.cue))) hook('onHit', hitInfo('anvil-apprentice', ev, ev.rating === 'perfect'));
  }
  function isHoldCue(cue) { var c = stage && stage.cue(cue); return !!(c && c.hold); }
  function isHoldPress(ev) { return ev.action === 'press' && isHoldCue(ev.cue); }
  function hitInfo(target, ev, crit) {
    var p = contact(target);
    return { kind: 'strike', target: target, from: target === 'anvil-master' ? 'master' : 'apprentice', x: p.x, y: p.y, dir: target === 'anvil-master' ? 1 : -1, crit: !!crit,
      heavy: ev.action === 'release', rating: ev.rating || null, cue: ev.cue, note: ev.note || ev.id, t: ev.t };
  }
  game.stageEvent = eventSite;

  /* =================================================================================================
     === 4. Scenes and windows: title -> play -> results -> title ========================================= */
  var sceneT = 0, banner = null, titleSel = 0, resArmed = true;
  function setScene(s) {
    var prev = game.scene; game.scene = s; sceneT = 0;
    if (prev !== s) { hook('onWindow', { id: prev, open: false }); hook('onWindow', { id: s, open: true }); hook('onScene', s); }
    if (s === 'title') { if (stage) stage.stop(); music.play('title', { at: 'bar' }); }
    if (s === 'results') resArmed = !actDown;
  }
  function newSong() {
    banner = null; fx.parts = []; fx.dents = [];
    makeStage();
    music.play('night-shift', { at: 'now', restart: true });
    setScene('play');
    stage.start();
    if (game.autoplay.on) stage.setAuto(game.autoplay.mode, AUTO_OPTS);
    hook('onNewGame');
  }
  function sceneAuto() {
    if (DEMO) { if (game.scene === 'title' && sceneT > 1) newSong(); else if (game.scene === 'results' && sceneT > 420) newSong(); return; }
    if (!game.autoplay.on) return;
    if (game.scene === 'title' && sceneT > 90) newSong();
    else if (game.scene === 'results' && sceneT > 540) setScene('title');
  }
  function endSong() {
    var r = stage.result();
    music.jingle(r && r.rank === 0 ? 'victory' : r && r.rank === r.of - 1 ? 'defeat' : 'item', { after: 'stop' });
    setScene('results');
    hook('onEnd', r);
  }

  /* =================================================================================================
     === 5. The main tick (fixed 60 Hz; ?t= fast-forwards through the same function) ===================== */
  var fx = { parts: [], shake: 0, shakeF: 0, flash: null, dents: [], seed: 12345 };
  function rnd() { fx.seed = (fx.seed * 1103515245 + 12345) & 0x7fffffff; return fx.seed / 0x7fffffff; }
  function tick() {
    game.clock.frame++; sceneT++;
    while (keyQ.length) {
      var k = keyQ.shift();
      if (hook('onKey', k)) continue;
      if (k === 'auto') { game.autoplay.on = !game.autoplay.on; if (stage && game.scene === 'play') stage.setAuto(game.autoplay.on ? game.autoplay.mode : false, AUTO_OPTS); continue; }
      if (game.autoplay.on && (k.act || k === 'ok')) { game.autoplay.on = false; if (stage) stage.setAuto(false); }
      sceneKey(k);
    }
    sceneAuto();
    music.update(STEP); beat.update(STEP);
    if (beat.busy()) { hookUpdate({ dt: 0, frozen: FROZEN }); return; }
    if (stage) stage.update(STEP);
    if (game.scene === 'play' && stage && stage.phase() === 'done' && sceneT > 30) endSong();
    stepFx();
    hookUpdate({ dt: STEP, frozen: FROZEN });
  }
  function sceneKey(k) {
    var s = game.scene;
    if (beat.busy()) { if (k.act && k.down) beat.key('confirm', k.ev); else if (k === 'back') beat.key('back'); else if (k === 'left' || k === 'right') beat.key(k); return; }
    if (s === 'title') {
      if (k.act && k.down || k === 'ok') newSong();
      else if (k === 'calib') beat.calibrate({ onDone: function () { } });
      return;
    }
    if (s === 'play') {
      if (k.act) { if (k.down) stage.press(k.ev); else stage.release(k.ev); return; }
      if (k === 'back') setScene('title');
      return;
    }
    if (s === 'results') {
      if (k.act && !k.down) { resArmed = true; return; }       // a strike held through the outro must be let go first
      if (sceneT < 72) return;
      if ((k.act && k.down && resArmed) || k === 'ok') newSong(); else if (k === 'back') setScene('title');
    }
  }
  // built-in feedback (all advanced in the tick; nothing on real time)
  function burst(x, y, n, hot, dir) {
    if (!game.flags.builtinSparks) return;
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + (rnd() - 0.5) * 2.6 + (dir || 0) * 0.3, v = 2.2 + rnd() * (hot ? 5.5 : 3.5);
      fx.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 26 + rnd() * 20, age: 0, hot: hot, kind: 'spark' });
    }
    fx.parts.push({ x: x, y: y, life: 10, age: 0, kind: 'flare', hot: hot });
  }
  function puff(x, y, n) { for (var i = 0; i < n; i++) fx.parts.push({ x: x + (rnd() - 0.5) * 22, y: y - rnd() * 8, vx: (rnd() - 0.5) * 0.9 + (i % 2 ? 0.3 : -0.3), vy: -0.7 - rnd() * 0.7, life: 50 + rnd() * 20, age: 0, kind: 'smoke', r: 9 + rnd() * 7 }); }
  function builtinCall(ev) {
    if (isHoldPress(ev)) return;
    var p = contactW('anvil-master'), heavy = ev.action === 'release';
    burst(p.x, p.y, heavy ? 26 : ev.cue === 'triplet' ? 7 : 12, heavy, 1);
    if (heavy) game.shake(4, 10);
  }
  function builtinHit(ev) {
    if (ev.action === 'press' && isHoldCue(ev.cue)) return;
    var p = contactW('anvil-apprentice'), heavy = ev.action === 'release';
    burst(p.x, p.y, (ev.rating === 'perfect' ? 18 : 10) + (heavy ? 22 : 0), ev.rating === 'perfect' || heavy, -1);
    if (heavy) { game.shake(6, 14); game.flash('#ffd8a0', 6, 0.14); if (game.flags.builtinSparks) fx.parts.push({ x: p.x, y: p.y, life: 16, age: 0, kind: 'flare', hot: true, big: true }); }
  }
  function builtinMiss(ev) { var p = contactW('anvil-apprentice'); puff(p.x, p.y - 6, 5); for (var i = 0; i < 6; i++) fx.parts.push({ x: p.x + (rnd() - 0.5) * 14, y: p.y, vx: (rnd() - 0.5) * 2.4, vy: -1.5 - rnd() * 1.5, life: 22, age: 0, kind: 'dull' }); fx.dents.push({ at: game.clock.frame }); if (fx.dents.length > 6) fx.dents.shift(); }
  function builtinStray() { var p = contactW('anvil-apprentice'); for (var i = 0; i < 4; i++) fx.parts.push({ x: p.x + (rnd() - 0.5) * 16, y: p.y, vx: (rnd() - 0.5) * 2, vy: -1 - rnd(), life: 16, age: 0, kind: 'dull' }); }
  function stepFx() {
    for (var i = fx.parts.length - 1; i >= 0; i--) {
      var q = fx.parts[i]; q.age++;
      if (q.kind === 'spark' || q.kind === 'dull') { q.x += q.vx; q.y += q.vy; q.vy += 0.32; q.vx *= 0.985; if (q.y > FLOOR) { q.y = FLOOR; q.vy *= -0.3; q.vx *= 0.6; } }
      if (q.kind === 'smoke') { q.x += q.vx + Math.sin((q.age + q.r) * 0.15) * 0.25; q.y += q.vy; q.r += 0.3; }
      if (q.age >= q.life) fx.parts.splice(i, 1);
    }
    if (fx.shakeF > 0) fx.shakeF--; else fx.shake = 0;
    if (fx.flash && --fx.flash.f <= 0) fx.flash = null;
  }

  /* =================================================================================================
     === 6. Drawing ======================================================================================= */
  var IMG = {}, POSE_SCALE = 0.53, ANVIL_H = 98, BLANK_T = 7;   // BLANK_T: the hot blade blank's thickness: the hammer head lands on it
  // where everything stands (world px): feet x, the anvils under the hammer heads of the strike poses
  var PLACE = { master: { x: 262, face: 'right' }, apprentice: { x: 700, face: 'left' } };
  function poseImg(who, pose) { var P = IMG[who] || {}; return P[pose] || P.idle; }
  // the strike pose's hammer head (world px): its centre x and its lower edge, from the cut sheet's numbers
  function headW(who) {
    var a = ART && ART[who].poses.strike, k = POSE_SCALE;
    if (!a) return { x: PLACE[who].x + (who === 'master' ? 80 : -65), y: FLOOR - 74 };
    var hx = who === 'master' ? (a.w - 22 - a.ax) : (22 - a.ax), hb = who === 'master' ? 269 : 272;   // the lower edge of the hammer head in the cut strike images
    return { x: PLACE[who].x + hx * k, y: FLOOR - (a.foot - hb) * k };
  }
  function anvilBox(id) {
    var who = id === 'anvil-master' ? 'master' : 'apprentice', img = IMG.props && IMG.props[id === 'anvil-master' ? 'anvil-hornright' : 'anvil-hornleft'];
    var hd = headW(who), top = hd.y + BLANK_T, hh = FLOOR + 3 - top, w = (img ? img.width / img.height : 243 / 269) * hh;
    var cx = hd.x + (who === 'master' ? 0.2 : -0.2) * w;   // the head lands on the near end of the face, a little into it
    return { x: cx - w / 2, y: top, w: w, h: hh, cx: cx, top: top, hx: hd.x };
  }
  function contactW(id) { var b = anvilBox(id); return { x: b.hx, y: b.top - BLANK_T }; }
  function contact(id) { var p = contactW(id); return game.worldToScreen(p.x, p.y); }
  // the drawn box of a smith in a pose (world px); without a pose: the pose drawn now
  function curPose(who) { if (!stage || game.scene === 'title') return 'idle'; var a = stage.actors(); return a ? (who === 'master' ? a.caller.pose : a.player.pose) : 'idle'; }
  function charBox(who, pose) {
    pose = pose || curPose(who);
    var a = ART ? (ART[who].poses[pose] || ART[who].poses.idle) : { w: 240, h: 470, ax: 120, foot: 468 }, k = POSE_SCALE, x = PLACE[who].x + (who === 'apprentice' && pose === 'oops' ? 46 : 0);
    return { x: x - a.ax * k, y: FLOOR - a.foot * k, w: a.w * k, h: a.foot * k };
  }
  function anchor(id) {
    var b = id === 'master' || id === 'apprentice' ? charBox(id) : id === 'anvil-master' || id === 'anvil-apprentice' ? anvilBox(id) : null;
    if (!b) return null;
    var k = WR.k;
    return { id: id, x: WR.x + (b.x + b.w / 2) * k, y: WR.y + (b.y + b.h / 2) * k, cy: WR.y + (b.y + b.h / 2) * k, top: WR.y + b.y * k, left: WR.x + b.x * k, w: b.w * k, h: b.h * k, footY: WR.y + (b.y + b.h) * k, world: b };
  }
  function uiRects() {
    var out = [];
    if (game.scene === 'play' || game.scene === 'results') out.push({ name: 'rail', x: LAY.rail.x, y: LAY.rail.y, w: LAY.rail.w, h: LAY.rail.h });
    out.push({ name: 'bar', x: LAY.bar.x, y: LAY.bar.y, w: LAY.bar.w, h: LAY.bar.h });
    if (game.scene === 'play' && LAY.stack) { var pr = padRect(); if (pr) out.push(Object.assign({ name: 'pad' }, pr)); }
    if (game.scene === 'title') out.push(Object.assign({ name: 'title' }, titleRect()));
    if (game.scene === 'results' && game.flags.builtinResults) out.push(Object.assign({ name: 'results' }, resultsRect()));
    if (banner && game.scene === 'play') { var br = bannerRect(); if (br) out.push(Object.assign({ name: 'banner' }, br)); }
    return out;
  }
  // two layouts: wide = the rail over the top of the world, cards in the free middle between the smiths; narrow (phones)
  // = the rail band above the world and a panel area below it (cards and the strike hint), so nothing covers a character
  function fit() {
    var box = document.getElementById('stage');
    canvas.style.width = '0px';
    var aw = Math.max(280, box.clientWidth || innerWidth), ah = Math.max(320, innerHeight - (document.getElementById('bar').offsetHeight || 40) - 24);
    var stack = aw < 720, railH = stack ? 70 : 78, w, h;
    if (stack) { w = aw; var wh = Math.round(w * H / W); h = Math.max(railH + 12 + wh + 150, Math.min(ah, railH + 12 + wh + 340)); }
    else { w = Math.min(aw, Math.round(ah * W / H)); h = Math.round(w * H / W); }
    cssW = Math.round(w); cssH = Math.round(h);
    dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    LAY.stack = stack;
    if (stack) {
      var top = railH + 10, k = cssW / W; WR = { x: 0, y: top, w: cssW, h: Math.round(H * k), k: k };
      LAY.rail = { x: 6, y: 5, w: cssW - 12, h: railH };
      LAY.panel = { x: 8, y: WR.y + WR.h + 8, w: cssW - 16, h: cssH - WR.y - WR.h - 8 - 40 };
      LAY.bar = { x: 0, y: cssH - 40, w: cssW, h: 40 };
    } else {
      var k2 = cssW / W; WR = { x: 0, y: 0, w: cssW, h: cssH, k: k2 };
      var rw = Math.min(620, Math.round(cssW * 0.6)); LAY.rail = { x: Math.round((cssW - rw) / 2), y: 12, w: rw, h: railH };
      LAY.panel = null;
      LAY.bar = { x: 0, y: cssH - 40, w: cssW, h: 40 };
    }
  }
  // the free middle of the world between the two smiths (CSS px): cards live here on wide screens
  function middle() {
    // the widest of the poses the smiths take on the results screen, plus a margin: the card never touches them
    var mr = Math.max.apply(null, ['idle', 'pleased', 'dismayed'].map(function (p) { var b = charBox('master', p); return b.x + b.w; }));
    var al = Math.min.apply(null, ['idle', 'cheer', 'oops'].map(function (p) { return charBox('apprentice', p).x; }));
    var x0 = WR.x + (mr + 12) * WR.k, x1 = WR.x + (al - 12) * WR.k;
    return { x: x0, w: x1 - x0, y: WR.y + 14 * WR.k, h: (FLOOR - 104) * WR.k - 14 * WR.k };
  }
  function render() {
    var g = ctx;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#120b08'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (LAY.stack) { var bgr = g.createLinearGradient(0, 0, 0, cssH); bgr.addColorStop(0, '#2a170e'); bgr.addColorStop(1, '#0d0805'); g.fillStyle = bgr; g.fillRect(0, 0, cssW, cssH); }
    // the world
    g.save();
    g.beginPath(); g.rect(WR.x, WR.y, WR.w, WR.h); g.clip();
    var sx = fx.shake && !REDUCED ? Math.round(Math.sin(game.clock.frame * 2.1) * fx.shake * (fx.shakeF / 12)) : 0;
    g.translate(WR.x + sx, WR.y); g.scale(WR.k, WR.k);
    drawWorld(g);
    hook('draw', g, 'world');
    g.restore();
    hook('draw', g, 'fx');
    // HUD
    if (game.scene === 'play' && stage) { drawHoldHint(g); stage.drawRail(g, LAY.rail, window.RS_WALLCLOCK_MUTANT ? { clock: stage.timeOf(0) + performance.now() - 1000 } : undefined); drawPopsHud(g); drawBanner(g); if (LAY.stack) drawPad(g); }
    if (LAY.stack && game.scene !== 'play') {   // phones: the rail band carries the game's name outside the song
      var rb = LAY.rail; g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 26px ' + SERIF; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = 'rgba(40,14,4,0.9)';
      var tg2 = g.createLinearGradient(0, rb.y + 14, 0, rb.y + rb.h - 14); tg2.addColorStop(0, '#fff1c8'); tg2.addColorStop(1, '#ff9c45');
      g.strokeText('The Night Forge', rb.x + rb.w / 2, rb.y + rb.h / 2); g.fillStyle = tg2; g.fillText('The Night Forge', rb.x + rb.w / 2, rb.y + rb.h / 2); g.restore();
    }
    drawBar(g);
    hook('draw', g, 'hud');
    if (game.scene === 'title') ui.window(g, 'title', titleRect(), drawTitle);
    if (game.scene === 'results' && game.flags.builtinResults) ui.window(g, 'results', resultsRect(), drawResults);   // an add-on card can replace it (flags.builtinResults = false)
    if (beat.busy()) { var cw = Math.min(cssW - 16, 420), ch = 92 * 2; beat.draw(g, { x: 0, y: 0, w: 0, h: 0 }, { scale: 2, calRect: { x: (cssW - cw) / 2, y: (cssH - ch) / 2, w: cw, h: ch } }); }
    if (fx.flash) { g.fillStyle = fx.flash.c; g.globalAlpha = fx.flash.a * fx.flash.f / fx.flash.n; g.fillRect(0, 0, cssW, cssH); g.globalAlpha = 1; }
    hook('draw', g, 'overlay');
    hook('drawUI', g);
  }
  function beatPhase() { try { return stage && stage.phase() !== 'idle' ? ((stage.beatOf() % 1) + 1) % 1 : (beat.phase() || 0); } catch (e) { return 0; } }
  function drawWorld(g) {
    var bg = IMG.backdrop;
    if (bg) g.drawImage(bg, 0, 0, W, H); else { g.fillStyle = '#3a2418'; g.fillRect(0, 0, W, H); }
    // hearth flicker: a warm glow over the fire that breathes with the frame count (deterministic)
    var f = game.clock.frame, fl = 0.75 + 0.12 * Math.sin(f * 0.21) + 0.08 * Math.sin(f * 0.53 + 1.3);
    var hg = g.createRadialGradient(480, 270, 10, 480, 300, 260); hg.addColorStop(0, 'rgba(255,150,60,' + (0.22 * fl) + ')'); hg.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = hg; g.fillRect(200, 60, 560, 480);
    embers(g, f);
    // floor light pools under the anvils
    ['anvil-master', 'anvil-apprentice'].forEach(function (id) { var b = anvilBox(id), pg = g.createRadialGradient(b.cx, FLOOR, 4, b.cx, FLOOR, 120); pg.addColorStop(0, 'rgba(255,170,90,0.20)'); pg.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = pg; g.fillRect(b.cx - 130, FLOOR - 60, 260, 90); });
    var act = stage && game.scene !== 'title' ? stage.actors() : { caller: { pose: 'idle' }, player: { pose: 'idle' } };
    if (game.scene === 'title') { act = { caller: { pose: 'idle' }, player: { pose: 'idle' } }; }
    drawAnvil(g, 'anvil-master', act.caller);
    drawAnvil(g, 'anvil-apprentice', act.player);
    drawChar(g, 'master', act.caller);
    drawChar(g, 'apprentice', act.player);
    drawParts(g);
  }
  function embers(g, f) {
    for (var i = 0; i < 18; i++) {
      var life = 220 + (i * 37) % 120, ph = ((f + i * 53) % life) / life, x = 430 + ((i * 71) % 100) + Math.sin((f + i * 30) * 0.03) * 14, y = 300 - ph * 230;
      var a = ph < 0.1 ? ph * 10 : 1 - ph; g.fillStyle = 'rgba(255,' + (150 + (i * 13) % 80) + ',60,' + (0.7 * a) + ')'; g.fillRect(x, y, 2, 2);
    }
  }
  function drawChar(g, who, st) {
    var pose = st && st.pose || 'idle', img = poseImg(who, pose), a = ART ? ART[who].poses[pose] || ART[who].poses.idle : null;
    if (!img || !a) return;
    var k = POSE_SCALE, x = PLACE[who].x, bob = 0, sq = 1;
    // a small breath on the beat (the starter's own; an E-21-style addon can turn it off with flags.builtinBob)
    if (game.flags.builtinBob && !REDUCED && (pose === 'idle' || pose === 'pleased' || pose === 'dismayed' || pose === 'cheer')) { var ph = beatPhase(); sq = 1 - 0.018 * Math.max(0, 1 - ph * 3); bob = 0; }
    if (pose === 'strike' && st.k != null && st.k < 0.25) sq = 0.97 + 0.12 * st.k;
    if (who === 'apprentice' && pose === 'oops') x += 46;   // the fumble: he hops back from his anvil
    var w = a.w * k, h = a.h * k, dx = x - a.ax * k, dy = FLOOR - a.foot * k;
    // ground shadow
    g.fillStyle = 'rgba(10,5,2,0.35)'; g.beginPath(); g.ellipse(x, FLOOR + 1, 62, 9, 0, 0, 6.283); g.fill();
    // the sprite itself (not the shadow): an addon may wrap it with drawActor(g, id, footX, footY, drawFn) (world px)
    function sprite() {
      g.save(); g.translate(x, FLOOR); g.scale(1, sq); g.translate(-x, -FLOOR);
      g.drawImage(img, dx, dy + bob, w, h);
      // the heavy-blow charge: a glow on the raised hammer head
      if (pose === 'raise' && st.charge > 0) {
        var hx = who === 'master' ? dx + w * 0.22 : dx + w * 0.78, hy = dy + h * 0.06, r = 18 + 26 * st.charge;
        var gl = g.createRadialGradient(hx, hy, 2, hx, hy, r); gl.addColorStop(0, 'rgba(255,240,180,' + (0.55 + 0.4 * st.charge) + ')'); gl.addColorStop(0.4, 'rgba(255,140,50,' + (0.45 * st.charge + 0.15) + ')'); gl.addColorStop(1, 'rgba(255,90,30,0)');
        g.globalCompositeOperation = 'lighter'; g.fillStyle = gl; g.beginPath(); g.arc(hx, hy, r, 0, 6.283); g.fill(); g.globalCompositeOperation = 'source-over';
      } else if (pose === 'raise' && who === 'master') {
        var hx2 = dx + w * 0.22, hy2 = dy + h * 0.06, gl2 = g.createRadialGradient(hx2, hy2, 1, hx2, hy2, 22); gl2.addColorStop(0, 'rgba(255,220,150,0.35)'); gl2.addColorStop(1, 'rgba(255,160,60,0)');
        g.fillStyle = gl2; g.beginPath(); g.arc(hx2, hy2, 22, 0, 6.283); g.fill();
      }
      g.restore();
    }
    if (!actorHook(g, who, x, FLOOR, sprite)) sprite();
  }
  function drawAnvil(g, id, st) {
    var b = anvilBox(id), img = IMG.props && IMG.props[id === 'anvil-master' ? 'anvil-hornright' : 'anvil-hornleft'];
    g.fillStyle = 'rgba(10,5,2,0.4)'; g.beginPath(); g.ellipse(b.cx, FLOOR + 2, b.w * 0.5, 8, 0, 0, 6.283); g.fill();
    if (img) g.drawImage(img, b.x, b.y, b.w, b.h);
    // the hot blade blank lying ON the anvil face under the hammer head: it flares on each blow and cools between them;
    // after misses it shows dark, cooled dents
    var heat = 0.45, dents = id === 'anvil-apprentice' ? fx.dents.length : 0, sgn = id === 'anvil-master' ? 1 : -1;
    if (st && st.pose === 'strike') heat = 1 - 0.5 * (st.k || 0);
    var bw = b.w * 0.56, cx = b.hx + sgn * b.w * 0.08, x0 = cx - bw / 2, x1 = cx + bw / 2, yb = b.top + 1, yt = yb - BLANK_T;
    var tip = sgn > 0 ? x1 : x0, tang = sgn > 0 ? x0 : x1;   // the point toward the horn, the tang toward the smith
    g.fillStyle = 'rgba(20,8,4,0.55)'; g.beginPath(); g.ellipse(cx, yb + 0.5, bw * 0.52, 2.2, 0, 0, 6.283); g.fill();   // contact shadow
    g.beginPath(); g.moveTo(tang, yt + 1.5); g.lineTo(tip - sgn * 10, yt); g.quadraticCurveTo(tip, yt + 1, tip, yb - 1.5); g.lineTo(tang, yb); g.closePath();
    var hg = g.createLinearGradient(tang, 0, tip, 0); hg.addColorStop(0, 'rgb(96,44,30)'); hg.addColorStop(0.25, 'rgb(190,' + Math.round(60 + 40 * heat) + ',24)');
    hg.addColorStop(0.55, 'rgb(255,' + Math.round(130 + 100 * heat) + ',' + Math.round(40 + 90 * heat) + ')'); hg.addColorStop(1, 'rgb(230,' + Math.round(90 + 70 * heat) + ',30)');
    g.fillStyle = hg; g.fill();
    var vg = g.createLinearGradient(0, yt, 0, yb); vg.addColorStop(0, 'rgba(255,250,215,' + (0.25 + 0.45 * heat) + ')'); vg.addColorStop(0.45, 'rgba(255,255,255,0)'); vg.addColorStop(1, 'rgba(70,14,6,0.55)');
    g.fillStyle = vg; g.fill(); g.strokeStyle = 'rgba(60,18,8,0.85)'; g.lineWidth = 0.8; g.stroke();
    for (var d = 0; d < Math.min(dents, 4); d++) { var dx = cx - sgn * (bw * 0.28 - d * bw * 0.16), dg = g.createRadialGradient(dx, yt + 3, 0.5, dx, yt + 3, 5); dg.addColorStop(0, 'rgba(40,22,18,0.9)'); dg.addColorStop(1, 'rgba(40,22,18,0)'); g.fillStyle = dg; g.fillRect(dx - 5, yt - 1, 10, BLANK_T + 2); }
    var gl = g.createRadialGradient(cx, yt + 3, 2, cx, yt + 3, 26 + 34 * heat); gl.addColorStop(0, 'rgba(255,170,80,' + (0.22 + 0.38 * heat) + ')'); gl.addColorStop(1, 'rgba(255,120,40,0)');
    g.globalCompositeOperation = 'lighter'; g.fillStyle = gl; g.fillRect(cx - 70, yt - 60, 140, 100); g.globalCompositeOperation = 'source-over';
  }
  function drawParts(g) {
    fx.parts.forEach(function (q) {
      var k = q.age / q.life;
      if (q.kind === 'spark') { g.strokeStyle = q.hot ? 'rgba(255,' + Math.round(240 - 120 * k) + ',' + Math.round(150 - 120 * k) + ',' + (1 - k) + ')' : 'rgba(255,' + Math.round(200 - 100 * k) + ',80,' + (1 - k) + ')'; g.lineWidth = q.hot ? 2.2 : 1.6; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x - q.vx * 2, q.y - q.vy * 2); g.stroke(); }
      else if (q.kind === 'flare') { var r = (q.big ? 90 : q.hot ? 46 : 30) * (0.6 + k), fg = g.createRadialGradient(q.x, q.y, 1, q.x, q.y, r); fg.addColorStop(0, 'rgba(255,250,220,' + (0.9 * (1 - k)) + ')'); fg.addColorStop(0.35, 'rgba(255,170,60,' + (0.5 * (1 - k)) + ')'); fg.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = fg; g.beginPath(); g.arc(q.x, q.y, r, 0, 6.283); g.fill(); }
      else if (q.kind === 'smoke') { var a2 = (k < 0.15 ? k / 0.15 : 1 - k) * 0.85, sg = g.createRadialGradient(q.x - q.r * 0.3, q.y + q.r * 0.25, q.r * 0.1, q.x, q.y, q.r); sg.addColorStop(0, 'rgba(255,170,110,' + (a2 * 0.55) + ')'); sg.addColorStop(0.45, 'rgba(96,88,92,' + (a2 * 0.6) + ')'); sg.addColorStop(1, 'rgba(60,70,80,0)'); g.fillStyle = sg; g.beginPath(); g.arc(q.x, q.y, q.r, 0, 6.283); g.fill(); }
      else if (q.kind === 'dull') { g.fillStyle = 'rgba(200,150,110,' + (1 - k) + ')'; g.fillRect(q.x, q.y, 2, 2); }
    });
  }
  function drawPopsHud(g) {
    if (!game.flags.builtinPops) return;
    var p = contactW('anvil-apprentice'), q = game.worldToScreen(p.x - 70, p.y - 70), s = clampN(WR.k * 1.1, 0.7, 1.5);
    stage.drawPops(g, q.x, q.y, { scale: s });
  }
  function drawHoldHint(g) {
    if (!stage.state().holding) return;
    var R0 = LAY.rail, t = 'HOLD... LET GO ON HER BEAT', y = R0.y + R0.h + 16;
    g.save(); g.font = '700 14px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'middle'; var w = g.measureText(t).width + 24, x = R0.x + R0.w / 2;
    if (!LAY.stack) { rrect(g, x - w / 2, y - 12, w, 24, 12); g.fillStyle = 'rgba(40,18,8,0.85)'; g.fill(); g.strokeStyle = '#ff9d5c'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = '#ffd9a8'; g.fillText(t, x, y); }
    g.restore();
  }
  function clampN(v, a, b) { return v < a ? a : v > b ? b : v; }
  var SERIF = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
  function bannerRect() {
    if (!banner || !stage) return null;
    var bw = Math.min(cssW * 0.5, 300), bh = 44 * clampN(WR.k * 1.2, 0.8, 1.3), cx = WR.x + 480 * WR.k, y = LAY.stack ? WR.y + 8 : LAY.rail.y + LAY.rail.h + 12;
    return { x: cx - bw / 2, y: y, w: bw, h: bh };
  }
  function drawBanner(g) {
    if (!banner) return;
    var age = (stage.clock() - banner.at) / stage.beatMs(); if (age < 0) return; if (age > 3.2) { banner = null; return; }
    var r = bannerRect(), a = age < 0.25 ? age / 0.25 : age > 2.6 ? (3.2 - age) / 0.6 : 1, slide = (1 - Math.min(1, age / 0.25)) * 14;
    g.save(); g.globalAlpha = clampN(a, 0, 1); g.translate(0, -slide);
    panel(g, r.x, r.y, r.w, r.h, 10);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '600 ' + Math.round(r.h * 0.26) + 'px ' + SERIF; g.fillStyle = 'rgba(255,215,154,0.8)'; g.fillText('PART ' + (banner.index + 1), r.x + r.w / 2, r.y + r.h * 0.3);
    g.font = '700 ' + Math.round(r.h * 0.38) + 'px ' + SERIF; g.fillStyle = '#ffe9c2'; g.fillText(banner.name, r.x + r.w / 2, r.y + r.h * 0.66);
    g.restore();
  }
  function panel(g, x, y, w, h, r) {
    var gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(48,29,18,0.95)'); gr.addColorStop(1, 'rgba(22,13,9,0.95)');
    rrect(g, x, y, w, h, r); g.fillStyle = gr; g.fill(); g.strokeStyle = '#c99a58'; g.lineWidth = 1.5; g.stroke();
    rrect(g, x + 3, y + 3, w - 6, h - 6, Math.max(2, r - 3)); g.strokeStyle = 'rgba(255,200,130,0.16)'; g.lineWidth = 1; g.stroke();
  }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function drawBar(g) {
    var b = LAY.bar; if (b.h <= 0) return;
    var gr = g.createLinearGradient(0, b.y, 0, b.y + b.h); gr.addColorStop(0, 'rgba(20,12,8,0.0)'); gr.addColorStop(0.35, 'rgba(20,12,8,0.78)'); gr.addColorStop(1, 'rgba(14,8,5,0.92)');
    g.fillStyle = gr; g.fillRect(b.x, b.y, b.w, b.h);
    g.textBaseline = 'middle'; var y = b.y + b.h * 0.6, fs = LAY.stack ? 12 : 13;
    g.font = '600 ' + fs + 'px ' + SERIF; g.textAlign = 'left'; g.fillStyle = '#e9d2ad';
    var msg = game.scene === 'play' ? (LAY.stack ? 'X: title    P: autoplay' : stage && stage.state().holding ? 'HOLD... let go on her beat' : 'Z / Space / tap: strike    hold: heavy blow') : game.scene === 'title' ? 'Z / tap: start    C: calibrate    P: autoplay' : 'Z: forge again    X: title';
    g.fillText(msg, b.x + 12, y);
    // section progress (play): one pip per part, the current one lit
    if (game.scene === 'play' && stage && stage.phase() !== 'idle') {
      var st = stage.state(), secs = stage.sections(), n = secs.length, pw = LAY.stack ? 0 : 14;
      if (!LAY.stack) {
        g.textAlign = 'right'; var cnt = st.counts, txt = 'PERFECT ' + ui.number('perfect', cnt.perfect) + '   GOOD ' + ui.number('good', cnt.good) + '   MISS ' + ui.number('miss', cnt.miss);
        g.fillStyle = '#f3dcb4'; g.fillText(txt, b.x + b.w - 52 - n * pw, y);
        secs.forEach(function (s, i) { var cur = s.id === st.section; g.fillStyle = cur ? '#ffcf7a' : 'rgba(255,207,122,0.28)'; g.beginPath(); g.arc(b.x + b.w - 44 - (n - 1 - i) * pw, y, cur ? 4.5 : 3.5, 0, 6.283); g.fill(); });
      }
    }
    var md = music.draw(g, Math.round(b.x + b.w - 34), Math.round(b.y + b.h * 0.6 - 7), { scale: 1 });
  }
  // phones: the area under the world is the strike pad (tap or hold anywhere works; this shows whose turn it is)
  function padRect() { var P = LAY.panel; return P ? { x: P.x, y: P.y, w: P.w, h: Math.min(P.h, 170) } : null; }
  function drawPad(g) {
    var r = padRect(); if (!r || r.h < 60) return;
    var st = stage.state(), mine = st.turn === 'answer' && st.phase === 'play', ph = beatPhase(), pulse = mine ? 1 - Math.min(1, ph * 2.5) : 0;
    panel(g, r.x, r.y, r.w, r.h, 16);
    if (mine) { rrect(g, r.x + 4, r.y + 4, r.w - 8, r.h - 8, 13); g.fillStyle = 'rgba(255,150,60,' + (0.1 + 0.16 * pulse) + ')'; g.fill(); }
    var cx = r.x + r.w / 2; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 ' + 22 + 'px ' + SERIF; g.fillStyle = mine ? '#ffe2a8' : 'rgba(255,226,168,0.55)';
    g.fillText(st.phase === 'count' ? 'GET READY' : st.holding ? 'HOLD... LET GO ON HER BEAT' : mine ? 'YOUR TURN: STRIKE!' : 'WATCH HER HAMMER', cx, r.y + r.h * 0.34);
    g.font = '600 13px ' + SERIF; g.fillStyle = '#e9d2ad';
    g.fillText('Tap anywhere to strike \u00b7 hold for a heavy blow', cx, r.y + r.h * 0.58);
    var c = st.counts; g.font = '700 13px ' + SERIF; g.fillStyle = '#f3dcb4';
    g.fillText('PERFECT ' + ui.number('perfect', c.perfect) + '    GOOD ' + ui.number('good', c.good) + '    MISS ' + ui.number('miss', c.miss), cx, r.y + r.h * 0.8);
  }
  function titleRect() {
    if (LAY.stack) { var P = LAY.panel; return { x: P.x, y: P.y, w: P.w, h: Math.min(P.h, 190) }; }
    var w = Math.min(cssW - 24, 540), h = Math.min(200, cssH * 0.3); return { x: (cssW - w) / 2, y: Math.round(cssH * 0.06), w: w, h: h };
  }
  function drawTitle(g, r) {
    panel(g, r.x, r.y, r.w, r.h, 14);
    var cx = r.x + r.w / 2, s = Math.min(1.15, Math.max(0.62, r.w / 520)), t = game.clock.frame, y = r.y + 16 * s + 6;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '600 ' + Math.round(12 * s + 1) + 'px ' + SERIF; g.fillStyle = 'rgba(255,215,154,0.75)'; g.fillText('A ONE-BUTTON RHYTHM GAME', cx, y);
    y += 34 * s + 4;
    g.font = '700 ' + Math.round(40 * s + 2) + 'px ' + SERIF; g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = 'rgba(40,14,4,0.9)'; g.strokeText('The Night Forge', cx, y);
    var tg = g.createLinearGradient(0, y - 22 * s, 0, y + 18 * s); tg.addColorStop(0, '#fff1c8'); tg.addColorStop(1, '#ff9c45'); g.fillStyle = tg; g.fillText('The Night Forge', cx, y);
    y += 36 * s + 4;
    g.font = 'italic ' + Math.round(14 * s + 1) + 'px ' + SERIF; g.fillStyle = '#f0dcc0';
    y = wrap(g, 'Watch the master smith hammer a rhythm, then strike the same beats one bar later.', cx, y, r.w - 30, 18 * s + 3);
    var blink = Math.floor(t / 30) % 2 === 0;
    g.font = '700 ' + Math.round(15 * s + 1) + 'px ' + SERIF; g.fillStyle = blink ? '#ffd27a' : 'rgba(255,210,122,0.55)'; g.fillText('PRESS Z OR TAP TO BEGIN', cx, Math.min(r.y + r.h - 16 * s - 4, y + 10 * s + 6));
  }
  var scratch = null;
  function needFor(x, y, w) {   // the card's content height for a width: a dry layout on a scratch context (same code as the draw)
    if (!scratch) scratch = document.createElement('canvas').getContext('2d');
    var keep = window.__resultsLayout; drawResults(scratch, { x: x, y: y, w: w, h: 4000 }); window.__resultsLayout = keep; return resultsNeed;
  }
  function resultsRect() {
    if (LAY.stack) { var P = LAY.panel; return { x: P.x, y: P.y, w: P.w, h: Math.min(P.h, needFor(P.x, P.y, P.w)) }; }
    var M = middle(), w = Math.min(M.w, 440), x = M.x + (M.w - w) / 2, y = Math.max(10, M.y);
    return { x: x, y: y, w: w, h: Math.min(M.h + 20, needFor(x, y, w)) };
  }
  // the results card is laid out top-down with fixed row heights; the part scores sit in a 2 x 2 grid when the card is
  // narrow (phones, small windows). Every text box is recorded (window.__resultsLayout) so a check can prove none overlap.
  function drawResults(g, r) {
    var R = stage && stage.result(); if (!R) return;
    var L = [], age = sceneT / 60, cx = r.x + r.w / 2, s = Math.min(1.1, Math.max(0.7, r.w / 400)), y = r.y + 14 * s + 4, narrow = r.w < 400 || LAY.stack;
    function box(x, y0, w, h, what) { L.push({ x: x, y: y0, w: w, h: h, what: what }); }
    panel(g, r.x, r.y, r.w, r.h, 14);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '600 ' + Math.round(11 * s + 2) + 'px ' + SERIF; g.fillStyle = 'rgba(255,215,154,0.75)'; g.fillText('THE BLADE IS DONE', cx, y); box(cx - 90 * s, y - 8 * s, 180 * s, 16 * s, 'head');
    y += 30 * s;
    var gs = Math.min(1, age / 0.35), col = R.rank === 0 ? '#ffe066' : R.rank === R.of - 1 ? '#ff8a6a' : '#f3e6d0';
    g.save(); g.translate(cx, y); g.scale(0.7 + 0.3 * gs, 0.7 + 0.3 * gs); g.globalAlpha = gs;
    g.font = '800 ' + Math.round(34 * s) + 'px ' + SERIF; g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = 'rgba(40,14,4,0.95)'; g.strokeText(R.name, 0, 0); g.fillStyle = col; g.fillText(R.name, 0, 0);
    g.restore(); box(cx - 110 * s, y - 18 * s, 220 * s, 36 * s, 'grade');
    y += 24 * s;
    var sw = IMG.props && IMG.props[R.rank === 0 ? 'sword-fine' : R.rank === R.of - 1 ? 'sword-bent' : 'sword-plain'];
    if (sw) {
      var sk = Math.min((r.w - 60) / sw.width, (narrow ? 38 : 48) * s / sw.height), sh = sw.height * sk;
      g.drawImage(sw, cx - sw.width * sk / 2, y, sw.width * sk, sh); box(cx - sw.width * sk / 2, y, sw.width * sk, sh, 'sword');
      if (R.rank === 0) { var shine = 0.5 + 0.5 * Math.sin(age * 3), sg = g.createRadialGradient(cx + 30 * s, y + sh / 2, 1, cx + 30 * s, y + sh / 2, 50 * s); sg.addColorStop(0, 'rgba(220,240,255,' + (0.3 * shine) + ')'); sg.addColorStop(1, 'rgba(220,240,255,0)'); g.fillStyle = sg; g.fillRect(cx - 60 * s, y - 6, 180 * s, sh + 12); }
      y += sh + 12 * s;
    }
    g.font = 'italic ' + Math.round(12.5 * s + 1) + 'px ' + SERIF; g.fillStyle = '#f0dcc0';
    var lh = 15 * s + 3, y0 = y; y = wrap(g, R.comment, cx, y, r.w - 34, lh, narrow ? 2 : 3); box(r.x + 17, y0 - lh / 2, r.w - 34, y - y0, 'comment');
    y += 4 * s - lh / 2 + 6;
    var rows = R.sections, cols = narrow ? 2 : 1, rh = 30 * s, gap = 14, cw = (r.w - 44 - gap * (cols - 1)) / cols;
    rows.forEach(function (sec, i) {
      var c = i % cols, row = Math.floor(i / cols), bx = r.x + 22 + c * (cw + gap), ry = y + row * rh + 8 * s;
      g.textAlign = 'left'; g.font = '600 ' + Math.round(11 * s + 1) + 'px ' + SERIF; g.fillStyle = sec.id === R.worst && R.rank > 0 ? '#ffb08a' : '#e9d2ad';
      var nm = sec.name; while (g.measureText(nm).width > cw - 44 && nm.length > 4) nm = nm.slice(0, -2) + '\u2026';
      g.fillText(nm, bx, ry); box(bx, ry - 7 * s, g.measureText(nm).width, 14 * s, 'name' + i);
      g.textAlign = 'right'; g.fillStyle = '#f3e6d0'; var pc = ui.number('sec' + i, Math.round((sec.score || 0) * 100)) + '%'; g.fillText(pc, bx + cw, ry); box(bx + cw - g.measureText(pc).width, ry - 7 * s, g.measureText(pc).width, 14 * s, 'pct' + i);
      rrect(g, bx, ry + 9 * s, cw, 5, 2.5); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fill(); box(bx, ry + 9 * s, cw, 5, 'bar' + i);
      var fw = cw * Math.min(1, (sec.score || 0) * Math.min(1, age / 0.8)); if (fw > 1) { rrect(g, bx, ry + 9 * s, fw, 5, 2.5); g.fillStyle = sec.score >= 0.85 ? '#ffd36a' : sec.score >= 0.6 ? '#e8cfa6' : '#ff8a6a'; g.fill(); }
    });
    y += Math.ceil(rows.length / cols) * rh + 10 * s;
    var T2 = R.totals; g.textAlign = 'center'; g.font = '600 ' + Math.round(11 * s + 1) + 'px ' + SERIF; g.fillStyle = '#e9d2ad';
    var tt = 'Perfect ' + T2.perfect + '  \u00b7  Good ' + T2.good + '  \u00b7  Miss ' + T2.miss + (T2.strays ? '  \u00b7  Strays ' + T2.strays : '');
    g.fillText(tt, cx, y); box(cx - g.measureText(tt).width / 2, y - 7 * s, g.measureText(tt).width, 14 * s, 'totals');
    y += 20 * s;
    g.font = '700 ' + Math.round(12 * s + 1) + 'px ' + SERIF; g.fillStyle = 'rgba(255,215,154,0.85)';
    var ft = 'Score ' + Math.round(R.score * 100) + '%   \u00b7   Z: forge again   \u00b7   X: title';
    g.fillText(ft, cx, y); box(cx - g.measureText(ft).width / 2, y - 7 * s, g.measureText(ft).width, 14 * s, 'footer');
    resultsNeed = y + 12 * s - r.y;
    window.__resultsLayout = { rect: { x: r.x, y: r.y, w: r.w, h: r.h }, need: Math.round(resultsNeed), boxes: L };
  }
  var resultsNeed = 0;
  function wrap(g, text, cx, y, maxW, lh, maxLines) {
    var words = text.split(' '), line = '', lines = [];
    words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line);
    if (lines.length > (maxLines || 3)) { lines = lines.slice(0, maxLines || 3); lines[lines.length - 1] = lines[lines.length - 1].replace(/[ ,.;:]*\S*$/, '') + '\u2026'; }
    lines.forEach(function (l, i) { g.fillText(l, cx, y + i * lh); });
    return y + lines.length * lh;
  }
  function stateObj() {
    var st = stage ? stage.state() : null, mb = anvilBox('anvil-master'), ab = anvilBox('anvil-apprentice'), act = st ? st.actors : null;
    var pose = function (who) { return game.scene === 'title' || !act ? 'idle' : who === 'master' ? act.caller.pose : act.player.pose; };
    return { t: Math.round(game.clock.frame * STEP), scene: game.scene, stage: st, results: game.results.slice(), autoplay: game.autoplay.on,
      actors: [
        { id: 'master', x: +(WR.x + PLACE.master.x * WR.k).toFixed(1), y: +(WR.y + FLOOR * WR.k).toFixed(1), facing: PLACE.master.face, target: +(WR.x + mb.cx * WR.k).toFixed(1), pose: pose('master'), asset: null },
        { id: 'apprentice', x: +(WR.x + PLACE.apprentice.x * WR.k).toFixed(1), y: +(WR.y + FLOOR * WR.k).toFixed(1), facing: PLACE.apprentice.face, target: +(WR.x + ab.cx * WR.k).toFixed(1), pose: pose('apprentice'), asset: null }
      ] };
  }

  /* =================================================================================================
     === 7. Input: the action key (down and up, judged at the event time), taps, menus =================== */
  var ACT = { z: 1, Z: 1, ' ': 1, j: 1, J: 1 }, KEYS = { Enter: 'ok', x: 'back', X: 'back', Escape: 'back', p: 'auto', P: 'auto', c: 'calib', C: 'calib', ArrowLeft: 'left', ArrowRight: 'right', m: 'mute', M: 'mute' };
  var actDown = false;
  addEventListener('keydown', function (e) {
    game.held[e.key] = true;
    if (ACT[e.key]) { e.preventDefault(); if (e.repeat || actDown) return; actDown = true; keyQ.push({ act: true, down: true, ev: e }); return; }
    var k = KEYS[e.key]; if (!k) return; e.preventDefault(); if (e.repeat) return;
    if (k === 'mute') { music.toggle(); stage && stage.setParams({ mute: music.params().mute }); return; }
    keyQ.push(k);
  });
  addEventListener('keyup', function (e) { game.held[e.key] = false; if (ACT[e.key] && actDown) { actDown = false; keyQ.push({ act: true, down: false, ev: e }); } });
  addEventListener('blur', function () { for (var k in game.held) game.held[k] = false; if (actDown) { actDown = false; keyQ.push({ act: true, down: false, ev: { timeStamp: performance.now() } }); } });
  var touchId = null;
  canvas.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    var r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) * cssW / r.width, y = (e.clientY - r.top) * cssH / r.height;
    if (music.hit(x, y)) return;
    if (touchId != null) return; touchId = e.pointerId; actDown = true; keyQ.push({ act: true, down: true, ev: e, tap: true, x: x, y: y });
  });
  function up(e) { if (touchId !== e.pointerId) return; touchId = null; actDown = false; keyQ.push({ act: true, down: false, ev: e, tap: true }); }
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  addEventListener('resize', function () { fit(); if (FROZEN && booted) render(); });

  /* =================================================================================================
     === 8. Boot ======================================================================================== */
  var booted = false, bootHolds = 0, bootWaiting = false;
  function loadArt(done) {
    if (!ART) { done(); return; }
    var list = [], add = function (path, src) { var im = new Image(); im.src = src; list.push(im.decode ? im.decode().then(function () { path(im); }, function () { path(im); }) : Promise.resolve(path(im))); };
    IMG.master = {}; IMG.apprentice = {}; IMG.props = {};
    ['master', 'apprentice'].forEach(function (who) { Object.keys(ART[who].poses).forEach(function (p) { add(function (im) { IMG[who][p] = im; }, ART[who].poses[p].src); }); });
    Object.keys(ART.props).forEach(function (p) { add(function (im) { IMG.props[p] = im; }, ART.props[p].src); });
    add(function (im) { IMG.backdrop = im; }, ART.backdrop.src);
    Promise.all(list).then(done, done);
  }
  var releaseArt = game.holdBoot();
  loadArt(releaseArt);
  function boot() {
    if (booted) return;
    if (bootHolds > 0) { bootWaiting = true; return; }
    booted = true;
    // ?section=<id or 1-based index>: play one part only. Applied here, after the ADDONS SLOT ran, so a part added with
    // GAME.addSection can be picked too (and a shipped one plays alone)
    if (qs.has('section')) { var only = qs.get('section'); var sel = CHART.sections.filter(function (x, i) { return x.id === only || String(i + 1) === only; }); if (sel.length) CHART.sections = sel; }
    makeAudio();
    fit();
    setScene('title');
    if (FROZEN) {
      var n = Math.floor(FREEZE_AT / STEP);
      for (var i = 0; i < n; i++) tick();
      fit(); render();
      document.documentElement.setAttribute('data-state', JSON.stringify(stateObj()));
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
  window.__state = stateObj;
  // the preview-sheet hook (tools/sprites/sheet.py): one character or anvil alone, by the same images the game draws.
  // The smiths have one native facing each (master right, apprentice left: his sheet was mirrored once at build time).
  window.__rsCast = { draw: function (g, id, x, footY, h, want, pose) {
    var p = pose && pose.pose || 'idle';
    if (id === 'anvil') { var im = IMG.props && IMG.props[want === 'left' ? 'anvil-hornleft' : 'anvil-hornright']; if (!im) return false; var kk = h / im.height; g.drawImage(im, x - im.width * kk / 2, footY - h, im.width * kk, h); (window.__spriteTrace || []).push({ id: id, x: x, facing: want, native: 'right', flipX: false, variant: want === 'left' ? 'left' : null }); return true; }
    var a = ART && ART[id] && (ART[id].poses[p] || ART[id].poses.idle), img = poseImg(id, p); if (!a || !img) return false;
    var k = h / ART[id].poses.idle.foot; g.drawImage(img, x - a.ax * k, footY - a.foot * k, a.w * k, a.h * k);
    (window.__spriteTrace || []).push({ id: id, x: x, facing: ART[id].facing, native: ART[id].facing, flipX: false });
    return true; } };
  game.boot = boot;
  game.step = function (n) { for (var i = 0; i < (n || 1); i++) tick(); };
  game.render = render;
  game.press = function (k) { keyQ.push(k); };
  game.tick = tick;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { if (!bootHolds) boot(); else bootWaiting = true; }); else setTimeout(function () { if (!bootHolds) boot(); else bootWaiting = true; }, 0);
})();
