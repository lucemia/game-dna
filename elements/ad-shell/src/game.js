/* Tall Order: the demo's one-tap mini-game (a cake-stacking playable for an invented bakery brand).
 * A cake layer swings over the stand; one tap drops it. Close enough: it lands (dead centre = "Perfect!"); too far: it
 * slides off and splats on the counter. Five layers and the cherry goes on: win. The game knows nothing about the ad;
 * it only exposes outcome(), hint(), demo(mode), reset() for the shell. Fixed 60 Hz steps; same steps = same picture. */
(function (root) {
  'use strict';
  var W = 720, H = 1280, STEP = 1000 / 60;
  var KINDS = ['layer-berry', 'layer-cocoa', 'layer-lemon', 'layer-mint', 'layer-berry'];
  var N = KINDS.length;
  var STAND = { x: 360, bottom: 1135 };
  var TOPC = 63, BOTC = 121;          // top / bottom ellipse centres in a layer sprite (px from its top)
  var STEPY = BOTC - TOPC;            // 45: each layer raises the stack this much
  var PLATE = 57;                     // plate centre in the stand sprite
  var LAND = 0.36, PERFECT = 14;      // landing tolerance (fraction of width) and perfect window (px)

  function create(canvas, opt) {
    opt = opt || {};
    var g = canvas.getContext('2d');
    var IMG = {}, ready = false, need = 0;
    var art = root.ADSHELL_ART || {};
    Object.keys(art).forEach(function (k) { need++; var im = new Image(); im.onload = function () { if (--need === 0) ready = true; }; im.src = art[k]; IMG[k] = im; });
    function decodeAll() { return Promise.all(Object.keys(IMG).map(function (k) { return IMG[k].decode ? IMG[k].decode().catch(function () { }) : null; })).then(function () { ready = true; }); }

    var S;
    function plateY() { var sh = IMG.stand ? IMG.stand.height : 209; return STAND.bottom - sh + PLATE; }
    function reset() {
      S = { f: 0, phase: 'swing', stack: [], cur: null, falling: null, splat: null, cherry: null, perfect: 0, wob: 0, wobDir: 0,
        result: null, crumbs: [], pops: [], demo: S ? S.demo : null, drops: 0, lastLandF: -999 };
      spawn();
    }
    function topX() { return S.stack.length ? S.stack[S.stack.length - 1].x : STAND.x; }
    function topY() { return plateY() - S.stack.length * STEPY; }   // where the next layer's bottom centre lands
    function speed(i) { return 0.034 + i * 0.0085; }                // rad per step
    function spawn() {
      var i = S.stack.length;
      S.cur = { kind: KINDS[i], i: i, ph: 0.6 + i * 1.3, amp: 200, y: topY() - 230, w: 314 };
      S.cur.x = STAND.x + Math.sin(S.cur.ph) * S.cur.amp;
      S.phase = 'swing';
    }
    function drop() { if (S.phase !== 'swing') return false; S.phase = 'drop'; S.falling = { x: S.cur.x, y: S.cur.y, vy: 0, kind: S.cur.kind, w: S.cur.w }; S.cur = null; S.drops++; return true; }
    function sfx(n) { if (opt.onSound) try { opt.onSound(n); } catch (e) { } }

    // autoplayer for the ad's attract demo: 'win' drops on centre, 'fail' drops layer 3 late
    var mode = null;
    function auto() {
      if (!mode || S.phase !== 'swing') return;
      var dx = S.cur.x - topX(), v = Math.cos(S.cur.ph) * S.cur.amp * speed(S.cur.i);
      if (mode === 'fail' && S.cur.i === 2) { if (Math.abs(dx) > 172 && Math.abs(dx) < 196 && dx * v > 0) drop(); return; }
      // the layer falls straight down, so drop when it is over the top layer (within 7 px)
      if (Math.abs(S.cur.x - topX()) < 7 && S.f - S.lastLandF > 30) drop();
    }

    function step(input) {
      S.f++;
      if (input && input.tap) drop();
      auto();
      if (S.phase === 'swing') { S.cur.ph += speed(S.cur.i); S.cur.x = STAND.x + Math.sin(S.cur.ph) * S.cur.amp; }
      else if (S.phase === 'drop') {
        var F = S.falling; F.vy += 0.9; F.y += F.vy;
        if (F.y >= topY()) {
          F.y = topY();
          var dx = F.x - topX();
          if (Math.abs(dx) <= F.w * LAND) {
            var perfect = Math.abs(dx) <= PERFECT;
            S.stack.push({ x: perfect ? topX() : F.x, kind: F.kind, landF: S.f });
            S.falling = null; S.lastLandF = S.f; S.wob = Math.min(1, Math.abs(dx) / (F.w * LAND)) * 0.6 + 0.25; S.wobDir = dx >= 0 ? 1 : -1;
            if (perfect) { S.perfect++; S.pops = [{ f: S.f, text: 'Perfect!', x: topX(), y: topY() - 80 }]; sfx('perfect'); }   // one pop at a time else sfx('land');
            if (S.stack.length >= N) { S.phase = 'cherry'; S.cherry = { y: topY() - 320, vy: 0, x: topX() }; }
            else spawn();
          } else {
            S.phase = 'topple'; F.side = dx > 0 ? 1 : -1; F.vx = F.side * 3.2; F.rot = 0; F.vy = -2; F.y = topY(); sfx('slip');
            S.wob = 0.9; S.wobDir = F.side;
          }
        }
      } else if (S.phase === 'topple') {
        var T = S.falling; T.vy += 0.8; T.y += T.vy; T.x += T.vx; T.rot = Math.max(-0.32, Math.min(0.32, T.rot + T.side * 0.02));
        if (T.y > 1130) {
          S.splat = { x: Math.max(190, Math.min(W - 190, T.x)), y: 1160, f: S.f, kind: T.kind }; S.falling = null; S.phase = 'lost'; sfx('splat');
          for (var i = 0; i < 16; i++) { var a = -Math.PI * (0.1 + 0.8 * hash(S.f * 7 + i)), v = 4 + 7 * hash(i * 13 + 5);
            S.crumbs.push({ x: S.splat.x + (hash(i) - 0.5) * 140, y: 1135, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 4 + 6 * hash(i * 3 + 1), c: i % 3 }); }
        }
      } else if (S.phase === 'cherry') {
        var C = S.cherry; C.vy += 0.8; C.y += C.vy;
        if (C.y >= topY()) { C.y = topY(); S.phase = 'won'; S.wonF = S.f; S.wob = 0.35; sfx('win'); }
      }
      S.wob *= 0.95;
      for (var k = 0; k < S.crumbs.length; k++) { var c = S.crumbs[k]; c.vy += 0.6; c.x += c.vx; c.y += c.vy; if (c.y > 1165) { c.y = 1165; c.vy *= -0.3; c.vx *= 0.7; } }
      S.pops = S.pops.filter(function (p) { return S.f - p.f < 70; });
    }
    function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }

    function sprite(k, cx, bottomC, sy, rot) {
      var im = IMG[k]; if (!im || !im.width) return;
      var w = im.width, h = im.height;
      g.save(); g.translate(cx, bottomC);
      if (rot) g.rotate(rot);
      g.scale(1 + (1 - (sy || 1)) * 0.6, sy || 1);
      g.drawImage(im, -w / 2, -BOTC, w, h);
      g.restore();
    }
    function draw() {
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (IMG.backdrop && IMG.backdrop.width) g.drawImage(IMG.backdrop, 0, 0, W, H); else { g.fillStyle = '#f6d8c8'; g.fillRect(0, 0, W, H); }
      // soft contact shadow under the stand
      var sw = IMG.stand ? IMG.stand.width : 378;
      g.save(); g.fillStyle = 'rgba(90,40,20,0.22)'; g.beginPath(); g.ellipse(STAND.x + 6, STAND.bottom - 6, sw * 0.32, 14, 0, 0, Math.PI * 2); g.fill(); g.restore();
      if (S.splat) {
        var age = S.f - S.splat.f, sq = age < 12 ? 1 + 0.35 * Math.sin(age / 12 * Math.PI) : 1;
        var sp = IMG.splat; if (sp && sp.width) { g.save(); g.translate(S.splat.x, S.splat.y); g.scale(sq, 2 - sq); g.drawImage(sp, -sp.width / 2, -sp.height * 0.7); g.restore(); }
      }
      if (IMG.stand && IMG.stand.width) g.drawImage(IMG.stand, STAND.x - IMG.stand.width / 2, STAND.bottom - IMG.stand.height);
      // the stack, with a damped sway that leans more at the top
      var sway = Math.sin(S.f * 0.35) * S.wob * S.wobDir;
      for (var i = 0; i < S.stack.length; i++) {
        var L = S.stack[i], by = plateY() - i * STEPY, lean = sway * (i + 1) * 2.2;
        var age2 = S.f - L.landF, sy = age2 < 10 ? 1 - 0.1 * Math.sin(age2 / 10 * Math.PI) : 1;
        if (S.phase === 'won') { var wa = S.f - S.wonF; sy *= 1 - 0.05 * Math.max(0, Math.sin((wa - i * 3) * 0.25)) * Math.exp(-wa / 50); }
        sprite(L.kind, L.x + lean, by, sy);
      }
      if (S.cherry) { var ch = IMG.cherry; if (ch && ch.width) g.drawImage(ch, S.cherry.x + sway * S.stack.length * 2.2 - ch.width / 2, S.cherry.y - ch.height + 28); }
      // landing guide: a soft ellipse on the stack top under the swinging layer
      if (S.phase === 'swing') {
        var dx = S.cur.x - topX(), ok = Math.abs(dx) <= S.cur.w * LAND;
        // only on the top surface: clip to the top ellipse, so a miss shows no shadow in mid-air
        if (ok) { g.save(); g.beginPath(); g.ellipse(topX(), topY(), S.cur.w * 0.44, 40, 0, 0, Math.PI * 2); g.clip();
          g.fillStyle = 'rgba(80,40,30,' + (0.28 - Math.abs(dx) / (S.cur.w * LAND) * 0.16).toFixed(3) + ')';
          g.beginPath(); g.ellipse(S.cur.x, topY() + 2, S.cur.w * 0.4, 30, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
        // the rope-free hover: a faint sparkle trail
        sprite(S.cur.kind, S.cur.x, S.cur.y, 1);
      }
      if (S.falling) sprite(S.falling.kind, S.falling.x, S.falling.y, 1, S.falling.rot || 0);
      var cols = ['#f3a3b4', '#fff2df', '#e7708a'];
      for (var k = 0; k < S.crumbs.length; k++) { var c = S.crumbs[k]; g.fillStyle = cols[c.c]; g.beginPath(); g.arc(c.x, c.y, c.r, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(120,50,40,0.5)'; g.lineWidth = 1.5; g.stroke(); }
      // HUD chip: layers stacked
      var n = Math.min(N, S.stack.length);
      g.save(); g.fillStyle = 'rgba(255,250,242,0.97)'; g.shadowColor = 'rgba(90,40,30,0.25)'; g.shadowBlur = 10; g.shadowOffsetY = 3; rr(24, 24, 176, 54, 27); g.fill(); g.shadowColor = 'rgba(0,0,0,0)'; g.strokeStyle = 'rgba(120,60,40,0.3)'; g.lineWidth = 2; g.stroke();
      for (var d = 0; d < N; d++) { g.beginPath(); g.arc(56 + d * 30, 51, 10, 0, Math.PI * 2); g.fillStyle = d < n ? '#e0546f' : 'rgba(120,60,40,0.32)'; g.fill(); if (d < n) { g.fillStyle = '#fff6ea'; g.beginPath(); g.arc(53 + d * 30, 47, 3.5, 0, Math.PI * 2); g.fill(); } }
      g.restore();
      for (var p = 0; p < S.pops.length; p++) {
        var P = S.pops[p], a2 = (S.f - P.f) / 70, s2 = a2 < 0.2 ? 0.6 + 2 * a2 : 1;
        g.save(); g.globalAlpha = 1 - Math.max(0, (a2 - 0.6) / 0.4); g.translate(P.x, P.y - a2 * 40); g.scale(s2, s2);
        g.font = '900 44px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = '#5a2633'; g.strokeText(P.text, 0, 0); g.fillStyle = '#ffd34d'; g.fillText(P.text, 0, 0);
        g.restore();
      }
    }
    function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

    reset();
    return {
      W: W, H: H, STEP: STEP,
      ready: function () { return ready; }, decode: decodeAll,
      step: step, draw: draw, reset: function () { var m = mode; reset(); mode = m; },
      demo: function (m) { mode = m || null; },
      outcome: function () { return S.phase === 'won' && S.f - S.wonF > 20 ? 'win' : S.phase === 'lost' && S.f - S.splat.f > 40 ? 'fail' : null; },
      hint: function () { return S.phase === 'swing' ? { x: S.cur.x, y: S.cur.y - 50, gesture: 'tap', text: 'Tap to drop the layer' } : { x: topX(), y: topY() - 260, gesture: 'tap', text: 'Tap to drop the layer' }; },
      score: function () { return Math.min(N, S.stack.length) + ' of ' + N + ' layers' + (S.perfect ? ' \u00b7 ' + S.perfect + ' perfect' : ''); },
      state: function () { return { f: S.f, phase: S.phase, layers: S.stack.length, perfect: S.perfect, drops: S.drops, x: S.cur ? Math.round(S.cur.x) : null, topX: Math.round(topX()), mode: mode }; }
    };
  }
  root.TallOrder = { create: create, W: W, H: H };
})(window);
