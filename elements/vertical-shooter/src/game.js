/* Copper Gale: the A-19 starter game. Uses GameDNA_VerticalShooter (the module above, verbatim) and GameDNA_Bullets
   (bullet-patterns.js, the A-08 module, loaded before it). Sections are marked "=== n."; extension points are in README.md. */
(function () {
  'use strict';
  /* === 1. Config and content ======================================================================================== */
  var Q = new URLSearchParams(location.search);
  var qn = function (k, d) { var v = Q.get(k); return v == null || v === '' || isNaN(+v) ? d : +v; };
  var FREEZE = Q.get('freeze') === '1', T_MS = qn('t', -1), SEED = qn('seed', 7), SPEED = Math.max(0.25, Math.min(4, qn('speed', 1)));
  var AUTO = Q.get('auto') === '1' || (T_MS >= 0 && Q.get('auto') !== '0');
  var REDUCED = Q.get('reduced') === '1' || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches && Q.get('reduced') !== '0');
  var STEP = 1000 / 60, FW = 360, FH = 640;
  var PARAMS = { lives: qn('lives', 3), bombs: qn('bombs', 2), power: qn('power', 1), bulletSpeed: qn('bulletSpeed', 1), density: qn('density', 1), reduced: REDUCED ? 'on' : 'off' };
  var RESULT_HOLD = 9000;   /* autoplay leaves the results after this (a player presses Z) */
  var HI_START = 50000;

  /* === 2. Game object: the public surface and extension points ======================================================== */
  var game = {
    version: '1.0.0', scene: 'boot', addons: [], flags: { builtinShake: true, builtinFlash: true },
    held: {}, autoplay: { on: AUTO }, clock: { frame: 0, runFrame: 0, paused: false }, seed: SEED, runs: 0, results: [], V: null,
    enemies: {}, waves: {}, waveOrder: [], params: PARAMS, shipped: null, holds: 0, hi: HI_START, layout: null,
    /* content: an enemy type (module "Enemy" format) and a wave (module "Wave" format) placed before the boss or after a wave id */
    addEnemy: function (id, def) { game.enemies[id] = def; return game; },
    addWave: function (def, where) { if (!def || !def.id) return game; game.waves[def.id] = def; game.waveOrder.push({ id: def.id, where: where || null }); return game; },
    stage: function () {
      var W = GameDNA_VerticalShooter.STAGE.waves.slice();
      game.waveOrder.forEach(function (o) {
        if (W.indexOf(o.id) >= 0) return;
        var w = o.where || {}, i = W.length;
        if (w.after && W.indexOf(w.after) >= 0) i = W.indexOf(w.after) + 1; else if (w.before && W.indexOf(w.before) >= 0) i = W.indexOf(w.before);
        W.splice(i, 0, o.id);
      });
      return { name: GameDNA_VerticalShooter.STAGE.name, waves: W, boss: GameDNA_VerticalShooter.STAGE.boss };
    },
    fieldRect: function () { var L = game.layout; return L ? { x: L.field.x, y: L.field.y, w: FW, h: FH } : { x: 0, y: 0, w: FW, h: FH }; },
    /* unit anchor in canvas logical px ('hero' or an enemy id 'e<n>') */
    anchor: function (id) { var a = game.V ? game.V.anchor(id) : null, F = game.fieldRect(); if (!a) return null; return { x: a.x + F.x, y: a.y + F.y, cy: a.cy + F.y, top: a.top + F.y, left: a.left + F.x, w: a.w, h: a.h, footY: a.footY + F.y, dead: a.dead }; },
    unitRects: function () { var F = game.fieldRect(); return game.V && game.scene === 'play' ? game.V.unitRects().map(function (r) { return { id: r.id, x: r.x + F.x, y: r.y + F.y, w: r.w, h: r.h }; }) : []; },
    uiRects: function () {
      var F = game.fieldRect(), out = [];
      if (game.V && game.scene !== 'title') { game.V.fieldUIRects().forEach(function (r) { out.push({ name: r.name, x: r.x + F.x, y: r.y + F.y, w: r.w, h: r.h }); }); out = out.concat(game.V.hudRects()); }
      return out.concat(sceneRects);
    },
    shake: function (px) { if (!REDUCED) shakeFx = Math.max(shakeFx, px || 4); },
    flash: function (color, frames, alpha) { if (!REDUCED) flashFx = { color: color || '#fff', t: frames || 6, n: frames || 6, a: alpha == null ? 0.3 : alpha }; },
    hitStop: function (frames) { if (game.V) game.V.hitStop(frames * STEP); }, hitStopMs: function (ms) { if (game.V) game.V.hitStop(ms); },
    pause: function (on) { game.clock.paused = !!on; if (game.V) game.V.pause(!!on); },
    holdBoot: function () { game.holds++; var done = false; return function () { if (!done) { done = true; game.holds--; maybeBoot(); } }; },
    state: function () { var s = game.V && game.scene !== 'title' ? game.V.state() : {}; return { scene: game.scene, frame: game.clock.frame, runs: game.runs, results: game.results.join(''), auto: game.autoplay.on, seed: game.seed,
      flow: s.flow, wave: s.wave, waveIndex: s.waveIndex, t: s.t, score: s.score, lives: s.lives, bombs: s.bombs, power: s.power, kills: s.kills, enemies: s.enemies, bullets: s.bullets,
      boss: s.boss, ship: s.ship, wavesCleared: s.wavesCleared, cleared: s.cleared, deaths: s.deaths, bombsUsed: s.bombsUsed, paused: game.clock.paused }; },
    step: function (n) { for (var i = 0; i < (n || 1); i++) tick(); }, render: function () { render(); }, press: function (k) { queueKey(k); }
  };
  window.GAME = game;
  var sceneRects = [], flashFx = null, shakeFx = 0, sceneT = 0, endInfo = null, canvas, ctx, dpr = 1, W = 1138, H = 640, titleV = null;

  /* === 3. Run setup =================================================================================================== */
  function makeInstance() {
    game.V = GameDNA_VerticalShooter.create({
      seed: game.seed + game.runs, params: game.params, enemies: game.enemies, waves: game.waves, stage: game.stage(),
      onHit: hitSite, onEvent: function (ev) { each('onEvent', ev); if (ev.kind === 'kill') each('onKill', ev); if (ev.kind === 'wave') each('onWave', ev); if (ev.kind === 'waveClear') each('onWaveClear', ev); if (ev.kind === 'boss') each('onBoss', ev); },
      onEnd: endRun
    });
  }
  function newRun() {
    game.runs++; game.clock.runFrame = 0;
    makeInstance();
    game.V.start({ seed: game.seed + game.runs - 1 });
    game.V.setAuto(game.autoplay.on);
    setScene('play'); each('onRunStart');
  }
  function endRun(result, info) {
    endInfo = info; endInfo.result = result; game.results.push(result === 'win' ? 'w' : 'l'); game.hi = Math.max(game.hi, info.score);
    setScene(result === 'win' ? 'victory' : 'defeat'); each('onRunEnd', result, info);
  }
  function setScene(s) { game.scene = s; sceneT = 0; each('onScene', s); }

  /* === 4. Hit site ===================================================================================================== */
  function hitSite(ev) {
    if (ev.target === 'hero' && game.flags.builtinFlash) game.flash('#ff5040', 10, 0.22);
    if (ev.killed && ev.boss && game.flags.builtinShake) game.shake(8);
    each('onHit', ev);
  }

  /* === 5. Scenes ======================================================================================================= */
  function sceneAuto() {
    if (!game.autoplay.on) return;
    if (game.scene === 'title' && sceneT > 1500) newRun();
    else if ((game.scene === 'victory' || game.scene === 'defeat') && sceneT > RESULT_HOLD) setScene('title');
  }
  function sceneKey(k) {
    if (game.scene === 'title') { if (k === 'ok') newRun(); return; }
    if (game.scene === 'play') { if (k === 'bomb') game.V.bomb(); if (k === 'back') game.pause(!game.clock.paused); return; }
    if ((game.scene === 'victory' || game.scene === 'defeat') && k === 'ok' && sceneT > 800) setScene('title');
  }

  /* === 6. Main tick ==================================================================================================== */
  var keyQ = [], ptrQ = [];
  function tick() {
    game.clock.frame++; sceneT += STEP;
    while (keyQ.length) {
      var k = keyQ.shift(), used = false;
      for (var i = 0; i < game.addons.length && !used; i++) { var a = game.addons[i]; if (a.onKey) { try { used = a.onKey(k, game) === true; } catch (e) { console.warn(e); } } }
      if (used) continue;
      if (k === 'auto') { game.autoplay.on = !game.autoplay.on; if (game.V) game.V.setAuto(game.autoplay.on); continue; }
      if (game.autoplay.on && typeof k === 'string' && k !== 'back' && !FREEZE_RUN) { game.autoplay.on = false; if (game.V) game.V.setAuto(false); }
      sceneKey(k);
    }
    while (ptrQ.length) {
      var p = ptrQ.shift(), F = game.fieldRect();
      if (game.scene === 'play' && game.V) {
        if (game.clock.paused) { if (p.type === 'down') game.pause(false); continue; }
        if (p.type === 'down' && game.V.hudHit(p.x, p.y) === 'bomb') { if (game.autoplay.on) { game.autoplay.on = false; game.V.setAuto(false); } game.V.bomb(); continue; }
        if (p.type === 'down' && game.autoplay.on) { game.autoplay.on = false; game.V.setAuto(false); }
        game.V.pointer(p.type, p.x - F.x, p.y - F.y);
      } else if (p.type === 'down') sceneKey('ok');
    }
    var h = game.held;
    var hx = (h.ArrowRight || h.d || h.D ? 1 : 0) - (h.ArrowLeft || h.a || h.A ? 1 : 0);
    var hy = (h.ArrowDown || h.s || h.S ? 1 : 0) - (h.ArrowUp || h.w || h.W ? 1 : 0);
    var fire = !!(h.z || h.Z || h[' '] || h.Enter), focus = !!h.Shift;
    if (game.V && game.scene === 'play') game.V.setInput(hx, hy, fire, focus);
    sceneAuto();
    var dt = game.clock.paused ? 0 : STEP;
    if (game.V && game.scene !== 'title') { game.V.update(dt); if (dt) game.clock.runFrame++; }
    if (titleV && game.scene === 'title') titleV.update(STEP);
    if (flashFx && --flashFx.t <= 0) flashFx = null;
    if (shakeFx > 0) shakeFx = Math.max(0, shakeFx - 0.5);
    each('update', { dt: dt, frozen: dt === 0, paused: game.clock.paused, scene: game.scene });
  }
  function each(name, a, b, c) { for (var i = 0; i < game.addons.length; i++) { var f = game.addons[i][name]; if (typeof f === 'function') { try { f.call(game.addons[i], a, b === undefined ? game : b, c === undefined ? game : c); } catch (e) { console.warn('[addon ' + (game.addons[i].name || i) + ']', e); } } } }

  /* === 7. Drawing ====================================================================================================== */
  function render() {
    var g = ctx; if (!g) return;
    var L = game.layout, F = L.field, s = canvas.width / W;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0b0e1c'; g.fillRect(0, 0, canvas.width, canvas.height);   /* whole backing store: no partial edge row left from the last frame */
    g.setTransform(s, 0, 0, s, 0, 0);
    sceneRects = [];
    var V = game.scene === 'title' ? titleV : game.V;
    if (!V) return;
    g.save(); g.beginPath(); g.rect(F.x, F.y, FW, FH); g.clip();
    if (shakeFx > 0) g.translate((Math.sin(game.clock.frame * 1.7) * shakeFx) | 0, (Math.cos(game.clock.frame * 2.3) * shakeFx) | 0);
    g.save(); g.translate(F.x, F.y); V.drawWorld(g); g.restore();
    if (game.scene !== 'title') for (var i = 0; i < game.addons.length; i++) if (game.addons[i].draw) { try { game.addons[i].draw(g, 'fx', game); } catch (e) { console.warn(e); } }
    g.save(); g.translate(F.x, F.y); if (game.scene !== 'title') V.drawFieldUI(g); g.restore();
    if (flashFx) { g.globalAlpha = flashFx.a * flashFx.t / flashFx.n; g.fillStyle = flashFx.color; g.fillRect(F.x, F.y, FW, FH); g.globalAlpha = 1; }
    if (game.scene === 'title') drawTitle(g, L);
    if ((game.scene === 'victory' || game.scene === 'defeat') && endInfo) drawResults(g, L);
    if (game.clock.paused && game.scene === 'play') { drawPause(g, L); }
    g.restore();
    V.drawHUD(g, { W: W, H: H, field: { x: F.x, y: F.y, w: FW, h: FH }, mode: L.mode, hi: game.hi, touch: L.touch, title: game.scene === 'title' });
    if (game.scene === 'title') drawTitleSide(g, L);
    for (i = 0; i < game.addons.length; i++) if (game.addons[i].draw) { try { game.addons[i].draw(g, 'overlay', game); } catch (e) { console.warn(e); } }
    for (i = 0; i < game.addons.length; i++) if (game.addons[i].drawUI) { try { game.addons[i].drawUI(g, game); } catch (e) { console.warn(e); } }
    document.documentElement.setAttribute('data-scene', game.scene);
  }
  var FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  function txt(g, s, x, y, size, color, align, weight, spacing) {
    g.font = (weight || 800) + ' ' + size + 'px ' + FONT; g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (spacing && 'letterSpacing' in g) g.letterSpacing = spacing + 'px';
    g.strokeStyle = 'rgba(6,8,20,0.9)'; g.lineWidth = Math.max(2.5, size * 0.2); g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y);
    if (spacing && 'letterSpacing' in g) g.letterSpacing = '0px';
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function panel(g, x, y, w, h) {
    rr(g, x, y, w, h, 10); g.fillStyle = 'rgba(14,18,40,0.86)'; g.fill(); g.strokeStyle = 'rgba(150,180,255,0.45)'; g.lineWidth = 1.2; g.stroke();
    rr(g, x + 3, y + 3, w - 6, h - 6, 8); g.strokeStyle = 'rgba(255,255,255,0.07)'; g.stroke();
  }
  function logo(g, cx, y, size) {
    g.save(); g.font = '900 ' + size + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = (size * 0.06) + 'px';
    g.lineJoin = 'round'; g.strokeStyle = '#0a0c1c'; g.lineWidth = size * 0.22; g.strokeText('COPPER GALE', cx, y);
    var lg = g.createLinearGradient(0, y - size / 2, 0, y + size / 2); lg.addColorStop(0, '#fff6d8'); lg.addColorStop(0.45, '#ffc46a'); lg.addColorStop(0.55, '#d8742a'); lg.addColorStop(1, '#ffd79a');
    g.fillStyle = lg; g.fillText('COPPER GALE', cx, y);
    g.restore();
  }
  function drawTitle(g, L) {
    var F = L.field, t = sceneT, k = Math.min(1, t / 600), cx = F.x + FW / 2;
    g.fillStyle = 'rgba(6,10,30,0.35)'; g.fillRect(F.x, F.y, FW, FH);
    g.save(); g.globalAlpha = k;
    /* the hero ship, large, climbing through the clouds */
    var sy = F.y + 330 + Math.sin(t / 700) * 6, sx = cx + Math.sin(t / 1100) * 10;
    g.save(); g.translate(sx, sy); g.scale(2.6, 2.6);
    var fl = 0.85 + 0.15 * Math.sin(t / 40);
    [-2.1, 2.5].forEach(function (ex) { var lg = g.createLinearGradient(0, 18, 0, 18 + 16 * fl); lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.3, '#bff8ff'); lg.addColorStop(1, 'rgba(47,184,255,0)'); g.fillStyle = lg; g.beginPath(); g.moveTo(ex - 2.2, 17.5); g.quadraticCurveTo(ex, 18 + 20 * fl, ex + 2.2, 17.5); g.fill(); });
    titleV._paint.ship(g, Math.sin(t / 1100) * 0.4);
    g.restore();
    var ly = F.y + 150, band = g.createLinearGradient(0, ly - 60, 0, ly + 60); band.addColorStop(0, 'rgba(6,8,24,0)'); band.addColorStop(0.5, 'rgba(6,8,24,0.72)'); band.addColorStop(1, 'rgba(6,8,24,0)');
    g.fillStyle = band; g.fillRect(F.x, ly - 60, FW, 120);
    logo(g, cx, ly - 6, 46);
    g.fillStyle = '#ffc46a'; g.fillRect(cx - 120, ly + 26, 240, 1.5);
    txt(g, 'A VERTICAL SHOOTER', cx, ly + 40, 11, '#d8e6ff', 'center', 800, 4);
    var blink = 0.55 + 0.45 * Math.sin(t / 260);
    g.globalAlpha = k * blink; txt(g, L.touch ? 'TAP TO START' : 'PRESS Z TO START', cx, F.y + 470, 17, '#ffffff', 'center', 900, 2);
    g.globalAlpha = k;
    if (L.mode !== 'side') {
      panel(g, cx - 150, F.y + 500, 300, 74);
      txt(g, L.touch ? 'Drag anywhere to fly (you fire while touching)' : 'Arrows move, hold Z to fire, X bombs', cx, F.y + 522, 11, '#ffe9b0', 'center', 700);
      txt(g, L.touch ? 'Tap the blue button to bomb' : 'Shift: slow focus   P: autoplay', cx, F.y + 542, 11, '#ffe9b0', 'center', 700);
      txt(g, 'Bombs turn enemy bullets into coins', cx, F.y + 560, 10, '#cfe0ff', 'center', 700);
      sceneRects.push({ name: 'titlePanel', x: cx - 150, y: F.y + 500, w: 300, h: 74 });
    }
    g.restore();
    sceneRects.push({ name: 'title', x: cx - 170, y: ly - 60, w: 340, h: 120 });
  }
  function drawPause(g, L) {
    var F = L.field, cx = F.x + FW / 2, y = F.y + 250, s = game.V.state();
    g.fillStyle = 'rgba(6,8,20,0.35)'; g.fillRect(F.x, F.y, FW, FH);
    panel(g, cx - 130, y, 260, 150);
    txt(g, 'PAUSED', cx, y + 30, 26, '#ffffff', 'center', 900, 3);
    g.fillStyle = 'rgba(150,180,255,0.3)'; g.fillRect(cx - 104, y + 52, 208, 1);
    txt(g, (s.flow === 'boss' ? 'Boss' : 'Wave ' + (s.waveIndex + 1)) + '   Score ' + fmt(s.score), cx, y + 72, 12, '#ffd27a', 'center', 800);
    txt(g, L.touch ? 'Tap to resume' : 'Esc  resume', cx, y + 100, 12, '#e8efff', 'center', 700);
    txt(g, L.touch ? '' : 'P  let the autopilot fly', cx, y + 122, 12, '#c8d4f4', 'center', 700);
    sceneRects.push({ name: 'paused', x: cx - 130, y: y, w: 260, h: 150 });
  }
  function drawTitleSide(g, L) { /* the HUD already shows the controls card in side panels */ }
  function fmt(n) { return String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function drawResults(g, L) {
    if (sceneT < 600) return;
    var F = L.field, k = Math.min(1, (sceneT - 600) / 400), cx = F.x + FW / 2, y = F.y + 290, cnt = Math.min(1, (sceneT - 600) / 1200);
    g.save(); g.globalAlpha = k;
    panel(g, cx - 140, y, 280, 168);
    var rows = [['Score', fmt(endInfo.score * cnt)], ['Foes downed', String(Math.round(endInfo.kills * cnt))], ['Coins', String(Math.round(endInfo.coins * cnt))], ['Bombs used', String(endInfo.bombsUsed)], ['Ships left', String(endInfo.lives)]];
    rows.forEach(function (r, i) { txt(g, r[0], cx - 118, y + 24 + i * 24, 12, '#c8d4f4', 'left', 700); txt(g, r[1], cx + 118, y + 24 + i * 24, i ? 13 : 16, i ? '#ffffff' : '#ffd27a', 'right', 900); });
    g.fillStyle = 'rgba(150,180,255,0.25)'; g.fillRect(cx - 118, y + 36, 236, 1);
    var blink = 0.55 + 0.45 * Math.sin(sceneT / 260);
    g.globalAlpha = k * blink; txt(g, L.touch ? 'TAP TO CONTINUE' : 'PRESS Z', cx, y + 150, 11, '#ffffff', 'center', 900, 2);
    g.restore();
    sceneRects.push({ name: 'results', x: cx - 140, y: y, w: 280, h: 168 });
  }

  /* === 8. Input ======================================================================================================== */
  var KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down', A: 'left', D: 'right', W: 'up', S: 'down',
    z: 'ok', Z: 'ok', Enter: 'ok', ' ': 'ok', x: 'bomb', X: 'bomb', Escape: 'back', p: 'auto', P: 'auto', Shift: 'focus' };
  var FREEZE_RUN = false;
  function queueKey(k) { keyQ.push(KEYMAP[k] || k); }
  window.addEventListener('keydown', function (e) { if (KEYMAP[e.key] == null) return; e.preventDefault(); if (!game.held[e.key]) queueKey(e.key); game.held[e.key] = true; });
  window.addEventListener('keyup', function (e) { delete game.held[e.key]; if (e.key === 'z' || e.key === 'Z') { delete game.held.z; delete game.held.Z; } });
  window.addEventListener('blur', function () { game.held = {}; });
  function toLogical(e) { var r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
  function ptr(type) { return function (e) { if (type === 'down') { try { canvas.setPointerCapture(e.pointerId); } catch (x) { } } var p = toLogical(e); ptrQ.push({ type: type, x: p.x, y: p.y }); if (type === 'down') e.preventDefault(); }; }

  /* === 9. Boot ========================================================================================================= */
  var booted = false;
  /* The field is always 360 x 640 logical px (the game is the same at every size). Landscape: panels left and right of it
     (W = 640 x aspect); portrait: strips above and below (H = 360 / aspect); in between: a thin overlay HUD. */
  function fit() {
    var iw = Math.max(200, window.innerWidth), ih = Math.max(200, window.innerHeight), asp = iw / ih, touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    var mode, fx, fy;
    if (asp >= FW / FH) { H = FH; W = Math.max(FW, Math.round(FH * asp)); fy = 0; mode = W - FW >= 300 ? 'side' : 'overlay'; }
    else { W = FW; H = Math.min(900, Math.round(FW / asp)); var extra = H - FH; mode = extra >= 70 ? 'strips' : 'overlay'; fy = mode === 'strips' ? Math.min(64, Math.round(extra * 0.45)) : Math.round(extra / 2); }
    fx = Math.round((W - FW) / 2);
    var cw = iw, ch = Math.round(iw * H / W); if (ch > ih) { ch = ih; cw = Math.round(ih * W / H); }
    canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
    dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    game.layout = { W: W, H: H, mode: mode, field: { x: fx, y: fy, w: FW, h: FH }, touch: touch && mode !== 'side', css: cw / W };
  }
  function maybeBoot() {
    if (booted || game.holds > 0 || !document.body) return;
    booted = true;
    canvas = document.getElementById('game'); ctx = canvas.getContext('2d');
    fit(); window.addEventListener('resize', function () { fit(); if (FREEZE) render(); });
    canvas.addEventListener('pointerdown', ptr('down')); canvas.addEventListener('pointermove', ptr('move')); canvas.addEventListener('pointerup', ptr('up')); canvas.addEventListener('pointercancel', ptr('cancel'));
    game.shipped = { enemies: Object.keys(GameDNA_VerticalShooter.ENEMIES), waves: GameDNA_VerticalShooter.STAGE.waves.slice() };
    titleV = GameDNA_VerticalShooter.create({ seed: game.seed, idle: true, params: { reduced: PARAMS.reduced } });
    makeInstance();
    setScene('title');
    window.__state = stateForTools;
    if (T_MS >= 0) {
      FREEZE_RUN = true; var n = Math.round(T_MS / STEP); for (var i = 0; i < n; i++) tick(); FREEZE_RUN = false;
      render(); window.__frozen = true; document.documentElement.setAttribute('data-state', JSON.stringify(game.state()));
      if (FREEZE) return;
    }
    var acc = 0, last = performance.now();
    (function loop(now) {
      acc += Math.min(250, now - last) * SPEED; last = now;
      while (acc >= STEP) { tick(); acc -= STEP; }
      render(); requestAnimationFrame(loop);
    })(last);
  }
  /* window.__state() for tools/sprites/statecheck.py: every craft is top-down (nose up for the ship, along its heading for enemies) */
  function stateForTools() {
    var out = { t: Math.round(game.clock.frame * STEP), scene: game.scene, actors: [] }; if (!game.V || game.scene === 'title') return out;
    var F = game.fieldRect(), sh = game.V.ship();
    if (sh.alive) out.actors.push({ id: 'hero', x: Math.round(sh.x + F.x), y: Math.round(sh.y + F.y), facing: 'up', noFace: 'top-down craft, nose up', target: null });
    game.V.enemies().forEach(function (e) { out.actors.push({ id: e.id + '-' + e.kind, x: Math.round(e.x + F.x), y: Math.round(e.y + F.y), facing: 'heading ' + Math.round(e.heading * 180 / Math.PI), noFace: 'top-down craft, drawn along its flight heading', target: 'hero' }); });
    return out;
  }
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', maybeBoot); else Promise.resolve().then(maybeBoot);
})();
