/* The Sunken Abbey: the A-25 expedition-crawl starter. A complete game on GameDNA_ExpeditionCrawl (module above, verbatim), A-24
 * GameDNA_RankPositions (rank-positions.js beside this file) and the gothic skin. Sections: search for "=== n.". */
(function () {
  'use strict';
  var X = window.GameDNA_ExpeditionCrawl, STEP = 1000 / 60;

  /* === 1. Config and content =========================================================================================== */
  var Q = new URLSearchParams(location.search);
  function qn(k, d) { var v = Q.get(k); return v == null || v === '' || isNaN(+v) ? d : +v; }
  var SEED = qn('seed', 13), T_MS = Q.has('t') ? qn('t', 0) : -1, FREEZE = Q.get('freeze') === '1', SPEED = Math.max(0.25, Math.min(4, qn('speed', 1)));
  var AUTO0 = Q.get('auto') === '1' || (T_MS >= 0 && Q.get('auto') !== '0');
  var PARAMS = {}; ['walkSpeed', 'lightPerSeg', 'torchLight', 'surprise', 'scout', 'flee', 'speed'].forEach(function (k) { if (Q.has(k)) PARAMS[k] = qn(k, undefined); });
  if (Q.get('corpses')) PARAMS.corpses = Q.get('corpses');
  var RESULT_HOLD = 10000;   // autoplay returns to the title this long after the results appear

  /* === 2. Game object: the public surface and extension points ========================================================= */
  var canvas, ctx, dpr = 1, W = 1280, H = 720, keyQ = [], ptrQ = [], sceneT = 0, endInfo = null;
  var content = { skills: {}, classes: {}, enemies: {}, packs: {}, curios: {}, traps: {}, events: {}, party: null };
  var game = window.GAME = {
    addons: [], held: {}, flags: { builtinNumbers: true, builtinLight: true, builtinFlash: true },
    autoplay: { on: AUTO0 }, clock: { frame: 0, runFrame: 0, paused: false }, scene: 'title', seed: SEED, I: null, runs: 0, results: '',
    shop: { gold: X.SHOP.gold, cart: { torch: X.SHOP.kit.torch, food: X.SHOP.kit.food, key: X.SHOP.kit.key }, sel: 0 },
    content: content, layout: null, holds: 0,
    // content (call in the ADDONS SLOT, before boot): every table is data, merged over the module's built-ins
    addSkill: function (id, def) { content.skills[id] = def; return game; },
    addClass: function (id, def, o) { content.classes[id] = def; if (o && o.replace) game.setParty(partyNow().map(function (p) { return p.cls === o.replace ? { cls: id, name: o.name || def.name } : p; })); return game; },
    addEnemy: function (id, def) { content.enemies[id] = def; return game; },
    addPack: function (tier, pack) { var base = content.packs[tier] || (X.PACKS[tier] || []).slice(); base.push(pack.slice()); content.packs[tier] = base; return game; },
    setPacks: function (tier, packs) { content.packs[tier] = packs.map(function (p) { return p.slice(); }); return game; },
    addCurio: function (id, def) { content.curios[id] = def; return game; },
    addEvent: function (table, ev) { var base = content.events[table] || (X.EVENTS[table] || []).slice(); base.push(ev); content.events[table] = base; return game; },
    setParty: function (list) { content.party = list.map(function (p) { return { cls: p.cls, name: p.name }; }); return game; },
    holdBoot: function () { game.holds++; var done = false; return function () { if (done) return; done = true; game.holds--; maybeBoot(); }; },
    // reading
    state: function () { var s = game.I ? game.I.state() : {}; s.scene = game.scene; s.runs = game.runs; s.results = game.results; s.auto = game.autoplay.on; return s; },
    anchor: function (id) { return game.I ? game.I.anchor(id) : null; },
    unitRects: function () { return game.I && game.scene === 'play' ? game.I.unitRects() : []; },
    uiRects: function () { return (game.I && game.scene === 'play' ? game.I.uiRects() : []).concat(sceneRects); },
    barSlot: function (id) { return game.I ? game.I.barSlot(id) : null; },
    viewRect: function () { return game.layout ? game.layout.view : null; },
    // helpers
    shake: function (px) { if (!game.flags.reduced) shakeAmp = Math.max(shakeAmp, px); }, flash: function (color, frames, alpha) { flashFx = { color: color, n: frames || 6, a: alpha == null ? 0.3 : alpha, t: 0 }; },
    hitStop: function (frames) { hitStopN = Math.max(hitStopN, frames | 0); }, hitStopMs: function (ms) { game.hitStop(Math.round(ms / STEP)); },
    pause: function (on) { game.clock.paused = !!on; },
    press: function (k) { keyQ.push(k); }, step: function (n) { for (var i = 0; i < (n || 1); i++) tick(); }, render: function () { render(); }
  };
  function partyNow() { return content.party || X.PARTY; }
  var sceneRects = [], shakeAmp = 0, flashFx = null, hitStopN = 0;
  function each(name, a, b, c) { for (var i = 0; i < game.addons.length; i++) { var f = game.addons[i][name]; if (typeof f === 'function') { try { f.call(game.addons[i], a, b, c); } catch (e) { console.error('addon ' + (game.addons[i].name || i) + ' ' + name + ':', e); } } } }
  function chain(name, v, a, b) { for (var i = 0; i < game.addons.length; i++) { var f = game.addons[i][name]; if (typeof f === 'function') { try { var r = f.call(game.addons[i], v, a, b); if (r !== undefined) v = r; } catch (e) { console.error('addon ' + name + ':', e); } } } return v; }

  /* === 3. Run setup ==================================================================================================== */
  var CUT = null, ART = null;
  function makeInstance(seed, idle) {
    var I = X.create({ seed: seed, idle: !!idle, content: content, skin: 'gothic', params: Object.assign({ light: game.flags.builtinLight ? 'on' : 'off', numbers: game.flags.builtinNumbers ? 'on' : 'off' }, PARAMS),
      hooks: {
        onEvent: function (ev) { onEvent(ev); },
        onHit: function (ev) { hitSite(ev); },
        onStep: function (info) { each('onStep', info, game); },
        onLoot: function (info) { each('onLoot', info, game); },
        onBattleStart: function (b) { each('onBattleStart', { id: b.id, surprise: b.surprise, boss: b.boss, foes: b.foes.map(function (f) { return f.id; }) }, game); },
        onBattleEnd: function (info) { each('onBattleEnd', info, game); },
        onAction: function (info) { each('onAction', info, game); },
        chooseAction: function (unit, action, info) { return chain('chooseAction', action, unit, info); },
        modSurprise: function (ch, info) { return chain('modSurprise', ch, info); },
        modLoot: function (m, info) { return chain('modLoot', m, info); },
        modCrit: function (c, info) { return chain('modCrit', c, info); },
        drawBar: function (g, info) { each('drawBar', g, info, game); },
        drawPartyRow: function (g, info) { each('drawPartyRow', g, info, game); },
        onEnd: function (result, info) { endRun(result, info); }
      } });
    if (ART) I.attachArt(ART);
    I.setTouch(touch());
    return I;
  }
  function newRun() {
    game.runs++; game.clock.runFrame = 0;
    game.I = makeInstance(SEED + game.runs - 1);
    game.I.start({ seed: SEED + game.runs - 1, auto: game.autoplay.on, supplies: game.shop.cart, gold: game.shop.gold - cartCost(), party: partyNow() });
    endInfo = null; each('onRunStart', game);
  }
  function endRun(result, info) { endInfo = Object.assign({ result: result }, info); game.results += result[0]; each('onRunEnd', result, info, game); }
  function cartCost() { var c = 0, it = X.SHOP.items; for (var k in game.shop.cart) c += (it[k] ? it[k].price : 0) * game.shop.cart[k]; return c; }

  /* === 4. Hit site ===================================================================================================== */
  function hitSite(ev) {
    if (ev.kind === 'damage' && ev.side === 'a' && game.flags.builtinFlash && ev.crit) game.flash('#c0282a', 6, 0.22);
    if (ev.kind === 'damage' && ev.killed) game.shake(ev.side === 'a' ? 6 : 4);
    each('onHit', ev, game);
  }
  function onEvent(ev) {
    each('onEvent', ev, game);
    if (ev.kind === 'turn') each('onTurn', ev, game);
    if (ev.kind === 'kill') each('onKill', ev, game);
  }

  /* === 5. Scenes ======================================================================================================= */
  function setScene(s) { game.scene = s; sceneT = 0; each('onScene', s, game); }
  var titleI = null;
  function sceneAuto() {
    if (!game.autoplay.on) return;
    if (game.scene === 'title' && sceneT > 1800) { game.shop.cart = Object.assign({}, X.SHOP.kit); setScene('town'); }
    else if (game.scene === 'town' && sceneT > 2200) embark();
    else if (game.scene === 'results' && sceneT > RESULT_HOLD) setScene('title');
  }
  function embark() { newRun(); setScene('play'); }
  var SHOP_KEYS = ['torch', 'food', 'key', 'embark'];
  function sceneKey(k) {
    if (game.scene === 'title') { if (k === 'ok') setScene('town'); return; }
    if (game.scene === 'town') {
      var sh = game.shop, it = SHOP_KEYS[sh.sel];
      if (k === 'up') sh.sel = (sh.sel + 3) % 4; else if (k === 'down') sh.sel = (sh.sel + 1) % 4;
      else if ((k === 'right' || k === 'left') && it !== 'embark') buy(it, k === 'right' ? 1 : -1);
      else if (k === 'ok') { if (it === 'embark') embark(); else buy(it, 1); }
      else if (k === 'back') { setScene('title'); }
      return;
    }
    if (game.scene === 'results') { if (k === 'ok' && sceneT > 900) setScene('title'); return; }
    if (game.scene === 'play') {
      if (game.I.ended()) { if (k === 'ok' && sceneT > 0) setScene('results'); return; }
      game.I.press(k);
    }
  }
  function buy(it, d) { var def = X.SHOP.items[it], c = game.shop.cart; if (!def) return; var n = c[it] + d;
    if (n < 0 || n > def.max) return; if (d > 0 && cartCost() + def.price > game.shop.gold) return; c[it] = n; }

  /* === 6. Main tick ==================================================================================================== */
  var KEYS = ['left', 'right', 'up', 'down', 'ok', 'back', 'torch', 'auto', '1', '2', '3', '4', 'move', 'pass', 'flee', 'pause'];
  function tick() {
    game.clock.frame++; sceneT += STEP;
    while (keyQ.length) {
      var k = keyQ.shift(), used = false;
      for (var i = 0; i < game.addons.length && !used; i++) { var f = game.addons[i].onKey; if (typeof f === 'function') { try { used = f.call(game.addons[i], k, game) === true; } catch (e) { console.error(e); } } }
      if (used) continue;
      if (k === 'auto') { game.autoplay.on = !game.autoplay.on; if (game.I) game.I.setAuto(game.autoplay.on); continue; }
      if (k === 'pause') { if (game.scene === 'play') game.pause(!game.clock.paused); continue; }
      if (game.clock.paused) { if (k === 'ok' || k === 'back') game.pause(false); continue; }
      if (game.autoplay.on && k !== 'torch') { game.autoplay.on = false; if (game.I) game.I.setAuto(false); }
      sceneKey(k);
    }
    while (ptrQ.length) { var p = ptrQ.shift(); pointer(p); }
    sceneAuto();
    var dt = game.clock.paused ? 0 : STEP;
    if (hitStopN > 0) { hitStopN--; dt = 0; }
    if (game.scene === 'play' && game.I) {
      if (!game.autoplay.on) game.I.setHeld({ left: heldDir('left'), right: heldDir('right') });
      game.I.update(dt); if (dt > 0) game.clock.runFrame++;
      if (game.I.ended() && sceneT > 0 && game.scene === 'play') { if (!game.endAt) game.endAt = game.clock.frame; if (game.clock.frame - game.endAt > 260) { game.endAt = 0; setScene('results'); } }
    }
    if (titleI && game.scene !== 'play') { titleI.update(STEP); titleI.raw().cam = 470; }
    if (shakeAmp > 0) shakeAmp = Math.max(0, shakeAmp - 0.6);
    if (flashFx) { flashFx.t++; if (flashFx.t >= flashFx.n) flashFx = null; }
    each('update', game, { dt: dt, frozen: FREEZE_RUN, paused: game.clock.paused, scene: game.scene });
  }
  function heldDir(d) { var h = game.held; if (touchHold === d) return true;
    return d === 'left' ? !!(h.ArrowLeft || h.a || h.A) : !!(h.ArrowRight || h.d || h.D); }

  /* === 7. Drawing ====================================================================================================== */
  function render() {
    var L = game.layout; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); sceneRects = [];
    ctx.fillStyle = '#050304'; ctx.fillRect(0, 0, W, H);
    var sx = shakeAmp ? Math.sin(game.clock.frame * 2.1) * shakeAmp : 0;
    if (game.scene === 'play' && game.I) {
      ctx.save(); ctx.translate(sx, 0);
      game.I.drawWorld(ctx, L);
      each('draw', ctx, 'fx', game);
      if (game.flags.builtinLight) game.I.drawDark(ctx, L); else each('draw', ctx, 'dark', game);
      game.I.drawWorldUI(ctx, L);
      ctx.restore();
      game.I.drawHUD(ctx, L);
      if (flashFx) { ctx.save(); ctx.globalAlpha = flashFx.a * (1 - flashFx.t / flashFx.n); ctx.fillStyle = flashFx.color; ctx.fillRect(L.view.x, L.view.y, L.view.w, L.view.h); ctx.restore(); }
      if (game.clock.paused) drawPause(L);
      drawTouchArrows(L);
    } else if (game.scene === 'title') drawTitle(L);
    else if (game.scene === 'town') drawTown(L);
    else if (game.scene === 'results') drawResults(L);
    each('draw', ctx, 'overlay', game);
    each('drawUI', ctx, game);
  }
  function txt(s, x, y, size, col, align, weight) { ctx.save(); ctx.font = (weight || 400) + ' ' + size + 'px Georgia, "Times New Roman", serif'; ctx.textBaseline = 'top'; ctx.textAlign = align || 'left';
    ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillText(s, x, y + Math.max(1, size * 0.08)); ctx.fillStyle = col || '#e6dcc4'; ctx.fillText(s, x, y); ctx.restore(); }
  function caps(s, x, y, size, col, col2, align) { var sk = window.GameDNA_Skin && GameDNA_Skin.resolve('gothic'); if (sk) return sk.text(ctx, s, x, y, { font: 'ui', scale: size / 7.5, color: col || 'text.title', color2: col2, align: align });
    txt(String(s).toUpperCase(), x, y, size, '#e2bd62', align, 700); }
  function frame(r, st) { var sk = window.GameDNA_Skin && GameDNA_Skin.resolve('gothic'), z = 2 * game.layout.u; if (!sk) { ctx.fillStyle = '#1a1214'; ctx.fillRect(r.x, r.y, r.w, r.h); return; }
    ctx.save(); ctx.translate(r.x, r.y); ctx.scale(z, z); sk.frame(ctx, { x: 0, y: 0, w: r.w / z, h: r.h / z }, st || {}); ctx.restore(); }
  function backdrop(L, dim) {
    if (titleI) { titleI.drawWorld(ctx, L); titleI.drawDark(ctx, L); }
    var V = L.view; ctx.fillStyle = 'rgba(5,3,4,' + dim + ')'; ctx.fillRect(0, 0, W, H);
    var g = ctx.createLinearGradient(0, V.y + V.h * 0.5, 0, H); g.addColorStop(0, 'rgba(5,3,4,0)'); g.addColorStop(0.4, 'rgba(5,3,4,0.9)'); g.addColorStop(1, '#050304'); ctx.fillStyle = g; ctx.fillRect(0, V.y + V.h * 0.5, W, H);
  }
  // the hamlet at the abbey gate (a painted night backdrop) fills the whole stage behind the title, the provisions and the results
  function hamlet(L, dim) {
    var S = L.stage, sc = ART && ART.scenes && ART.scenes['ruins-night'];
    if (sc) { var iw = sc.width, ih = sc.height, k = Math.max(S.w / iw, S.h / ih); ctx.drawImage(sc, S.x + S.w / 2 - iw * k / 2, S.y + S.h - ih * k, iw * k, ih * k); }
    else backdrop(L, 0.6);
    ctx.fillStyle = 'rgba(5,3,4,' + dim + ')'; ctx.fillRect(S.x, S.y, S.w, S.h);
    var g = ctx.createRadialGradient(S.x + S.w / 2, S.y + S.h * 0.55, S.h * 0.25, S.x + S.w / 2, S.y + S.h * 0.55, S.h * 0.95); g.addColorStop(0, 'rgba(5,3,4,0)'); g.addColorStop(1, 'rgba(5,3,4,0.65)'); ctx.fillStyle = g; ctx.fillRect(S.x, S.y, S.w, S.h);
  }
  // the party standing on the plaza (L-10 cut-outs, idle or cheering), feet on one ground line, never under a panel
  function partyLine(L, list, pose, footY, h) {
    var S = L.stage; h = Math.min(h, S.w / (list.length + 0.9) / 0.62); var gap = Math.min(h * 0.62, S.w / (list.length + 0.6)), x0 = S.x + S.w / 2 - gap * (list.length - 1) / 2;
    list.forEach(function (p, i) { var cl = X.mergeContent(content).classes[p.cls] || {}; if (!CUT || !cl.art) return;
      CUT.drawPose(ctx, cl.art, x0 + i * gap, footY, { pose: pose, k: 0, t: sceneT / 1000 + i * 0.7, h: h, facing: 1, light: 'left' }); });
  }
  function drawTitle(L) {
    var u = L.u, S = L.stage, cx = S.x + S.w / 2, wide = L.mode === 'wide';
    hamlet(L, 0.42);
    var ty = S.y + (wide ? 40 : 36) * u, ts = (wide ? 50 : 30) * u;
    caps('The Sunken Abbey', cx, ty, ts / 1.35, 'text.title', 'text.title2', 'center');
    txt('A gothic expedition for a party of four', cx, ty + ts * 0.98, (wide ? 18 : 15) * u, '#d8ccae', 'center', 400);
    var pw = Math.min(S.w - 24 * u, 470 * u), r = { x: cx - pw / 2, y: ty + ts * 1.75, w: pw, h: 118 * u }; frame(r);
    var lines = ['Walk the candle-lit passages, choose your path,', 'fight in place with rank-bound skills, and topple', 'the colossus in the nave before the light runs out.'];
    lines.forEach(function (l, i) { txt(l, cx, r.y + 16 * u + i * 24 * u, (wide ? 15 : 13) * u, '#e6dcc4', 'center'); });
    var foot = S.y + S.h - (wide ? 34 : 60) * u, top = r.y + r.h + 74 * u, h = Math.min(foot - top, S.h * 0.42);
    partyLine(L, partyNow(), 'idle', foot, h);
    var blink = 0.55 + 0.45 * Math.sin(sceneT / 300);
    ctx.save(); ctx.globalAlpha = blink; txt(touch() ? 'Tap to begin' : 'Press Z to begin', cx, r.y + r.h + 18 * u, 18 * u, '#f2d78e', 'center', 700); ctx.restore();
    sceneRects.push({ name: 'title', x: r.x, y: ty, w: r.w, h: r.y + r.h - ty });
  }
  function drawTown(L) {
    var u = L.u, S = L.stage, cx = S.x + S.w / 2, sh = game.shop, wide = L.mode === 'wide';
    hamlet(L, 0.5);
    caps('Provisions', cx, S.y + 24 * u, 22 * u, 'text.title', 'text.title2', 'center');
    txt('The hamlet at the abbey gate. Buy supplies, then embark.', cx, S.y + 58 * u, 15 * u, '#d8ccae', 'center');
    var pw = Math.min(S.w - 24 * u, 520 * u), r = { x: cx - pw / 2, y: S.y + 92 * u, w: pw, h: 300 * u }; frame(r);
    var rows = ['torch', 'food', 'key'], it = X.SHOP.items, rh = 52 * u;
    rows.forEach(function (k, i) { var y = r.y + 22 * u + i * rh, on = sh.sel === i;
      if (on) { ctx.fillStyle = 'rgba(122,18,24,0.45)'; ctx.fillRect(r.x + 14 * u, y - 6 * u, r.w - 28 * u, rh - 6 * u); }
      txt(it[k].name, r.x + 30 * u, y + 4 * u, 19 * u, on ? '#f8e2a2' : '#e6dcc4', 'left', 700);
      txt(it[k].price + ' gold each', r.x + 30 * u + 118 * u, y + 8 * u, 14 * u, '#a89a80');
      txt('\u2212', r.x + r.w - 150 * u, y, 24 * u, '#c9a04a', 'center', 700); txt(String(sh.cart[k]), r.x + r.w - 104 * u, y + 2 * u, 22 * u, '#f2d78e', 'center', 700); txt('+', r.x + r.w - 58 * u, y, 24 * u, '#c9a04a', 'center', 700);
      zones.push({ kind: 'buy', it: k, d: -1, x: r.x + r.w - 176 * u, y: y - 6 * u, w: 52 * u, h: rh - 6 * u }); zones.push({ kind: 'buy', it: k, d: 1, x: r.x + r.w - 84 * u, y: y - 6 * u, w: 52 * u, h: rh - 6 * u }); });
    var left = sh.gold - cartCost();
    txt('Gold left: ' + left, r.x + 30 * u, r.y + 186 * u, 16 * u, '#f2d78e', 'left', 700);
    txt('Torches hold back the dark. Food feeds the party', r.x + 30 * u, r.y + 210 * u, 13 * u, '#a89a80'); txt('every few passages. Keys open reliquaries.', r.x + 30 * u, r.y + 228 * u, 13 * u, '#a89a80');
    var eb = { x: cx - 110 * u, y: r.y + r.h - 54 * u, w: 220 * u, h: 44 * u }; frame(eb, { role: 'plate', focus: sh.sel === 3 });
    txt('Embark', cx, eb.y + 11 * u, 19 * u, sh.sel === 3 ? '#f8e2a2' : '#e6dcc4', 'center', 700); zones.push({ kind: 'embark', x: eb.x, y: eb.y, w: eb.w, h: eb.h });
    // the party
    var py = r.y + r.h + 16 * u, party = partyNow(), cw = Math.min(150 * u, (S.w - 24 * u) / party.length);
    party.forEach(function (p, i) { var x = cx - cw * party.length / 2 + cw * i + cw / 2, cl = X.mergeContent(content).classes[p.cls] || {};
      if (CUT && cl.art) { ctx.save(); ctx.beginPath(); ctx.arc(x, py + 34 * u, 30 * u, 0, 7); ctx.fillStyle = '#1a1214'; ctx.fill(); ctx.clip(); CUT.drawHead(ctx, cl.art, x, py + 42 * u, 28 * u, { facing: 1 }); ctx.restore();
        ctx.strokeStyle = '#c9a04a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, py + 34 * u, 30 * u, 0, 7); ctx.stroke(); }
      txt(p.name, x, py + 70 * u, 15 * u, '#e6dcc4', 'center', 700); txt(cl.name || p.cls, x, py + 90 * u, 13 * u, '#a89a80', 'center'); });
    // and the party itself, ready on the plaza (phones have the room for it under the shop)
    var tfoot = S.y + S.h - (wide ? 22 : 56) * u, ttop = py + 112 * u, th = Math.min(tfoot - ttop, S.h * 0.36);
    if (!wide && th > 90) partyLine(L, party, 'idle', tfoot, th);
    sceneRects.push({ name: 'shop', x: r.x, y: r.y, w: r.w, h: r.h });
  }
  function drawResults(L) {
    var u = L.u, S = L.stage, cx = S.x + S.w / 2, wide = L.mode === 'wide'; hamlet(L, 0.5);
    if (!endInfo) return;
    var k = Math.min(1, sceneT / 500), cnt = Math.min(1, sceneT / 1400), pw = Math.min(S.w - 24 * u, 440 * u), r = { x: cx - pw / 2, y: S.y + 26 * u, w: pw, h: 268 * u };
    ctx.save(); ctx.globalAlpha = k; frame(r, { alert: endInfo.result === 'defeat' });
    var title = endInfo.result === 'victory' ? 'Expedition complete' : endInfo.result === 'defeat' ? 'The party is lost' : 'Retreat';
    caps(title, cx, r.y + 20 * u, 17 * u, endInfo.result === 'defeat' ? '#e0a090' : 'text.title', 'text.title2', 'center');
    var st = endInfo.stats || {}, rows = [['Gold carried home', Math.round((endInfo.result === 'defeat' ? 0 : endInfo.gold) * cnt)], ['Relics', endInfo.relics], ['Survivors', endInfo.survivors + ' of 4'], ['Battles won', st.won], ['Traps disarmed', st.disarmed], ['Torches burned', st.torches]];
    rows.forEach(function (q, i) { txt(q[0], r.x + 30 * u, r.y + 62 * u + i * 31 * u, 16 * u, '#d8ccae'); txt(String(q[1] == null ? 0 : q[1]), r.x + r.w - 30 * u, r.y + 62 * u + i * 31 * u, 17 * u, i ? '#e6dcc4' : '#f2d78e', 'right', 700); });
    ctx.restore();
    // who came home stands on the plaza (cheering after a victory); nobody stands after a defeat
    var alive = game.I ? game.I.heroes().filter(function (h) { return h.alive; }).map(function (h) { return { cls: h.key }; }) : [];
    var foot = S.y + S.h - (wide ? 34 : 60) * u, top = r.y + r.h + 60 * u, h = Math.min(foot - top, S.h * 0.4);
    if (alive.length && h > 60) partyLine(L, alive, 'idle', foot, h);
    if (sceneT > 900) { ctx.save(); ctx.globalAlpha = 0.55 + 0.45 * Math.sin(sceneT / 280); txt(touch() ? 'Tap to continue' : 'Press Z', cx, r.y + r.h + 14 * u, 16 * u, '#f2d78e', 'center', 700); ctx.restore(); }
    sceneRects.push({ name: 'results', x: r.x, y: r.y, w: r.w, h: r.h });
  }
  function drawPause(L) { var V = L.view, u = L.u; ctx.fillStyle = 'rgba(5,3,4,0.55)'; ctx.fillRect(V.x, V.y, V.w, V.h); var r = { x: V.x + V.w / 2 - 130 * u, y: V.y + V.h / 2 - 50 * u, w: 260 * u, h: 100 * u }; frame(r);
    caps('Paused', V.x + V.w / 2, r.y + 22 * u, 18 * u, 'text.title', 'text.title2', 'center'); txt('Esc or Z to resume', V.x + V.w / 2, r.y + 60 * u, 14 * u, '#d8ccae', 'center'); sceneRects.push({ name: 'paused', x: r.x, y: r.y, w: r.w, h: r.h }); }
  function drawTouchArrows(L) {   // phones: hold either side of the view to walk
    if (!touch() || !game.I || game.I.battle() || game.I.mode() === 'end' || game.I.raw().prompt) return;
    var V = L.view, u = L.u, r = 20 * u;
    [[V.x + 30 * u, '\u25c0', 'left'], [V.x + V.w - 30 * u, '\u25b6', 'right']].forEach(function (a) { ctx.save(); ctx.globalAlpha = touchHold === a[2] ? 0.85 : 0.45; ctx.fillStyle = '#120c0d'; ctx.beginPath(); ctx.arc(a[0], V.y + V.h - 34 * u, r, 0, 7); ctx.fill();
      ctx.strokeStyle = '#c9a04a'; ctx.lineWidth = 1.5; ctx.stroke(); txt(a[1], a[0], V.y + V.h - 34 * u - 9 * u, 16 * u, '#f2d78e', 'center', 700); ctx.restore();
      sceneRects.push({ name: 'walk-' + a[2], x: a[0] - r, y: V.y + V.h - 34 * u - r, w: r * 2, h: r * 2 }); });
  }

  /* === 8. Input ======================================================================================================== */
  var KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down', A: 'left', D: 'right', W: 'up', S: 'down',
    z: 'ok', Z: 'ok', Enter: 'ok', ' ': 'ok', x: 'back', X: 'back', Backspace: 'back', Escape: 'pause', t: 'torch', T: 'torch', p: 'auto', P: 'auto',
    '1': '1', '2': '2', '3': '3', '4': '4', m: 'move', M: 'move', f: 'flee', F: 'flee' };
  var FREEZE_RUN = false, zones = [], touchHold = null, isTouch = null;
  function touch() { if (isTouch == null) isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0; return isTouch; }
  window.addEventListener('keydown', function (e) { if (KEYMAP[e.key] == null) return; e.preventDefault(); if (!game.held[e.key]) keyQ.push(KEYMAP[e.key]); game.held[e.key] = true; });
  window.addEventListener('keyup', function (e) { delete game.held[e.key]; });
  window.addEventListener('blur', function () { game.held = {}; touchHold = null; });
  function toLogical(e) { var r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
  function ptr(type) { return function (e) { var p = toLogical(e); ptrQ.push({ type: type, x: p.x, y: p.y }); if (type === 'down') e.preventDefault(); }; }
  function pointer(p) {
    if (p.type === 'up' || p.type === 'cancel') { touchHold = null; return; }
    if (p.type !== 'down') return;
    if (game.autoplay.on) { game.autoplay.on = false; if (game.I) game.I.setAuto(false); }
    if (game.scene === 'title') { setScene('town'); return; }
    if (game.scene === 'results') { if (sceneT > 900) setScene('title'); return; }
    if (game.scene === 'town') { for (var i = zones.length - 1; i >= 0; i--) { var z = zones[i]; if (p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h) { if (z.kind === 'buy') buy(z.it, z.d); else embark(); return; } } return; }
    if (game.scene === 'play' && game.I) {
      if (game.clock.paused) { game.pause(false); return; }
      if (game.I.ended()) { setScene('results'); return; }
      if (game.I.tap(p.x, p.y)) return;
      var V = game.layout.view;
      if (p.y >= V.y && p.y <= V.y + V.h && !game.I.battle()) touchHold = p.x < V.x + V.w / 2 ? 'left' : 'right';
    }
  }

  /* === 9. Boot ========================================================================================================= */
  var booted = false;
  function fit() {
    var iw = Math.max(240, window.innerWidth), ih = Math.max(240, window.innerHeight);
    W = iw; H = ih; dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    game.layout = X.create ? (game.I || titleI).layout(W, H) : null;
  }
  function loadArt(done) {
    var A = window.GameDNA_CrawlArt, pack = window.GameDNA_CrawlPack, n = 1, out = { sprites: {}, scenes: {}, meta: A ? A.meta : {} };
    function one() { if (--n === 0) done(out); }
    if (window.GameDNA_Cutout && pack) { n++; CUT = GameDNA_Cutout.load(pack, { base: '' }); CUT.onReady(function () { out.cutout = CUT; one(); }); }
    if (A) { Object.keys(A.sprites).forEach(function (k) { n++; var im = new Image(); im.onload = one; im.onerror = one; im.src = A.sprites[k].src; out.sprites[k] = im; });
      Object.keys(A.scenes || {}).forEach(function (k) { n++; var im = new Image(); im.onload = one; im.onerror = one; im.src = A.scenes[k].src; out.scenes[k] = im; }); }
    one();
  }
  function maybeBoot() {
    if (booted || game.holds > 0 || !document.body) return;
    booted = true;
    canvas = document.getElementById('game'); ctx = canvas.getContext('2d');
    loadArt(function (art) {
      ART = art;
      game.shipped = { classes: Object.keys(X.CLASSES), enemies: Object.keys(X.ENEMIES), skills: Object.keys(X.SKILLS), party: X.PARTY.map(function (p) { return p.cls; }) };
      titleI = makeInstance(SEED + 1000, true); titleI.start({ seed: SEED + 1000, auto: false }); titleI.setAuto(false);
      fit(); window.addEventListener('resize', function () { fit(); if (FREEZE) render(); });
      canvas.addEventListener('pointerdown', ptr('down')); canvas.addEventListener('pointerup', ptr('up')); canvas.addEventListener('pointercancel', ptr('cancel'));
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
        zones = []; render(); requestAnimationFrame(loop);
      })(last);
    });
  }
  /* window.__state() for tools/sprites/statecheck.py: who stands where, which way each is drawn, whom it faces */
  function stateForTools() {
    var out = { t: Math.round(game.clock.frame * STEP), scene: game.scene, actors: [] }; if (!game.I || game.scene !== 'play') return out;
    var b = game.I.battle(), foes = game.I.foes().filter(function (f) { return f.alive; }), heroes = game.I.heroes().filter(function (h) { return h.alive; });
    heroes.forEach(function (h) { var a = game.I.anchor(h.id); if (!a) return; var tgt = b && b.action && b.cur === h.id && b.action.target ? b.action.target : foes.length ? foes[0].id : null;
      out.actors.push({ id: h.id + '-' + h.key, x: Math.round(a.x), y: Math.round(a.footY), facing: h.face > 0 ? 'right' : 'left', target: b ? tgt : null, vx: b ? 0 : Math.round(game.I.raw().vx), art: h.art }); });
    foes.forEach(function (f) { var a = game.I.anchor(f.id); if (!a) return; var tgt = b && b.action && b.cur === f.id && b.action.target ? b.action.target : heroes.length ? heroes[0].id : null;
      out.actors.push({ id: f.id + '-' + f.key, x: Math.round(a.x), y: Math.round(a.footY), facing: f.face > 0 ? 'right' : 'left', target: tgt, art: f.art }); });
    out.actors.forEach(function (o) { if (typeof o.target === 'string') { var m = out.actors.filter(function (q) { return q.id.indexOf(o.target + '-') === 0; })[0]; if (m) o.target = m.id; } });
    return out;
  }
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', maybeBoot); else Promise.resolve().then(maybeBoot);
})();
