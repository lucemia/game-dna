// ============================================================================================================
// The game: "Tinwick's Toy Tower" (P-04 power-tower starter). A wind-up tin robot climbs a toy cabinet at midnight:
// drag him into a cubby; a bigger number wins and adds the foe's number, equal or smaller is a funny bonk.
// Levels are data (levels/levels.json of the element, inlined as window.GameDNA_TowerLevels). English UI.
// ============================================================================================================
(function () {
  'use strict';
  // === 1. Config and content ===================================================================================
  var Q = new URLSearchParams(location.search);
  var FREEZE = Q.get('freeze') === '1', T_MS = Q.get('t') != null ? Math.max(0, +Q.get('t') || 0) : null;
  var AUTO = Q.get('auto') === '1' || (T_MS != null && Q.get('auto') !== '0');
  var AUTOMODE = Q.get('automode') || 'bait';
  var SEED = Q.get('seed') != null ? (+Q.get('seed') | 0) : 7;
  var REDUCED = Q.get('reduced') === '1', UNLOCK = Q.get('unlock') === '1';
  var START_LEVEL = Q.get('level');
  var PARAMS = {};
  ['hintMs', 'botWaitMs', 'botDragMs', 'fightMs', 'hopMs'].forEach(function (k) { var v = Q.get(k); if (v != null && v !== '') PARAMS[k] = +v; });
  if (Q.get('hints') === 'off') PARAMS.hints = 'off';
  var STEP = 1000 / 60, FW = 360, FH = 640;
  var TITLE_HOLD_AUTO = 1000, FAIL_HOLD_AUTO = 1500, WIN_HOLD_AUTO = 1900, END_HOLD_AUTO = 9000;
  // autoplay pacing (?auto=1 and ?t= stills only; a manual player's fights and hints keep the module defaults 1040 / 540 ms)
  var AUTO_PARAMS = { botWaitMs: 240, fightMs: 700 };
  var FONT = '"Trebuchet MS", "Avenir Next", "Segoe UI", system-ui, sans-serif';
  var PT = window.GameDNA_PowerTower;
  var LEVELS = (window.GameDNA_TowerLevels || []).slice();
  var FAIL_LINES = ['Bonk! Bigger number wins.', 'Ouch! That one was too strong.', 'Clonk! Count before you jump.'], EQUAL_LINE = 'Whoops! Equal is not enough: he needs MORE.';
  var PAL = { ink: '#2b1a12', cream: '#fff4dc', paper: '#fbead0', edge: '#3a2418', gold: '#d9a441', mint: '#5bbf9f', coral: '#e2624f', plum: '#2a1f4a', night: '#1b1533' };

  // === 2. Game object (window.GAME): the public surface and the extension points ===============================
  var game = {
    addons: [], flags: { builtinHint: true, builtinSound: true, builtinShake: true, builtinCards: true },
    scene: 'boot', levels: LEVELS, index: 0, reached: 0, V: null, results: [], runs: 0, layout: null,
    clock: { frame: 0, runFrame: 0, paused: false }, autoplay: { on: AUTO, mode: AUTOMODE },
    holdInput: false,   // true while hitStop holds the tower: queued keys and pointer events wait for the next live tick (an ad shell's gate sets it)
    picks: {}, foes: {}, card: null,
    shipped: { levels: LEVELS.map(function (l) { return String(l.id); }), picks: Object.keys(PT.PICKS), foes: Object.keys(PT.FOES) },
    addLevel: function (lv, at) { if (!lv || lv.id == null) return false; if (at == null) LEVELS.push(lv); else LEVELS.splice(at, 0, lv); return true; },
    addPick: function (id, def) { if (!id || !def) return false; game.picks[id] = def; return true; },
    addFoe: function (id, def) { if (!id || !def) return false; game.foes[id] = def; return true; },
    check: function (lv) { return PT.check(lv || (game.V && game.V.level()), { picks: game.picks, foes: game.foes }); },
    solve: function (lv) { return PT.solve(lv || (game.V && game.V.level()), { picks: game.picks, foes: game.foes }); },
    fieldRect: function () { var L = game.layout; return L ? { x: L.fx, y: L.fy, w: FW, h: FH } : { x: 0, y: 0, w: FW, h: FH }; },
    anchor: function (id) { if (!game.V || game.scene !== 'play') return null; var a = game.V.anchor(id); if (!a) return null; var f = game.fieldRect(); var o = {}; for (var k in a) o[k] = a[k]; o.x = a.x + f.x; o.y = a.y + f.y; o.top = a.top + f.y; o.left = a.left + f.x; o.footY = a.footY + f.y; return o; },
    unitRects: function () { if (!game.V || game.scene !== 'play') return []; var f = game.fieldRect(); return game.V.actors().map(function (a) { var an = game.V.anchor(a.id); return { id: a.id, x: an.left + f.x, y: an.top + f.y, w: an.w, h: an.h }; }); },
    uiRects: function () { return uiRects.slice(); },
    shake: function (px) { if (!REDUCED) shakeAmp = Math.max(shakeAmp, px || 4); },
    flash: function (color, frames, alpha) { if (!REDUCED) flashFx = { c: color || '#fff', n: frames || 6, t: frames || 6, a: alpha == null ? 0.25 : alpha }; },
    hitStopMs: function (ms) { hitStop = Math.max(hitStop, Math.round((ms || 0) / STEP)); },
    hitStop: function (frames) { hitStop = Math.max(hitStop, frames | 0); },
    pause: function (on) { game.clock.paused = !!on; },
    holdBoot: function () { holds++; var done = false; return function () { if (!done) { done = true; holds--; maybeBoot(); } }; },
    state: function () { return stateOf(); },
    step: function (n) { for (var i = 0; i < (n || 1); i++) tick(); },
    render: function () { render(); },
    press: function (k) { keyQueue.push(k); },
    tapField: function (x, y) { ptrQueue.push({ type: 'down', x: x + game.fieldRect().x, y: y + game.fieldRect().y }); ptrQueue.push({ type: 'up', x: x + game.fieldRect().x, y: y + game.fieldRect().y }); },
    hintTarget: function () {   // the core action now, canvas logical px: drag the hero (from) into the room that still wins (to)
      if (!game.V || game.scene !== 'play' || game.card) return null; var st = game.V.state(); if (st.phase !== 'play' || st.busy) return null;
      var mv = game.V.nextMove(); if (mv == null) return null; var h = game.anchor('hero'), r = game.V.roomRect(mv), f = game.fieldRect();
      return { room: mv, from: { x: h.x, y: h.y }, to: { x: f.x + r.x + r.w * 0.4, y: f.y + r.floorY - 30 } };
    },
    goLevel: function (i) { if (i >= 0 && i < LEVELS.length && (i <= game.reached || UNLOCK)) { startLevel(i); return true; } return false; }
  };
  window.GAME = game;
  var holds = 0, booted = false, keyQueue = [], ptrQueue = [], shakeAmp = 0, shakeT = 0, flashFx = null, hitStop = 0, sceneT = 0, attract = null;
  var audio = null, muted = false, uiRects = [], failLine = 0, cardHit = null, retryBtn = null, stripBtns = [], firstGesture = false;
  function call(name, args) { var r; for (var i = 0; i < game.addons.length; i++) { var a = game.addons[i]; if (a && typeof a[name] === 'function') { try { var v = a[name].apply(a, args); if (v === true) r = true; } catch (e) { console.warn('[addon ' + (a.name || i) + '] ' + name, e); } } } return r; }
  function fireScene(s) { game.scene = s; sceneT = 0; call('onScene', [s, game]); }

  // === 3. Level instance and the hit site =======================================================================
  var IMAGES = null;
  function opts(extra) {
    var prm = {}; if (AUTO) for (var a in AUTO_PARAMS) prm[a] = AUTO_PARAMS[a]; for (var q in PARAMS) prm[q] = PARAMS[q]; if (game.flags.builtinHint === false) prm.hints = 'off';
    var o = { art: IMAGES, picks: game.picks, foes: game.foes, params: prm, seed: SEED, backdrop: false, floor: false, autoRetry: false };
    for (var k in extra) o[k] = extra[k]; return o;
  }
  function startLevel(i) {
    game.index = i; game.reached = Math.max(game.reached, i); game.card = null; game.runs++;
    keyQueue.length = 0; ptrQueue.length = 0;   // taps buffered on a card or a held frame do not fire into the new tower
    var auto = game.autoplay.on ? (i === 0 && !game.baitDone ? game.autoplay.mode : 'solve') : false;
    if (!game.V) game.V = PT.create(opts({ onEvent: onEvent, auto: auto }));
    else game.V.setAuto(auto);
    game.V.load(LEVELS[i]); game.V.setAuto(auto);
    game.clock.runFrame = 0; fireScene('play'); call('onRunStart', [game]);
  }
  function onEvent(ev) {
    var k = ev.kind;
    if (k === 'grab') sfx('grab');
    else if (k === 'enter') sfx('whoosh');
    else if (k === 'locked') { sfx('clunk'); }
    else if (k === 'hit') { if (ev.by === 'hero') { sfx('punch'); if (game.flags.builtinShake) game.shake(3); hitSite({ kind: 'hit', target: 'room-' + ev.room, by: 'hero', amount: 0, room: ev.room }); } else { sfx(ev.blocked ? 'block' : 'bonk'); if (game.flags.builtinShake) game.shake(ev.blocked ? 4 : 7); hitSite({ kind: ev.blocked ? 'block' : 'bonk', target: 'hero', by: 'foe', amount: 0, room: ev.room }); } }
    else if (k === 'beat') { sfx('gain'); hitSite({ kind: 'beat', target: 'hero', from: 'room-' + ev.room, amount: ev.gain, hero: ev.hero, boss: ev.boss, room: ev.room }); }
    else if (k === 'pick') { sfx(ev.trap ? 'trap' : 'pick'); hitSite({ kind: 'pick', target: 'hero', from: 'room-' + ev.room, amount: ev.hero - ev.before, hero: ev.hero, pick: ev.pick, trap: ev.trap, room: ev.room }); }
    else if (k === 'unlock') sfx('unlock');
    else if (k === 'win') { sfx('win'); endLevel('win', ev); }
    else if (k === 'fail') { sfx('lose'); endLevel('fail', ev); }
    else if (k === 'auto' && !ev.mode) { game.autoplay.on = false; }
    call('onEvent', [ev, game]);
  }
  // Hit site: every resolved fight beat, foe bonk, block and pick-up on its frame (read-only)
  function hitSite(ev) { call('onHit', [ev, game]); }
  function endLevel(result, ev) {
    game.results.push(result === 'win' ? 'w' : 'l');
    if (result === 'win') { game.reached = Math.max(game.reached, Math.min(LEVELS.length - 1, game.index + 1)); if (game.index === 0) game.baitDone = true; }
    if (result === 'fail' && game.index === 0) game.baitDone = true;
    var lv = LEVELS[game.index], last = game.index >= LEVELS.length - 1;
    game.card = { kind: result, t: 0, last: last, hero: ev.hero, n: ev.n, foe: ev.foe, line: result === 'fail' ? (ev.n === ev.hero ? EQUAL_LINE : FAIL_LINES[(failLine++) % FAIL_LINES.length]) : null, name: lv.name };
    call('onRunEnd', [result, { level: String(lv.id), index: game.index, hero: ev.hero, moves: ev.moves }, game]);
  }
  function cardAction() {
    var c = game.card; if (!c || c.t < 350 || Q.get('nocard') === '1') return;
    if (c.kind === 'fail') { game.card = null; game.V.retry('player'); game.V.setAuto(game.autoplay.on ? 'solve' : false); call('onRunStart', [game]); return; }
    if (c.last) { game.card = null; fireScene('end'); return; }
    startLevel(game.index + 1);
  }

  // === 4. Scenes ===============================================================================================
  function newAttract() { attract = PT.create(opts({ scenery: true, auto: 'solve', hand: false, params: { botWaitMs: 900, hintMs: 99999 } })); attract.load(LEVELS[0]); }
  function sceneKey(k) {
    if (game.scene === 'title') { if (k === 'ok') startLevel(START_LEVEL != null ? levelIndex(START_LEVEL) : 0); return; }
    if (game.scene === 'end') { if (k === 'ok') { game.baitDone = true; startLevel(0); } else if (k === 'back') { fireScene('title'); newAttract(); } return; }
    if (game.scene !== 'play') return;
    if (game.clock.paused) { if (k === 'ok' || k === 'back') game.pause(false); else if (k === 'title') { game.pause(false); fireScene('title'); newAttract(); } return; }
    if (game.card) { if (k === 'ok' || (k === 'retry' && game.card.kind === 'fail')) cardAction(); else if (k === 'retry') { game.card = null; game.V.retry('player'); } return; }
    if (k === 'back') { game.pause(true); return; }
    if (k === 'retry') { game.V.retry('player'); game.V.setAuto(game.autoplay.on ? 'solve' : false); return; }
    if (k === 'left' || k === 'right' || k === 'up' || k === 'down' || k === 'ok') game.V.press(k);
  }
  function levelIndex(id) { for (var i = 0; i < LEVELS.length; i++) if (String(LEVELS[i].id) === String(id)) return i; var n = +id; return n >= 1 && n <= LEVELS.length ? n - 1 : 0; }
  function sceneAuto() {
    if (!game.autoplay.on) return;
    if (game.scene === 'title' && sceneT >= TITLE_HOLD_AUTO) startLevel(START_LEVEL != null ? levelIndex(START_LEVEL) : 0);
    else if (game.scene === 'play' && game.card && !game.clock.paused) { if (game.card.t >= (game.card.kind === 'fail' ? FAIL_HOLD_AUTO : WIN_HOLD_AUTO)) { if (game.card.kind === 'fail') { game.card = null; game.V.retry('auto'); game.V.setAuto('solve'); call('onRunStart', [game]); } else cardAction(); } }
    else if (game.scene === 'end' && sceneT >= END_HOLD_AUTO) { fireScene('title'); newAttract(); }
  }
  function inRect(p, r) { return r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }
  function pointerScene(p) {
    if (game.scene === 'title') { if (p.type === 'up') startLevel(START_LEVEL != null ? levelIndex(START_LEVEL) : 0); return; }
    if (game.scene === 'end') { if (p.type === 'up') { game.baitDone = true; startLevel(0); } return; }
    if (game.scene !== 'play') return;
    if (game.clock.paused) { if (p.type === 'up') game.pause(false); return; }
    if (p.type === 'down') { for (var i = 0; i < stripBtns.length; i++) if (inRect(p, stripBtns[i]) && stripBtns[i].open) { game.goLevel(stripBtns[i].i); return; } }
    if (game.card) { if (p.type === 'up') cardAction(); return; }   // the whole card (and the dimmed field) is the button
    if (p.type === 'down' && inRect(p, retryBtn)) { game.V.retry('player'); game.V.setAuto(false); return; }
    var f = game.fieldRect();
    game.V.pointer(p.type, p.x - f.x, p.y - f.y);
  }

  // === 5. Main tick (60 Hz) ====================================================================================
  function tick() {
    game.clock.frame++; sceneT += STEP;
    var held = hitStop > 0 && game.holdInput;   // held by an addon (an ad shell's pre-roll, hidden ad, end card): input waits
    while (!held && keyQueue.length) {
      var k = keyQueue.shift();
      if (call('onKey', [k, game]) === true) continue;
      if (k === 'auto') { game.autoplay.on = !game.autoplay.on; if (game.V && game.scene === 'play') game.V.setAuto(game.autoplay.on ? 'solve' : false); continue; }
      if (k === 'mute') { muted = !muted; continue; }
      sceneKey(k);
    }
    while (!held && ptrQueue.length) { var p = ptrQueue.shift(); if (call('onPointer', [p, game]) === true) continue; pointerScene(p); }
    var dt = game.clock.paused ? 0 : STEP;
    if (hitStop > 0) { hitStop--; dt = 0; }
    if (attract && game.scene === 'title') { attract.update(STEP); var as = attract.state(); if (as.phase !== 'play' && as.retryIn === 0) { attractT = (attractT || 0) + STEP; if (attractT > 1600) { attractT = 0; attract.retry('auto'); } } }
    if (game.scene === 'play' && game.V) { game.V.update(dt); if (dt > 0) game.clock.runFrame++; if (game.card && dt > 0) game.card.t += STEP; }
    if (shakeAmp > 0) { shakeT++; shakeAmp = Math.max(0, shakeAmp - 0.4); }
    if (flashFx) { flashFx.t--; if (flashFx.t <= 0) flashFx = null; }
    sceneAuto();
    call('update', [game, { dt: dt, frozen: FREEZE, paused: game.clock.paused, scene: game.scene }]);
  }
  var attractT = 0;

  // === 6. Drawing ==============================================================================================
  var cv = document.getElementById('game'), g = cv.getContext('2d');
  function fit() {
    cv.style.width = '0px'; cv.style.height = '0px';
    var host = cv.parentElement, cw = Math.max(200, host.clientWidth), ch = Math.max(300, host.clientHeight), dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    var k = Math.min(cw / FW, ch / FH), LW = cw / k, LH = ch / k;
    game.layout = { cw: cw, ch: ch, dpr: dpr, k: k, W: LW, H: LH, fx: Math.round((LW - FW) / 2), fy: Math.round((LH - FH) / 2), wide: LW >= FW + 2 * 220, tall: LH >= FH + 100 };
    if (FREEZE && booted) render();
  }
  function rr(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function txt(s, x, y, size, color, weight, align, base) { g.font = (weight || '800') + ' ' + size + 'px ' + FONT; g.fillStyle = color; g.textAlign = align || 'left'; g.textBaseline = base || 'alphabetic'; g.fillText(s, x, y); }
  function otxt(s, x, y, size, color, align, lw) { g.font = '900 ' + size + 'px ' + FONT; g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = lw || 5; g.strokeStyle = PAL.edge; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y); }
  function wrap(s, x, y, w, size, color, weight, lh, align) { g.font = (weight || '700') + ' ' + size + 'px ' + FONT; var words = String(s).split(' '), line = '', yy = y; for (var i = 0; i < words.length; i++) { var t = line ? line + ' ' + words[i] : words[i]; if (g.measureText(t).width > w && line) { txt(line, x, yy, size, color, weight, align); line = words[i]; yy += lh; } else line = t; } if (line) txt(line, x, yy, size, color, weight, align); return yy; }
  function panel(x, y, w, h, r, fill) {
    g.save(); g.shadowColor = 'rgba(10,5,20,0.45)'; g.shadowBlur = 16; g.shadowOffsetY = 5; g.fillStyle = PAL.edge; rr(x - 3, y - 3, w + 6, h + 6, r + 3); g.fill(); g.restore();
    var gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, fill || '#fff7e6'); gr.addColorStop(1, '#f3dfbc'); g.fillStyle = gr; rr(x, y, w, h, r); g.fill();
    g.strokeStyle = 'rgba(217,164,65,0.9)'; g.lineWidth = 2; rr(x + 4, y + 4, w - 8, h - 8, Math.max(2, r - 4)); g.stroke();
  }
  function button(x, y, w, h, label, col) {
    g.save(); g.fillStyle = PAL.edge; rr(x - 2, y - 2, w + 4, h + 6, h / 2 + 2); g.fill();
    var gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, col === 'coral' ? '#f08a6e' : '#79d6b4'); gr.addColorStop(1, col === 'coral' ? '#d4513c' : '#3fa98b');
    g.fillStyle = gr; rr(x, y, w, h, h / 2); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; rr(x + 8, y + 3, w - 16, h * 0.32, h * 0.16); g.fill();
    otxt(label, x + w / 2, y + h / 2 + 1, Math.min(20, h * 0.48), '#fffaf0', 'center', 4); g.restore();
    return { x: x, y: y, w: w, h: h };
  }
  function art(key) { return IMAGES && IMAGES.images[key]; }
  function backdrop() {
    var L = game.layout, im = art('backdrop'), f = game.fieldRect();
    if (im && im.naturalWidth) { var s = Math.max(L.W / im.naturalWidth, L.H / im.naturalHeight); var dy = Math.min(0, Math.max(L.H - im.naturalHeight * s, f.y + 556 - im.naturalHeight * s * 0.72)); g.drawImage(im, (L.W - im.naturalWidth * s) / 2, dy, im.naturalWidth * s, im.naturalHeight * s); }
    else { g.fillStyle = PAL.night; g.fillRect(0, 0, L.W, L.H); }
    // the floor in front of the cabinet, across the whole window
    var fy = f.y + 552, fg = g.createLinearGradient(0, fy, 0, L.H); fg.addColorStop(0, '#5a3828'); fg.addColorStop(1, '#22151a');
    g.fillStyle = fg; g.fillRect(0, fy, L.W, L.H - fy);
    var wd = art('wood'); if (wd) { g.save(); g.globalAlpha = 0.28; var pat = g.createPattern(wd, 'repeat'); if (pat && pat.setTransform && typeof DOMMatrix !== 'undefined') pat.setTransform(new DOMMatrix().rotate(90).scale(0.35)); g.fillStyle = pat; g.fillRect(0, fy, L.W, L.H - fy); g.restore(); }
    g.fillStyle = 'rgba(255,214,150,0.16)'; g.fillRect(0, fy, L.W, 2); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, fy + 2, L.W, 6);
    var vg = g.createRadialGradient(L.W / 2, L.H * 0.45, Math.min(L.W, L.H) * 0.35, L.W / 2, L.H * 0.45, Math.max(L.W, L.H) * 0.8); vg.addColorStop(0, 'rgba(10,6,24,0)'); vg.addColorStop(1, 'rgba(10,6,24,0.55)'); g.fillStyle = vg; g.fillRect(0, 0, L.W, L.H);
  }
  function hud() {
    var f = game.fieldRect(), lv = LEVELS[game.index], st = game.V.state(), x = f.x + 8, y = f.y + 6, w = 272, h = 46;
    panel(x, y, w, h, 14);
    // tower number medal
    g.fillStyle = PAL.edge; g.beginPath(); g.arc(x + 25, y + h / 2, 17, 0, 6.283); g.fill(); g.fillStyle = PAL.gold; g.beginPath(); g.arc(x + 25, y + h / 2, 14.5, 0, 6.283); g.fill();
    otxt(String(game.index + 1), x + 25, y + h / 2 + 1, 17, '#fffaf0', 'center', 3.5);
    txt(lv.name, x + 50, y + 21, 16, PAL.ink, '900');
    // the level strip (reached towers are tappable)
    stripBtns = [];
    var n = LEVELS.length, sx = x + 50, sw = Math.min(14, (w - 64) / n);
    for (var i = 0; i < n; i++) {
      var cx = sx + i * sw + 5, cy = y + 34, done = i < game.reached || (i === game.reached && st.phase === 'won'), cur = i === game.index, open = i <= game.reached || UNLOCK;
      g.fillStyle = PAL.edge; g.beginPath(); g.arc(cx, cy, cur ? 6 : 5, 0, 6.283); g.fill();
      g.fillStyle = cur ? PAL.coral : done ? PAL.gold : open ? '#e9d6b2' : '#9c8d7c'; g.beginPath(); g.arc(cx, cy, cur ? 4.5 : 3.5, 0, 6.283); g.fill();
      stripBtns.push({ x: cx - sw / 2 + f.x * 0, y: cy - 9, w: sw, h: 18, i: i, open: open && !cur });
    }
    uiRects.push({ name: 'level', x: x, y: y, w: w, h: h });
    // retry button
    var bx = f.x + FW - 52, by = f.y + 8, bs = 42;
    g.fillStyle = PAL.edge; g.beginPath(); g.arc(bx + bs / 2, by + bs / 2, bs / 2 + 2, 0, 6.283); g.fill();
    var gr = g.createLinearGradient(0, by, 0, by + bs); gr.addColorStop(0, '#fff7e6'); gr.addColorStop(1, '#ead2a6'); g.fillStyle = gr; g.beginPath(); g.arc(bx + bs / 2, by + bs / 2, bs / 2, 0, 6.283); g.fill();
    g.strokeStyle = PAL.coral; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.arc(bx + bs / 2, by + bs / 2, 10, -2.6, 2.2); g.stroke();
    g.fillStyle = PAL.coral; g.beginPath(); var ax = bx + bs / 2 + Math.cos(-2.6) * 10, ay = by + bs / 2 + Math.sin(-2.6) * 10; g.moveTo(ax - 7, ay - 1); g.lineTo(ax + 3, ay - 7); g.lineTo(ax + 2, ay + 5); g.closePath(); g.fill();
    retryBtn = { x: bx - 4, y: by - 4, w: bs + 8, h: bs + 8 }; uiRects.push({ name: 'retry', x: bx, y: by, w: bs, h: bs });
  }
  function hintBar() {
    // one line under the field (phones): a padlock refusal, the hint hand's words, or what this tower's pick-ups do
    var f = game.fieldRect(), st = game.V.state(), L = game.layout; if (!game.flags.builtinHint || game.card || st.phase !== 'play' || !L.tall) return;
    var s = null;
    if (st.lockedMs < 1800) s = 'Locked! Clear the floor below first.';
    else if (st.hint) s = st.hint.kind === 'idle' ? 'Drag him to a smaller number!' : 'Drag Tinwick into a room!';
    else if (st.tips && st.tips.length) s = st.tips[Math.floor(game.clock.frame / 240) % st.tips.length];
    else if (st.inputs === 0 && !st.auto && st.order.length === 0) s = 'Drag Tinwick into a room!';
    if (!s) return;
    var y = f.y + FH + 10, x = f.x + FW / 2;
    g.font = '800 15px ' + FONT; var w = Math.min(FW - 8, g.measureText(s).width + 30); panel(x - w / 2, y + 6, w, 30, 15); txt(s, x, y + 27, 15, PAL.ink, '800', 'center'); uiRects.push({ name: 'hint', x: x - w / 2, y: y + 6, w: w, h: 30 });
  }
  function drawCard() {
    var c = game.card; if (!c || !game.flags.builtinCards) { cardHit = null; return; }
    var f = game.fieldRect(), a = Math.min(1, c.t / 260), pop = c.t < 380 ? 0.85 + 0.15 * (1 - Math.pow(1 - Math.min(1, c.t / 380), 3)) : 1;
    var hero = game.anchor('hero'), w = 288, h = 184, x = f.x + (FW - w) / 2, top = hero ? hero.top - 40 : f.y + FH, foot = hero ? hero.footY : f.y + FH;
    var y = top - f.y >= 64 + h + 8 ? Math.max(f.y + 64, top - h - 8) : (foot + 10 + h <= f.y + FH - 4 ? foot + 10 : f.y + 64);
    g.save(); g.globalAlpha = a * 0.35; g.fillStyle = PAL.night; g.fillRect(0, 0, game.layout.W, game.layout.H); g.restore();
    g.save(); g.globalAlpha = a; g.translate(x + w / 2, y + h / 2); g.scale(pop, pop); g.translate(-(x + w / 2), -(y + h / 2));
    panel(x, y, w, h, 20);
    if (c.kind === 'win') {
      otxt(c.last ? 'Top of the tower!' : 'Tower cleared!', x + w / 2, y + 36, 25, '#ffd76a', 'center', 6);
      var im = art('medal'); if (im) { var mh = 52, mw = mh * im.naturalWidth / im.naturalHeight; g.drawImage(im, x + 26, y + 54, mw, mh); }
      wrap('Tinwick beat the Baron with ' + c.hero + '!', x + 74, y + 76, w - 92, 15, PAL.ink, '800', 19);
      cardHit = button(x + 54, y + h - 56, w - 108, 42, c.last ? 'See the end' : 'Next tower', 'mint');
    } else {
      otxt('Oops!', x + w / 2, y + 36, 28, '#ffb4a0', 'center', 6);
      wrap(c.line, x + 24, y + 72, w - 48, 15, PAL.ink, '800', 19, 'left');
      txt(c.foe ? (nameOf(c.foe) + ' ' + c.n + '  vs  Tinwick ' + c.hero) : '', x + 24, y + 112, 14, '#7a4a2c', '800');
      cardHit = button(x + 54, y + h - 56, w - 108, 42, 'Try again', 'coral');
    }
    g.restore();
    uiRects.push({ name: 'card', x: x, y: y, w: w, h: h }); uiRects.push({ name: 'button', x: cardHit.x, y: cardHit.y, w: cardHit.w, h: cardHit.h });
  }
  function nameOf(foe) { var d = (game.foes && game.foes[foe]) || PT.FOES[foe]; return d ? d.name : foe; }
  function sideCards() {
    var L = game.layout, f = game.fieldRect(); if (!L.wide) return;
    var pw = Math.min(290, f.x - 50), lx = f.x - 26 - pw, rx = f.x + FW + 26, y = Math.max(18, f.y + 64);
    // left: how to play
    var ph = 360; panel(lx, y, pw, ph, 18); uiRects.push({ name: 'sideLeft', x: lx, y: y, w: pw, h: ph });
    var hi = art('hero-cheer'); if (hi) { var hh = 64, hw = hh * hi.naturalWidth / hi.naturalHeight; g.drawImage(hi, lx + 16, y + 14, hw, hh); }
    txt("Tinwick's", lx + 92, y + 38, 22, PAL.ink, '900'); txt('Toy Tower', lx + 92, y + 63, 22, PAL.coral, '900');
    wrap('Drag Tinwick into a room. A bigger number wins and adds the foe\'s number. Equal or smaller: bonk!', lx + 20, y + 104, pw - 40, 14, PAL.ink, '700', 19);
    var rows = [['pick-battery', '+N', 'adds to his number'], ['pick-gears', 'xN', 'multiplies it'], ['pick-shield', '', 'blocks one bonk'], ['pick-oil', '/N', 'a trap: divides it'], ['lock', '', 'opens when the floor below is clear']];
    var ry = y + 176;
    rows.forEach(function (r) { var im = art(r[0]); if (im) { var s = 26 / Math.max(im.naturalWidth, im.naturalHeight); g.drawImage(im, lx + 20, ry - 19, im.naturalWidth * s, im.naturalHeight * s); } if (r[1]) txt(r[1], lx + 54, ry, 14, PAL.ink, '900'); txt(r[2], lx + (r[1] ? 84 : 54), ry, 13, '#5a3a28', '700'); ry += 33; });
    // right: towers (the level select) and keys
    var rh = 70 + 25 * LEVELS.length + 8 + 19 * 5; panel(rx, y, pw, rh, 18); uiRects.push({ name: 'sideRight', x: rx, y: y, w: pw, h: rh });
    txt('Towers', rx + 20, y + 34, 19, PAL.ink, '900');
    var cy = y + 60;
    for (var i = 0; i < LEVELS.length; i++) {
      var open = i <= game.reached || UNLOCK, cur = i === game.index && game.scene === 'play', done = i < game.reached;
      g.fillStyle = cur ? 'rgba(226,98,79,0.16)' : 'rgba(0,0,0,0)'; rr(rx + 14, cy - 2, pw - 28, 24, 8); g.fill();
      g.fillStyle = done ? PAL.gold : cur ? PAL.coral : open ? '#e9d6b2' : '#b5a693'; g.beginPath(); g.arc(rx + 28, cy + 10, 7, 0, 6.283); g.fill(); g.strokeStyle = PAL.edge; g.lineWidth = 1.5; g.stroke();
      txt((i + 1) + '  ' + LEVELS[i].name, rx + 44, cy + 15, 14, open ? PAL.ink : '#9c8d7c', cur ? '900' : '700');
      if (open && !cur) stripBtns.push({ x: rx + 14, y: cy - 2, w: pw - 28, h: 24, i: i, open: true });
      cy += 25;
    }
    cy += 6; var keys = [['Drag', 'move Tinwick'], ['Arrows + Z', 'pick a room, go'], ['R', 'retry'], ['P', 'watch the computer'], ['Esc', 'pause']];
    cy += 8; keys.forEach(function (k2) { txt(k2[0], rx + 20, cy, 13, PAL.ink, '900'); txt(k2[1], rx + 112, cy, 13, '#5a3a28', '700'); cy += 19; });
  }
  function phoneStrips() {
    var L = game.layout, f = game.fieldRect(); if (L.wide || f.y < 40) return;
    var h = Math.min(56, f.y - 8), y = f.y - h - 4;
    g.save(); var hi = art('hero-idle'); if (hi) { var hh = h - 8, hw = hh * hi.naturalWidth / hi.naturalHeight; g.drawImage(hi, L.W / 2 - 112, y + 4, hw, hh); }
    otxt("Tinwick's Toy Tower", L.W / 2 + 16, y + h / 2 + 2, Math.min(22, h * 0.45), '#ffe2a0', 'center', 5); g.restore();
    uiRects.push({ name: 'topStrip', x: 0, y: y, w: L.W, h: h });
  }
  function drawTitle() {
    var f = game.fieldRect();
    if (attract) attract.drawWorld(g, f.x, f.y, 1);
    g.save(); g.fillStyle = 'rgba(20,14,40,0.45)'; g.fillRect(0, 0, game.layout.W, game.layout.H); g.restore();
    var w = 300, h = 300, x = f.x + 30, y = f.y + 150, bob = Math.sin(game.clock.frame / 24) * 3;
    panel(x, y, w, h, 24);
    var hi = art('hero-cheer'); if (hi) { var hh = 110, hw = hh * hi.naturalWidth / hi.naturalHeight; g.drawImage(hi, f.x + FW / 2 - hw / 2, y - 70 + bob, hw, hh); }
    otxt("Tinwick's", f.x + FW / 2, y + 64, 30, '#ffe2a0', 'center', 6); otxt('Toy Tower', f.x + FW / 2, y + 100, 34, '#ffb4a0', 'center', 7);
    wrap('Bigger number wins. Climb the cabinet and beat the Pillow Baron!', x + 28, y + 140, w - 56, 15, PAL.ink, '800', 20, 'left');
    var row = [['dust-idle', '3'], ['sock-idle', '6'], ['blocks-idle', '9']], rx0 = x + 46;
    row.forEach(function (it, k) { var im = art(it[0]); if (!im) return; var hh = 46, ww = hh * im.naturalWidth / im.naturalHeight, cx = rx0 + k * 84 + 20;
      g.drawImage(im, cx - ww / 2, y + 232 - hh, ww, hh); g.fillStyle = PAL.edge; g.beginPath(); g.arc(cx + 22, y + 190, 12, 0, 6.283); g.fill(); g.fillStyle = PAL.cream; g.beginPath(); g.arc(cx + 22, y + 190, 9.5, 0, 6.283); g.fill(); txt(it[1], cx + 22, y + 195, 13, PAL.ink, '900', 'center'); });
    var b = button(x + 50, y + h - 60, w - 100, 46, 'Play', 'mint');
    uiRects.push({ name: 'title', x: x, y: y, w: w, h: h }); uiRects.push({ name: 'button', x: b.x, y: b.y, w: b.w, h: b.h });
  }
  function drawEnd() {
    var f = game.fieldRect(), w = 300, h = 300, x = f.x + 30, y = f.y + 160;
    g.save(); g.fillStyle = 'rgba(20,14,40,0.55)'; g.fillRect(0, 0, game.layout.W, game.layout.H); g.restore();
    panel(x, y, w, h, 24);
    var hi = art('hero-cheer'); if (hi) { var hh = 100, hw = hh * hi.naturalWidth / hi.naturalHeight; g.drawImage(hi, f.x + FW / 2 - hw / 2, y - 64, hw, hh); }
    otxt('Every tower cleared!', f.x + FW / 2, y + 66, 24, '#ffe2a0', 'center', 6);
    var wins = game.results.filter(function (r) { return r === 'w'; }).length, bonks = game.results.length - wins;
    wrap('Tinwick climbed ' + LEVELS.length + ' towers with ' + bonks + (bonks === 1 ? ' bonk' : ' bonks') + ' on the way.', x + 30, y + 112, w - 60, 16, PAL.ink, '800', 21, 'left');
    var im = art('medal'); if (im) { for (var i = 0; i < 3; i++) g.drawImage(im, x + 84 + i * 50, y + 158, 32, 32 * im.naturalHeight / im.naturalWidth); }
    var b = button(x + 50, y + h - 66, w - 100, 46, 'Play again', 'mint');
    uiRects.push({ name: 'card', x: x, y: y, w: w, h: h }); uiRects.push({ name: 'button', x: b.x, y: b.y, w: b.w, h: b.h });
  }
  function drawPause() {
    var f = game.fieldRect(); g.save(); g.fillStyle = 'rgba(20,14,40,0.6)'; g.fillRect(0, 0, game.layout.W, game.layout.H); g.restore();
    panel(f.x + 60, f.y + 250, 240, 120, 20); otxt('Paused', f.x + FW / 2, f.y + 292, 28, '#ffe2a0', 'center', 6); txt('Tap or press Esc to go on', f.x + FW / 2, f.y + 338, 14, PAL.ink, '800', 'center');
    uiRects.push({ name: 'pause', x: f.x + 60, y: f.y + 250, w: 240, h: 120 });
  }
  function render() {
    var L = game.layout; if (!L) return; uiRects = []; stripBtns = [];
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(L.dpr * L.k, 0, 0, L.dpr * L.k, 0, 0);
    backdrop();
    var f = game.fieldRect();
    g.save();
    if (shakeAmp > 0) g.translate(Math.sin(shakeT * 2.3) * shakeAmp, Math.cos(shakeT * 1.7) * shakeAmp * 0.6);
    if (game.scene === 'title') drawTitle();
    else if (game.scene === 'play') {
      game.V.drawWorld(g, f.x, f.y, 1);
      call('draw', [g, 'fx', game]);
    }
    g.restore();
    if (game.scene === 'play') { hud(); hintBar(); drawCard(); if (game.clock.paused) drawPause(); }
    if (game.scene === 'end') drawEnd();
    sideCards(); phoneStrips();
    if (flashFx) { g.save(); g.globalAlpha = flashFx.a * (flashFx.t / flashFx.n); g.fillStyle = flashFx.c; g.fillRect(0, 0, L.W, L.H); g.restore(); }
    call('draw', [g, 'overlay', game]);
    call('drawUI', [g, game]);
    if (FREEZE) { window.__frozen = true; try { document.documentElement.setAttribute('data-state', JSON.stringify(stateOf())); } catch (e) { } }
  }

  // === 7. Input ================================================================================================
  var KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
    z: 'ok', Z: 'ok', Enter: 'ok', ' ': 'ok', r: 'retry', R: 'retry', p: 'auto', P: 'auto', Escape: 'back', x: 'back', X: 'back', m: 'mute', M: 'mute', t: 'title', T: 'title' };
  window.addEventListener('keydown', function (e) { var k = KEYS[e.key] || KEYS[e.code]; if (!k) return; e.preventDefault(); gesture(); keyQueue.push(k); });
  function toLogical(e) { var r = cv.getBoundingClientRect(), L = game.layout; return { x: (e.clientX - r.left) / L.k, y: (e.clientY - r.top) / L.k }; }
  var ptrDown = false;
  cv.addEventListener('pointerdown', function (e) { e.preventDefault(); gesture(); ptrDown = true; try { cv.setPointerCapture(e.pointerId); } catch (x) { } var p = toLogical(e); p.type = 'down'; ptrQueue.push(p); });
  cv.addEventListener('pointermove', function (e) { if (!ptrDown) return; var p = toLogical(e); p.type = 'move'; ptrQueue.push(p); });
  cv.addEventListener('pointerup', function (e) { if (!ptrDown) return; ptrDown = false; var p = toLogical(e); p.type = 'up'; ptrQueue.push(p); });
  cv.addEventListener('pointercancel', function (e) { if (!ptrDown) return; ptrDown = false; var p = toLogical(e); p.type = 'up'; ptrQueue.push(p); });
  function gesture() { if (firstGesture) return; firstGesture = true; try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; } }
  function tone(f0, f1, dur, type, vol, delay) {
    if (!audio || muted) return; var t = audio.currentTime + (delay || 0), o = audio.createOscillator(), gn = audio.createGain();
    o.type = type || 'triangle'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn); gn.connect(audio.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function sfx(n) {
    if (!game.flags.builtinSound || FREEZE) return;
    if (n === 'grab') tone(520, 760, 0.08, 'sine', 0.08); else if (n === 'whoosh') tone(300, 700, 0.14, 'triangle', 0.06);
    else if (n === 'punch') { tone(180, 70, 0.12, 'square', 0.1); } else if (n === 'gain') { tone(660, 990, 0.1, 'triangle', 0.09); tone(880, 1320, 0.12, 'triangle', 0.08, 0.08); }
    else if (n === 'bonk') { tone(220, 90, 0.25, 'square', 0.12); tone(900, 300, 0.2, 'sine', 0.05, 0.05); } else if (n === 'block') tone(1200, 600, 0.15, 'square', 0.06);
    else if (n === 'pick') { tone(520, 1040, 0.16, 'sine', 0.09); } else if (n === 'trap') tone(300, 120, 0.3, 'sawtooth', 0.06);
    else if (n === 'clunk') tone(140, 90, 0.12, 'square', 0.08); else if (n === 'unlock') tone(700, 1400, 0.12, 'triangle', 0.07);
    else if (n === 'win') { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, f, 0.18, 'triangle', 0.09, i * 0.1); }); } else if (n === 'lose') { tone(392, 196, 0.4, 'triangle', 0.08, 0.1); }
  }

  // === 8. Boot =================================================================================================
  function stateOf() {
    var v = game.V ? game.V.state() : null;
    return { scene: game.scene, level: v ? v.level : null, index: game.index, levels: LEVELS.length, reached: game.reached, auto: game.autoplay.on, paused: game.clock.paused,
      card: game.card ? { kind: game.card.kind, shown: game.card.t >= 350, last: game.card.last } : null, frame: game.clock.frame, tower: v };
  }
  window.__state = function () {
    var f = game.fieldRect(), out = { t: Math.round(game.clock.frame * STEP), scene: game.scene, actors: [] };
    if (game.scene === 'play' && game.V) out.actors = game.V.actors().map(function (a) { var o = {}; for (var k in a) o[k] = a[k]; o.x = a.x + f.x; o.y = a.y + f.y; if (a.id === 'hero') { var ac = game.V.state().act; if (!a.target) o.noFace = 'waits facing the tower; the art faces right, toward the rooms he enters'; } return o; });
    return out;
  };
  function maybeBoot() {
    if (booted || holds > 0 || !IMAGES || document.readyState === 'loading') return;
    booted = true; fit();
    if (UNLOCK) game.reached = LEVELS.length - 1;
    newAttract(); fireScene('title');
    if (START_LEVEL != null) startLevel(levelIndex(START_LEVEL));
    if (T_MS != null) { var n = Math.round(T_MS / STEP); for (var i = 0; i < n; i++) tick(); render(); if (!FREEZE) loop(); return; }
    loop();
  }
  var last = 0, acc = 0;
  function loop() {
    requestAnimationFrame(function fr(ts) {
      if (!last) last = ts; acc += Math.min(100, ts - last); last = ts;
      while (acc >= STEP) { acc -= STEP; tick(); }
      render(); requestAnimationFrame(fr);
    });
  }
  window.addEventListener('resize', fit);
  document.addEventListener('visibilitychange', function () { if (document.hidden && game.scene === 'play' && !game.autoplay.on && !FREEZE) game.pause(true); });
  function boot() { fit(); PT.loadArt((window.GameDNA_TowerArt || {}).images, (window.GameDNA_TowerArt || {}).meta, function (a) { IMAGES = a; maybeBoot(); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);
  window.addEventListener('load', maybeBoot);
})();
