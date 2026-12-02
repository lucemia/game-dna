/* The Tidebreak Isles: the B-17 hex-territory-war starter. A complete game built on GameDNA_HexTerritoryWar.
   Four houses (more through GAME.addFaction) share a scattered archipelago. Each turn your house gets fresh troops on its frontline; attack a neighbouring
   region (or one across a sea route) and fight it out in rounds; take every region, or hold the most when the tide-count
   runs out. The computer houses move in a fixed order after you.
   Search for the "=== n." banners: config and content, the game object (extension points), war setup, the hit site,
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
  var HX = GameDNA_HexTerritoryWar;

  // The houses in play, in turn order (the first is the player). Built-ins are in GameDNA_HexTerritoryWar.FACTIONS;
  // GAME.addFaction(def) appends one (at most 6 in play). def = {id, name, color, crest: 'sun'|'wave'|'star'|'leaf'|'tower'|'moon'
  // or drawCrest(ctx, x, y, r)}.
  var FACTIONS = HX.FACTIONS.slice(0, 4).map(function (f) { return Object.assign({}, f); });
  // Terrains added to the built-ins (GameDNA_HexTerritoryWar.TERRAINS, format in module/README.md). GAME.addTerrain(id, def).
  var TERRAINS = {};
  // Rules (module/README.md "Parameters").
  var PARAMS = { edge: 1.2, reinfMin: 3, reinfDiv: 3, aiAttacks: 4, autoAttacks: 6, turns: 30, startTroops: 3, speed: 1, autoSpeed: 2.6, land: 560, islands: 0, regions: 0, follow: 'on', labels: 'auto' };
  ['edge', 'turns', 'aiAttacks', 'islands', 'land', 'regions', 'speed', 'labels'].forEach(function (k) { if (qs.has(k)) PARAMS[k] = isNaN(+qs.get(k)) ? qs.get(k) : +qs.get(k); });

  /* =================================================================================================
     === 2. Game object: the public surface and the extension points (see README) ======================= */
  var canvas = document.getElementById('screen'), g = canvas.getContext('2d');
  var game = {
    W: 640, H: 360, addons: [], flags: { builtinShake: true, builtinFlash: true },
    scene: 'title', war: null, C: null, wars: 0, results: [], lastEnd: null,
    clock: { frame: 0, warFrame: 0, paused: false, stop: 0 },
    autoplay: { on: AUTO },
    held: {},                                   // keys held right now ({ArrowLeft: true}); scenes and windows never clear it
    factions: FACTIONS, terrains: TERRAINS, params: PARAMS, seed: SEED,
    shipped: null,                              // the content ids this file ships with (set below, before the ADDONS SLOT)
    addFaction: function (def) {
      if (!def || !def.id) return -1;
      for (var i = 0; i < FACTIONS.length; i++) if (FACTIONS[i].id === def.id) { FACTIONS[i] = def; return i; }
      if (FACTIONS.length >= 6) { console.warn('addFaction: at most 6 houses in play'); return -1; }
      FACTIONS.push(def); return FACTIONS.length - 1;
    },
    addTerrain: function (id, def) { if (id && def) TERRAINS[id] = def; return id; },
    setPlayback: function (hook) { playbackHook = hook || null; if (game.C) game.C.setPlayback(playbackHook); },
    skip: function (toMine) { return game.C ? game.C.skip(toMine) : 0; },
    focus: function (ev) { if (game.C) game.C.focus(ev); },
    pending: function () { return game.C ? game.C.pending() : []; },
    anchor: function (id) { return game.C && game.scene === 'war' ? game.C.anchor(id) : null; },
    unitRects: function () { return game.C && game.scene === 'war' ? game.C.unitRects() : []; },
    fieldRect: function () { return game.C ? game.C.fieldRect() : { x: 0, y: 0, w: game.W, h: game.H }; },
    uiRects: function () { return (game.C && game.scene === 'war' ? game.C.uiRects() : []).concat(hudRects.slice()); },
    shake: function (px, frames) { if (REDUCED) return; fxState.shake = Math.max(fxState.shake, frames | 0); fxState.shakePx = Math.max(fxState.shake > 0 ? fxState.shakePx : 0, px); fxState.shakeFrames = fxState.shake; },
    flash: function (color, frames, alpha) { if (REDUCED) return; fxState.flash = { color: color || '#ffffff', n: frames | 0 || 6, t: 0, a: alpha == null ? 0.25 : alpha }; },
    hitStop: function (f) { var n = typeof f === 'object' && f ? Math.ceil((f.ms || 0) * 60 / 1000) : f | 0; game.clock.stop = Math.max(game.clock.stop, n); },
    hitStopMs: function (ms) { game.hitStop({ ms: ms }); },
    pause: function (on) { game.clock.paused = !!on; },
    holdBoot: function () { bootHolds++; var done = false; return function () { if (done) return; done = true; bootHolds--; if (!bootHolds && bootWaiting) boot(); }; },
    state: function () {
      var c = game.C && game.scene !== 'title' ? game.C.state() : null;
      return { scene: game.scene, wars: game.wars, frame: game.clock.frame, results: game.results.map(function (r) { return r.result[0]; }).join(''), war: c, auto: game.autoplay.on };
    }
  };
  window.GAME = game;
  game.shipped = { factions: HX.FACTIONS.map(function (f) { return f.id; }), terrains: Object.keys(HX.TERRAINS) };
  function each(hook, args) {
    var out = false;
    game.addons.forEach(function (a) { if (!a || typeof a[hook] !== 'function') return; try { if (a[hook].apply(a, args) === true) out = true; } catch (e) { console.error('addon ' + (a.name || '?') + '.' + hook + ': ' + e.message); } });
    return out;
  }
  var fxState = { shake: 0, shakePx: 0, shakeFrames: 0, flash: null };
  var hudRects = [], bootHolds = 0, bootWaiting = false, booted = false, sceneT = 0, playbackHook = null;

  /* =================================================================================================
     === 3. War setup: one GameDNA_HexTerritoryWar instance per war ===================================== */
  function makeWar() {
    game.C = game.war = HX.create({
      view: { x: 0, y: 0, w: game.W, h: game.H }, seed: SEED + game.wars, params: PARAMS, factions: FACTIONS, terrains: TERRAINS, auto: game.autoplay.on,
      playback: playbackHook,
      onHit: hitSite,
      onEvent: function (ev) { each('onEvent', [ev, game]); },
      onShow: function (ev) {
        if (ev.kind === 'capture' && ev.faction === game.C.rules().player && game.flags.builtinFlash) game.flash('#fff6d8', 6, 0.12);
        if (ev.kind === 'capture' && ev.prev === game.C.rules().player && game.flags.builtinShake) game.shake(3, 10);
        if (ev.kind === 'turnStart') each('onTurn', [ev, game]);
        each('onShow', [ev, game]);
      },
      onShown: function (ev) { each('onShown', [ev, game]); },
      onAuto: function (on) { game.autoplay.on = !!on; },           // the canvas 'Stop autoplay' button
      onNewWar: function () { if (game.scene === 'over' || game.lastEnd) sceneOk(); },
      onEnd: function (result, info) { endWar(result, info); }
    });
  }
  function newWar() {
    makeWar();
    game.C.start({ seed: SEED + game.wars });
    game.clock.warFrame = 0; game.lastEnd = null;
    setScene('war');
    each('onWarStart', [game]);
  }
  function endWar(result, info) {
    game.lastEnd = { result: result, info: info, at: game.clock.frame };
    game.results.push({ war: game.wars, result: result, reason: info.reason, place: info.place, turn: info.turn });
    each('onWarEnd', [result, info, game]);
  }

  /* =================================================================================================
     === 4. Hit site: every troop lost in a battle round, on the frame the round is shown ================ */
  function hitSite(ev) {
    // ev = {kind: 'round', target ('r12', the region that lost a troop), side ('atk' | 'def'), amount (1), hpBefore, hpAfter,
    //       from, to, attacker (faction index), round, x, y (screen px of the target's troop pill)}
    each('onHit', [ev, game]);
  }

  /* =================================================================================================
     === 5. Scenes: title, war, over (the module's result card) ========================================= */
  function setScene(s) { game.scene = s; sceneT = 0; each('onScene', [s, game]); }
  function sceneOk() {
    if (game.scene === 'title' && sceneT > 10) { newWar(); }
    else if (game.scene === 'over' && sceneT > 40) { game.wars++; makeWar(); game.C.start({ seed: SEED + game.wars }); setScene('title'); each('onNewGame', [game]); }
  }
  function sceneAuto() {
    if (!game.autoplay.on) return;
    if (game.scene === 'title' && sceneT === 70) sceneOk();
    if (game.scene === 'over' && sceneT === 600) sceneOk();
  }

  /* =================================================================================================
     === 6. Main tick (60 Hz) ========================================================================== */
  var keyQ = [];
  function tick() {
    var c = game.clock; c.frame++;
    var frozen = c.paused || c.stop > 0;
    if (c.stop > 0) c.stop--;
    var keys = keyQ; keyQ = [];
    keys.forEach(function (k) {
      var isPtr = k && k.ptr;
      if (isPtr && k.ptr === 'wheel') { if (game.scene === 'war' && game.C) game.C.wheel(k.dy, k.x, k.y); return; }
      if (!isPtr || k.ptr === 'down') { var asKey = isPtr ? { tap: true, x: k.x, y: k.y } : k; if (each('onKey', [asKey, game])) return; }
      if (k === 'auto') { game.autoplay.on = !game.autoplay.on; if (game.C) game.C.setAuto(game.autoplay.on); return; }
      var camKey = k === 'zoomin' || k === 'zoomout' || k === 'home' || k === 'skip' || isPtr;
      if (game.autoplay.on && !camKey) { game.autoplay.on = false; if (game.C) game.C.setAuto(false); }
      if (game.scene === 'war') { if (isPtr) game.C.pointer(k.ptr, k.x, k.y, k.id); else game.C.key(k); return; }
      if (game.scene === 'over') { if (isPtr) { if (k.ptr === 'up') sceneOk(); return; } if (k === 'ok') sceneOk(); else if (game.C) game.C.key(k); return; }
      if (isPtr) { if (k.ptr === 'up') sceneOk(); return; }
      if (k === 'ok') sceneOk();
    });
    if (!frozen) sceneT++;
    if (!frozen) sceneAuto();
    if (game.C) {
      if (game.C.auto() !== game.autoplay.on) game.C.setAuto(game.autoplay.on);
      if (game.scene === 'war' || game.scene === 'over') { game.C.update(frozen ? 0 : STEP); if (!frozen) c.warFrame++; }
      else if (!frozen) titleCam();
    }
    if (game.scene === 'war' && game.lastEnd && c.frame - game.lastEnd.at > 30) setScene('over');
    if (fxState.shake > 0 && !frozen) fxState.shake--;
    if (fxState.flash && !frozen) { fxState.flash.t++; if (fxState.flash.t >= fxState.flash.n) fxState.flash = null; }
    each('update', [game, { dt: frozen ? 0 : STEP, frozen: frozen, paused: c.paused, hitStop: c.stop }]);
  }
  // the title shows the next war's map drifting slowly (camera only; the war has not started)
  function titleCam() { var I = game.C._internal, C = I.cam, B = I.bbox, t = sceneT / 60, n = game.W < 620; C.z = C.tz = C.fit * (n ? 2.4 : 1.25); C.x = C.tx = B.x0 + (B.x1 - B.x0) * (0.5 + (n ? 0.3 : 0.1) * Math.sin(t * 0.15)); C.y = C.ty = B.y0 + (B.y1 - B.y0) * (0.5 + 0.08 * Math.cos(t * 0.11)); }

  /* =================================================================================================
     === 7. Drawing (logical px = CSS px of the canvas; devicePixelRatio-aware backing store) ============ */
  var dpr = 1;
  function txt(s, x, y, o) { return HX.text(g, s, x, y, o); }
  function render() {
    var W = game.W, H = game.H, t = game.clock.frame / 60;
    g.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    g.imageSmoothingEnabled = true; hudRects = [];
    g.fillStyle = '#10141c'; g.fillRect(0, 0, W, H);
    if (!game.C) return;
    g.save();
    if (fxState.shake > 0) { var k = fxState.shake / Math.max(1, fxState.shakeFrames), px = fxState.shakePx * k; g.translate(Math.round(Math.sin(game.clock.frame * 2.1) * px), Math.round(Math.cos(game.clock.frame * 2.9) * px * 0.6)); }
    game.C.drawScene(g);
    if (game.scene !== 'title') each('draw', [g, 'fx', game]);
    g.restore();
    if (fxState.flash) { g.fillStyle = fxState.flash.color; g.globalAlpha = fxState.flash.a * (1 - fxState.flash.t / fxState.flash.n); g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    if (game.scene === 'title') drawTitle(t);
    else {
      game.C.drawUI(g);
      if (game.scene === 'over' && sceneT > 40) { var fr = game.C.fieldRect(), ur = game.C.uiRects().filter(function (r) { return r.name === 'result'; })[0]; blink('Z or tap: a new war', fr.x + fr.w / 2, ur ? ur.y + ur.h - 17 : fr.y + fr.h - 30, t); }
    }
    each('draw', [g, 'overlay', game]);
    each('drawUI', [g, game]);
  }
  function blink(s, x, y, t) { var a = 0.8 + 0.2 * Math.sin(t * 5); txt(s, x, y, { size: 14, weight: 900, align: 'center', color: '#ffd36a', ow: 4, alpha: a }); }
  function drawTitle(t) {
    var W = game.W, H = game.H, narrow = W < 620;
    var vg = g.createLinearGradient(0, 0, 0, H); vg.addColorStop(0, 'rgba(8,12,20,0.72)'); vg.addColorStop(0.5, 'rgba(8,12,20,0.6)'); vg.addColorStop(1, 'rgba(8,12,20,0.8)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    var pw = Math.min(narrow ? W - 24 : 560, W - 24), ph = narrow ? 262 : 270, px = (W - pw) / 2, py = Math.max(12, H * 0.5 - ph / 2 - 20);
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 18; g.beginPath(); if (g.roundRect) g.roundRect(px, py, pw, ph, 14); else g.rect(px, py, pw, ph);
    var gr = g.createLinearGradient(0, py, 0, py + ph); gr.addColorStop(0, '#222834'); gr.addColorStop(1, '#10131b'); g.fillStyle = gr; g.fill(); g.shadowColor = 'transparent';
    g.lineWidth = 1.6; g.strokeStyle = 'rgba(214,180,112,0.9)'; g.stroke(); g.restore();
    hudRects.push({ name: 'titlePanel', x: px, y: py, w: pw, h: ph });
    txt('THE TIDEBREAK ISLES', W / 2, py + 40, { size: narrow ? 24 : 34, weight: 700, align: 'center', color: '#ffe6b0', ow: 6, font: 'Georgia, "Palatino Linotype", serif' });
    txt('A war of ' + (['three', 'four', 'five', 'six'][FACTIONS.length - 3] || FACTIONS.length) + ' houses on a broken archipelago', W / 2, py + (narrow ? 70 : 76), { size: narrow ? 12.5 : 14, weight: 700, align: 'center', color: '#efe4cc', maxW: pw - 20 });
    FACTIONS.forEach(function (fd, i) { var n = FACTIONS.length, x = W / 2 + (i - (n - 1) / 2) * (narrow ? Math.min(78, (pw - 16) / n) : 96), y = py + (narrow ? 112 : 120); HX.crest(g, fd, x, y, narrow ? 15 : 18); var col = i === 0 ? '#ffe08a' : '#ddd3bd';
      if (narrow) { var parts = fd.name.split(' '); var mw = Math.min(78, (pw - 16) / n) - 4; txt(parts[0], x, y + 27, { size: 11, weight: 800, align: 'center', color: col, maxW: mw }); if (parts[1]) txt(parts.slice(1).join(' '), x, y + 41, { size: 11, weight: 800, align: 'center', color: col, maxW: mw }); }
      else txt(fd.name, x, y + 28, { size: 11, weight: 800, align: 'center', color: col, maxW: 92 }); });
    HX.textBox(g, 'Tap one of your regions, then a red neighbour to attack. Hold every region, or the most when turn ' + PARAMS.turns + ' ends.', W / 2, py + ph - (narrow ? 66 : 92), { size: narrow ? 11.5 : 12, weight: 700, align: 'center', color: '#d8ceb8', maxW: pw - 28, maxLines: 2 });
    if (!narrow) txt('Keys: arrows + Z pick, E end turn, Space skip, + / - zoom, P autoplay', W / 2, py + ph - 18, { size: 11, weight: 700, align: 'center', color: '#a9a08c', maxW: pw - 28 });
    var a = 0.8 + 0.2 * Math.sin(t * 4.5);
    txt(narrow ? 'TAP TO BEGIN' : 'PRESS Z OR TAP TO BEGIN', W / 2, py + ph - (narrow ? 30 : 50), { size: narrow ? 15 : 16, weight: 900, align: 'center', color: '#ffd36a', ow: 4, alpha: a });
  }
  function fit() {
    var stage = document.getElementById('stage'), bar = document.getElementById('bar');
    var availW = Math.max(300, Math.min((stage.clientWidth || window.innerWidth || 640), 1600));
    var availH = Math.max(300, (window.innerHeight || 720) - (bar ? bar.offsetHeight : 0) - (availW < 620 ? 8 : 16));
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
     === 8. Input: a key queue (a 0 ms tap still counts), pointers (pan, pinch, tap), wheel, held keys === */
  var KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', z: 'ok', Z: 'ok', Enter: 'ok', x: 'back', X: 'back', Escape: 'back', Backspace: 'back',
    ' ': 'skip', e: 'end', E: 'end', p: 'auto', P: 'auto', '+': 'zoomin', '=': 'zoomin', '-': 'zoomout', _: 'zoomout', 0: 'home' };
  addEventListener('keydown', function (e) { game.held[e.key] = true; var k = KEYS[e.key]; if (!k) return; e.preventDefault(); if (!e.repeat) keyQ.push(k); });
  addEventListener('keyup', function (e) { game.held[e.key] = false; });
  addEventListener('blur', function () { for (var k in game.held) game.held[k] = false; });
  function local(e) { var r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * game.W / r.width, y: (e.clientY - r.top) * game.H / r.height }; }
  ['down', 'move', 'up', 'cancel'].forEach(function (t) {
    canvas.addEventListener('pointer' + t, function (e) { if (t === 'down') { e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch (x) { } } var p = local(e); keyQ.push({ ptr: t, x: p.x, y: p.y, id: e.pointerId }); });
  });
  canvas.addEventListener('wheel', function (e) { e.preventDefault(); var p = local(e); keyQ.push({ ptr: 'wheel', dy: e.deltaY * (e.deltaMode === 1 ? 30 : 1), x: p.x, y: p.y }); }, { passive: false });
  Array.prototype.forEach.call(document.querySelectorAll('[data-key]'), function (b) { b.addEventListener('pointerdown', function (e) { e.preventDefault(); keyQ.push(b.getAttribute('data-key')); }); });

  /* =================================================================================================
     === 9. Boot ======================================================================================== */
  function boot() {
    if (booted) return;
    if (bootHolds > 0) { bootWaiting = true; return; }
    booted = true;
    fit(); makeWar(); game.C.start({ seed: SEED }); setScene('title');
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
  // text state for checks and critics: every region's troop pill (regions do not face anywhere: noFace) and the war state
  window.__state = function () { return { t: Math.round(game.clock.frame * STEP), scene: game.scene, actors: game.C ? game.C.actors() : [], war: game.C ? game.C.state() : null, note: 'Regions are map areas with a troop pill; nothing has a facing.' }; };
  game.boot = boot;
  game.step = function (n) { for (var i = 0; i < (n || 1); i++) tick(); };
  game.render = render;
  game.press = function (k) { keyQ.push(k); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);
})();
