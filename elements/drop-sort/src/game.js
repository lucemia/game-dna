// ============================================================================================================
// The game: "Sort Rush" (P-02 drop-sort starter). Three skins as data (starter/skins.js): Market Morning (neutral
// default), Pipfizz Juice Stand and Loopkin Recycling Drive (invented brands). A brand changes only data and art.
// ============================================================================================================
(function () {
  'use strict';
  // === 1. Config and content ===================================================================================
  var Q = new URLSearchParams(location.search);
  var FREEZE = Q.get('freeze') === '1', T_MS = Q.get('t') != null ? Math.max(0, +Q.get('t') || 0) : null;
  var AUTO = Q.get('auto') === '1' || (T_MS != null && Q.get('auto') !== '0');
  var SEED = Q.get('seed') != null ? (+Q.get('seed') | 0) : 7;
  var SPEED = Math.max(0.25, Math.min(4, +Q.get('speed') || 1));
  var REDUCED = Q.get('reduced') === '1';
  var SKIN0 = Q.get('skin') || 'market';
  var PARAMS = {};
  ['roundSec', 'strikes', 'speed'].forEach(function (k) { var v = Q.get(k === 'speed' ? 'fall' : k); if (v != null && v !== '') PARAMS[k] = +v; });
  var STEP = 1000 / 60, FW = 360, FH = 640;
  var CARD_HOLD_AUTO = 6000, TITLE_HOLD_AUTO = 1500;
  var SKINS = window.GameDNA_DropSortSkins || {};
  var SKIN_ORDER = ['market', 'juice', 'recycle'].filter(function (k) { return SKINS[k]; });
  if (!SKINS[SKIN0]) SKIN0 = SKIN_ORDER[0] || 'market';
  var FONT = '"Trebuchet MS", "Avenir Next", "Segoe UI", system-ui, sans-serif';

  // === 2. Game object (window.GAME): the public surface and the extension points ===============================
  var game = {
    addons: [], flags: { builtinHint: true, builtinSound: true, builtinShake: true, builtinPops: true },
    scene: 'boot', skinId: SKIN0, skins: SKINS, V: null, results: [], runs: 0, layout: null,
    clock: { frame: 0, runFrame: 0, paused: false }, autoplay: { on: AUTO },
    held: {}, categories: [], extraItems: [],
    shipped: (function () { var b = [], it = []; SKIN_ORDER.forEach(function (k) { (SKINS[k].bins || []).forEach(function (x) { b.push(x.id); }); (SKINS[k].items || []).forEach(function (x) { it.push(x.id); }); }); return { bins: b, items: it, skins: SKIN_ORDER.slice() }; })(),
    addCategory: function (bin, items) { if (!bin || !bin.id) return false; game.categories.push({ bin: bin, items: items || [] }); return true; },
    addItem: function (def) { if (!def || !def.id || !def.bin) return false; game.extraItems.push(def); return true; },
    skin: function () { return activeSkin(); },
    fieldRect: function () { var L = game.layout; return L ? { x: L.fx, y: L.fy, w: FW, h: FH } : { x: 0, y: 0, w: FW, h: FH }; },
    anchor: function (id) { if (!game.V) return null; var a = game.V.anchor(id); if (!a) return null; var f = game.fieldRect(); return { x: a.x + f.x, y: a.y + f.y, cy: a.cy + f.y, top: a.top + f.y, left: a.left + f.x, w: a.w, h: a.h, footY: a.footY + f.y, dead: a.dead }; },
    unitRects: function () { if (!game.V || game.scene !== 'play') return []; var f = game.fieldRect(); return game.V.unitRects().map(function (r) { return { id: r.id, x: r.x + f.x, y: r.y + f.y, w: r.w, h: r.h }; }); },
    uiRects: function () { return uiRects(); },
    shake: function (px) { if (!REDUCED) shakeAmp = Math.max(shakeAmp, px || 4); },
    flash: function (color, frames, alpha) { if (!REDUCED) flashFx = { c: color || '#fff', n: frames || 6, t: frames || 6, a: alpha == null ? 0.3 : alpha }; },
    hitStopMs: function (ms) { hitStop = Math.max(hitStop, Math.round((ms || 0) / STEP)); },
    hitStop: function (frames) { hitStop = Math.max(hitStop, frames | 0); },
    pause: function (on) { game.clock.paused = !!on; },
    holdBoot: function () { holds++; var done = false; return function () { if (!done) { done = true; holds--; maybeBoot(); } }; },
    state: function () { return stateOf(); },
    step: function (n) { for (var i = 0; i < (n || 1); i++) tick(); },
    render: function () { render(); },
    press: function (k) { keyQueue.push(k); },
    setSkin: function (id) { if (SKINS[id] && game.scene === 'title') { game.skinId = id; newAttract(); fireScene('title'); return true; } return false; }
  };
  window.GAME = game;
  var holds = 0, booted = false, keyQueue = [], ptrQueue = [], shakeAmp = 0, shakeT = 0, flashFx = null, hitStop = 0, sceneT = 0, attract = null;
  var lastInputT = 0, sortsThisRun = 0, audio = null, muted = false, runSeed = SEED;
  function call(name, args) { for (var i = 0; i < game.addons.length; i++) { var a = game.addons[i]; if (a && typeof a[name] === 'function') { try { a[name].apply(a, args); } catch (e) { console.warn('[addon ' + (a.name || i) + '] ' + name, e); } } } }
  function fireScene(s) { game.scene = s; sceneT = 0; call('onScene', [s, game]); }

  // === 3. Run setup ============================================================================================
  var IMAGES = {};
  function activeSkin() {
    var base = SKINS[game.skinId] || window.GameDNA_DropSort.FALLBACK_SKIN, sk = {}, k;
    for (k in base) sk[k] = base[k];
    sk.bins = (base.bins || []).slice(); sk.items = (base.items || []).slice();
    game.categories.forEach(function (c) { if (sk.bins.length < 4 && !sk.bins.some(function (b) { return b.id === c.bin.id; })) { sk.bins.push(c.bin); c.items.forEach(function (it) { sk.items.push(Object.assign({ bin: c.bin.id }, it)); }); } });
    game.extraItems.forEach(function (it) { if (sk.bins.some(function (b) { return b.id === it.bin; }) && !sk.items.some(function (x) { return x.id === it.id; })) sk.items.push(it); });
    return sk;
  }
  function makeInstance(seed, quiet) {
    return GameDNA_DropSort.create({ seed: seed, skin: activeSkin(), art: IMAGES, params: PARAMS, pops: game.flags.builtinPops !== false,
      onEvent: quiet ? null : function (ev) { onEvent(ev); }, onSort: quiet ? null : function (ev) { hitSite(ev); },
      onEnd: quiet ? null : function (result, info) { endRun(result, info); } });
  }
  function newAttract() { attract = makeInstance(901, true); attract.start({ seed: 901 }); attract.setAuto('perfect'); }
  function newRun() {
    runSeed = SEED + game.runs; game.runs++; sortsThisRun = 0; lastInputT = 0;
    game.V = makeInstance(runSeed, false); game.clock.runFrame = 0;
    game.V.start({ seed: runSeed });
    if (game.autoplay.on) game.V.setAuto('demo');
    fireScene('play'); call('onRunStart', [game]);
  }
  function endRun(result, info) { game.results.push(result === 'win' ? 'w' : 'l'); sfx(result === 'win' ? 'win' : 'lose'); call('onRunEnd', [result, info, game]); }

  // === 4. Hit site: every sort (right or wrong) on its frame ====================================================
  function hitSite(ev) {
    sortsThisRun++;
    if (ev.correct) sfx('good', ev.streak); else { sfx('bad'); if (game.flags.builtinShake) game.shake(5); }
    call('onSort', [ev, game]); call('onHit', [ev, game]);
  }
  function onEvent(ev) {
    if (ev.kind === 'drop' && ev.how !== 'land') sfx('whoosh');
    if (ev.kind === 'speed') sfx('speed');
    if (ev.kind === 'go') sfx('go');
    call('onEvent', [ev, game]);
  }

  // === 5. Scenes ===============================================================================================
  function sceneKey(k) {
    if (game.scene === 'title') {
      if (k === 'ok' || k === 'drop') { newRun(); return; }
      if (k === 'skin' || k === 'left' || k === 'right') { var i = SKIN_ORDER.indexOf(game.skinId), d = k === 'left' ? -1 : 1; game.setSkin(SKIN_ORDER[(i + d + SKIN_ORDER.length) % SKIN_ORDER.length]); }
      return;
    }
    if (game.scene === 'play') {
      if (game.V.state().phase === 'card') { if (k === 'ok' || k === 'drop') newRun(); else if (k === 'back') { fireScene('title'); newAttract(); } return; }
      if (k === 'back') { game.pause(!game.clock.paused); return; }
      if (game.clock.paused) { if (k === 'ok') game.pause(false); return; }
      if (k === 'left' || k === 'right' || k === 'drop' || /^bin\d$/.test(k)) { game.V.press(k); lastInputT = game.V.state().playT; }
    }
  }
  function sceneAuto() {
    if (!game.autoplay.on) return;
    if (game.scene === 'title' && sceneT >= TITLE_HOLD_AUTO) newRun();
    else if (game.scene === 'play' && game.V.state().phase === 'card' && game.V.state().cardTms >= CARD_HOLD_AUTO) { fireScene('title'); newAttract(); }
  }
  function pointerScene(p) {
    var f = game.fieldRect(), x = p.x - f.x, y = p.y - f.y;
    if (game.scene === 'title') {
      if (p.type !== 'up') return;
      var chips = titleChips(); for (var i = 0; i < chips.length; i++) { var c = chips[i]; if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) { game.setSkin(c.id); return; } }
      if (x >= 0 && x <= FW && y >= 0 && y <= FH) newRun();
      return;
    }
    if (game.scene !== 'play') return;
    if (game.V.state().phase === 'card') { if (p.type === 'up' && game.V.hit(x, y) === 'again') newRun(); return; }
    if (game.clock.paused) { if (p.type === 'up') game.pause(false); return; }
    if (game.autoplay.on && p.type === 'down') { game.autoplay.on = false; game.V.setAuto(null); }
    game.V.pointer(p.type, x, y); if (p.type === 'up') lastInputT = game.V.state().playT;
  }

  // === 6. Main tick (60 Hz) ====================================================================================
  function tick() {
    game.clock.frame++; sceneT += STEP;
    while (keyQueue.length) {
      var k = keyQueue.shift(), used = false;
      for (var i = 0; i < game.addons.length && !used; i++) { var a = game.addons[i]; if (a && typeof a.onKey === 'function') { try { used = a.onKey(k, game) === true; } catch (e) { console.warn(e); } } }
      if (used) continue;
      if (k === 'auto') { game.autoplay.on = !game.autoplay.on; if (game.V && game.scene === 'play') game.V.setAuto(game.autoplay.on ? 'perfect' : null); continue; }
      if (k === 'mute') { muted = !muted; continue; }
      if (game.autoplay.on && k !== 'back' && game.scene === 'play' && game.V.state().phase === 'play') { game.autoplay.on = false; game.V.setAuto(null); }
      sceneKey(k);
    }
    while (ptrQueue.length) pointerScene(ptrQueue.shift());
    var dt = game.clock.paused ? 0 : STEP;
    if (hitStop > 0) { hitStop--; dt = 0; }
    if (attract && game.scene === 'title') attract.update(STEP);
    if (game.scene === 'play' && game.V) { game.V.update(dt); if (dt > 0) game.clock.runFrame++; }
    if (shakeAmp > 0) { shakeT++; shakeAmp = Math.max(0, shakeAmp - 0.45); }
    if (flashFx) { flashFx.t--; if (flashFx.t <= 0) flashFx = null; }
    sceneAuto();
    call('update', [game, { dt: dt, frozen: FREEZE, paused: game.clock.paused, scene: game.scene }]);
  }

  // === 7. Drawing ==============================================================================================
  var cv = document.getElementById('game'), g = cv.getContext('2d');
  function fit() {
    cv.style.width = '0px'; cv.style.height = '0px';
    var host = cv.parentElement, cw = Math.max(200, host.clientWidth), ch = Math.max(300, host.clientHeight), dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    var k = Math.min(cw / FW, ch / FH), LW = cw / k, LH = ch / k;
    game.layout = { cw: cw, ch: ch, dpr: dpr, k: k, W: LW, H: LH, fx: Math.round((LW - FW) / 2), fy: Math.round((LH - FH) / 2), wide: LW >= FW + 2 * 230, tall: LH >= FH + 90 };
    if (FREEZE && booted) render();
  }
  function backdropCover(sk) {
    var im = IMAGES[sk.backdrop], L = game.layout;
    if (im && im.naturalWidth) { var s = Math.max(L.W / im.naturalWidth, L.H / im.naturalHeight); g.drawImage(im, (L.W - im.naturalWidth * s) / 2, (L.H - im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s); }
    else { g.fillStyle = (sk.palette || {}).sky || '#cfe6ee'; g.fillRect(0, 0, L.W, L.H); }
    g.fillStyle = 'rgba(25,18,14,0.5)'; g.fillRect(0, 0, L.W, L.H);
  }
  function rr(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function card(x, y, w, h, pal) {
    g.save(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 14; g.shadowOffsetY = 4; g.fillStyle = pal.panel || '#fff8ec'; rr(x, y, w, h, 18); g.fill(); g.restore();
    g.strokeStyle = pal.edge || '#d8bf98'; g.lineWidth = 2; rr(x + 1, y + 1, w - 2, h - 2, 17); g.stroke();
  }
  function brandMark(sk, x, y, r) {
    var b = sk.brand, c = b ? b.colors : ['#e07a35', '#7a9a55', '#f2c230'];
    g.save(); g.translate(x, y);
    g.fillStyle = c[0]; g.beginPath(); g.arc(0, 0, r, 0, 6.29); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#ffffff'; g.strokeStyle = '#ffffff'; g.lineWidth = r * 0.16; g.lineCap = 'round';
    if (b && b.mark === 'drop') { g.beginPath(); g.moveTo(0, -r * 0.62); g.bezierCurveTo(r * 0.55, -r * 0.05, r * 0.5, r * 0.55, 0, r * 0.55); g.bezierCurveTo(-r * 0.5, r * 0.55, -r * 0.55, -r * 0.05, 0, -r * 0.62); g.fill(); g.fillStyle = c[1]; g.beginPath(); g.arc(-r * 0.1, r * 0.18, r * 0.16, 0, 6.29); g.fill(); }
    else if (b && b.mark === 'loop') { g.beginPath(); g.arc(0, 0, r * 0.48, -2.6, 2.1); g.stroke(); g.beginPath(); g.moveTo(r * 0.48 * Math.cos(2.1) - r * 0.2, r * 0.48 * Math.sin(2.1) - r * 0.05); g.lineTo(r * 0.48 * Math.cos(2.1), r * 0.48 * Math.sin(2.1)); g.lineTo(r * 0.48 * Math.cos(2.1) + r * 0.05, r * 0.48 * Math.sin(2.1) - r * 0.22); g.stroke(); g.fillStyle = c[2]; g.beginPath(); g.arc(0, 0, r * 0.16, 0, 6.29); g.fill(); }
    else { for (var i = 0; i < 3; i++) { g.beginPath(); g.ellipse((i - 1) * r * 0.32, r * 0.1, r * 0.17, r * 0.34, (i - 1) * 0.3, 0, 6.29); g.fill(); } g.fillStyle = c[2]; g.fillRect(-r * 0.55, -r * 0.42, r * 1.1, r * 0.16); }
    g.restore();
  }
  function txt(s, x, y, size, color, weight, align) { g.font = (weight || '800') + ' ' + size + 'px ' + FONT; g.fillStyle = color; g.textAlign = align || 'left'; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); }
  function wrapText(s, x, y, w, size, color, weight, lh) { g.font = (weight || '700') + ' ' + size + 'px ' + FONT; var words = String(s).split(' '), line = '', yy = y; for (var i = 0; i < words.length; i++) { var t = line ? line + ' ' + words[i] : words[i]; if (g.measureText(t).width > w && line) { txt(line, x, yy, size, color, weight); line = words[i]; yy += lh; } else line = t; } if (line) txt(line, x, yy, size, color, weight); return yy; }
  var sidePanels = [];
  function drawSides(sk) {
    var L = game.layout, pal = sk.palette || {}; sidePanels = [];
    if (L.wide) {
      var pw = Math.min(300, L.fx - 60), lx = L.fx - 30 - pw, rx = L.fx + FW + 30, y = Math.max(20, L.fy + 40), ph = 330;
      // left: who and how
      card(lx, y, pw, ph, pal); sidePanels.push({ name: 'sideLeft', x: lx, y: y, w: pw, h: ph });
      brandMark(sk, lx + 40, y + 44, 22);
      var hname = sk.brand ? sk.brand.name : sk.name, hs = 22; g.font = '900 22px ' + FONT; while (hs > 13 && g.measureText(hname).width > pw - 90) { hs -= 1; g.font = '900 ' + hs + 'px ' + FONT; }
      txt(hname, lx + 72, y + 42, hs, pal.ink, '900');
      txt(sk.brand ? sk.brand.kind : 'Sorting game', lx + 72, y + 62, 14, pal.accent, '800');
      wrapText((sk.copy && sk.copy.tagline) || '', lx + 22, y + 100, pw - 44, 15, pal.ink, '700', 20);
      var rows = [[['<', '>'], 'move the glowing item'], [['1', '2', '3'], 'throw it into that bin'], [['Space'], 'drop it now'], [['P'], 'let the computer play'], [['Esc'], 'pause']];
      txt('Swipe, tap a bin, or use the keys:', lx + 22, y + 140, 13, 'rgba(0,0,0,0.6)', '800');
      for (var i = 0; i < rows.length; i++) {
        var kx = lx + 22, ky = y + 154 + i * 34;
        rows[i][0].forEach(function (k) { g.font = '900 13px ' + FONT; var kw = Math.max(24, g.measureText(k).width + 14); g.fillStyle = 'rgba(0,0,0,0.18)'; rr(kx, ky + 2, kw, 24, 6); g.fill(); g.fillStyle = '#ffffff'; rr(kx, ky, kw, 24, 6); g.fill(); g.strokeStyle = pal.edge || '#d8bf98'; g.lineWidth = 1.5; g.stroke(); txt(k, kx + kw / 2, ky + 17, 13, pal.ink, '900', 'center'); kx += kw + 5; });
        txt(rows[i][1], kx + 6, ky + 17, 14, pal.ink, '700');
      }
      // right: sort guide (each bin with its items)
      var bins = game.V ? game.V.lib.bins : sk.bins, items = game.V ? game.V.lib.items : sk.items, rh = Math.min(66, (ph - 60) / Math.max(1, bins.length)), ph2 = 70 + rh * bins.length;
      card(rx, y, pw, ph2, pal); sidePanels.push({ name: 'sideRight', x: rx, y: y, w: pw, h: ph2 });
      txt('Sort guide', rx + 22, y + 38, 20, pal.ink, '900');
      for (var b = 0; b < bins.length; b++) {
        var by = y + 56 + b * rh, its = items.filter(function (it) { return it.bin === bins[b].id; }).slice(0, 4);
        g.fillStyle = bins[b].color || pal.accent; rr(rx + 22, by + 6, 10, rh - 16, 5); g.fill();
        txt(bins[b].label, rx + 42, by + rh / 2 + 5, 16, pal.ink, '900');
        var isz = Math.min(40, rh - 18); g.font = '900 16px ' + FONT; var room = rx + pw - 22 - (rx + 42 + g.measureText(bins[b].label).width + 10), fitN = Math.max(1, Math.floor(room / (isz + 4)));
        if (its.length > fitN) its = its.slice(0, fitN);
        for (var j = 0; j < its.length; j++) { g.save(); g.translate(rx + pw - 26 - isz / 2 - j * (isz + 4), by + rh / 2 - 1); var drawer = game.V || attract; if (drawer) drawer._drawItemArt(g, its[j], isz); g.restore(); }
      }
    }
    if (L.tall && !L.wide) {
      var sh = L.fy - 8; if (sh >= 40) {
        
        var stTxt = sk.brand ? sk.brand.name + ' ' + sk.brand.kind : sk.name; g.font = '900 20px ' + FONT; var stW = g.measureText(stTxt).width + 64;
        g.fillStyle = 'rgba(30,20,14,0.55)'; rr(L.W / 2 - stW / 2, L.fy / 2 - 19, stW, 38, 19); g.fill();
        g.save(); g.font = '900 20px ' + FONT; g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 4;
        g.fillText(stTxt, L.W / 2 + 12, L.fy / 2); g.restore(); brandMark(sk, L.W / 2 - stW / 2 + 22, L.fy / 2, 14);
        sidePanels.push({ name: 'topStrip', x: 0, y: 0, w: L.W, h: L.fy });
        var by2 = L.fy + FH; g.save(); g.font = '800 15px ' + FONT; g.fillStyle = 'rgba(255,255,255,0.92)'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText((sk.copy && sk.copy.how) || 'Swipe or tap the right bin', L.W / 2, by2 + (L.H - by2) / 2); g.restore();
        sidePanels.push({ name: 'bottomStrip', x: 0, y: by2, w: L.W, h: L.H - by2 });
      }
    }
  }
  function titleChips() {
    var n = SKIN_ORDER.length, w = 100, gap = 8, x0 = (FW - (n * w + (n - 1) * gap)) / 2;
    return SKIN_ORDER.map(function (id, i) { return { id: id, x: x0 + i * (w + gap), y: 424, w: w, h: 38 }; });
  }
  var titleRect = { x: 30, y: 100, w: 300, h: 310 };
  function drawTitle(sk) {
    var pal = sk.palette || {}, t = sceneT, r = titleRect;
    g.fillStyle = 'rgba(30,20,15,0.32)'; g.fillRect(0, 0, FW, FH);
    card(r.x, r.y, r.w, r.h, pal);
    var bob = Math.sin(t / 400) * 3;
    brandMark(sk, FW / 2, r.y + 56 + bob, 34);
    var title = sk.brand ? sk.brand.name : sk.name, sub = sk.brand ? sk.brand.kind : 'Sort Rush';
    g.save(); g.font = '900 34px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#ffffff'; g.strokeText(title, FW / 2, r.y + 124); g.fillStyle = pal.ink; g.fillText(title, FW / 2, r.y + 124); g.restore();
    txt(sub, FW / 2, r.y + 156, 16, pal.accent, '900', 'center');
    g.save(); g.font = '700 15px ' + FONT; g.fillStyle = pal.ink; g.textAlign = 'center'; g.fillText((sk.copy && sk.copy.tagline) || '', FW / 2, r.y + 186); g.restore();
    var bw = 220, bh = 54, bx = FW / 2 - bw / 2, by = r.y + 214, pulse = 1 + 0.04 * Math.sin(t / 170);
    g.save(); g.translate(FW / 2, by + bh / 2); g.scale(pulse, pulse); g.translate(-FW / 2, -(by + bh / 2));
    g.fillStyle = 'rgba(0,0,0,0.22)'; rr(bx, by + 5, bw, bh, 27); g.fill();
    var gr = g.createLinearGradient(0, by, 0, by + bh); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.08, pal.accent); gr.addColorStop(1, pal.accent); g.fillStyle = gr; rr(bx, by, bw, bh, 27); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.3)'; rr(bx + 10, by + 5, bw - 20, bh * 0.36, 12); g.fill();
    txt('Tap to sort!', FW / 2, by + 35, 22, '#ffffff', '900', 'center'); g.restore();
    txt(game.layout && game.layout.wide ? 'Z / Space starts  -  K changes the skin' : 'Pick a skin below, then tap', FW / 2, r.y + r.h - 16, 13, 'rgba(0,0,0,0.55)', '800', 'center');
    // skin chips (brand switcher: same game, different data and art)
    var chips = titleChips();
    chips.forEach(function (c) {
      var s = SKINS[c.id], on = c.id === game.skinId, p = s.palette || {};
      g.fillStyle = on ? (p.accent || '#e07a35') : 'rgba(255,255,255,0.88)'; rr(c.x, c.y, c.w, c.h, 20); g.fill();
      g.strokeStyle = on ? '#ffffff' : 'rgba(0,0,0,0.2)'; g.lineWidth = on ? 2.5 : 1.5; g.stroke();
      txt(s.brand ? s.brand.name : 'Market', c.x + c.w / 2, c.y + 26, 15, on ? '#ffffff' : (p.ink || '#333'), '900', 'center');
    });
  }
  function drawHint() {
    // built-in first-play hint: an arrow over the right bin for the first item, and again after 3 s without input
    if (!game.flags.builtinHint || game.autoplay.on || !game.V) return;
    var s = game.V.state(); if (s.phase !== 'play' || !s.active) return;
    var first = s.sorted === 0, idle = s.playT - lastInputT > 3000;
    if (!first && !idle) return;
    var it = s.items.filter(function (x) { return x.id === s.active; })[0]; if (!it) return;
    var bi = game.V.lib.bins.map(function (b) { return b.id; }).indexOf(it.bin); if (bi < 0) return;
    var gm = game.V.binGeom(bi), bob = Math.abs(Math.sin(s.playT / 230)) * 10, pal = game.V.skin.palette || {}, lbl = 'Tap ' + game.V.lib.bins[bi].label + '!';
    var ax = gm.cx, ay = gm.y - 28 - bob;
    g.save(); g.translate(ax, ay);
    g.fillStyle = '#ffffff'; g.strokeStyle = 'rgba(40,25,15,0.6)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, 16); g.lineTo(-14, 0); g.lineTo(-6, 0); g.lineTo(-6, -14); g.lineTo(6, -14); g.lineTo(6, 0); g.lineTo(14, 0); g.closePath(); g.fill(); g.stroke();
    g.restore();
    g.save(); g.font = '900 15px ' + FONT; var tw = g.measureText(lbl).width + 22, tx = Math.max(6, Math.min(FW - tw - 6, ax - tw / 2)), ty = ay - 46;
    g.fillStyle = pal.accent || '#e07a35'; rr(tx, ty, tw, 26, 13); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lbl, tx + tw / 2, ty + 13.5); g.restore();
    hintRect = { name: 'hint', x: tx, y: ty, w: tw, h: 60 };
  }
  var hintRect = null;
  function render() {
    var L = game.layout; if (!L) return;
    var sk = game.scene === 'play' && game.V ? game.V.skin : activeSkin();
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1d1612'; g.fillRect(0, 0, cv.width, cv.height);
    var s = L.dpr * L.k; g.setTransform(s, 0, 0, s, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    backdropCover(sk); drawSides(sk);
    var sx = 0, sy = 0; if (shakeAmp > 0) { sx = Math.sin(shakeT * 2.1) * shakeAmp; sy = Math.cos(shakeT * 2.7) * shakeAmp * 0.6; }
    g.save(); g.translate(L.fx + sx, L.fy + sy);
    g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 18; g.fillStyle = '#000'; g.fillRect(0, 0, FW, FH); g.restore();
    g.beginPath(); g.rect(0, 0, FW, FH); g.clip();
    hintRect = null;
    if (game.scene === 'title' || game.scene === 'boot') { if (attract) attract.drawWorld(g); drawTitle(sk); }
    else if (game.V) {
      game.V.drawWorld(g);
      g.save(); g.translate(-L.fx - sx, -L.fy - sy); call('draw', [g, 'fx', game]); g.restore();
      game.V.drawFieldUI(g); drawHint();
      game.V.drawCard(g, { button: 'Play again' });
      if (game.clock.paused) {
        var pp = sk.palette || {}; g.fillStyle = 'rgba(20,14,10,0.5)'; g.fillRect(0, 0, FW, FH);
        card(60, 220, 240, 190, pp); txt('Paused', FW / 2, 272, 32, pp.ink || '#333', '900', 'center');
        txt('Your round waits for you.', FW / 2, 300, 14, 'rgba(0,0,0,0.6)', '700', 'center');
        g.fillStyle = 'rgba(0,0,0,0.22)'; rr(90, 330, 180, 50, 25); g.fill(); g.fillStyle = pp.accent || '#e07a35'; rr(90, 326, 180, 50, 25); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.3)'; rr(100, 330, 160, 16, 8); g.fill(); txt('Resume', FW / 2, 358, 20, '#ffffff', '900', 'center');
        txt(game.layout && game.layout.wide ? 'Esc or a tap goes on' : 'Tap to go on', FW / 2, 398, 12, 'rgba(0,0,0,0.5)', '800', 'center');
      }
    }
    if (flashFx) { g.fillStyle = flashFx.c; g.globalAlpha = flashFx.a * flashFx.t / flashFx.n; g.fillRect(0, 0, FW, FH); g.globalAlpha = 1; }
    g.restore();
    call('draw', [g, 'overlay', game]); call('drawUI', [g, game]);
  }
  function uiRects() {
    var out = [], f = game.fieldRect();
    sidePanels.forEach(function (r) { out.push(r); });
    if (game.scene === 'title') { out.push({ name: 'title', x: f.x + titleRect.x, y: f.y + titleRect.y, w: titleRect.w, h: titleRect.h }); titleChips().forEach(function (c) { out.push({ name: 'skin-' + c.id, x: f.x + c.x, y: f.y + c.y, w: c.w, h: c.h }); }); }
    if (game.scene === 'play' && game.V) { game.V.uiRects().forEach(function (r) { out.push({ name: r.name, x: r.x + f.x, y: r.y + f.y, w: r.w, h: r.h }); }); if (hintRect) out.push({ name: 'hint', x: hintRect.x + f.x, y: hintRect.y + f.y, w: hintRect.w, h: hintRect.h }); }
    return out;
  }

  // === 8. Input ================================================================================================
  var KEYMAP = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowDown: 'drop', s: 'drop', S: 'drop', ' ': 'drop',
    z: 'ok', Z: 'ok', Enter: 'ok', Escape: 'back', x: 'back', X: 'back', p: 'auto', P: 'auto', m: 'mute', M: 'mute', k: 'skin', K: 'skin', '1': 'bin0', '2': 'bin1', '3': 'bin2', '4': 'bin3' };
  addEventListener('keydown', function (e) { unlockAudio(); game.held[e.key] = true; var k = KEYMAP[e.key]; if (k) { e.preventDefault(); if (!e.repeat) keyQueue.push(k); } });
  addEventListener('keyup', function (e) { game.held[e.key] = false; });
  function toLogical(e) { var r = cv.getBoundingClientRect(), L = game.layout; return { x: (e.clientX - r.left) / L.k, y: (e.clientY - r.top) / L.k }; }
  cv.addEventListener('pointerdown', function (e) { unlockAudio(); var p = toLogical(e); ptrQueue.push({ type: 'down', x: p.x, y: p.y }); try { cv.setPointerCapture(e.pointerId); } catch (er) { } e.preventDefault(); });
  cv.addEventListener('pointerup', function (e) { var p = toLogical(e); ptrQueue.push({ type: 'up', x: p.x, y: p.y }); e.preventDefault(); });
  cv.addEventListener('pointercancel', function () { ptrQueue.push({ type: 'cancel', x: 0, y: 0 }); });

  // sound: tiny synth, only after a user gesture; M mutes
  function unlockAudio() { if (audio || !game.flags.builtinSound) return; try { var AC = window.AudioContext || window.webkitAudioContext; if (AC) audio = new AC(); } catch (e) { audio = null; } }
  function tone(f0, f1, dur, type, vol, delay) {
    if (!audio || muted || FREEZE) return; var t = audio.currentTime + (delay || 0), o = audio.createOscillator(), gn = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(vol, t + 0.012); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn); gn.connect(audio.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function sfx(kind, n) {
    if (!game.flags.builtinSound) return;
    if (kind === 'good') { var b = 660 * Math.pow(1.06, Math.min(12, n || 0)); tone(b, b * 1.5, 0.12, 'triangle', 0.18); tone(b * 1.5, b * 2, 0.14, 'sine', 0.1, 0.06); }
    else if (kind === 'bad') { tone(150, 110, 0.28, 'square', 0.07); tone(156, 104, 0.28, 'sawtooth', 0.05); }
    else if (kind === 'whoosh') tone(900, 300, 0.12, 'sine', 0.05);
    else if (kind === 'speed') { tone(520, 1040, 0.18, 'triangle', 0.12); }
    else if (kind === 'go') { tone(523, 523, 0.1, 'square', 0.06); tone(784, 784, 0.16, 'square', 0.06, 0.1); }
    else if (kind === 'win') { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, f, 0.18, 'triangle', 0.14, i * 0.11); }); }
    else if (kind === 'lose') { [392, 330, 262].forEach(function (f, i) { tone(f, f * 0.97, 0.22, 'triangle', 0.12, i * 0.16); }); }
  }

  // === 9. Boot =================================================================================================
  function stateOf() {
    var v = game.V && game.scene === 'play' ? game.V.state() : {};
    return { scene: game.scene, phase: v.phase || null, skin: game.skinId, runs: game.runs, results: game.results.join(''), auto: game.autoplay.on, frame: game.clock.frame,
      score: v.score || 0, stars: v.stars || 0, result: v.result || null, sorted: v.sorted || 0, correct: v.correct || 0, wrong: v.wrong || 0, streak: v.streak || 0,
      strikes: v.strikes || 0, level: v.level || 0, playT: v.playT || 0, active: v.active || null, bins: v.bins || [], items: v.items || [], paused: game.clock.paused };
  }
  window.__state = function () {
    var s = stateOf(), f = game.fieldRect();
    s.actors = (s.items || []).map(function (it) { return { id: it.id, x: it.x + f.x, y: it.y + f.y, asset: it.item, noFace: 'a sticker item seen face on: no facing' }; })
      .concat((s.bins || []).map(function (b) { var a = game.anchor('bin-' + b); return a ? { id: 'bin-' + b, x: a.x, y: a.footY, asset: b, noFace: 'a bin seen from the front: no facing' } : null; }).filter(Boolean));
    return s;
  };
  function loadImages(cb) {
    var A = window.GameDNA_DropSortArt || {}, keys = [], left;
    Object.keys(A).forEach(function (sk) { Object.keys(A[sk]).forEach(function (k) { keys.push([k, A[sk][k]]); }); });
    left = keys.length; if (!left) { cb(); return; }
    keys.forEach(function (kv) {
      var im = new Image(); IMAGES[kv[0]] = im;
      var done = function () { if (--left === 0) cb(); };
      im.onload = function () { if (im.decode) im.decode().then(done, done); else done(); }; im.onerror = done; im.src = kv[1];
    });
  }
  function maybeBoot() {
    if (booted || holds > 0 || !imagesReady || !domReady) return;
    newAttract(); fireScene('title'); booted = true; fit();
    if (T_MS != null) {
      var n = Math.floor(T_MS / STEP); for (var i = 0; i < n; i++) tick();
      render(); window.__frozen = true; try { document.documentElement.setAttribute('data-state', JSON.stringify(stateOf())); } catch (e) { }
      if (!FREEZE) loop();
      return;
    }
    loop();
  }
  var acc = 0, last = 0;
  function loop() {
    requestAnimationFrame(function frame(ts) {
      if (!last) last = ts; var d = Math.min(250, ts - last); last = ts; acc += d * SPEED;
      while (acc >= STEP - 1e-6) { tick(); acc -= STEP; }
      render(); requestAnimationFrame(frame);
    });
  }
  var imagesReady = false, domReady = false;
  addEventListener('resize', fit);
  loadImages(function () { imagesReady = true; maybeBoot(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { domReady = true; maybeBoot(); }); else { domReady = true; }
})();
