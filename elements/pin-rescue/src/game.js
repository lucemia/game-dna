// ================================================================================================================
// Lamplight Rescue: the P-01 pin-rescue starter. A lamplighter is stuck at the bottom of a cut-away sea tower; brass pins
// hold back sand, water, lava, sunstones and bramble imps. Pull the pins in the right order so the sunstones reach her
// and nothing hurts her. Built on GameDNA_PinRescue (module/README.md). Extension points: README.md "Extension points".
// ================================================================================================================
(function () {
  'use strict';
  var PR = window.GameDNA_PinRescue, STEP = PR.STEP;

  // === 1. Config and content ====================================================================================
  var qs = new URLSearchParams(location.search);
  var FREEZE_T = qs.has('t') ? Math.max(0, +qs.get('t') || 0) : -1, FROZEN = FREEZE_T >= 0 && qs.get('freeze') === '1';
  var AUTO0 = qs.get('auto') === '1' || (FROZEN && qs.get('auto') !== '0');
  var LEVELS = /*@@LEVELS@@*/;
  var MATERIALS = {};          // extra materials: GAME.addMaterial(id, def)
  var PARAMS = { pullMs: num(qs.get('pullMs'), 260), hintMs: num(qs.get('hintMs'), 3000), botWaitMs: 520, botHandMs: 560, retryMs: 1300, settleMs: 400, hints: qs.get('hints') || 'on', tutorial: 'on' };
  var CAUSE = { lava: 'Scorched by the lava!', foe: 'An imp got her!', lost: 'The sunstones melted away.', short: 'The sunstones never reached her.', water: 'The water closed over her head!', timeout: 'Out of time.' };
  var TITLE = 'Lamplight Rescue';
  function num(v, d) { return v == null || v === '' || isNaN(+v) ? d : +v; }

  // === 2. Game object (window.GAME): the public surface ===========================================================
  var game = {
    version: '1.0.0', addons: [], flags: { builtinCards: true, builtinHint: true, builtinHud: true },
    levels: LEVELS.levels.map(function (l) { return l; }), materials: MATERIALS, params: PARAMS,
    scene: 'boot', index: 0, autoplay: { on: AUTO0, mode: 'bait' }, results: {}, lastEnd: null, clock: { frame: 0, ms: 0 },
    P: null, held: {},
    shipped: { levels: LEVELS.levels.map(function (l) { return String(l.id); }), materials: Object.keys(PR.MATERIALS), pinTypes: ['pin'] }
  };
  window.GAME = game;
  game.addLevel = function (def) { if (!def || def.id == null) return null; def = JSON.parse(JSON.stringify(def)); def.id = String(def.id); game.levels.push(def); return def; };
  game.addMaterial = function (id, def) { MATERIALS[id] = def || {}; return MATERIALS[id]; };
  game.check = function (def) { return PR.check(def, { materials: MATERIALS, params: PARAMS }); };
  game.solve = function (def) { return PR.solve(def, { materials: MATERIALS, params: PARAMS }); };

  // === 3. The rescue instance and the event site =================================================================
  var cv = document.getElementById('screen'), g = cv.getContext('2d');
  var art = null, artReady = false;
  function makeRescue(level, auto) {
    var mode = qs.get('automode') || (game.index === 0 && !game.results[level.id] ? 'bait' : 'solve');
    var inst = PR.create({ level: level, materials: MATERIALS, params: PARAMS, art: art, auto: auto ? mode : false,
      autoRetry: false, hand: true, onEvent: eventSite });
    return inst;
  }
  function eventSite(ev) {
    ev.scene = game.scene;
    if (ev.kind === 'pull') { game.pulse = { pin: ev.pin, f: 0 }; }
    if (ev.kind === 'foeKill' || ev.kind === 'heroHit') game.shake(ev.kind === 'heroHit' ? 5 : 3, 14);
    if (ev.kind === 'win' || ev.kind === 'fail') endLevel(ev);
    var name = 'on' + ev.kind.charAt(0).toUpperCase() + ev.kind.slice(1);
    game.addons.forEach(function (a) { try { if (a.onEvent) a.onEvent(ev, game); if (a[name]) a[name](ev, game); } catch (e) { console.error('[addon]', e); } });
    if (ev.kind === 'foeKill' || ev.kind === 'heroHit' || ev.kind === 'bite') {
      var an = game.anchor(ev.kind === 'foeKill' ? ev.foe : 'hero');
      var hit = { kind: ev.kind === 'foeKill' ? 'burn' : (ev.cause === 'foe' || ev.kind === 'bite' ? 'bite' : 'burn'), target: ev.kind === 'foeKill' ? ev.foe : 'hero', from: ev.kind === 'foeKill' ? ev.by : (ev.foe || ev.cause), x: an ? an.x : 0, y: an ? an.top : 0, crit: false, t: ev.t };
      game.addons.forEach(function (a) { try { if (a.onHit) a.onHit(hit, game); } catch (e) { console.error('[addon]', e); } });
    }
  }
  function hook(name, a1, a2) { game.addons.forEach(function (a) { try { if (a[name]) a[name](a1, a2 === undefined ? game : a2, game); } catch (e) { console.error('[addon]', e); } }); }

  // === 4. Scenes: title -> play (card on win / fail) -> next ... -> end -> title ================================
  var card = null, sceneT = 0, pauseOpen = false, sel = 0, titleDemo = null;
  function setScene(s) { var prev = game.scene; game.scene = s; sceneT = 0; if (prev !== s) { hook('onScene', s); if (prev === 'title') hook('onWindow', { id: 'title', open: false }); if (s === 'title' || s === 'end') hook('onWindow', { id: s, open: true }); if (prev === 'end') hook('onWindow', { id: 'end', open: false }); } }
  function startLevel(i) {
    i = Math.max(0, Math.min(game.levels.length - 1, i | 0)); game.index = i; sel = 0; closeCard();
    game.P = makeRescue(game.levels[i], game.autoplay.on); setScene('play'); pauseOpen = false;
    hook('onLevel', { id: game.levels[i].id, index: i, name: game.levels[i].name });
  }
  function newGame() { game.results = {}; hook('onNewGame'); startLevel(levelParam()); }
  function levelParam() { var l = qs.get('level'); if (!l) return 0; for (var i = 0; i < game.levels.length; i++) if (String(game.levels[i].id) === l) return i; return Math.max(0, Math.min(game.levels.length - 1, (+l || 1) - 1)); }
  function endLevel(ev) {
    var lv = game.levels[game.index];
    if (ev.kind === 'win') { var prev = game.results[lv.id]; game.results[lv.id] = { won: true, gems: ev.collected, need: ev.need, gold: ev.gold, pulls: ev.pulls.length }; }
    else if (!game.results[lv.id]) game.results[lv.id] = { won: false };
    openCard(ev.kind === 'win' ? 'win' : 'fail', ev);
  }
  function openCard(kind, ev) { card = { kind: kind, ev: ev, t: 0, delay: kind === 'win' ? 900 : 700 }; }
  function closeCard() { if (card && card.shown) hook('onWindow', { id: card.kind === 'win' ? 'win' : 'fail', open: false }); card = null; }
  function nextLevel() { if (game.index + 1 < game.levels.length) startLevel(game.index + 1); else endGame(); }
  function retry(by) { closeCard(); if (game.P) { game.P.retry(by || 'player'); if (game.autoplay.on) game.P.setAuto('solve'); } hook('onRetry', { by: by || 'player' }); }
  function endGame() {
    closeCard(); var won = game.levels.filter(function (l) { return game.results[l.id] && game.results[l.id].won; }).length, gems = 0;
    Object.keys(game.results).forEach(function (k) { gems += game.results[k].gems || 0; });
    game.lastEnd = { won: won, of: game.levels.length, gems: gems }; setScene('end'); hook('onEnd', game.lastEnd);
  }
  function sceneAuto() {
    if (!game.autoplay.on) return;
    if (game.scene === 'title' && sceneT > 1400) newGame();
    else if (game.scene === 'play' && card && card.shown && card.t > (card.kind === 'win' ? 1500 : 900)) { if (card.kind === 'win') nextLevel(); else retry('bot'); }
    else if (game.scene === 'end' && sceneT > 10000) setScene('title');
  }

  // === 5. Main tick (one fixed 60 Hz step) ======================================================================
  var hitStop = 0, shake = { px: 0, f: 0, n: 0 };
  game.hitStop = function (frames) { hitStop = Math.max(hitStop, frames | 0); };
  game.shake = function (px, frames) { shake = { px: px, f: frames, n: frames }; };
  game.pause = function (on) { pauseOpen = !!on; hook('onWindow', { id: 'pause', open: pauseOpen }); };
  var queue = [];
  function tick() {
    game.clock.frame++; var dt = STEP;
    // input chain: each queued key goes to the addons first; the first that returns true consumes it
    while (queue.length) { var k = queue.shift(), used = false; for (var a = 0; a < game.addons.length && !used; a++) { try { used = game.addons[a].onKey && game.addons[a].onKey(k, game) === true; } catch (e) { console.error('[addon]', e); } } if (!used) handleKey(k); }
    var frozen = pauseOpen || hitStop > 0; if (hitStop > 0) hitStop--;
    if (shake.f > 0) shake.f--;
    sceneT += STEP;
    if (game.scene === 'title' && titleDemo) titleDemo.update(STEP);
    if (game.scene === 'play' && game.P && !frozen) { game.P.update(STEP); game.clock.ms += STEP; }
    if (card) { card.t += STEP; if (!card.shown && card.t >= card.delay) { card.shown = true; card.t = 0; hook('onWindow', { id: card.kind === 'win' ? 'win' : 'fail', open: true }); } }
    sceneAuto();
    var info = { dt: frozen ? 0 : dt, frozen: frozen };
    game.addons.forEach(function (a) { try { if (a.update) a.update(game, info); } catch (e) { console.error('[addon]', e); } });
  }

  // === 6. Drawing ================================================================================================
  var view = { w: 360, h: 640, dpr: 1 }, LAY = null;
  function layout() {
    var w = view.w, h = view.h, portrait = h >= w * 1.15, top = portrait ? 104 : 96, bottom = portrait ? 58 : 44;
    var size = PR.GW * PR.CELL, hh = PR.GH * PR.CELL;
    var s = Math.min((w - (portrait ? 8 : 24)) / size, (h - top - bottom) / hh);
    var fw = size * s, fh = hh * s, fx = Math.round((w - fw) / 2), fy = Math.round(top + (h - top - bottom - fh) / 2);
    var strip = { x: 8, y: 8, w: w - 16, h: 44 };
    var meter = { x: Math.max(8, fx + 6), y: 58, w: Math.min(200, fw * 0.55), h: 38 };
    var retryB = { x: Math.min(w - 50, fx + fw - 50), y: 54, w: 40, h: 40 };
    var hint = { x: Math.max(8, fx), y: h - bottom + 6, w: Math.min(w - 16, fw), h: bottom - 12 };
    LAY = { portrait: portrait, field: { x: fx, y: fy, w: fw, h: fh, s: s }, strip: strip, meter: meter, retry: retryB, hint: hint };
    return LAY;
  }
  game.view = function () { return { w: view.w, h: view.h, dpr: view.dpr, field: LAY && LAY.field, portrait: LAY && LAY.portrait }; };
  game.fieldRect = function () { var f = (LAY || layout()).field; return { x: f.x, y: f.y, w: f.w, h: f.h }; };
  game.worldToScreen = function (x, y) { var f = (LAY || layout()).field; return { x: f.x + x * f.s, y: f.y + y * f.s }; };
  game.screenToWorld = function (x, y) { var f = (LAY || layout()).field; return { x: (x - f.x) / f.s, y: (y - f.y) / f.s }; };
  game.anchor = function (id) { if (!game.P) return null; var a = game.P.anchor(id); if (!a) return null; var f = (LAY || layout()).field;
    return { x: f.x + a.x * f.s, y: f.y + a.y * f.s, top: f.y + a.top * f.s, left: f.x + a.left * f.s, w: a.w * f.s, h: a.h * f.s, footY: f.y + a.footY * f.s, alive: a.alive, state: a.state, world: a }; };
  game.unitRects = function () { if (!game.P || game.scene !== 'play') return []; return game.P.actors().filter(function (a) { return a.alive || a.id === 'hero'; }).map(function (a) { var r = game.anchor(a.id); return { id: a.id, x: r.left, y: r.top, w: r.w, h: r.h }; }); };
  game.uiRects = function () {
    var L = LAY || layout(), out = [];
    if (game.scene === 'play') { out.push(Object.assign({ name: 'strip' }, L.strip)); if (game.flags.builtinHud) { out.push(Object.assign({ name: 'meter' }, L.meter)); out.push(Object.assign({ name: 'retry' }, L.retry)); }
      if (hintText()) out.push(Object.assign({ name: 'hint' }, L.hint)); if (card && card.shown && game.flags.builtinCards) out.push(Object.assign({ name: card.kind }, cardRect(true))); if (pauseOpen) out.push(Object.assign({ name: 'pause' }, cardRect())); }
    if (game.scene === 'title') out.push(Object.assign({ name: 'title' }, titleRect()));
    if (game.scene === 'end') { var er = cardRect(); out.push({ name: 'end', x: er.x - 12, y: er.y - 16, w: er.w + 24, h: er.h + 36 }); }
    return out;
  };
  function cardRect(forCard) { var L = LAY || layout(), f = L.field, w = Math.min(300, view.w - 32), h = 196, y = Math.round(f.y + f.h * 0.3);
    if (forCard && game.P && game.scene === 'play') {   // a win / fail card never sits on her: when she is up in the tower, it opens below her
      var an = game.anchor('hero'); if (an && an.footY > y - 8 && an.top < y + h + 8) { var below = Math.round(an.footY + 14), above = Math.round(an.top - h - 22); y = below + h <= f.y + f.h ? below : Math.max(f.y + 4, above); } }
    return { x: Math.round((view.w - w) / 2), y: y, w: w, h: h }; }
  function titleRect() { var w = Math.min(340, view.w - 32); return { x: Math.round((view.w - w) / 2), y: Math.round(view.h * 0.16), w: w, h: 150 }; }
  function hintText() {
    if (game.scene !== 'play' || !game.P || !game.flags.builtinHint) return '';
    var st = game.P.state(), lv = game.levels[game.index];
    if (card && card.kind === 'fail' && lv.hint && game.P.state().attempt >= 0) return 'Tip: ' + lv.hint;
    if (st.phase === 'play' && !st.pulls.length) return game.index === 0 ? 'Tap a pin to pull it out.' : (lv.name ? lv.name + ': which pin first?' : 'Which pin first?');
    if (st.hint) return 'Tip: ' + (lv.hint || 'try another order');
    if (st.phase === 'play' && !st.auto && st.busyMs >= 700) return 'Wait for it to settle...';   // a pour or a reaction is still going: pulling now is a gamble
    return '';
  }
  var INK = '#2e1b33', CREAM = '#fff6dc', GOLD = '#ffd25a';
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function panel(x, y, w, h, r, fill) {
    g.save(); g.fillStyle = 'rgba(20,8,30,0.35)'; rr(x + 2, y + 4, w, h, r); g.fill();
    var gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, fill ? fill[0] : '#5a3768'); gr.addColorStop(1, fill ? fill[1] : '#3a2046');
    g.fillStyle = gr; rr(x, y, w, h, r); g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
    g.strokeStyle = 'rgba(255,220,150,0.55)'; g.lineWidth = 1.5; rr(x + 3, y + 3, w - 6, h - 6, Math.max(2, r - 3)); g.stroke(); g.restore();
  }
  var FONT = '"Trebuchet MS", "Avenir Next", "Segoe UI", system-ui, sans-serif';
  function text(s, x, y, size, color, align, weight, outline) {
    g.save(); g.font = (weight || 800) + ' ' + size + 'px ' + FONT; g.textAlign = align || 'center'; g.textBaseline = 'middle';
    if (outline !== false) { g.lineJoin = 'round'; g.lineWidth = Math.max(3, size * 0.22); g.strokeStyle = INK; g.strokeText(s, x, y); }
    g.fillStyle = color || CREAM; g.fillText(s, x, y); g.restore();
  }
  function fitText(s, maxW, size) { g.font = '700 ' + size + 'px ' + FONT; while (size > 10 && g.measureText(s).width > maxW) { size--; g.font = '700 ' + size + 'px ' + FONT; } return size; }
  function wrap(s, maxW, size) { g.font = '700 ' + size + 'px ' + FONT; var words = s.split(' '), lines = [], cur = ''; words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }); if (cur) lines.push(cur); return lines; }
  function img(rec) { return rec && rec.img && rec.img.complete && rec.img.naturalWidth ? rec.img : null; }
  function drawBackdrop() {
    var b = art && img(art.backdrop);
    if (b) { var s = Math.max(view.w / b.naturalWidth, view.h / b.naturalHeight); g.drawImage(b, (view.w - b.naturalWidth * s) / 2, (view.h - b.naturalHeight * s) / 2, b.naturalWidth * s, b.naturalHeight * s); }
    else { g.fillStyle = '#5a6fa8'; g.fillRect(0, 0, view.w, view.h); }
    g.fillStyle = 'rgba(30,14,48,0.38)'; g.fillRect(0, 0, view.w, view.h);
  }
  function drawWorld(inst, L) {
    var f = L.field, sx = 0, sy = 0;
    if (shake.f > 0) { var k = shake.f / shake.n; sx = Math.sin(game.clock.frame * 2.1) * shake.px * k; sy = Math.cos(game.clock.frame * 2.9) * shake.px * k * 0.6; }
    g.save(); g.translate(f.x + sx, f.y + sy);
    // a soft frame so the cut-away tower sits on the page
    g.fillStyle = 'rgba(20,8,30,0.45)'; rr(-6, -4, f.w + 12, f.h + 12, 14); g.fill();
    g.save(); rr(0, 0, f.w, f.h, 10); g.clip();
    inst.drawWorld(g, 0, 0, f.s);
    g.save(); g.scale(f.s, f.s); game.addons.forEach(function (a) { try { if (a.draw) a.draw(g, 'world', game); } catch (e) { console.error('[addon]', e); } }); g.restore();
    g.restore(); g.lineWidth = 3; g.strokeStyle = INK; rr(0, 0, f.w, f.h, 10); g.stroke();
    g.restore();
  }
  function drawStrip(L) {
    var s = L.strip, n = game.levels.length, d = Math.min(40, (s.w - 8) / n - 4), gap = Math.min(10, (s.w - n * d) / (n + 1)), x0 = s.x + (s.w - (n * d + (n - 1) * gap)) / 2, plate = art && art.props && img(art.props.plate), stone = art && art.props && img(art.props['stone-c']);
    game._stripCells = [];
    for (var i = 0; i < n; i++) {
      var x = x0 + i * (d + gap), y = s.y + (s.h - d) / 2, lv = game.levels[i], r = game.results[lv.id], cur = i === game.index && game.scene === 'play', open = unlocked(i);
      game._stripCells.push({ i: i, x: x, y: y, w: d, h: d });
      if (cur) { g.fillStyle = 'rgba(255,220,120,0.45)'; g.beginPath(); g.arc(x + d / 2, y + d / 2, d * 0.62, 0, 6.283); g.fill(); }
      g.save(); g.globalAlpha = open ? 1 : 0.5;
      if (plate) g.drawImage(plate, x, y, d, d); else { g.fillStyle = '#8a5a30'; g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2, 0, 6.283); g.fill(); }
      text(String(i + 1), x + d / 2, y + d / 2 + 1, Math.round(d * 0.46), cur ? GOLD : CREAM);
      if (r && r.won && stone) g.drawImage(stone, x + d * 0.62, y + d * 0.58, d * 0.46, d * 0.46);
      g.restore();
    }
  }
  function unlocked(i) { if (i === 0 || qs.get('unlock') === '1') return true; var p = game.levels[i - 1]; return !!(game.results[p.id] && game.results[p.id].won) || !!(game.results[game.levels[i].id]); }
  function drawHud(L) {
    var inst = game.P, st = inst.state(), m = L.meter, chest = art && art.props && img(art.props.chest);
    panel(m.x, m.y, m.w, m.h, m.h / 2);
    if (chest) g.drawImage(chest, m.x - 2, m.y - 8, m.h * 1.2 * 180 / 197, m.h * 1.2);
    var bx = m.x + m.h * 1.2, bw = m.w - m.h * 1.2 - 14, by = m.y + m.h / 2 + 2, f = Math.min(1, st.collected / Math.max(1, st.need));
    g.fillStyle = '#1c0f24'; rr(bx, by, bw, 10, 5); g.fill();
    if (f > 0) { var gr = g.createLinearGradient(0, by, 0, by + 10); gr.addColorStop(0, '#ffe98a'); gr.addColorStop(1, '#ff9a22'); g.fillStyle = gr; rr(bx, by, Math.max(10, bw * f), 10, 5); g.fill(); }
    text(st.collected + ' / ' + st.need, bx + bw, m.y + 11, 13, f >= 1 ? GOLD : CREAM, 'right', 800);
    text('SUNSTONES', bx, m.y + 11, 10, '#f3d7a8', 'left', 800, false);
    var r = L.retry; panel(r.x, r.y, r.w, r.h, r.w / 2);
    g.save(); g.strokeStyle = CREAM; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.arc(r.x + r.w / 2, r.y + r.h / 2, 9.5, -0.5, 4.3); g.stroke();
    var ax = r.x + r.w / 2 + Math.cos(-0.5) * 9.5, ay = r.y + r.h / 2 + Math.sin(-0.5) * 9.5; g.fillStyle = CREAM; g.beginPath(); g.moveTo(ax + 5, ay + 1); g.lineTo(ax - 4, ay - 4); g.lineTo(ax - 1, ay + 6); g.closePath(); g.fill(); g.restore();
    // keyboard selection ring on a pin
    if (game.keyboard && st.phase === 'play') { var ids = st.pins.filter(function (p) { return p.state === 'in'; }).map(function (p) { return p.id; }); if (ids.length) { var id = ids[sel % ids.length], a = game.anchor(id); if (a) { g.save(); g.strokeStyle = GOLD; g.lineWidth = 2.5; g.setLineDash([6, 4]); rr(a.left - 4, a.top - 4, a.w + 8, a.h + 8, 8); g.stroke(); g.restore(); } } }
  }
  function drawHint(L) {
    var s = hintText(); if (!s) return; var h = L.hint, size = fitText(s, h.w - 24, 15), lines = wrap(s, h.w - 24, size);
    if (lines.length > 2) { size = 12; lines = wrap(s, h.w - 24, size); }
    panel(h.x, h.y, h.w, h.h, 12, ['#4a2d57', '#2f1a3a']);
    lines.slice(0, 2).forEach(function (ln, i) { text(ln, h.x + h.w / 2, h.y + h.h / 2 + (i - (Math.min(2, lines.length) - 1) / 2) * (size + 3), size, CREAM, 'center', 700, false); });
  }
  function drawCard() {
    if (!card || !card.shown || !game.flags.builtinCards) return;
    var r = cardRect(true), win = card.kind === 'win', e = Math.min(1, card.t / 220), k = 1 - Math.pow(1 - e, 3), sc = 0.8 + 0.2 * k + (e < 1 ? 0 : 0);
    g.save(); g.globalAlpha = Math.min(1, e * 1.4); g.translate(r.x + r.w / 2, r.y + r.h / 2); g.scale(sc, sc); g.translate(-(r.x + r.w / 2), -(r.y + r.h / 2));
    panel(r.x, r.y, r.w, r.h, 18, win ? ['#6a4a2a', '#3f2a1a'] : ['#5a3768', '#331d40']);
    // ribbon title
    var rw = r.w + 24, ry = r.y - 16; g.fillStyle = win ? '#e8a12a' : '#c24a5a'; rr(r.x - 12, ry, rw, 40, 10); g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
    text(win ? 'Rescued!' : 'Oops!', r.x + r.w / 2, ry + 21, 26, CREAM);
    var who = win ? art && art.keeper && art.keeper.cheer : art && art.keeper && art.keeper[card.ev.cause === 'foe' || card.ev.cause === 'water' ? 'startled' : 'scorched'];
    if (who && img(who)) { var hh = 92, ww = hh * who.w / who.h; g.drawImage(who.img, r.x + 18, r.y + r.h - hh - 50, ww, hh); }
    var tx = r.x + r.w * 0.62;
    if (win) { text(card.ev.collected + ' sunstones', tx, r.y + 52, 18, GOLD); text('needed ' + card.ev.need, tx, r.y + 72, 12, '#f3d7a8', 'center', 700, false); text(card.ev.pulls.length + (card.ev.pulls.length === 1 ? ' pin' : ' pins') + ', floor ' + (game.index + 1), tx, r.y + 94, 13, CREAM, 'center', 700, false); }
    else { var lines = wrap(CAUSE[card.ev.cause] || 'Try another order.', r.w * 0.55, 15); lines.forEach(function (ln, i) { text(ln, tx, r.y + 60 + i * 20, 15, CREAM, 'center', 700, false); });
      var np = (card.ev.pulls || []).length; text(np + (np === 1 ? ' pin' : ' pins') + ', try ' + ((game.P ? game.P.state().attempt : 0) + 1), tx, r.y + 72 + lines.length * 20, 12, '#d9b8e8', 'center', 700, false);
      text('Another order?', tx, r.y + 92 + lines.length * 20, 13, '#f3d7a8', 'center', 700, false); }
    var b = { x: r.x + 24, y: r.y + r.h - 44, w: r.w - 48, h: 34 }; card.button = b;
    var pul = 1 + 0.04 * Math.sin(card.t / 140);
    g.save(); g.translate(b.x + b.w / 2, b.y + b.h / 2); g.scale(pul, pul); g.translate(-(b.x + b.w / 2), -(b.y + b.h / 2));
    panel(b.x, b.y, b.w, b.h, 17, win ? ['#7cc85a', '#3f8a33'] : ['#ffb347', '#d9771f']);
    text(win ? (game.index + 1 < game.levels.length ? 'Next floor' : 'Finish') : 'Try again', b.x + b.w / 2, b.y + b.h / 2 + 1, 17, CREAM);
    g.restore(); g.restore();
  }
  function drawPause() { if (!pauseOpen) return; var r = cardRect(); g.fillStyle = 'rgba(20,8,30,0.5)'; g.fillRect(0, 0, view.w, view.h); panel(r.x, r.y, r.w, r.h, 18); text('Paused', r.x + r.w / 2, r.y + 40, 26, GOLD); text('X: back to the game', r.x + r.w / 2, r.y + 90, 14, CREAM, 'center', 700, false); text('Esc twice: title', r.x + r.w / 2, r.y + 116, 14, CREAM, 'center', 700, false); }
  function drawTitle() {
    var r = titleRect(), f = (LAY || layout()).field;
    if (titleDemo) { g.save(); g.globalAlpha = 0.95; drawWorld(titleDemo, LAY); g.restore(); }
    g.fillStyle = 'rgba(20,8,30,0.35)'; g.fillRect(0, 0, view.w, view.h);
    panel(r.x, r.y, r.w, r.h, 22, ['#6a4a2a', '#3f2a1a']);
    text('Lamplight', r.x + r.w / 2, r.y + 44, 32, GOLD); text('Rescue', r.x + r.w / 2, r.y + 80, 32, GOLD);
    text('Pull the pins. Save the lamplighter.', r.x + r.w / 2, r.y + 118, 14, CREAM, 'center', 700, false);
    var cheer = art && art.keeper && art.keeper.cheer; if (cheer && img(cheer)) { var hh = 64, ww = hh * cheer.w / cheer.h; g.drawImage(cheer.img, r.x + r.w - ww - 6, r.y + 10, ww, hh); }
    var imp = art && art.imp && art.imp.idle; if (imp && img(imp)) { var ih = 40, iw = ih * imp.w / imp.h; g.drawImage(imp.img, r.x + 10, r.y + 34, iw, ih); }   // the imp natively faces right: toward her
    var a = 0.6 + 0.4 * Math.sin(sceneT / 260); g.save(); g.globalAlpha = a; text(touch ? 'Tap to play' : 'Tap or press Z to play', view.w / 2, Math.min(view.h - 40, f.y + f.h * 0.82), 20, CREAM); g.restore();
  }
  function drawEnd() {
    var r = cardRect(), e = game.lastEnd || { won: 0, of: 0, gems: 0 }, cx = r.x + r.w / 2;
    g.fillStyle = 'rgba(20,8,30,0.45)'; g.fillRect(0, 0, view.w, view.h);
    // a slow burst of warm rays behind the card
    g.save(); g.translate(cx, r.y + r.h / 2); g.globalCompositeOperation = 'lighter'; var rl = Math.max(view.w, view.h) * 0.6, rg = g.createRadialGradient(0, 0, 10, 0, 0, rl); rg.addColorStop(0, 'rgba(255,210,120,0.28)'); rg.addColorStop(0.7, 'rgba(255,160,60,0.05)'); rg.addColorStop(1, 'rgba(255,160,60,0)'); g.fillStyle = rg;
    for (var i = 0; i < 14; i++) { var an = sceneT / 4000 + i * Math.PI / 7; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(an - 0.11) * rl, Math.sin(an - 0.11) * rl); g.lineTo(Math.cos(an + 0.11) * rl, Math.sin(an + 0.11) * rl); g.closePath(); g.fill(); }
    g.restore();
    panel(r.x, r.y, r.w, r.h + 20, 18, ['#6a4a2a', '#3f2a1a']);
    var rw = r.w + 24, ry = r.y - 16; g.fillStyle = '#e8a12a'; rr(r.x - 12, ry, rw, 40, 10); g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
    text(e.won === e.of ? 'Tower rescued!' : 'Tower cleared', cx, ry + 21, 24, CREAM);
    var cheer = art && art.keeper && art.keeper.cheer; if (cheer && img(cheer)) { var hh = 92; g.drawImage(cheer.img, r.x + 16, r.y + 34, hh * cheer.w / cheer.h, hh); }
    var stone = art && art.props && img(art.props['stone-a']);
    text(e.won + ' / ' + e.of + ' floors', r.x + r.w * 0.64, r.y + 56, 18, CREAM); text(e.gems + ' sunstones', r.x + r.w * 0.64, r.y + 88, 18, GOLD);
    if (stone) for (var k = 0; k < 5; k++) { var bob = Math.sin(sceneT / 260 + k) * 2; g.drawImage(stone, r.x + r.w * 0.64 - 40 + k * 18, r.y + 112 + bob, 14, 11); }   // a row of sunstones under the count, never over the text
    var b = { x: r.x + 24, y: r.y + r.h - 34, w: r.w - 48, h: 38 }, pul = 1 + 0.04 * Math.sin(sceneT / 140);
    g.save(); g.translate(b.x + b.w / 2, b.y + b.h / 2); g.scale(pul, pul); g.translate(-(b.x + b.w / 2), -(b.y + b.h / 2));
    panel(b.x, b.y, b.w, b.h, 19, ['#7cc85a', '#3f8a33']); text('Play again', b.x + b.w / 2, b.y + b.h / 2 + 1, 18, CREAM); g.restore();
  }
  function layers(name) { game.addons.forEach(function (a) { try { if (a.draw) a.draw(g, name, game); } catch (e) { console.error('[addon]', e); } }); }
  function render() {
    var L = layout();
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1a0f22'; g.fillRect(0, 0, cv.width, cv.height);
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    drawBackdrop();
    if (game.scene === 'play' && game.P) {
      drawWorld(game.P, L); layers('fx');
      drawStrip(L); if (game.flags.builtinHud) drawHud(L); drawHint(L); layers('hud');
      drawCard(); drawPause();
    } else if (game.scene === 'title') { drawTitle(); layers('hud'); }
    else if (game.scene === 'end') { drawStrip(L); drawEnd(); layers('hud'); }
    layers('overlay');
    game.addons.forEach(function (a) { try { if (a.drawUI) a.drawUI(g, game); } catch (e) { console.error('[addon]', e); } });
  }
  game.render = render;

  // === 7. Input ==================================================================================================
  var touch = false;
  function handleKey(k) {
    if (typeof k === 'object' && k && k.tap) { tapAt(k.x, k.y); return; }   // taps first: a card, the retry button, the strip, a pin
    if (k === 'auto') { game.autoplay.on = !game.autoplay.on; if (game.P) game.P.setAuto(game.autoplay.on ? 'solve' : false); return; }
    if (game.scene === 'title') { if (k === 'ok') newGame(); return; }
    if (game.scene === 'end') { if (k === 'ok') setScene('title'); return; }
    if (game.scene !== 'play' || !game.P) return;
    if (k === 'back') { if (pauseOpen) { game.pause(false); setScene('title'); } else game.pause(true); return; }
    if (k === 'pause') { game.pause(!pauseOpen); return; }
    if (pauseOpen) return;
    if (k === 'retry' && !(card && card.shown && card.kind === 'win')) { retry('player'); return; }   // an instant retry, even before the card opens
    if (card && card.shown) { if (k === 'ok' || k === 'retry' || k === 'next') { if (card.kind === 'win') nextLevel(); else retry('player'); } return; }
    if (card) return;
    if (k === 'retry') { retry('player'); return; }
    var st = game.P.state(), ids = st.pins.filter(function (p) { return p.state === 'in'; }).map(function (p) { return p.id; });
    if (k === 'left' || k === 'up') { game.keyboard = true; sel = (sel + ids.length - 1) % Math.max(1, ids.length); game.P.input(); return; }
    if (k === 'right' || k === 'down') { game.keyboard = true; sel = (sel + 1) % Math.max(1, ids.length); game.P.input(); return; }
    if (k === 'ok' && ids.length) { var id = ids[sel % ids.length]; pullPin(id); return; }
  }
  function pullPin(id) { if (game.autoplay.on) { game.autoplay.on = false; } game.P.pull(id, 'player'); sel = 0; }
  function tapAt(x, y) {
    var L = LAY || layout();
    if (game.scene !== 'play') return;
    if (pauseOpen) { game.pause(false); return; }
    if (card && card.shown) { if (card.kind === 'win') nextLevel(); else retry('player'); return; }   // the whole card is the button
    if (inRect(x, y, L.retry) && game.flags.builtinHud) { retry('player'); return; }
    if (game._stripCells) for (var i = 0; i < game._stripCells.length; i++) { var c = game._stripCells[i]; if (inRect(x, y, c) && unlocked(c.i)) { startLevel(c.i); return; } }
    var w = game.screenToWorld(x, y), slop = Math.max(7, 24 / L.field.s), id = game.P.pinAt(w.x, w.y, slop);
    if (id != null) { game.keyboard = false; pullPin(id); } else game.P.input();
  }
  function inRect(x, y, r) { return r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
  var KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down', z: 'ok', Z: 'ok', Enter: 'ok', ' ': 'ok', r: 'retry', R: 'retry', n: 'next', x: 'pause', X: 'pause', Escape: 'back', p: 'auto', P: 'auto' };
  window.addEventListener('keydown', function (e) { var k = KEYMAP[e.key]; if (!k || e.repeat) return; e.preventDefault(); game.held[k] = true; queue.push(k); });
  window.addEventListener('keyup', function (e) { var k = KEYMAP[e.key]; if (k) game.held[k] = false; });
  cv.addEventListener('pointerdown', function (e) { e.preventDefault(); if (e.pointerType === 'touch') touch = true; var r = cv.getBoundingClientRect(); var x = e.clientX - r.left, y = e.clientY - r.top;
    if (game.scene === 'title' || game.scene === 'end') { queue.push('ok'); return; } queue.push({ tap: true, x: x, y: y }); });
  game.press = function (k) { queue.push(k); };

  // === 8. Boot ===================================================================================================
  function fit() {
    var dpr = Math.min(3, window.devicePixelRatio || 1); cv.style.width = '0px';
    var w = Math.max(280, Math.min(document.getElementById('stage').clientWidth || window.innerWidth, 1600)), h = Math.max(420, Math.min(window.innerHeight - (window.innerWidth < 720 ? 40 : 56), 1000));
    if (w > h * 1.6) w = Math.round(h * 1.6);
    view = { w: w, h: h, dpr: dpr }; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; layout();
    if (FROZEN && game.scene !== 'boot') render();
  }
  window.addEventListener('resize', fit);
  game.step = function (n) { for (var i = 0; i < (n || 1); i++) tick(); };
  game.state = function () {
    var s = { scene: game.scene, level: game.levels[game.index] && String(game.levels[game.index].id), index: game.index, levels: game.levels.length, auto: game.autoplay.on, paused: pauseOpen,
      card: card ? { kind: card.kind, shown: !!card.shown } : null, solved: Object.keys(game.results).filter(function (k) { return game.results[k].won; }).length, frame: game.clock.frame };
    if (game.P && game.scene === 'play') { var p = game.P.state(); s.rescue = { phase: p.phase, cause: p.cause, pulls: p.pulls, collected: p.collected, need: p.need, hero: p.hero, foes: p.foes, pins: p.pins, counts: p.counts, attempt: p.attempt, hint: p.hint, hand: p.hand }; }
    return s;
  };
  window.__state = function () { var s = game.state(); s.t = Math.round(game.clock.frame * STEP); s.actors = game.P && game.scene === 'play' ? game.P.actors() : []; return s; };
  var holds = 0; game.holdBoot = function () { holds++; var done = false; return function () { if (done) return; done = true; holds--; if (!holds) boot(); }; };
  function boot() {
    if (game.booted) return; game.booted = true;
    fit();
    titleDemo = PR.create({ level: game.levels[0], params: PARAMS, art: art, auto: 'solve', scenery: true, hand: false });
    setScene('title');
    if (qs.has('level') && !AUTO0 && !FROZEN) newGame();
    if (FROZEN) {
      var n = Math.round(FREEZE_T / STEP); if (qs.has('level')) newGame(); for (var i = 0; i < n; i++) tick();
      render(); document.documentElement.setAttribute('data-state', JSON.stringify(game.state())); window.__frozen = true; return;
    }
    var acc = 0, last = performance.now();
    function loop(now) { acc += Math.min(250, now - last); last = now; while (acc >= STEP) { tick(); acc -= STEP; } render(); requestAnimationFrame(loop); }
    requestAnimationFrame(loop);
  }
  var release = game.holdBoot();
  PR.loadArt(window.GameDNA_PinArt, function (a) { art = a; artReady = true; window.addEventListener('DOMContentLoaded', function () {}); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', release); else setTimeout(release, 0); });
})();
