/* F-07 demo: a stone golem in a forge hall calls a rhythm (raise, drum the notes), then strikes the same rhythm a few
   beats later; the sword hero blocks (or dodges a diamond) on each answer beat. GameDNA_CallResponse owns the cue
   timing, the plates, the judging and the cue sounds; F-04 beat-judge gives the beat clock (from F-03 chip music);
   this page owns the scene, the golem's poses, the hero's reactions and its own damage (hearts).
   One clock: the fixed-step frame counter drives music, beat and cues. ?t=<ms>&freeze=1 runs the same steps and draws
   once. ASCII only. */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search);
  var HAS_T = Q.has('t'), FREEZE = Q.get('freeze') === '1', T0 = HAS_T ? Math.max(0, Number(Q.get('t')) || 0) : 0;
  var SEED = (Number(Q.get('seed')) || 11) >>> 0, STEP = 1000 / 60;
  var W = 640, H = 360, FOOT = 306, HERO_X = 214, GOLEM_X = 446, HERO_H = 116, GOLEM_H = 150;
  var KIT = window.GameDNA_DemoKit, ART = window.CR_ART || { golem: {} };
  var MUT = Q.get('mutant') || '', SILENT = Q.get('silent') === '1';
  var cv = document.getElementById('game'), g = cv.getContext('2d');
  function num(v, d) { return v == null || v === '' || isNaN(+v) ? d : +v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function hash(n) { var x = (n * 374761393 + SEED * 668265263) | 0; x = (x ^ (x >>> 13)) * 1274126177 | 0; x ^= x >>> 16; return (x >>> 0) / 4294967296; }

  // ---------------------------------------------------------------- params (URL overrides, page controls)
  var ALL = ['single', 'double', 'triple', 'offbeat', 'feint', 'swing', 'triplet', 'countin'];
  var PR = {
    pats: (Q.get('pats') || 'single,double,triple,offbeat,feint,swing,triplet,countin').split(',').filter(function (p) { return ALL.indexOf(p) >= 0; }),
    tempo: clamp(num(Q.get('tempo'), 1), 0.8, 1.25), gap: Q.get('gap') || 'data', good: clamp(num(Q.get('good'), 100), 60, 160),
    volume: clamp(num(Q.get('volume'), 0.6), 0, 1), labels: Q.get('labels') !== 'off'
  };
  if (!PR.pats.length) PR.pats = ALL.slice();

  // ---------------------------------------------------------------- state
  var S, chip, beat, cr, hero, pending = [], uiScale = 1.45, textScale = 1;
  function reset() {
    S = { n: 0, auto: Q.get('auto') !== '0' && Q.get('you') !== '1', hearts: 5, maxHearts: 5, patIdx: 0, cues: 0, perfect: 0, good: 0, miss: 0,
      plan: {}, slotN: 0, hits: [], blocks: [], dodges: [], log: [], fx: [], ended: false, lastCue: null, apply: null };
    if (cr) cr.restart();
    hero = KIT.actor('sword', { h: HERO_H });
  }
  function logEv(k, extra) { var e = { t: Math.round(S.n * STEP), k: k }; if (extra) for (var q in extra) e[q] = extra[q]; S.log.push(e); if (S.log.length > 240) S.log.shift(); pushLog(e); }

  // ---------------------------------------------------------------- the modules
  function makeModules() {
    // ?silent=1 (checks): no music and no click, so the beat clock stays on game time even after a key press
    chip = GameDNA_ChipMusic.create({ params: { volume: 0.32, tempo: PR.tempo, mute: SILENT } });
    if (!SILENT) chip.play('title', { at: 'now' });
    beat = GameDNA_BeatJudge.create(SILENT ? { params: { good: PR.good, bpm: 120 * PR.tempo, click: 'off' } } : { music: chip, params: { good: PR.good } });
    cr = GameDNA_CallResponse.create({
      beat: beat, view: function () { return { w: W, h: H }; },
      params: { align: 'bar', rest: 0.5, good: PR.good, gap: PR.gap, volume: PR.volume, sound: SILENT ? 'off' : 'on', labels: PR.labels ? 'on' : 'off', scale: uiScale, style: 'smooth' },
      caller: function () { return MUT === 'hudplate' ? { x: W - 70, y: 30 } : { x: GOLEM_X - 4, y: FOOT - GOLEM_H * 1.34 + 2 }; },   // above the raised fist
      answerer: function () { return { x: HERO_X + 4, y: FOOT - HERO_H - 8 }; },
      uiRects: function () { return MUT === 'hudplate' ? [] : hudRects(); },
      onTell: function (c) { S.cues++; logEv('tell', { cue: c.id, tell: c.tell, lead: c.tellLead }); },
      onCall: function (n) { if (n.i === 0) logEv('call', { cue: n.cue.id }); },
      onResolve: function (s) { resolveSlot(s); }
    });
    if (MUT === 'nolead') cr.addPattern('nolead', { call: [0, 1], gap: 0.5, lead: 0 });
  }
  // the game's own rule for a strike: a block or dodge costs nothing, a miss costs one heart (refilled each cycle)
  function resolveSlot(s) {
    var rating = s.rating, ok = rating === 'perfect' || rating === 'good';
    S[rating]++;
    if (ok) { if (s.act === 'alt') S.dodges.push({ t: s.due }); else S.blocks.push({ t: s.due, r: rating }); }
    else { S.hits.push({ t: s.due }); S.hearts = Math.max(0, S.hearts - 1); }
    logEv(ok ? (s.act === 'alt' ? 'dodge' : 'block') : 'hit', { cue: s.id, slot: s.i, rating: rating, delta: s.delta, why: s.why });
    if (S.hearts === 0) { S.hearts = S.maxHearts; S.refillN = S.n; logEv('refill'); }
  }
  function hudRects() {   // the hearts panel, the cue-name panel, the beat lamps (the same rects hud() draws)
    var su = Math.max(uiScale / 1.45, textScale), bw = 26 * su;
    return [{ x: 10, y: 8, w: 64 + 22 * S.maxHearts * su, h: 30 * su }, { x: W - 10 - 120 * su, y: 8, w: 120 * su, h: 30 * su }, { x: W / 2 - 2 * bw - 6, y: H - 28 * su, w: 4 * bw + 12, h: 24 * su }];
  }

  // ---------------------------------------------------------------- the demo player (seeded: mostly perfect, some good, a planned miss)
  function demoPlayer() {
    var due = cr.due(260);
    for (var i = 0; i < due.length; i++) {
      var s = due[i], key = s.cue + ':' + s.i;
      if (S.plan[key]) continue;
      var n = S.slotN++, h = hash(n * 7 + 3), d = Math.round((h - 0.5) * 50), act = s.act, skip = false;
      if (n % 11 === 7) skip = true;                         // a planned miss: the strike lands
      else if (n % 9 === 4) d = 62 + Math.round(h * 20);     // late, still good
      else if (n % 13 === 5) d = -60 - Math.round(h * 20);   // early, still good
      else if (n % 17 === 9 && s.act === 'tap') d = 118;     // too late: a miss marked LATE
      S.plan[key] = skip ? { skip: true } : { t: s.due + d, act: act, done: false };
    }
    var cl = cr.clock();
    for (var k in S.plan) { var p = S.plan[k]; if (!p.skip && !p.done && cl >= p.t) { p.done = true; cr.press({ clock: p.t }, p.act); } }
  }

  // ---------------------------------------------------------------- rules (one fixed step)
  function step() {
    S.n++;
    chip.update(STEP); beat.update(STEP);
    if (!S.auto) {   // presses first: a press inside its window never loses to the window closing in this same step
      for (var i = 0; i < pending.length; i++) { var p = pending[i], r = cr.press(p.ev, p.act); if (!r) S.fx.push({ k: 'whiff', t: cr.clock() }); }
      pending = [];
    }
    cr.update(STEP);
    if (!cr.pending()) {
      if (S.apply) { applyParams(S.apply); S.apply = null; }
      var id = PR.pats[S.patIdx % PR.pats.length]; S.patIdx++;
      var made = cr.cue(MUT === 'nolead' ? 'nolead' : id);
      S.refused = S.refused || {}; if (!made) S.refused[id] = Math.round(120 * PR.tempo); else delete S.refused[id];
      refusedNote();
    }
    if (S.auto) demoPlayer();
    pending = [];
    var A = anim(cr.viewClock());
    if (A.heroHurt != null) { if (!hero.busy() && A.heroHurtFresh) hero.play('hurt', { dur: 380 }); }
    if (A.guard > 0) hero.pose('guard', A.guard);
    else if (A.dodge > 0) hero.pose('jump', 0.25 + 0.5 * A.dodge);
    else if (!hero.busy()) hero.pose(null);
    hero.update(STEP, { facing: 'right' });
  }

  // the scene at clock t, derived from the cues (no hidden state): golem pose and offset, hero guard / dodge / hurt
  function anim(t) {
    var out = { pose: 'idle', dx: 0, dy: 0, glow: 0, guard: 0, dodge: 0, heroDx: 0, heroHurt: null, heroHurtFresh: false, punchCue: null, spark: null, dust: null, shake: 0 };
    var cues = cr.active().concat(cr.recent().map(function (r) { return r.cue; }));
    var bm = 500;
    for (var i = 0; i < cues.length; i++) {
      var c = cues[i]; bm = c.beatMs;
      if (t >= c.tellT && t < c.calls[0] - bm * 0.12) { out.pose = 'raise'; out.glow = Math.max(out.glow, 0.5 + 0.5 * ease((t - c.tellT) / c.tellLead)); }
      for (var j = 0; j < c.calls.length; j++) {
        var a = t - c.calls[j];
        if (a > -bm * 0.12 && a < bm * 0.42) { out.pose = 'drum'; out.dy = a < 0 ? Math.round(-3 * (1 + a / (bm * 0.12))) : Math.round(4 * Math.max(0, 1 - a / 140)); out.glow = Math.max(out.glow, 1 - Math.max(0, a) / (bm * 0.42)); if (a >= 0 && a < 260) out.dust = { a: a }; }
      }
      // the hero braces (guard half raised) through the answer phase, then snaps to a full guard on each press
      var hasTap = c.act.indexOf('tap') >= 0, br0 = c.due[0] - bm, br1 = c.due[c.due.length - 1] + bm * 0.4;
      if (hasTap && t >= br0 - 160 && t < br1 + 160) out.guard = Math.max(out.guard, 0.45 * Math.min(ease((t - br0 + 160) / 160), 1 - ease((t - br1) / 160)));
      // the golem's reach is one continuous curve (the max over the answers): out on each strike, a short hold, then an
      // eased return home, so it never teleports; the pose follows the curve (punch while extended, wind-up before)
      var REACH = 102;
      for (var k = 0; k < c.due.length; k++) {
        var d = c.due[k], b = t - d, rt = c.ratings[k], ok = rt === 'perfect' || rt === 'good', isAlt = c.act[k] === 'alt';
        var prevGap = k ? d - c.due[k - 1] : bm, next = k + 1 < c.due.length ? c.due[k + 1] - d : bm * 2;
        var windT = Math.min(bm * 0.45, prevGap * 0.7), outT = windT * 0.4;
        // until the answer is rated the fist rests ON the shield line (no hit, no block yet); a block recoils from the
        // moment of the press, a miss drives on into the hero from the moment the window closes
        var landed = rt === 'miss', tR = c.at[k] != null ? Math.max(d, c.at[k]) : d + 100, rb = t - tR;
        var holdT = !rt ? 1e9 : landed ? Math.max(90, tR - d + 110) : Math.max(70, tR - d + 70), backT = 220;
        var e = 0, extra = 0;
        if (b > -outT && b <= 0) e = ease(1 + b / outT);
        else if (b > 0 && b <= holdT) { e = 1; if (rt && rb > 0) extra = landed ? 26 * ease(rb / 70) : -24 * ease(rb / 70); }
        else if (b > holdT && b < holdT + backT) { e = 1 - ease((b - holdT) / backT); extra = (landed ? 26 : -24) * (1 - ease((b - holdT) / backT)); }
        var dx = -(REACH + extra) * e, back = b > holdT && b < holdT + backT;
        if (e > 0 && dx < out.dx) { out.dx = dx; out.ext = e; out.back = back; if (back) out.dy = Math.round(-5 * Math.sin(Math.PI * Math.min(1, (b - holdT) / backT * 2) % Math.PI)); }
        if (b > -windT && b <= -outT && (out.ext || 0) < 0.35) { out.pose = 'raise'; out.windup = true; }
      }
      if ((out.ext || 0) >= 0.35 && !(out.back && out.ext < 0.8)) out.pose = 'punch'; else if (out.back) out.pose = 'idle'; else if (!out.windup && out.pose === 'punch') out.pose = 'idle';
      for (var k = 0; k < c.due.length; k++) {
        var d = c.due[k], b = t - d, rt = c.ratings[k], ok = rt === 'perfect' || rt === 'good', isAlt = c.act[k] === 'alt';
        // the hero raises the guard from the moment of the press (never later than 90 ms before the strike lands)
        var g0 = c.at[k] != null ? c.at[k] : d - 45, gt = t - g0;   // the guard snaps up from the press itself (45 ms), never before it
        if (ok && !isAlt && gt >= 0 && b < 360) out.guard = Math.max(out.guard, Math.min(0.45 + 0.55 * ease(gt / 45), 1 - 0.55 * ease((b - 240) / 120)));
        var sb = t - Math.max(d, c.at[k] != null ? c.at[k] : d);
        if (ok && !isAlt && sb >= 0 && sb < 220) out.spark = { a: sb, r: rt };
        if (ok && isAlt && b >= -90 && b < 300) out.dodge = Math.max(out.dodge, b < 0 ? ease((b + 90) / 90) : 1 - ease((b - 150) / 150));
        // a miss is known when its window closes (or at the stray press): the hit lands then
        var hT = c.at[k] != null ? Math.max(d, c.at[k]) : d + 100, hb = t - hT;
        if (rt === 'miss' && hb >= 0 && hb < 420) { out.heroHurt = hb; if (hb < STEP) out.heroHurtFresh = true; out.shake = hb < 160 ? (1 - hb / 160) : 0; if (hb < 240) out.hitFx = { a: hb }; }
      }
    }
    out.heroDx = -46 * ease(out.dodge) - (out.heroHurt != null ? 12 * (1 - ease(out.heroHurt / 320)) : 0);   // knocked back a step by a landed blow
    return out;
  }

  // ---------------------------------------------------------------- drawing
  var dpr = 1;
  function fit() {
    var r = cv.getBoundingClientRect(), d = Math.min(3, window.devicePixelRatio || 1), w = Math.max(320, Math.round(r.width * d)), h = Math.round(w * H / W);
    dpr = w / W;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    var css = r.width || 640, want = css < 520 ? 1.6 : css < 760 ? 1.6 : 1.45, ts = css < 520 ? 1.5 : css < 760 ? 1.15 : 1;
    if (cr && (Math.abs(want - uiScale) > 0.01 || Math.abs(ts - textScale) > 0.01)) { uiScale = want; textScale = ts; cr.setParams({ scale: uiScale, textScale: ts }); }
    if (FROZEN_DONE) render();
  }
  var FROZEN_DONE = false;
  function golemDraw(pose, x, dy, glow) {
    var P = ART.golem[pose] || ART.golem.idle;
    if (!P || !P.img) { KIT.sprite(g, 'golem', x, FOOT + dy, { h: GOLEM_H, facing: 'left' }); return; }
    var s = GOLEM_H / ART.golem.idle.bodyH, w = P.w * s, h = P.h * s;
    KIT.shadow(g, x + (pose === 'punch' ? -14 : 0), FOOT + 2, 62, 11, 0.5);
    g.drawImage(P.img, Math.round(x - P.gem[0] * w), Math.round(FOOT + dy - h), Math.round(w), Math.round(h));
    if (glow > 0.02 && P.gem) {   // the chest crystal flares on every call note
      var gx = x, gy = FOOT + dy - h + P.gem[1] * h, rg = g.createRadialGradient(gx, gy, 0, gx, gy, 34);
      rg.addColorStop(0, 'rgba(170,255,240,' + (0.75 * glow).toFixed(3) + ')'); rg.addColorStop(0.35, 'rgba(80,230,210,' + (0.35 * glow).toFixed(3) + ')'); rg.addColorStop(1, 'rgba(40,200,190,0)');
      g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = rg; g.fillRect(gx - 36, gy - 36, 72, 72); g.restore();
    }
  }
  function sparkAt(x, y, a, r) {
    var k = a / 220, col = r === 'perfect' ? '255,216,74' : '94,230,255';
    g.save(); g.globalCompositeOperation = 'lighter';
    var rg = g.createRadialGradient(x, y, 0, x, y, 30 + 30 * k);
    rg.addColorStop(0, 'rgba(255,255,240,' + (0.95 * (1 - k)).toFixed(3) + ')'); rg.addColorStop(0.3, 'rgba(' + col + ',' + (0.6 * (1 - k)).toFixed(3) + ')'); rg.addColorStop(1, 'rgba(' + col + ',0)');
    g.fillStyle = rg; g.fillRect(x - 70, y - 70, 140, 140);
    g.strokeStyle = 'rgba(255,250,220,' + (1 - k).toFixed(3) + ')'; g.lineCap = 'round';
    for (var i = 0; i < 9; i++) {
      var an = -Math.PI * 0.95 + i * (Math.PI * 1.9 / 8) + 0.2, r0 = 8 + 26 * k, r1 = r0 + 14 * (1 - k) + 4;
      g.lineWidth = 2.6 * (1 - k) + 0.6; g.beginPath(); g.moveTo(x + Math.cos(an) * r0, y + Math.sin(an) * r0); g.lineTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1); g.stroke();
    }
    g.restore();
  }
  // the golem's blow lands on the hero (a miss): a hot impact star, opaque strokes, no white ghost
  function hitAt(x, y, a) {
    var k = a / 240;
    g.save(); g.globalCompositeOperation = 'lighter';
    var rg = g.createRadialGradient(x, y, 0, x, y, 26 + 20 * k);
    rg.addColorStop(0, 'rgba(255,200,150,' + (0.8 * (1 - k)).toFixed(3) + ')'); rg.addColorStop(0.4, 'rgba(255,90,60,' + (0.5 * (1 - k)).toFixed(3) + ')'); rg.addColorStop(1, 'rgba(255,60,40,0)');
    g.fillStyle = rg; g.fillRect(x - 50, y - 50, 100, 100); g.restore();
    g.save(); g.lineCap = 'round';
    for (var i = 0; i < 7; i++) {
      var an = i / 7 * Math.PI * 2 + 0.4, r0 = 6 + 18 * k, r1 = r0 + 12 * (1 - k) + 3;
      g.strokeStyle = i % 2 ? '#ffb070' : '#ff5a4a'; g.lineWidth = 3 * (1 - k) + 1;
      g.beginPath(); g.moveTo(x + Math.cos(an) * r0, y + Math.sin(an) * r0); g.lineTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1); g.stroke();
    }
    g.restore();
  }
  function dustAt(x, a) {   // soft puffs at both feet that drift out and lift as the fists come down
    var k = a / 260;
    for (var i = 0; i < 8; i++) {
      var side = i % 2 ? 1 : -1, px = x + 30 + side * (26 + (i >> 1) * 9 + 26 * k), py = FOOT - 3 - 10 * k - (i >> 1) * 2, r = 9 + (i % 3) * 3 + 10 * k;
      var rg = g.createRadialGradient(px, py, 0, px, py, r);
      rg.addColorStop(0, 'rgba(214,184,150,' + (0.45 * (1 - k)).toFixed(3) + ')'); rg.addColorStop(1, 'rgba(214,184,150,0)');
      g.fillStyle = rg; g.beginPath(); g.ellipse(px, py, r * 1.3, r * 0.75, 0, 0, Math.PI * 2); g.fill();
    }
  }
  function rrect(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function panel(x, y, w, h) {
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 8; g.shadowOffsetY = 2;
    rrect(x, y, w, h, 8); var gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(46,30,26,0.92)'); gr.addColorStop(1, 'rgba(22,14,14,0.92)'); g.fillStyle = gr; g.fill(); g.restore();
    rrect(x + 0.75, y + 0.75, w - 1.5, h - 1.5, 7.5); g.lineWidth = 1.5; g.strokeStyle = 'rgba(232,180,110,0.6)'; g.stroke();
  }
  function txt(s, x, y, size, col, align, weight) {
    g.font = (weight || 800) + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'; g.textAlign = align || 'left'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = Math.max(2, size * 0.22); g.strokeStyle = 'rgba(12,8,10,0.9)'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y);
  }
  function heart(x, y, s, full) {
    g.save(); g.translate(x, y); g.scale(s / 16, s / 16);
    g.beginPath(); g.moveTo(0, 5); g.bezierCurveTo(0, 1, -8, -1, -8, -5); g.bezierCurveTo(-8, -10, -2, -10, 0, -6); g.bezierCurveTo(2, -10, 8, -10, 8, -5); g.bezierCurveTo(8, -1, 0, 1, 0, 5); g.closePath();
    var gr = g.createLinearGradient(0, -9, 0, 5); gr.addColorStop(0, full ? '#ff8a8a' : '#4a3438'); gr.addColorStop(1, full ? '#c8243a' : '#2a1e22');
    g.fillStyle = gr; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#1a0c0e'; g.stroke();
    if (full) { g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.ellipse(-4, -5, 1.8, 1.2, -0.5, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  function hud(t) {
    var su = Math.max(uiScale / 1.45, textScale);
    // hero hearts, top left
    panel(10, 8, 64 + 22 * S.maxHearts * su, 30 * su);
    txt('HERO', 20, 8 + 15 * su, Math.round(12 * su), '#ffe2b0', 'left');
    var rf = S.refillN != null ? (S.n - S.refillN) * STEP : 1e9;
    if (rf < 1400) { g.save(); g.globalAlpha = rf < 1100 ? 1 : 1 - (rf - 1100) / 300; txt('HEARTS RESTORED', 20 + 52 * su + S.maxHearts * 22 * su + 4 * su, 8 + 15 * su + 26 * su, Math.round(10 * su), '#ffb0b0', 'left'); g.restore(); }
    for (var i = 0; i < S.maxHearts; i++) heart(20 + 52 * su + i * 22 * su, 8 + 16 * su, 16 * su, i < S.hearts);
    // the cue name, top right
    var c = cr.active()[0], name = c ? c.label : 'GET READY';
    g.font = '800 ' + Math.round(12 * su) + 'px system-ui, sans-serif'; var nw = g.measureText(name).width + 34 * su;
    panel(W - 10 - nw, 8, nw, 30 * su); txt(name, W - 10 - nw / 2, 8 + 15 * su, Math.round(12 * su), '#ffd08a', 'center');
    // the beat lamps, bottom centre: four lamps, the one on the current beat lit (shows the beat with the sound off)
    var st = beat.state(), bt = st && st.beat ? st.beat : 1, ph = st ? st.phase : 0;
    var bw = 26 * su, x0 = W / 2 - 1.5 * bw, y0 = H - 16 * su;
    panel(W / 2 - 2 * bw - 6, y0 - 12 * su, 4 * bw + 12, 24 * su);
    for (var b = 0; b < 4; b++) {
      var on = b + 1 === bt, k = on ? Math.max(0, 1 - ph * 1.6) : 0, r = (b === 0 ? 6.5 : 5) * su;
      g.beginPath(); g.arc(x0 + b * bw, y0, r + 1.5, 0, Math.PI * 2); g.fillStyle = '#120a0a'; g.fill();
      var rg = g.createRadialGradient(x0 + b * bw - r * 0.3, y0 - r * 0.3, 0, x0 + b * bw, y0, r);
      rg.addColorStop(0, on ? '#fff6dc' : '#6a5040'); rg.addColorStop(1, on ? (b === 0 ? '#e06a20' : '#c89030') : '#2e2018');
      g.beginPath(); g.arc(x0 + b * bw, y0, r * (1 + 0.25 * k), 0, Math.PI * 2); g.fillStyle = rg; g.fill();
      if (k > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.beginPath(); g.arc(x0 + b * bw, y0, r * 2.2, 0, Math.PI * 2); g.fillStyle = 'rgba(255,170,80,' + (0.3 * k).toFixed(3) + ')'; g.fill(); g.restore(); }
    }
  }
  function render() {
    fit0();
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#140e10'; g.fillRect(0, 0, cv.width, cv.height);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    var t = cr.viewClock() + (MUT === 'wallclock' ? performance.now() % 300 : 0), A = anim(t);
    var sh = A.shake ? Math.round(Math.sin(S.n * 1.7) * 3 * A.shake) : 0;
    g.save(); g.translate(sh, 0);
    KIT.backdrop(g, 'forge-hall', { x: -8, y: 0, w: W + 16, h: H, groundY: FOOT + 6 });
    // forge glow flicker
    KIT.flame(g, 64, 196, 46, S.n * STEP);
    // the hero and the golem
    var hx = HERO_X + A.heroDx;
    KIT.shadow(g, hx, FOOT + 2, 34, 8, 0.45);
    hero.draw(g, hx, FOOT - Math.round(10 * Math.sin(Math.PI * clamp(A.dodge, 0, 1))), { h: HERO_H, facing: 'right', flash: 'auto', shadow: false });
    var gx = GOLEM_X + A.dx, breathe = A.pose === 'idle' ? Math.round(Math.sin((beat.state() || { phase: 0 }).phase * Math.PI * 2) * 1.2) : 0;
    golemDraw(A.pose, gx, A.dy + breathe, A.glow);
    if (A.dust) dustAt(gx - 30, A.dust.a);   // centred on the golem's feet
    if (A.hitFx) hitAt(hx + 6, FOOT - HERO_H * 0.55, A.hitFx.a);
    if (A.spark) { var PP = ART.golem.punch, fx = PP && PP.img ? gx - PP.gem[0] * PP.w * GOLEM_H / ART.golem.idle.bodyH : hx + 40; sparkAt(Math.max(hx + 30, fx - 4), FOOT - HERO_H * 0.62, A.spark.a, A.spark.r); }
    g.restore();
    cr.draw(g);
    hud(t);
    if (window.__frozenReady) window.__frozen = true;
  }
  function fit0() { var r = cv.getBoundingClientRect(), d = Math.min(3, window.devicePixelRatio || 1), w = Math.max(320, Math.round((r.width || 640) * d)), h = Math.round(w * H / W); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } dpr = w / W; }

  // ---------------------------------------------------------------- state for checks
  window.__state = function () {
    var A = anim(cr.viewClock()), st = cr.state();
    return {
      t: Math.round(S.n * STEP), clock: Math.round(cr.clock()), auto: S.auto, tempo: Math.round(120 * PR.tempo), gap: PR.gap, good: PR.good, hearts: S.hearts, counts: { perfect: S.perfect, good: S.good, miss: S.miss }, cues: S.cues,
      heroAnim: hero.info(), golemPose: A.pose, guard: Math.round(A.guard * 100) / 100, dodge: Math.round(A.dodge * 100) / 100, heroHurt: A.heroHurt,
      cue: st && st.active[0] ? st.active[0] : null, beat: st ? { bar: st.bar, beat: st.beat, phase: st.phase } : null,
      actors: [
        { id: 'hero', x: Math.round(HERO_X + A.heroDx), facing: 'right', target: 'golem', vx: 0, asset: 'sword' },
        { id: 'golem', x: Math.round(GOLEM_X + A.dx), facing: 'left', target: 'hero', vx: 0, asset: 'golem' }
      ],
      plates: cr.lastDrawn(), log: S.log.slice(-60)
    };
  };
  window.__cr = function () { return cr; };
  window.__hud = function () { return hudRects(); };
  // the cast drawn alone for tools/sprites/sheet.py: the golem poses (all painted facing left) and the sword hero's poses
  window.__crCast = {
    draw: function (g2, id, x, footY, h, want, pose) {
      var name = pose && pose.name || 'idle';
      if (id === 'golem') {
        var P = ART.golem[name] || ART.golem.idle; if (!P.img || want !== 'left') return false;
        var s = h / ART.golem.idle.bodyH, w = P.w * s, hh = P.h * s;
        g2.drawImage(P.img, Math.round(x - P.gem[0] * w), Math.round(footY - hh), Math.round(w), Math.round(hh));
        return true;
      }
      if (id === 'hero') {
        var a = KIT.actor('sword', { h: h });
        if (name === 'guard') a.pose('guard', 1); else if (name === 'brace') a.pose('guard', 0.45); else if (name === 'dodge') a.pose('jump', 0.6); else if (name === 'hurt') a.play('hurt', { dur: 380 });
        for (var i = 0; i < (name === 'hurt' ? 6 : 20); i++) a.update(STEP, { facing: want });
        a.draw(g2, x, footY, { h: h, facing: want, flash: 0, shadow: false });
        return true;
      }
      return false;
    }
  };

  // ---------------------------------------------------------------- input
  function setAuto(on) {
    S.auto = on; document.querySelectorAll('#mode button').forEach(function (b) { var m = b.dataset.m === (on ? 'demo' : 'you'); b.classList.toggle('on', m); b.setAttribute('aria-pressed', m); });
    document.getElementById('modeText').textContent = on ? 'Demo play' : 'You play';
  }
  function userPress(ev, act) { if (FREEZE) return; if (S.auto) setAuto(false); pending.push({ ev: ev, act: act }); }
  addEventListener('keydown', function (e) {
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    var k = e.key;
    if (k === 'z' || k === 'Z' || k === ' ' || k === 'Enter') { e.preventDefault(); if (!e.repeat) userPress(e, 'tap'); }
    else if (k === 'x' || k === 'X' || k === 'Shift') { e.preventDefault(); if (!e.repeat) userPress(e, 'alt'); }
    else if (k === 'r' || k === 'R') { reset(); }
  });
  cv.addEventListener('pointerdown', function (e) { e.preventDefault(); userPress(e, 'tap'); });
  document.getElementById('tapBtn').addEventListener('pointerdown', function (e) { e.preventDefault(); userPress(e, 'tap'); });
  document.getElementById('altBtn').addEventListener('pointerdown', function (e) { e.preventDefault(); userPress(e, 'alt'); });
  document.querySelectorAll('#mode button').forEach(function (b) { b.addEventListener('click', function () { setAuto(b.dataset.m === 'demo'); }); });

  // ---------------------------------------------------------------- page controls (apply between cues)
  function applyParams(p) {
    if (p.tempo != null) { PR.tempo = p.tempo; chip.setParams({ tempo: p.tempo }); }
    if (p.gap != null) { PR.gap = p.gap; cr.setParams({ gap: p.gap }); }
    if (p.good != null) { PR.good = p.good; cr.setParams({ good: p.good }); beat.setParams({ good: p.good }); }
  }
  function queueParam(p) { S.apply = Object.assign(S.apply || {}, p); }
  function bindRange(id, out, fmt, fn) {
    var el = document.getElementById(id), o = document.getElementById(out);
    el.addEventListener('input', function () { o.textContent = fmt(+el.value); fn(+el.value); });
    o.textContent = fmt(+el.value);
  }
  function initControls() {
    var tp = document.getElementById('c-tempo'); tp.value = PR.tempo;
    bindRange('c-tempo', 'o-tempo', function (v) { return Math.round(120 * v); }, function (v) { queueParam({ tempo: v }); });
    var gp = document.getElementById('c-gap'); gp.value = PR.gap === 'data' ? 0 : PR.gap;
    bindRange('c-gap', 'o-gap', function (v) { return v ? v + ' beats' : 'data'; }, function (v) { queueParam({ gap: v ? v : 'data' }); });
    document.getElementById('c-good').value = PR.good;
    bindRange('c-good', 'o-good', function (v) { return v + ' ms'; }, function (v) { queueParam({ good: v }); });
    document.getElementById('c-volume').value = PR.volume;
    bindRange('c-volume', 'o-volume', function (v) { return v.toFixed(2); }, function (v) { cr.volume(v); });
    var pats = document.getElementById('pats');
    ALL.forEach(function (id) {
      var b = document.createElement('button'), P = GameDNA_CallResponse.patterns[id];
      b.textContent = P.name; b.title = 'call ' + P.call.join(', ') + ' / gap ' + P.gap + ' / tell ' + P.tell;
      b.classList.toggle('on', PR.pats.indexOf(id) >= 0);
      b.addEventListener('click', function () {
        var i = PR.pats.indexOf(id);
        if (i >= 0 && PR.pats.length > 1) PR.pats.splice(i, 1); else if (i < 0) PR.pats.push(id);
        PR.pats.sort(function (a, c) { return ALL.indexOf(a) - ALL.indexOf(c); });
        pats.querySelectorAll('button').forEach(function (x, j) { x.classList.toggle('on', PR.pats.indexOf(ALL[j]) >= 0); });
      });
      pats.appendChild(b);
    });
    var mb = document.getElementById('muteBtn');
    mb.addEventListener('click', function () { var m = cr.mute(); chip.mute(m); beat.mute(m); mb.textContent = m ? 'Unmute' : 'Mute'; mb.setAttribute('aria-pressed', m); });
    var lb = document.getElementById('labelBtn');
    lb.addEventListener('click', function () { PR.labels = !PR.labels; cr.setParams({ labels: PR.labels ? 'on' : 'off' }); lb.textContent = 'Plate captions: ' + (PR.labels ? 'on' : 'off'); lb.setAttribute('aria-pressed', PR.labels); });
    var ss = document.getElementById('soundState');
    function sound() {
      var on = cr.isUnlocked() && chip.stats && !chip.state().locked, m = cr.params().mute;
      ss.classList.toggle('on', on && !m); ss.classList.toggle('muted', on && m);
      document.getElementById('soundText').textContent = !on ? 'Sound off: click anywhere to turn it on' : m ? 'Muted: click to unmute' : 'Sound on: click to mute';
    }
    ss.addEventListener('click', function () { if (cr.isUnlocked()) { mb.click(); } else { chip.unlock(); beat.unlock(); cr.unlock(); } setTimeout(sound, 60); });
    addEventListener('pointerdown', function () { setTimeout(sound, 80); }); addEventListener('keydown', function () { setTimeout(sound, 80); });
    sound();
  }

  function refusedNote() {
    var el = document.getElementById('patNote'); if (!el || FREEZE) return;
    var ids = Object.keys(S.refused || {}).filter(function (k) { return PR.pats.indexOf(k) >= 0; });
    el.textContent = ids.length ? 'Too fast at ' + Math.round(120 * PR.tempo) + ' bpm (presses closer than 150 ms), skipped: ' + ids.map(function (k) { return GameDNA_CallResponse.patterns[k].name; }).join(', ') + '. Lower the tempo to hear them.'
      : 'The golem cycles through the lit patterns. Each one is data: call offsets in beats, the gap to the answer, the tell, the action per note.';
  }
  // ---------------------------------------------------------------- side panels
  var logEl = document.getElementById('log'), LIVE = document.getElementById('live');
  function pushLog(e) {
    if (!logEl) return;
    if (e.k !== 'block' && e.k !== 'dodge' && e.k !== 'hit' && e.k !== 'tell') return;
    var li = document.createElement('li'), txt2, pill;
    if (e.k === 'tell') { txt2 = 'Cue: ' + e.cue + ' (tell ' + e.tell + ')'; pill = '<span class="pill call">call</span>'; }
    else { txt2 = (e.k === 'hit' ? 'Hit taken' : e.k === 'dodge' ? 'Dodged' : 'Blocked') + (e.delta != null ? ' (' + (e.delta > 0 ? '+' : '') + Math.round(e.delta) + ' ms)' : e.why === 'none' ? ' (no press)' : ''); pill = '<span class="pill ' + e.rating + '">' + e.rating + '</span>'; }
    li.innerHTML = '<span class="t">' + (e.t / 1000).toFixed(1) + 's</span><span class="p"></span>' + pill;
    li.querySelector('.p').textContent = txt2;
    logEl.insertBefore(li, logEl.firstChild); while (logEl.children.length > 7) logEl.removeChild(logEl.lastChild);
    if (e.k !== 'tell' && LIVE) LIVE.textContent = txt2;
  }
  var chartCv = document.getElementById('chart'), cg = chartCv.getContext('2d');
  function chart() {
    var r = chartCv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (!w || !h) return;
    if (chartCv.width !== w || chartCv.height !== h) { chartCv.width = w; chartCv.height = h; }
    cg.setTransform(d, 0, 0, d, 0, 0); var CW = r.width, CH = r.height;
    cg.clearRect(0, 0, CW, CH);
    var c = cr.active()[0] || (cr.recent().length ? cr.recent()[cr.recent().length - 1].cue : null);
    ['sPerfect', 'sGood', 'sMiss', 'sCues'].forEach(function (id, i) { document.getElementById(id).textContent = [S.perfect, S.good, S.miss, S.cues][i]; });
    if (!c) return;
    var bm = c.beatMs, t0 = c.tellT, span = (c.due[c.due.length - 1] - t0) / bm + 1, L = 34, R = CW - 16, x = function (tt) { return L + (tt - t0) / bm / span * (R - L); };
    var yC = CH * 0.3, yA = CH * 0.72;
    cg.font = '600 11px system-ui, sans-serif'; cg.fillStyle = '#ab9fb2'; cg.textBaseline = 'middle';
    cg.fillText('call', 4, yC); cg.fillText('answer', 4, yA - 0);
    for (var b = 0; b <= Math.ceil(span); b++) { var bx = x(t0 + b * bm); cg.fillStyle = b % 4 === 0 ? '#ffffff30' : '#ffffff14'; cg.fillRect(bx, 10, 1, CH - 20); cg.fillStyle = '#ab9fb2'; cg.fillText(String(b), bx - 3, CH - 8); }
    var now = cr.clock(); cg.fillStyle = '#ffffffa0'; if (now >= t0 && now <= t0 + span * bm) cg.fillRect(x(now), 8, 2, CH - 16);
    cg.fillStyle = '#ffe27a'; cg.beginPath(); cg.arc(x(t0), yC, 6, 0, 7); cg.fill();
    for (var i = 0; i < c.calls.length; i++) {
      var cx = x(c.calls[i]), ax = x(c.due[i]), rt = c.ratings[i];
      cg.strokeStyle = '#ffffff26'; cg.lineWidth = 1.5; cg.beginPath(); cg.moveTo(cx, yC); cg.lineTo(ax, yA); cg.stroke();
      cg.fillStyle = now >= c.calls[i] ? '#ffb347' : '#5a4232'; cg.beginPath(); cg.arc(cx, yC, 7, 0, 7); cg.fill();
      cg.fillStyle = rt === 'perfect' ? '#ffd84a' : rt === 'good' ? '#5ee6ff' : rt === 'miss' ? '#ff5a6a' : '#2a2e4a';
      cg.beginPath(); if (c.act[i] === 'alt') { cg.moveTo(ax, yA - 9); cg.lineTo(ax + 9, yA); cg.lineTo(ax, yA + 9); cg.lineTo(ax - 9, yA); cg.closePath(); } else cg.arc(ax, yA, 7.5, 0, 7); cg.fill();
      cg.strokeStyle = '#d8d4f0'; cg.lineWidth = 1.2; cg.stroke();
      if (c.at && c.at[i] != null && c.ratings[i] && c.ratings[i] !== 'miss' || (c.at && c.at[i] != null && c.ratings[i] === 'miss' && c.at[i] < c.due[i] + 99)) { var px2 = x(c.at[i]); cg.fillStyle = '#ffffff'; cg.fillRect(px2 - 1, yA + 13, 2, 9); }
    }
  }

  // ---------------------------------------------------------------- boot
  function boot() {
    reset(); makeModules(); initControls(); setAuto(S.auto);
    if (HAS_T) {
      var n = Math.floor(T0 / STEP);
      for (var i = 0; i < n; i++) step();
    }
    if (FREEZE) { FROZEN_DONE = true; window.__frozenReady = true; fit(); render(); chart(); return; }
    var acc = 0, prev = null;
    function frame(now) {
      if (prev === null) prev = now;
      acc += Math.min(250, now - prev); prev = now;
      while (acc >= STEP) { step(); acc -= STEP; }
      render(); chart();
      requestAnimationFrame(frame);
    }
    fit();
    requestAnimationFrame(frame);
  }
  addEventListener('resize', fit);
  function waitArt(fn) {
    var L = []; for (var k in ART.golem) { var P = ART.golem[k]; if (P && P.src && !P.img) { P.img = new Image(); P.img.src = P.src; L.push(P.img.decode ? P.img.decode().catch(function () { }) : Promise.resolve()); } }
    Promise.all(L).then(fn, fn);
  }
  KIT.ready(function () { waitArt(boot); });
})();
