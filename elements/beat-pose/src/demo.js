/* E-21 beat-pose demo: a night-market street band. The module (GameDNA_BeatPose) drives every pose; F-03 chip-music plays
 * the band's tune and F-04 beat-judge rates the drummer's presses (the band source), or the module's own tempo clock
 * ticks (the own source). ASCII only. ?t=<ms>&freeze=1 runs the fixed step N times and draws once. */
(function () {
  'use strict';
  var qs = new URLSearchParams(location.search);
  var FREEZE = qs.get('freeze') === '1', T0 = qs.has('t') ? Math.max(0, +qs.get('t') || 0) : null;
  var STEP = 1000 / 60, W = 640, H = 360, GROUND = 316, HERO_H = 116;
  var cv = document.getElementById('game'), g = cv.getContext('2d');
  var Kit = window.GameDNA_DemoKit, ART = window.BEATPOSE_ART || {}, BP = window.GameDNA_BeatPose;
  function num(v, d) { return v == null || v === '' || isNaN(+v) ? d : +v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mulberry(a) { return function () { a = (a + 0x6d2b79f5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- settings (query overrides, then the controls) ---------- */
  var CFG = {
    source: qs.get('source') === 'own' ? 'own' : 'band', auto: qs.get('auto') !== '0', bpm: num(qs.get('bpm'), 116),
    amount: num(qs.get('amount'), 1), squash: num(qs.get('squash'), 0.1), lean: num(qs.get('lean'), 0.08), ant: num(qs.get('ant'), 0.24),
    decay: num(qs.get('decay'), 0.2), style: qs.get('style') || 'mixed', reduced: qs.get('reduced') || 'off', seed: num(qs.get('seed'), 7)
  };

  /* ---------- the band's tune (original, F-03 song format) ---------- */
  var SONG = {
    bpm: 116, rpb: 4, rows: 32, loop: true,
    inst: { p1: { duty: 0.25, decay: 0.25, sustain: 0.55, release: 0.04 }, p2: { duty: 0.125, decay: 0.2, sustain: 0.4 }, tri: {}, noise: {} },
    patterns: {
      A: { p1: 'E5*2 G5*2 B5*4 A5*2 G5*2 E5*4 | D5*2 E5*2 G5*4 A5*6 . .',
        p2: 'E4+37*4 . . . . E4+37*4 . . . . | D4+47*4 . . . . D4+47*4 . . . .',
        tri: 'E2*2 . . B2*2 . . E2*2 . . B2*2 . . | D2*2 . . A2*2 . . D2*2 . . A2*2 . .',
        noise: 'k . h . s . h . k . h . s . h h | k . h . s . h . k . k . s . s s' },
      B: { p1: 'B5*2 A5*2 G5*2 A5*2 B5*4 E6*4 | D6*2 B5*2 A5*2 G5*2 E5*8',
        p2: 'G4+37*4 . . . . G4+37*4 . . . . | C4+47*4 . . . . B3+47*4 . . . .',
        tri: 'G2*2 . . D3*2 . . G2*2 . . D3*2 . . | C3*2 . . G2*2 . . B2*2 . . F#2*2 . .',
        noise: 'k . h . s . h . k . h . s . h . | k . h . s . h . k . h . s s c .' }
    },
    order: ['A', 'A', 'B', 'A']
  };

  /* ---------- the cast: x = feet, facing toward the other group, style = groove data ---------- */
  var CAST = [
    { id: 'lutenist', band: true, x: 104, facing: 'right', target: 'crowd', style: 'nod', amount: 0.7 },
    { id: 'drummer', band: true, x: 210, facing: 'right', target: 'crowd', style: 'bounce', amount: 0.7, player: true },
    { id: 'dancer', band: true, x: 314, facing: 'right', target: 'crowd', style: 'sway', amount: 0.8 },
    { id: 'keeper', kit: 'keeper', x: 462, facing: 'left', target: 'band', style: 'bounce', amount: 1 },
    { id: 'herbalist', kit: 'herbalist', x: 530, facing: 'left', target: 'band', style: 'sway', amount: 0.9, offset: 0 },
    { id: 'slime', kit: 'slime', x: 592, facing: 'left', target: 'band', style: 'hop', amount: 1.3 },
    { id: 'wisp', kit: 'wisp', x: 497, facing: 'left', target: 'band', style: 'float', amount: 1.2, hover: 1.95 }
  ];
  var BAND_X = 210, CROWD_X = 540, FIRE_X = 400;
  var LANTERNS = [[297, 218, 1], [420, 258, 1.1], [550, 274, 1.1], [751, 262, 1.1], [848, 238, 0.9], [1004, 257, 0.9], [1054, 252, 1.2], [1149, 249, 1], [1249, 245, 0.9], [1349, 227, 0.9], [379, 349, 0.8], [450, 370, 0.8], [517, 369, 0.8], [581, 349, 0.8]];

  var music, judge, bp, rnd, G;
  var imgs = {};

  function build() {
    if (bp) bp.destroy(); if (judge) judge.destroy(); if (music) music.destroy();
    rnd = mulberry(CFG.seed);
    music = null; judge = null;
    if (CFG.source === 'band') {
      music = GameDNA_ChipMusic.create({ params: { volume: 0.55 }, songs: { fest: SONG } });
      judge = GameDNA_BeatJudge.create({ music: music, params: { perfect: 45, good: 100, lead: 1600, labels: true }, hints: { tap: 'Z OR TAP', cancel: 'X: CANCEL' } });
      music.play('fest', { at: 'now' });
    }
    bp = BP.create({ source: judge, params: { bpm: CFG.bpm, amount: CFG.amount, squash: CFG.squash, lean: CFG.lean, ant: CFG.ant, decay: CFG.decay, reduced: CFG.reduced }, skin: false });
    CAST.forEach(function (c) {
      var st = c.style;
      if (!c.band && CFG.style !== 'mixed' && c.id !== 'wisp') st = CFG.style;
      bp.attach(c.id, { style: st, amount: c.amount, h: c.kit ? HERO_H * Kit.rel(c.kit) : HERO_H, dir: c.facing === 'left' ? -1 : 1, frames: c.player ? 'events' : 'beat', offset: c.offset || 0 });
    });
    bp.attach('fire', { style: 'pulse', h: 60, pivot: 'feet' });
    G = { t: 0, steps: 0, beatN: 0, rating: null, log: [], stopAt: null, playAt: null, pending: [], human: [], stopped: false, lastBeat: null };
    // the autoplayer's script: every beat is pressed, one late (good) every 8 beats, one miss every 16; a two-bar break
    // after 40 beats (the music stops, everyone settles), then the tune starts again
  }

  function beatList(t0, t1) { return judge ? judge.beats(t0, t1) : bp.beats(t0, t1); }
  function onBeatPassed(b) {
    G.beatN++; G.lastBeat = b;
    if (G.beatN === 40 && !G.stopAt) { G.stopAt = b.t + 60000 / Math.max(40, bp.state().bpm || 116) * 0.9; }
  }
  function pressOffset(n) { return n % 16 === 13 ? 190 : n % 8 === 6 ? 62 : Math.round(rnd() * 24); }

  function step() {
    G.steps++; G.t += STEP;
    if (music) music.update(STEP);
    if (judge) judge.update(STEP);
    var before = bp.clock();
    bp.update(STEP);
    var clock = bp.clock();
    // beats passed this step (clock-space; same list the module reads)
    var L = beatList(before + 1e-6, clock + 1e-6);
    for (var i = 0; i < L.length; i++) if (L[i].t > before && L[i].t <= clock) { onBeatPassed(L[i]); if (CFG.auto && !G.stopped) planPress(L[i]); }
    // the break: stop after 40 beats, start again two bars later
    if (G.stopAt != null && !G.stopped && clock >= G.stopAt) {
      G.stopped = true; G.playAt = G.t + 4200;
      if (music) music.stop({ fade: 120 }); else bp.stop();
    }
    if (G.stopped && G.playAt != null && G.t >= G.playAt) {
      G.stopped = false; G.playAt = null; G.stopAt = null; G.beatN = 0;
      if (music) music.play('fest', { at: 'now', restart: true }); else bp.restart();
    }
    // scripted presses fire when the clock reaches them (a real player's presses come with their key event)
    for (var k = G.pending.length - 1; k >= 0; k--) {
      var p = G.pending[k]; if (clock + 1e-6 < p.t) continue;
      G.pending.splice(k, 1); doPress({ clock: p.t }, p);
    }
    while (G.human.length) doPress(G.human.shift(), null);
  }
  function planPress(b) {
    var off = pressOffset(G.beatN);   // the script presses on or just after each beat (it learns of a beat when it passes)
    G.pending.push({ t: b.t + off, beat: b, off: off });
  }
  function doPress(ev, scripted) {
    if (G.stopped || !bp.state().running) return;   // no music: a press does nothing (nothing moves while the music is stopped)
    if (ev && ev.takeover) { bp.accent('drummer', 0.8); return; }   // the press that takes over from autoplay is not judged
    var r;
    if (judge) { r = judge.press(ev); if (!r || r.calibrating) return; }
    else {
      // own clock: no judge, so no rating is shown; the scripted miss stands for a fumble, every other press lands
      if (scripted && scripted.off >= 150) bp.miss('drummer', 1); else bp.accent('drummer', 1);
      return;
    }
    G.rating = { name: r.rating, at: G.t, delta: r.delta };
    G.log.push({ t: Math.round(bp.clock()), rating: r.rating, delta: r.delta == null ? null : Math.round(r.delta) });
    if (G.log.length > 12) G.log.shift();
    bp.rate('drummer', r);
  }

  /* ---------- drawing ---------- */
  function bandSprite(ctx, id, pose, x, footY, h) {
    var A = ART[id + '-' + pose] || ART[id + '-rest'], R = ART[id + '-rest'], im = imgs[id + '-' + pose] || imgs[id + '-rest'];
    if (!A || !im || !R) return false;
    var s = h / R.h;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(im, x - A.cx * s, footY - A.baseline * s, A.w * s, A.h * s);
    // draw trace for tools/sprites/statecheck.py (painted facing right; the band is never mirrored)
    if (Array.isArray(window.__spriteTrace)) window.__spriteTrace.push({ id: 'beat-pose:' + id, x: x, footY: footY, h: h, facing: 'right', native: 'right', flipX: false, variant: null });
    return true;
  }
  // one place where a band member is drawn (the sheet tool calls this too); the band is painted facing right only
  window.__cast = { draw: function (ctx, id, x, footY, h, want, pose) { return bandSprite(ctx, id, pose || 'rest', x, footY, h); } };

  function glow(ctx, x, y, r, a, col) {
    if (a <= 0.01) return;
    var gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(' + col + ',' + a.toFixed(3) + ')'); gr.addColorStop(0.45, 'rgba(' + col + ',' + (a * 0.35).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + col + ',0)');
    ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function drawScene(ctx) {
    Kit.backdrop(ctx, 'market-night', { x: 0, y: 0, w: W, h: H });
    var lv = bp.level(), sc = W / 1440;
    // the string lanterns brighten on every beat (a silent beat readout painted into the world)
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < LANTERNS.length; i++) { var L = LANTERNS[i]; glow(ctx, L[0] * sc, L[1] * sc, 13 * L[2] + 8 * lv, 0.1 + 0.32 * lv * L[2], '255,170,70'); }
    ctx.restore();
    // a warm pool of firelight on the street, swelling on the beat
    var pool = ctx.createRadialGradient(FIRE_X, GROUND - 6, 10, FIRE_X, GROUND - 6, 260);
    pool.addColorStop(0, 'rgba(255,150,60,' + (0.16 + 0.1 * lv).toFixed(3) + ')'); pool.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = pool; ctx.fillRect(0, 150, W, H - 150);
    // campfire: pulses about its base, the flame flares
    Kit.shadow(ctx, FIRE_X, GROUND + 2, 34, 6, 0.4);
    bp.wrap(ctx, 'fire', FIRE_X, GROUND, function () { Kit.sprite(ctx, 'campfire', FIRE_X, GROUND, { h: 64, shadow: false }); });
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    Kit.flame(ctx, FIRE_X, GROUND - 30, 22 + 10 * lv, G.t);
    glow(ctx, FIRE_X, GROUND - 34, 70 + 26 * lv, 0.18 + 0.22 * lv, '255,140,50');
    ctx.restore();
    // characters: shadow outside the transform (widened by the squash), sprite inside it
    for (var c = 0; c < CAST.length; c++) drawActor(ctx, CAST[c]);
  }
  function drawActor(ctx, c) {
    var tr = bp.transform(c.id, ctx), h = c.kit ? HERO_H * Kit.rel(c.kit) : HERO_H;
    var foot = c.hover ? GROUND - h * c.hover : GROUND;
    var shW = (c.kit === 'slime' ? 30 : c.kit === 'wisp' ? 12 : 22) * tr.sx * (c.hover ? 0.8 : 1);
    var lift = c.hover ? 0 : Math.max(0, -tr.dyPx);
    Kit.shadow(ctx, c.x + tr.dxPx * 0.5, GROUND + 2, shW * (1 - clamp(lift / 40, 0, 0.4)), 5, c.hover ? 0.22 : 0.42 * (1 - clamp(lift / 40, 0, 0.4)));
    bp.wrap(ctx, c.id, c.x, foot, function () {
      if (c.band) bandSprite(ctx, c.id, framePose(c, tr), c.x, foot, h);
      else Kit.sprite(ctx, c.kit, c.x, foot, { h: h, facing: c.facing, shadow: false });
    });
  }
  function framePose(c, tr) { var p = tr.pose; return p === 'stumble' || p === 'ready' || p === 'hit' ? p : 'rest'; }

  function drawHud(ctx) {
    var narrow = cv.getBoundingClientRect().width < 560, u = narrow ? 2 : 1;
    // the beat lamps (module): one per beat of the bar, the bar's first in orange
    var lr = bp.drawLamps(ctx, 0, -100, { scale: u * 2, backing: false });
    if (lr) {
      var lx = Math.round(W / 2 - lr.w / 2), ly = 10;
      ctx.fillStyle = 'rgba(14,12,26,0.78)'; roundRect(ctx, lx - 8, ly - 4, lr.w + 16, lr.h + 8, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(255,214,140,0.35)'; ctx.lineWidth = 1; roundRect(ctx, lx - 7.5, ly - 3.5, lr.w + 15, lr.h + 7, 8); ctx.stroke();
      bp.drawLamps(ctx, lx, ly, { scale: u * 2, backing: false, color: '#ffd86a', downColor: '#ff8a4a', offColor: 'rgba(80,72,110,0.55)' });
    }
    var st = bp.state();
    if (!st.running) label(ctx, W / 2, 10 + (lr ? lr.h + 18 : 30), narrow ? 'MUSIC STOPPED' : 'MUSIC STOPPED: EVERYONE AT REST', narrow ? 15 : 12, '#cfc8e8');
    if (!judge) label(ctx, W / 2, H - (narrow ? 34 : 26), 'OWN CLOCK ' + Math.round(st.bpm) + ' BPM', narrow ? 15 : 12, '#ffe2a0');
    drawRating(ctx, narrow);
  }
  // the judge's rating pops above the drummer (the player): gold PERFECT, teal GOOD, red MISS, with EARLY / LATE
  function drawRating(ctx, narrow) {
    var R = G.rating; if (!R) return;
    var age = G.t - R.at; if (age < 0 || age > 470) return;   // gone before the next beat's press
    var name = R.name === 'perfect' ? 'PERFECT' : R.name === 'good' ? 'GOOD' : R.name === 'barely' ? 'BARELY' : 'MISS';
    var side = R.delta == null || Math.abs(R.delta) < 46 ? '' : R.delta > 0 ? 'LATE' : 'EARLY';
    var col = R.name === 'perfect' ? '#ffd35a' : R.name === 'miss' ? '#ff6a5a' : '#6ee8d8';
    var pop = age < 110 ? 1.28 - 0.28 * (age / 110) : 1, a = age > 330 ? 1 - (age - 330) / 140 : 1;
    var size = narrow ? 22 : 17, x = 210, y = GROUND - HERO_H - (narrow ? 44 : 36) - Math.min(age, 300) * 0.02;
    ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); ctx.translate(x, y); ctx.scale(pop, pop);
    ctx.font = '800 ' + size + 'px Georgia, "Times New Roman", serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var tw = ctx.measureText(name).width, sw = side ? (ctx.font = '700 ' + Math.round(size * 0.55) + 'px ui-sans-serif, -apple-system, sans-serif', ctx.measureText(side).width + 8) : 0;
    var bw = tw + sw + 22, bh = size + 12;
    ctx.fillStyle = 'rgba(14,12,26,0.82)'; roundRect(ctx, -bw / 2, -bh / 2, bw, bh, bh / 2); ctx.fill();
    ctx.strokeStyle = col; ctx.globalAlpha = clamp(a, 0, 1) * 0.6; ctx.lineWidth = 1.5; roundRect(ctx, -bw / 2 + 0.75, -bh / 2 + 0.75, bw - 1.5, bh - 1.5, bh / 2); ctx.stroke();
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.font = '800 ' + size + 'px Georgia, "Times New Roman", serif'; ctx.fillStyle = col; ctx.fillText(name, -sw / 2, 1);
    if (side) { ctx.font = '700 ' + Math.round(size * 0.55) + 'px ui-sans-serif, -apple-system, sans-serif'; ctx.fillStyle = '#e8e2f6'; ctx.textAlign = 'left'; ctx.fillText(side, tw / 2 - sw / 2 + 6, 2); }
    ctx.restore();
  }
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function label(ctx, x, y, s, size, col) {
    ctx.font = '700 ' + size + 'px ui-sans-serif, -apple-system, "Segoe UI", Roboto, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    var w = ctx.measureText(s).width;
    ctx.fillStyle = 'rgba(14,12,26,0.8)'; roundRect(ctx, x - w / 2 - 9, y - 4, w + 18, size + 9, 6); ctx.fill();
    ctx.fillStyle = col; ctx.fillText(s, x, y);
  }

  function fit() {
    var r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, w = Math.max(W, Math.round(r.width * dpr)), h = Math.round(w * H / W);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  }
  function render() {
    fit();
    if (window.__spriteTrace !== undefined) window.__spriteTrace = [];
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0a0b14'; g.fillRect(0, 0, cv.width, cv.height);
    g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    drawScene(g); drawHud(g);
    info();
  }

  /* ---------- text state ---------- */
  window.__demo = { beats: function (t0, t1) { return beatList(t0, t1); }, clock: function () { return bp.clock(); },
    press: function () { humanPress({ clock: bp.clock() }); } };   // checks: a press judged at the current beat clock (key events need a real clock)
  window.__state = function () {
    var st = bp.state(), actors = CAST.map(function (c) {
      var tr = bp.transform(c.id), tx = c.target === 'crowd' ? CROWD_X : BAND_X;
      return { id: c.id, x: c.x, y: c.hover ? GROUND - HERO_H * Kit.rel(c.kit) * c.hover : GROUND, facing: c.facing, target: tx, asset: c.kit || ('beat-pose:' + c.id), pose: c.band ? framePose(c, tr) : tr.pose, sy: +tr.sy.toFixed(3), k: +tr.k.toFixed(3) };
    });
    return { t: Math.round(G.t), steps: G.steps, source: CFG.source, auto: CFG.auto, beat: st, beatN: G.beatN, stopped: G.stopped, rating: G.rating, log: G.log.slice(-6), drummer: bp.pose('drummer'), actors: actors, planned: bp.planned().slice(-4) };
  };
  function info() {
    var el = document.getElementById('info'); if (!el) return;
    var st = bp.state();
    el.textContent = st.running ? 'bar ' + st.bar + '  beat ' + st.beat + '  ' + Math.round(st.bpm) + ' bpm' + (G.rating ? '  last: ' + G.rating.name : '') : 'music stopped';
  }

  /* ---------- input ---------- */
  function humanPress(e) {
    if (CFG.auto) { CFG.auto = false; G.pending = []; syncButtons(); G.human.push({ takeover: true }); return; }
    G.human.push(e);
  }
  window.addEventListener('keydown', function (e) {
    if (e.repeat) return;
    if (e.key === 'z' || e.key === 'Z' || e.key === ' ') { e.preventDefault(); humanPress(e); }
    else if (e.key === 'x' || e.key === 'X') { e.preventDefault(); if (!G.stopped) bp.miss('drummer', 1); }
  });
  cv.addEventListener('pointerdown', function (e) { e.preventDefault(); humanPress(e); });

  /* ---------- controls ---------- */
  function $(id) { return document.getElementById(id); }
  function syncButtons() {
    $('autoBtn').textContent = 'Autoplay: ' + (CFG.auto ? 'on' : 'off');
    $('stopBtn').textContent = G && G.stopped ? 'Play the music' : 'Stop the music';
    var unlocked = CFG.source === 'band' ? music && music.isUnlocked() : bp && bp.isUnlocked();
    var muted = CFG.source === 'band' ? music && music.params().mute : bp && bp.params().mute;
    $('soundBtn').textContent = !unlocked ? 'Sound: tap to start' : muted ? 'Sound: off' : 'Sound: on';
    $('bpmRow').style.opacity = CFG.source === 'own' ? 1 : 0.45; $('bpm').disabled = CFG.source !== 'own';
    $('sourceNote').textContent = CFG.source === 'band' ? 'Beats come from the band\'s chip tune; the beat judge rates your presses (perfect, good, miss).' : 'The module\'s own clock keeps the tempo and plays a soft woodblock on each beat (the first of each bar higher). No judge: every press lands, X fumbles.';
  }
  function seg(id, key, onChange) {
    var el = $(id);
    function show() { [].forEach.call(el.children, function (b) { b.setAttribute('aria-checked', String(b.dataset.v === String(CFG[key]))); }); }
    el.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; CFG[key] = b.dataset.v; show(); onChange(); });
    show();
  }
  function slider(id, key, fmt, onChange) {
    var el = $(id), out = $(id + 'O');
    el.value = CFG[key]; out.textContent = fmt(CFG[key]);
    el.addEventListener('input', function () { CFG[key] = +el.value; out.textContent = fmt(CFG[key]); onChange(); });
  }
  function liveParams() { bp.setParams({ bpm: CFG.bpm, amount: CFG.amount, squash: CFG.squash, lean: CFG.lean, ant: CFG.ant, decay: CFG.decay, reduced: CFG.reduced }); }
  function restyle() { CAST.forEach(function (c) { if (!c.band && c.id !== 'wisp') bp.attach(c.id, { style: CFG.style === 'mixed' ? c.style : CFG.style }); }); }
  function controls() {
    $('soundBtn').addEventListener('click', function () { if (CFG.source === 'band') { if (!music.isUnlocked()) { music.unlock(); judge.unlock(); } else music.toggle(); } else bp.toggle(); bp.unlock(); syncButtons(); });
    $('autoBtn').addEventListener('click', function () { CFG.auto = !CFG.auto; G.pending = []; syncButtons(); });
    $('stopBtn').addEventListener('click', function () {
      if (G.stopped) { G.stopped = false; G.playAt = null; G.stopAt = null; G.beatN = 0; if (music) music.play('fest', { at: 'beat', restart: true }); else bp.restart(); }
      else { G.stopped = true; G.playAt = null; if (music) music.stop({ fade: 120 }); else bp.stop(); }
      syncButtons();
    });
    $('missBtn').addEventListener('click', function () { if (!G.stopped) bp.miss('drummer', 1); });
    seg('sourceSeg', 'source', function () { build(); syncButtons(); });
    seg('styleSeg', 'style', restyle);
    seg('reducedSeg', 'reduced', liveParams);
    slider('bpm', 'bpm', function (v) { return v + ' bpm'; }, liveParams);
    slider('amount', 'amount', function (v) { return v.toFixed(2); }, liveParams);
    slider('squash', 'squash', function (v) { return Math.round(v * 100) + ' %'; }, liveParams);
    slider('lean', 'lean', function (v) { return v.toFixed(2); }, liveParams);
    slider('ant', 'ant', function (v) { return Math.round(v * 100) + ' %'; }, liveParams);
    slider('decay', 'decay', function (v) { return Math.round(v * 100) + ' %'; }, liveParams);
    var M = [[4170, 'Downbeat squash'], [5115, 'Pre-beat rise'], [3205, 'Good, late'], [7200, 'Drummer trips'], [8850, 'Perfect strike'], [23000, 'Music stopped']];
    var box = $('moments');
    M.forEach(function (m) { var b = document.createElement('button'); b.className = 'moment'; b.textContent = m[1]; b.addEventListener('click', function () { var u = new URL(location.href); u.searchParams.set('t', m[0]); u.searchParams.set('freeze', '1'); location.href = u.toString(); }); box.appendChild(b); });
    syncButtons();
  }

  /* ---------- boot ---------- */
  function loadArt(done) {
    var keys = Object.keys(ART), left = keys.length;
    if (!left) { done(); return; }
    keys.forEach(function (k) {
      var im = new Image(); im.onload = im.onerror = function () { imgs[k] = im; if (--left === 0) done(); }; im.src = ART[k].src;
    });
  }
  function boot() {
    build();
    controls();
    if (T0 != null) {
      var n = Math.floor(T0 / STEP);
      for (var i = 0; i < n; i++) step();
      render();
      if (FREEZE) { window.__frozen = true; window.addEventListener('resize', render); return; }
    }
    var acc = 0, prev = null;
    function frame(now) {
      if (prev === null) prev = now;
      acc += Math.min(250, now - prev); prev = now;
      requestAnimationFrame(frame);   // first, so one bad frame can never stop the loop
      while (acc >= STEP) { step(); acc -= STEP; }
      try { render(); } catch (e) { if (window.console) console.error(e); }
      syncButtonsSoon();
    }
    requestAnimationFrame(frame);
  }
  var syncN = 0; function syncButtonsSoon() { if (++syncN % 30 === 0) syncButtons(); }
  Kit.ready(function () { loadArt(boot); });
})();
