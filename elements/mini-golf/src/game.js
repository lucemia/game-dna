/* Fernbrook Green: the G-12 mini-golf starter. A complete game built on GameDNA_MiniGolf.
   Nine holes of top-down mini golf on a garden course: drag back and let go to putt, bank off the rails, read the slopes,
   stay out of the sand and the pond, time the windmill. Par for every hole and a score card. More holes and obstacle
   types plug in through GAME.addHole / GAME.addObstacle in the ADDONS SLOT.
   Search for the "=== n." banners: config and content, the game object (extension points), round setup, the hit site,
   scenes, the main tick, drawing, input, boot. */
(function () {
  'use strict';
  /* =================================================================================================
     === 1. Config and content ========================================================================= */
  var qs = new URLSearchParams(location.search);
  var STEP = 1000 / 60;
  var FREEZE_AT = qs.has('t') ? Math.max(0, +qs.get('t') || 0) : null;
  var FROZEN = FREEZE_AT !== null && qs.get('freeze') === '1';
  var AUTO = qs.get('auto') === '1' || (FROZEN && qs.get('auto') !== '0');
  var SEED = (+qs.get('seed') >>> 0) || 7;
  var REDUCED = qs.get('reduced') === '1' || (!!window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var MG = GameDNA_MiniGolf;

  // The holes of the round, in order: plain data (format in module/README.md "Holes are data"). The built-in nine are
  // GameDNA_MiniGolf.COURSE; GAME.addHole(def) appends one.
  var HOLES = MG.COURSE.map(function (h) { return JSON.parse(JSON.stringify(h)); });
  // Obstacle types added to the built-ins (windmill, bumper): GAME.addObstacle(type, def), format in module/README.md.
  var OBSTACLES = {};
  // Rules (module/README.md "Parameters").
  var PARAMS = { greenSpeed: 1, bounce: 0.78, sandDrag: 1, slopeForce: 1, millSpeed: 1, maxPower: 430, cupSpeed: 200, preview: 1, maxStrokes: 7, intro: 72, gap: 54 };
  ['greenSpeed', 'bounce', 'millSpeed', 'preview', 'maxStrokes', 'holes'].forEach(function (k) { if (qs.has(k) && !isNaN(+qs.get(k))) PARAMS[k] = +qs.get(k); });
  var COURSE_NAME = 'Fernbrook Green';
  var START_HOLE = Math.max(0, (+qs.get('hole') || 1) - 1);   // ?hole=n starts the first round at hole n (testing)

  /* =================================================================================================
     === 2. Game object: the public surface and the extension points (see README) ======================= */
  var canvas = document.getElementById('screen'), g = canvas.getContext('2d');
  var game = {
    W: 640, H: 360, addons: [], flags: { builtinShake: true, builtinFlash: true, builtinBumps: true },
    scene: 'title', round: null, C: null, rounds: 0, results: [], lastEnd: null,
    clock: { frame: 0, roundFrame: 0, paused: false, stop: 0 },
    autoplay: { on: AUTO },
    held: {},                                   // keys held right now ({ArrowLeft: true}); scenes and windows never clear it
    course: HOLES, obstacles: OBSTACLES, params: PARAMS, seed: SEED, courseName: COURSE_NAME,
    shipped: null,                              // the content ids this file ships with (set below, before the ADDONS SLOT)
    addHole: function (def, o) {
      if (!def || !def.id) return -1;
      for (var i = 0; i < HOLES.length; i++) if (HOLES[i].id === def.id) { HOLES[i] = def; return i; }
      var at = o && o.at != null ? Math.max(0, Math.min(HOLES.length, o.at | 0)) : HOLES.length;
      HOLES.splice(at, 0, def); return at;
    },
    addObstacle: function (type, def) { if (type && def) OBSTACLES[type] = def; return type; },
    // the shot search on one hole (index or definition): {ok, problems, strokes, plan, sims}
    checkHole: function (h) { return MG.check(typeof h === 'number' ? HOLES[h] : h, { types: OBSTACLES, params: PARAMS }); },
    anchor: function (id) { return game.C && game.scene !== 'title' ? game.C.anchor(id) : null; },
    unitRects: function () { return game.C && game.scene !== 'title' ? game.C.unitRects() : []; },
    fieldRect: function () { return game.C ? game.C.fieldRect() : { x: 0, y: 0, w: game.W, h: game.H }; },
    uiRects: function () { return (game.C && game.scene !== 'title' ? game.C.uiRects() : []).concat(hudRects.slice()); },
    shake: function (px, frames) { if (REDUCED) return; fxState.shake = Math.max(fxState.shake, frames | 0); fxState.shakePx = Math.max(fxState.shake > 0 ? fxState.shakePx : 0, px); fxState.shakeFrames = fxState.shake; },
    flash: function (color, frames, alpha) { if (REDUCED) return; fxState.flash = { color: color || '#ffffff', n: frames | 0 || 6, t: 0, a: alpha == null ? 0.25 : alpha }; },
    hitStop: function (f) { var n = typeof f === 'object' && f ? Math.ceil((f.ms || 0) * 60 / 1000) : f | 0; game.clock.stop = Math.max(game.clock.stop, n); },
    hitStopMs: function (ms) { game.hitStop({ ms: ms }); },
    pause: function (on) { game.clock.paused = !!on; },
    holdBoot: function () { bootHolds++; var done = false; return function () { if (done) return; done = true; bootHolds--; if (!bootHolds && bootWaiting) boot(); }; },
    state: function () {
      var c = game.C && game.scene !== 'title' ? game.C.state() : null;
      return { scene: game.scene, rounds: game.rounds, frame: game.clock.frame, holes: HOLES.length, results: game.results.map(function (r) { return r.total; }).join(','), golf: c, auto: game.autoplay.on };
    }
  };
  window.GAME = game;
  game.shipped = { holes: MG.COURSE.map(function (h) { return h.id; }), obstacles: Object.keys(MG.TYPES) };
  function each(hook, args) {
    var out = false;
    game.addons.forEach(function (a) { if (!a || typeof a[hook] !== 'function') return; try { if (a[hook].apply(a, args) === true) out = true; } catch (e) { console.error('addon ' + (a.name || '?') + '.' + hook + ': ' + e.message); } });
    return out;
  }
  var fxState = { shake: 0, shakePx: 0, shakeFrames: 0, flash: null };
  var hudRects = [], bootHolds = 0, bootWaiting = false, booted = false, sceneT = 0;

  /* =================================================================================================
     === 3. Round setup: one GameDNA_MiniGolf instance per round ======================================== */
  function makeRound() {
    game.C = game.round = MG.create({
      view: { x: 0, y: 0, w: game.W, h: game.H }, seed: SEED + game.rounds, params: PARAMS, course: HOLES, types: OBSTACLES, auto: game.autoplay.on,
      courseName: COURSE_NAME, finalHint: game.autoplay.on ? 'A new round starts soon' : 'Z or tap: play again',
      effects: { bumps: game.flags.builtinBumps },
      onHit: hitSite,
      onEvent: function (ev) {
        if (ev.kind === 'holed' && game.flags.builtinFlash && ev.strokes <= 1) game.flash('#fff6d0', 10, 0.18);
        if (ev.kind === 'water' && game.flags.builtinShake) game.shake(2, 8);
        if (ev.kind === 'shot') each('onShot', [ev, game]);
        each('onEvent', [ev, game]);
      },
      onHoleStart: function (h) { game.clock.holeFrame = 0; each('onHoleStart', [h, game]); },
      onHole: function (res) { each('onHoleEnd', [res, game]); },
      onAuto: function (on) { setAuto(on); },                      // the canvas Autoplay / Stop auto button
      onEnd: function (res) { endRound(res); }
    });
  }
  function newRound() {
    makeRound();
    game.C.start({ seed: SEED + game.rounds, hole: game.rounds ? 0 : Math.min(START_HOLE, HOLES.length - 1) });
    game.clock.roundFrame = 0; game.lastEnd = null;
    setScene('play');
    each('onRoundStart', [game]);
  }
  function endRound(res) {
    game.lastEnd = { result: res, at: game.clock.frame };
    game.results.push({ round: game.rounds, total: res.total, toPar: res.toPar, scores: res.scores });
    each('onRoundEnd', [res, game]);
  }
  function setAuto(on) { game.autoplay.on = !!on; if (game.C) game.C.setAuto(game.autoplay.on); }

  /* =================================================================================================
     === 4. Hit site: every time the ball bumps a rail or an obstacle, on that frame ===================== */
  function hitSite(ev) {
    // ev = {kind: 'bump', target ('wall' | 'block' | 'windmill-0' | 'bumper-0' | your obstacle id), what ('wall' | 'obstacle'),
    //       x, y (screen px of the contact), wx, wy (world units), nx, ny (the surface normal), speed (units / s into the
    //       surface), power (0-1), seq}
    if (game.flags.builtinShake && ev.power > 0.75) game.shake(1.5, 6);
    each('onHit', [ev, game]);
  }

  /* =================================================================================================
     === 5. Scenes: title (hole 1 behind the title card), play, over (the final score card) ============= */
  function setScene(s) { game.scene = s; sceneT = 0; each('onScene', [s, game]); }
  function sceneOk() {
    if (game.scene === 'title' && sceneT > 10) newRound();
    else if (game.scene === 'over' && sceneT > 40) { game.rounds++; makeRound(); game.C.start({ seed: SEED + game.rounds }); setScene('title'); each('onNewGame', [game]); }
  }
  function sceneAuto() {
    if (!game.autoplay.on) return;
    if (game.scene === 'title' && sceneT === 70) sceneOk();
    if (game.scene === 'over' && sceneT === 600) sceneOk();
  }

  /* =================================================================================================
     === 6. Main tick (60 Hz) ========================================================================== */
  var keyQ = [];
  var HOLD = { left: 1, right: 1, up: 1, down: 1 };
  function tick() {
    var c = game.clock; c.frame++;
    var frozen = c.paused || c.stop > 0;
    if (c.stop > 0) c.stop--;
    var keys = keyQ; keyQ = [];
    keys.forEach(function (k) {
      var isPtr = k && k.ptr;
      if (k && k.hold) { if (game.C) game.C.hold(k.hold, k.on); return; }
      if (!isPtr || k.ptr === 'down') { var asKey = isPtr ? { tap: true, x: k.x, y: k.y } : k; if (each('onKey', [asKey, game])) return; }
      if (k === 'auto') { setAuto(!game.autoplay.on); return; }
      if (game.autoplay.on && k !== 'card' && (!isPtr || k.ptr === 'down') && game.scene === 'play') {
        // a game key or a tap on the field takes over from autoplay (the canvas buttons keep their own meaning)
        var btn = isPtr && game.C && overButton(k.x, k.y);
        if (!btn) setAuto(false);
      }
      if (game.scene === 'play') { if (isPtr) game.C.pointer(k.ptr, k.x, k.y, k.id); else game.C.key(k); return; }
      if (game.scene === 'over') { if (isPtr) { if (k.ptr === 'up') sceneOk(); return; } if (k === 'ok') sceneOk(); return; }
      if (isPtr) { if (k.ptr === 'up') sceneOk(); return; }
      if (k === 'ok') sceneOk();
    });
    if (!frozen) sceneT++;
    if (!frozen) sceneAuto();
    if (game.C) {
      game.C.setEffects({ bumps: game.flags.builtinBumps });
      if (game.C.auto() !== game.autoplay.on) game.C.setAuto(game.autoplay.on);
      if (game.scene === 'play' || game.scene === 'over') { game.C.update(frozen ? 0 : STEP); if (!frozen) c.roundFrame++; }
    }
    if (game.scene === 'play' && game.lastEnd && c.frame - game.lastEnd.at > 30) setScene('over');
    if (fxState.shake > 0 && !frozen) fxState.shake--;
    if (fxState.flash && !frozen) { fxState.flash.t++; if (fxState.flash.t >= fxState.flash.n) fxState.flash = null; }
    each('update', [game, { dt: frozen ? 0 : STEP, frozen: frozen, paused: c.paused, hitStop: c.stop }]);
  }
  function overButton(x, y) { var r = game.C.uiRects(); for (var i = 0; i < r.length; i++) { var b = r[i]; if ((b.name === 'cardButton' || b.name === 'autoButton') && x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h) return b.name; } return null; }

  /* =================================================================================================
     === 7. Drawing (logical px = CSS px of the canvas; devicePixelRatio-aware backing store) ============ */
  function txt(s, x, y, o) { return MG.text(g, s, x, y, o); }
  function render() {
    var W = game.W, H = game.H, t = game.clock.frame / 60;
    g.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    g.imageSmoothingEnabled = true; hudRects = [];
    g.fillStyle = '#4f8f3c'; g.fillRect(0, 0, W, H);
    if (!game.C) return;
    g.save();
    if (fxState.shake > 0) { var k = fxState.shake / Math.max(1, fxState.shakeFrames), px = fxState.shakePx * k; g.translate(Math.round(Math.sin(game.clock.frame * 2.1) * px), Math.round(Math.cos(game.clock.frame * 2.9) * px * 0.6)); }
    game.C.drawScene(g);
    if (game.scene !== 'title') each('draw', [g, 'fx', game]);
    g.restore();
    if (fxState.flash) { g.fillStyle = fxState.flash.color; g.globalAlpha = fxState.flash.a * (1 - fxState.flash.t / fxState.flash.n); g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    if (game.scene === 'title') drawTitle(t);
    else game.C.drawUI(g);
    each('draw', [g, 'overlay', game]);
    each('drawUI', [g, game]);
  }
  function drawTitle(t) {
    var W = game.W, H = game.H, narrow = W < 620;
    var vg = g.createLinearGradient(0, 0, 0, H); vg.addColorStop(0, 'rgba(10,26,14,0.55)'); vg.addColorStop(0.5, 'rgba(10,26,14,0.35)'); vg.addColorStop(1, 'rgba(10,26,14,0.7)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    var pw = Math.min(narrow ? W - 24 : 520, W - 24), ph = narrow ? 300 : 286, px = (W - pw) / 2, py = Math.max(12, H * 0.5 - ph / 2);
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 20; g.beginPath(); if (g.roundRect) g.roundRect(px, py, pw, ph, 16); else g.rect(px, py, pw, ph);
    var gr = g.createLinearGradient(0, py, 0, py + ph); gr.addColorStop(0, '#244a2e'); gr.addColorStop(1, '#122416'); g.fillStyle = gr; g.fill(); g.shadowColor = 'transparent';
    g.lineWidth = 2; g.strokeStyle = 'rgba(232,201,120,0.95)'; g.stroke(); g.restore();
    hudRects.push({ name: 'titlePanel', x: px, y: py, w: pw, h: ph });
    // a little flag over the title
    MG.drawFlag(g, W / 2 - (narrow ? 0 : 0), py + 58, narrow ? 1.3 : 1.45, t);
    g.fillStyle = '#0c160d'; g.beginPath(); g.ellipse(W / 2, py + 60, 9, 3.6, 0, 0, Math.PI * 2); g.fill();
    MG.drawBall(g, W / 2 + 34, py + 54, narrow ? 1.5 : 1.7);
    txt('FERNBROOK GREEN', W / 2, py + 94, { size: narrow ? 27 : 36, weight: 700, align: 'center', color: '#ffe6b0', ow: 6, font: 'Georgia, "Palatino Linotype", serif', maxW: pw - 24 });
    var par = 0; HOLES.forEach(function (h) { par += h.par; });
    txt('Mini golf  \u00b7  ' + HOLES.length + ' holes  \u00b7  par ' + par, W / 2, py + (narrow ? 124 : 130), { size: narrow ? 13 : 15, weight: 800, align: 'center', color: '#cfe8c4' });
    var lines = narrow ? ['Drag back from anywhere and let go to putt.', 'Bank off the rails, read the slopes,', 'skip the sand and time the windmill.'] : ['Drag back and let go to putt. Bank off the rails, read the slopes,', 'stay out of the sand and the pond, and time the windmill.'];
    lines.forEach(function (s, i) { txt(s, W / 2, py + (narrow ? 158 : 166) + i * 19, { size: narrow ? 12.5 : 13.5, weight: 700, align: 'center', color: '#e9e1c8', maxW: pw - 28 }); });
    if (!narrow) txt('Keys: arrows aim and set power, Z putts, C score card, P autoplay', W / 2, py + ph - 20, { size: 11.5, weight: 700, align: 'center', color: '#a9b59a', maxW: pw - 28 });
    var a = 0.8 + 0.2 * Math.sin(t * 4.5);
    txt(narrow ? 'TAP TO PLAY' : 'PRESS Z OR TAP TO PLAY', W / 2, py + ph - (narrow ? 34 : 54), { size: narrow ? 17 : 18, weight: 900, align: 'center', color: '#ffd36a', ow: 4, alpha: a });
  }
  var dpr = 1;
  function fit() {
    var stage = document.getElementById('stage');
    var availW = Math.max(300, Math.min((stage.clientWidth || window.innerWidth || 640), 1600));
    var availH = Math.max(300, (window.innerHeight || 720) - (availW < 620 ? 8 : 16));
    var w = Math.round(availW), h = Math.round(Math.min(availH, w < 620 ? w * 2.2 : w * 0.62));
    dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    var bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    if (game.W !== w || game.H !== h) { game.W = w; game.H = h; if (game.C) game.C.setView({ x: 0, y: 0, w: w, h: h }); }
  }
  // a resize clears the canvas: a frozen still is drawn again (phones resize the viewport after load)
  function refit() { fit(); if (FROZEN && booted && game.C) render(); }
  addEventListener('resize', refit); addEventListener('orientationchange', refit);
  if (window.visualViewport) visualViewport.addEventListener('resize', refit);

  /* =================================================================================================
     === 8. Input: a key queue (a 0 ms tap still counts), held aim keys, pointers ======================= */
  var KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', z: 'ok', Z: 'ok', Enter: 'ok', ' ': 'ok', x: 'back', X: 'back', Escape: 'back', Backspace: 'back',
    c: 'card', C: 'card', p: 'auto', P: 'auto' };
  addEventListener('keydown', function (e) {
    game.held[e.key] = true; var k = KEYS[e.key]; if (!k) return; e.preventDefault();
    if (!e.repeat) { keyQ.push(k); if (HOLD[k]) keyQ.push({ hold: k, on: true }); }
  });
  addEventListener('keyup', function (e) { game.held[e.key] = false; var k = KEYS[e.key]; if (k && HOLD[k]) keyQ.push({ hold: k, on: false }); });
  addEventListener('blur', function () { for (var k in game.held) game.held[k] = false; for (var h in HOLD) keyQ.push({ hold: h, on: false }); });
  function local(e) { var r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * game.W / r.width, y: (e.clientY - r.top) * game.H / r.height }; }
  ['down', 'move', 'up', 'cancel'].forEach(function (t) {
    canvas.addEventListener('pointer' + t, function (e) { if (t === 'down') { e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch (x) { } } var p = local(e); keyQ.push({ ptr: t, x: p.x, y: p.y, id: e.pointerId }); });
  });

  /* =================================================================================================
     === 9. Boot ======================================================================================== */
  function boot() {
    if (booted) return;
    if (bootHolds > 0) { bootWaiting = true; return; }
    booted = true;
    fit(); makeRound(); game.C.start({ seed: SEED }); setScene('title');
    if (FROZEN) {
      var n = Math.floor(FREEZE_AT / STEP);
      for (var i = 0; i < n; i++) tick();
      render();
      document.documentElement.setAttribute('data-state', JSON.stringify(game.state()));
      window.__frozen = true;
      requestAnimationFrame(function () { fit(); render(); });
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
  // text state for checks and critics: the ball, the cup and the obstacles (none of them faces anywhere: noFace)
  window.__state = function () { return { t: Math.round(game.clock.frame * STEP), scene: game.scene, actors: game.C && game.scene !== 'title' ? game.C.actors() : [], golf: game.C ? game.C.state() : null, note: 'A ball, a cup and obstacles: nothing has a facing.' }; };
  game.boot = boot;
  game.step = function (n) { for (var i = 0; i < (n || 1); i++) tick(); };
  game.render = render;
  game.press = function (k) { keyQ.push(k); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);
})();
