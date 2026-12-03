/* C-18 demo: "Drill at the fence". A drill master calls strikes, the swordswoman answers on the beat and hits a straw
   dummy. GameDNA_BeatJudge (F-04, loaded unchanged) is the judge and the click track; GameDNA_RhythmGrade (this element)
   turns each rating into Perfect / Good / Barely / Miss with its sound and pop, and grades the song. This page owns the
   chart (song.js), the cast, the cue strip and the HUD. One clock: the fixed-step frame counter feeds both modules;
   ?t=<ms>&freeze=1 runs the same steps and draws once. ASCII only. */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search);
  var HAS_T = Q.has('t'), FREEZE = Q.get('freeze') === '1', T0 = HAS_T ? Math.max(0, Number(Q.get('t')) || 0) : 0;
  var STEP = 1000 / 60, TAU = Math.PI * 2, MUT = Q.get('mutant') || '';
  var KIT = window.GameDNA_DemoKit, ART = window.GRADE_ART, SONGM = window.GRADE_SONG, SONG = SONGM.song;
  var cv = document.getElementById('game'), g = cv.getContext('2d');
  var PHONE = Q.get('view') === 'phone' || (Q.get('view') !== 'wide' && Math.min(window.innerWidth, document.documentElement.clientWidth || 9999) < 560);
  var W = PHONE ? 400 : 640, H = PHONE ? 440 : 360;
  var FOOT = Math.round(H * (PHONE ? 0.74 : 0.8)), HERO_H = PHONE ? 128 : 112, MASTER_H = HERO_H * 1.06, DUMMY_H = HERO_H * 1.0;
  var KX = Math.round(W * (PHONE ? 0.19 : 0.2)), HX = Math.round(W * (PHONE ? 0.49 : 0.47)), DX = HX + Math.round(HERO_H * 0.66);
  var FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';
  var UI = PHONE ? 1.55 : 1;      // HUD scale: readable at 390 px

  var PR = { barely: num(Q.get('barely'), 0.7), good: num(Q.get('good'), 100), superb: num(Q.get('superb'), 0.85), ok: num(Q.get('ok'), 0.6),
    challenge: Q.get('challenge') === '1', lat: Q.has('lat') ? num(Q.get('lat'), 0) : 'auto', profile: Q.get('auto') === 'perfect' ? 'perfect' : Q.get('auto') === 'struggle' ? 'struggle' : 'human', auto: Q.get('auto') !== '0' };
  function num(v, d) { return v == null || v === '' || isNaN(+v) ? d : +v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }
  function hash(n) { var x = (n * 374761393 + 668265263) | 0; x = (x ^ (x >>> 13)) * 1274126177 | 0; x ^= x >>> 16; return (x >>> 0) / 4294967296; }
  function rules() {
    return { barely: PR.barely, grades: [{ id: 'superb', label: 'SUPERB', min: PR.superb }, { id: 'ok', label: 'OK', min: Math.min(PR.ok, PR.superb - 0.01) }, { id: 'retry', label: 'TRY AGAIN', min: 0 }] };
  }
  // the human autopilot: per cue an offset in ms (null = forgets the cue); one stray swing between two cues
  var HUMAN = { 3: 62, 6: -84, 9: 30, 12: 81, 15: -58, 19: null, 22: 76, 26: -40, 30: -88, 34: 66 };
  var STRAY = 24;                 // a swing half a beat after cue 24
  function autoDelta(i) {
    if (PR.profile === 'perfect') return 0;
    if (PR.profile === 'struggle') return i % 5 === 3 ? null : Math.round((hash(i + 11) - 0.5) * 250); if (i in HUMAN) return HUMAN[i]; return Math.round((hash(i + 3) - 0.5) * 36); }

  /* ---------------------------------------------------------------- modules */
  var judge = null, grade = null, C = SONGM.cues(SONG), MS = SONGM.beatMs(SONG), END = SONGM.endT(SONG);
  var S, cast, hist = [];
  function makeModules() {
    if (judge) judge.destroy(); if (grade) grade.destroy();
    judge = GameDNA_BeatJudge.create({ params: { bpm: SONG.bpm, good: PR.good, perfect: Math.min(45, PR.good - 10), labels: false, click: 'on', volume: 0.45, latency: PR.lat },
      hints: { tap: 'Z OR TAP', cancel: 'X: CANCEL' } });
    grade = GameDNA_RhythmGrade.create({
      judge: judge, rules: rules(), star: SONG.star, params: { render: 'smooth', cardAlign: PHONE ? 'center' : 'right', hint: 'Z / TAP: PLAY AGAIN', challenge: PR.challenge, popScale: PHONE ? 1.9 : 0, title: SONG.title, volume: 0.7 },
      view: function () { return { x: 0, y: 0, w: W, h: H }; },
      anchor: function () { return MUT === 'cover' ? { x: HX, y: FOOT - HERO_H * 0.55 } : { x: (HX + DX) / 2 + 4, y: FOOT - HERO_H - 16 * UI }; },
      uiRects: function () { return hudRects(); },
      onTier: function (ev) { react(ev); log('tier', { tier: ev.tier, section: ev.section, unpressed: ev.unpressed }); },
      onStar: function () { S.starT = S.n; log('star'); },
      onChallengeFail: function (ev) { S.failed = true; log('challengeFail', { id: ev.id }); },
      onFinish: function (res) { S.cardN = S.n; log('finish', { grade: res.grade, comment: res.comment }); addHist(res); }
    });
  }
  function reset() {
    S = { n: 0, lag: 0, t0: null, sec: -1, taken: {}, autoDone: {}, stray: false, swing: null, wob: null, sparks: [], knight: { pose: 'idle', prev: 'idle', at: -99, react: null, reactN: -99 },
      cardN: -1, starT: -99, failed: false, combo: 0, logs: [], pending: [], auto: PR.auto, endedN: -1, notes: {} };
    makeModules();
    cast = { hero: KIT.actor('sword', { h: HERO_H }) };
  }
  function log(k, o) { var e = { t: Math.round(S.n * STEP), k: k }; if (o) for (var q in o) e[q] = o[q]; S.logs.push(e); if (S.logs.length > 300) S.logs.shift(); }
  // the song clock the PLAYER sees and hears: F-04 judges a press at (press - output latency - calibration offset), so
  // the strip, the tell and the autopilot all run on that same shifted clock (r1 major: they used the unshifted one)
  function lagMs() { if (MUT === 'nolag') return 0; var js = judge.state(); return js ? (js.latency || 0) + (js.offset || 0) : 0; }
  function songT() { return S.t0 == null ? -1 : judge.clock() - S.t0 - S.lag; }
  function startSong() {
    judge.restart(); judge.reset();
    var cl = judge.clock(), L = judge.beats(cl - 50, cl + 2000), b = null;
    for (var i = 0; i < L.length; i++) if (L[i].bar === 1 && L[i].beat === 1) { b = L[i]; break; }
    S.t0 = b ? b.t : cl; log('songStart', { t0: Math.round(S.t0) });
  }

  /* ---------------------------------------------------------------- the strike */
  function strike(ev, auto) {
    if (grade.cardOpen()) return;
    var r = judge.press(ev); if (!r || r.calibrating) return;
    S.swing = { n: S.n, tier: 'miss', cue: null };
    var st = songT(); if (S.t0 == null || st < C[0].tellAt) return;          // before the drill starts a swing is free
    var ci = SONGM.cueFor(r, C, S.taken, S.t0);
    if (MUT === 'extra-free' && ci == null) return;
    var e;
    if (ci != null) { S.taken[ci] = 1; e = grade.rate(r); } else e = grade.rate({ rating: 'miss', delta: r.delta, beat: r.beat });
    if (e) { S.swing.tier = e.tier; S.swing.cue = ci; }
  }
  // what a rating does on screen (the module draws the word; the scene reacts)
  function react(ev) {
    var tier = ev.tier;
    if (tier === 'miss') { S.wob = { n: S.n, amp: 0.55, tier: 'miss' }; S.missN = S.n; }
    if (ev.unpressed) { S.knight.react = 'dismay'; S.knight.reactN = S.n; S.combo = 0; S.notes[ev.beat ? Math.round(ev.beat.t) : -1] = 'missed'; return; }
    S.combo = tier === 'miss' ? 0 : S.combo + 1;
    if (tier === 'miss') { S.knight.react = 'dismay'; S.knight.reactN = S.n; return; }
    var amp = tier === 'perfect' ? 1 : tier === 'good' ? 0.62 : 0.3;
    S.wob = { n: S.n, amp: amp, tier: tier };
    var cx = DX - DUMMY_H * 0.2, cy = FOOT - DUMMY_H * 0.46, cnt = tier === 'perfect' ? 16 : tier === 'good' ? 9 : 4;
    for (var i = 0; i < cnt; i++) {
      var h1 = hash(ev.id * 31 + i), h2 = hash(ev.id * 17 + i * 7), a = -Math.PI * 0.55 + h1 * Math.PI * 0.75, sp = (tier === 'barely' ? 1.2 : 2.2) + h2 * (tier === 'perfect' ? 3.2 : 2);
      S.sparks.push({ n: S.n, x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 12 + Math.round(h2 * 10), col: tier === 'perfect' ? (i % 3 ? '#ffe27a' : '#ffffff') : tier === 'good' ? (i % 2 ? '#bff4ff' : '#ffffff') : '#d89a5a', chip: tier === 'barely' && i === 0 });
    }
  }

  /* ---------------------------------------------------------------- one fixed step */
  var keyQ = [];
  function step() {
    S.n++;
    judge.update(STEP); grade.update(STEP); S.lag = lagMs();
    if (S.t0 == null && S.n >= 36) startSong();
    var st = songT();
    // sections
    var bar = SONG.countIn + 1;
    for (var si = 0; si < SONG.sections.length; si++) { var t0 = (bar - 1) * 4 * MS; if (si === 0) t0 = Math.min(t0, C[0].tellAt + MS / 2); if (st >= t0 - MS / 2 && S.sec < si && !grade.cardOpen()) { S.sec = si; grade.section(SONG.sections[si].name); log('section', { name: SONG.sections[si].name }); } bar += SONG.sections[si].bars.length; }
    // the player's presses (kept events: judged at their own time)
    while (keyQ.length) { var e = keyQ.shift(); if (S.auto) setAuto(false); strike(e, false); }
    // the autopilot
    if (S.auto && S.t0 != null && !grade.cardOpen()) {
      for (var i = 0; i < C.length; i++) {
        if (S.autoDone[i]) continue;
        var d = autoDelta(i); if (d == null) { S.autoDone[i] = 1; continue; }
        if (st >= C[i].t + d) { S.autoDone[i] = 1; strike({ clock: S.t0 + C[i].t + d + S.lag }, true); }
        break;
      }
      if (PR.profile === 'human' && !S.stray && C[STRAY] && st >= C[STRAY].t + MS / 2) { S.stray = true; strike({ clock: S.t0 + C[STRAY].t + MS / 2 + S.lag }, true); }
    }
    // cues nobody answered
    if (S.t0 != null && !grade.cardOpen()) for (var j = 0; j < C.length; j++) if (!S.taken[j] && st > C[j].t + PR.good + 4) { S.taken[j] = 1; grade.miss({ beat: { t: S.t0 + C[j].t, bar: C[j].bar, beat: C[j].beat } }); }
    // the end of the song
    if (S.t0 != null && st >= END && !grade.cardOpen()) grade.finish();
    if (grade.cardOpen() && S.endedN < 0) S.endedN = S.n;
    if (S.auto && S.endedN > 0 && S.n - S.endedN > 60 * 9 && !HAS_T) { var keepAuto = S.auto; reset(); S.auto = keepAuto; }
    // cast
    var hero = cast.hero, sw = S.swing ? S.n - S.swing.n : 99;
    if (sw <= 22) hero.pose('attack', 0.34 + 0.66 * sw / 22);
    else {
      var next = null; for (var k = 0; k < C.length; k++) if (!S.taken[k] && C[k].t > st - 60) { next = C[k]; break; }
      var lead = next ? (next.t - st) / MS : 9;
      if (S.t0 != null && !grade.cardOpen() && lead < 0.8 && lead > -0.2) hero.pose('guard', ease((0.8 - lead) / 0.6));
      else hero.pose(null);
    }
    hero.update(STEP, { facing: 1 });
    // the drill master: SIGNAL from one beat before a cue until just after it, else a reaction, else idle
    var want = 'idle';
    var RA = MUT === 'halfraise' ? MS / 2 : 0;
    if (S.t0 != null && !grade.cardOpen() && !S.failed && MUT !== 'nosignal') for (var c = 0; c < C.length; c++) { if (st >= C[c].raiseAt + RA - STEP && st < C[c].t + 140) { want = 'signal'; break; } if (C[c].raiseAt + RA - STEP > st) break; }
    if (want === 'idle' && S.knight.react && S.n - S.knight.reactN < 40) want = S.knight.react;
    if (grade.cardOpen()) { var res = grade.results(); want = res && res.grade === 'superb' ? 'cheer' : res && res.grade === 'retry' ? 'dismay' : 'idle'; }
    if (want !== S.knight.pose) { S.knight.prev = S.knight.pose; S.knight.pose = want; S.knight.at = S.n; }
    // sparks
    S.sparks = S.sparks.filter(function (p) { return S.n - p.n <= p.life; });
  }
  function setAuto(on) { S.auto = on; PR.auto = on; var b = document.getElementById('autoBtn'); b.textContent = 'Autopilot: ' + (on ? 'on' : 'off') + ' (P)'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); }

  /* ---------------------------------------------------------------- drawing */
  var IMG = {};
  function loadArt(done) {
    var names = Object.keys(ART.src), left = names.length;
    names.forEach(function (n) { var im = new Image(); im.onload = im.onerror = function () { if (--left === 0) done(); }; im.src = ART.src[n]; IMG[n] = im; });
  }
  function drawMaster(pose, alpha) {
    var im = IMG[pose], M = ART.meta.poses[pose]; if (!im || !M) return;
    var s = MASTER_H / ART.meta.poses.idle.h, w = M.w * s, h = M.h * s;
    g.save(); g.globalAlpha *= alpha; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(im, Math.round(KX - masterX(M) * s), Math.round(FOOT - h + 2), Math.round(w), Math.round(h)); g.restore();
  }
  // every pose is placed by its back heel (the planted foot), so swapping poses never moves his feet
  function masterX(M) { var I = ART.meta.poses.idle; return M.backX + (I.footX - I.backX); }
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function plate(x, y, w, h) {
    g.save(); rr(x, y, w, h, 7 * UI); var gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(38,24,34,0.92)'); gr.addColorStop(1, 'rgba(20,12,20,0.92)'); g.fillStyle = gr; g.fill();
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,196,130,0.55)'; g.stroke(); g.restore();
  }
  function txt(s, x, y, px, col, align, weight) {
    g.save(); g.font = (weight || 'bold') + ' ' + Math.round(px) + 'px ' + FONT; g.textAlign = align || 'left'; g.textBaseline = 'alphabetic';
    g.lineJoin = 'round'; g.lineWidth = Math.max(2, px * 0.16); g.strokeStyle = 'rgba(12,6,12,0.9)'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); g.restore();
  }
  var HUD = {};
  function hudRects() { var o = []; for (var k in HUD) if (HUD[k]) o.push(HUD[k]); return o; }
  function layoutHud() {
    var m = 10 * UI;
    var sw = PHONE ? W * 0.55 - m * 1.5 : 168, cw = PHONE ? W - 3 * m - sw : 112;
    HUD.sec = { x: m, y: m, w: sw, h: 44 * UI };
    HUD.score = { x: W - m - cw, y: m, w: cw, h: 44 * UI };
    var sh = 38 * UI; HUD.strip = { x: m, y: H - m - sh, w: W - 2 * m, h: sh };
  }
  var SEC_COL = ['#ffd27a', '#7ae0ff', '#c89aff', '#ff9a7a'];
  function drawHud(st) {
    var A = HUD.sec; plate(A.x, A.y, A.w, A.h);
    var si = Math.max(0, S.sec), name = S.sec < 0 ? 'Count-in' : SONG.sections[si].name;
    txt(name.toUpperCase(), A.x + 10 * UI, A.y + 19 * UI, 14 * UI, '#fff2dc');
    txt('SECTION ' + (S.sec < 0 ? '-' : (si + 1)) + ' / ' + SONG.sections.length, A.x + 10 * UI, A.y + 35 * UI, 10 * UI, '#c8b4a4', 'left', '600');
    if (!PHONE) for (var p = 0; p < SONG.sections.length; p++) { g.fillStyle = p < si || (p === si && S.sec >= 0) ? SEC_COL[p] : 'rgba(255,255,255,0.16)'; rr(A.x + A.w - 12 * UI - (SONG.sections.length - p) * 12 * UI, A.y + 29 * UI, 9 * UI, 5 * UI, 2 * UI); g.fill(); }
    var B = HUD.score; plate(B.x, B.y, B.w, B.h);
    var sta = grade.state(), sc = sta && sta.events ? Math.round(sta.score * 100) + '%' : '--';
    txt(sc, B.x + B.w - 10 * UI, B.y + 21 * UI, 16 * UI, '#ffe7b0', 'right');
    txt('SCORE', B.x + 10 * UI, B.y + 19 * UI, 10 * UI, '#c8b4a4', 'left', '600');
    txt(S.combo >= 2 ? S.combo + ' IN A ROW' : 'IN TIME', B.x + 10 * UI, B.y + 35 * UI, 10 * UI, S.combo >= 2 ? '#ffd27a' : '#8a7a70', 'left', '600');
  }
  // the cue strip: every cue's note enters SONG.leadBeats beats before its beat and slides to the ring
  function drawStrip(st) {
    var R = HUD.strip; plate(R.x, R.y, R.w, R.h);
    var my = R.y + R.h / 2, jx = R.x + 34 * UI, x1 = R.x + R.w - 14 * UI, lead = SONG.leadBeats * MS, ppm = (x1 - jx) / lead;
    g.save(); rr(R.x + 2, R.y + 2, R.w - 4, R.h - 4, 6 * UI); g.clip();
    g.fillStyle = 'rgba(255,220,180,0.18)'; g.fillRect(jx, my - 1, x1 - jx, 2);
    if (S.t0 != null) {
      // beat ticks (taller on the bar line): the tempo is visible with the sound off
      var b0 = Math.floor(st / MS) - 1;
      for (var b = b0; b <= b0 + SONG.leadBeats + 3; b++) { var bx = jx + (b * MS - st) * ppm; if (bx < R.x + 8 || bx > x1) continue; var down = b % 4 === 0; g.fillStyle = down ? 'rgba(255,230,190,0.55)' : 'rgba(255,230,190,0.25)'; g.fillRect(Math.round(bx), my - (down ? 9 : 5) * UI, Math.max(1, UI), (down ? 18 : 10) * UI); }
    }
    // the judge ring pulses on every beat
    var ph = S.t0 == null ? 1 : ((st % MS) + MS) % MS / MS, pulse = Math.max(0, 1 - ph * 4);
    g.beginPath(); g.arc(jx, my, 11 * UI, 0, TAU); g.fillStyle = 'rgba(20,10,16,0.9)'; g.fill();
    var mk = S.missN != null ? S.n - S.missN : 99;
    if (mk < 20) { var ma = 1 - mk / 20; g.beginPath(); g.arc(jx, my, 11 * UI, 0, TAU); g.fillStyle = 'rgba(255,70,80,' + (0.55 * ma).toFixed(3) + ')'; g.fill(); g.save(); g.globalAlpha = ma; g.strokeStyle = '#ffd0d4'; g.lineWidth = 2.5 * UI; g.lineCap = 'round'; g.beginPath(); g.moveTo(jx - 5 * UI, my - 5 * UI); g.lineTo(jx + 5 * UI, my + 5 * UI); g.moveTo(jx + 5 * UI, my - 5 * UI); g.lineTo(jx - 5 * UI, my + 5 * UI); g.stroke(); g.restore(); }
    g.lineWidth = 2.5 * UI; g.strokeStyle = 'rgba(255,' + Math.round(210 + 45 * pulse) + ',' + Math.round(150 + 105 * pulse) + ',' + (0.55 + 0.45 * pulse).toFixed(2) + ')'; g.stroke();
    if (pulse > 0) { g.beginPath(); g.arc(jx, my, (11 + 6 * (1 - pulse)) * UI, 0, TAU); g.lineWidth = 1.5 * UI; g.strokeStyle = 'rgba(255,230,180,' + (0.6 * pulse).toFixed(2) + ')'; g.stroke(); }
    if (S.t0 != null && !S.failed) for (var i = 0; i < C.length; i++) {
      var c = C[i], dt = c.t - st; if (dt > lead || dt < -300) continue;
      var nx = jx + dt * ppm, a = clamp((lead - dt) / 140, 0, 1), done = S.taken[i], sec = SONG.sections.map(function (s) { return s.name; }).indexOf(c.section);
      if (done && dt < 60 && S.notes[Math.round(S.t0 + c.t)] !== 'missed') { var age = -dt + 60; if (age < 200) { g.beginPath(); g.arc(jx, my, (11 + age / 12) * UI, 0, TAU); g.lineWidth = 2 * UI; g.strokeStyle = 'rgba(255,240,200,' + (1 - age / 200).toFixed(2) + ')'; g.stroke(); } continue; }
      if (dt < 0) a *= clamp(1 + dt / 300, 0, 1);
      var col = done ? '#7a6a70' : SEC_COL[sec];
      g.save(); g.globalAlpha = a; g.translate(nx, my); g.rotate(Math.PI / 4);
      var s = 7 * UI; g.fillStyle = 'rgba(10,6,10,0.9)'; g.fillRect(-s - 2, -s - 2, 2 * s + 4, 2 * s + 4); g.fillStyle = col; g.fillRect(-s, -s, 2 * s, 2 * s);
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(-s, -s, 2 * s, s * 0.5); g.restore();
    }
    if (S.t0 != null && st < C[0].tellAt + MS * 0.5) {
      var cnt = Math.floor(st / MS) - 3, lab = st < 0 ? 'READY' : cnt >= 1 && cnt <= 4 ? String(cnt) : 'WATCH THE STRIP';
      txt(lab, (jx + x1) / 2, my + 5 * UI, 13 * UI, '#ffe7c0', 'center');
    }
    if (S.failed) txt('CHALLENGE OVER', (jx + x1) / 2, my + 5 * UI, 13 * UI, '#ff8a7a', 'center');
    g.restore();
  }
  function drawSparks() {
    for (var i = 0; i < S.sparks.length; i++) {
      var p = S.sparks[i], k = S.n - p.n, x = p.x + p.vx * k * 2.2, y = p.y + p.vy * k * 2.2 + 0.2 * k * k, a = 1 - k / p.life;
      g.save(); g.globalAlpha = clamp(a, 0, 1);
      if (p.chip) { g.fillStyle = '#c89a5a'; g.fillRect(x - 3, y - 1.5, 6, 3); g.fillStyle = '#6a4a2a'; g.fillRect(x - 3, y + 1, 6, 1); }
      else { g.strokeStyle = p.col; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x - p.vx * 3, y - p.vy * 3); g.stroke(); }
      g.restore();
    }
  }
  function draw() {
    var st = songT();
    g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    KIT.backdrop(g, 'meadow-dusk', { x: 0, y: 0, w: W, h: H, groundY: FOOT, scroll: PHONE ? -40 : 0 });
    // the drill master (crossfade 5 steps between poses)
    KIT.shadow(g, KX, FOOT, 36, 7, 0.38);
    drawMaster(MUT === 'ghost' ? S.knight.prev : S.knight.pose, MUT === 'ghost' ? 0.5 : 1);
    // a miss while he must keep the sword up for the next cue: a sigh puff over his helmet instead of the dismay pose
    var sg = S.missN != null ? S.n - S.missN : 99;
    if (sg < 44 && S.knight.pose !== 'dismay') { var sx2 = KX + MASTER_H * 0.2, sy2 = FOOT - MASTER_H * 1.02 - sg * 0.35, sa = sg < 6 ? sg / 6 : 1 - (sg - 6) / 38;
      g.save(); g.globalAlpha = clamp(sa, 0, 1) * 0.92; [[0, 0, 7], [8, -3, 6], [15, 1, 5], [5, 5, 5.5]].forEach(function (c) { g.beginPath(); g.arc(sx2 + c[0] * UI, sy2 + c[1] * UI, c[2] * UI, 0, TAU); g.fillStyle = '#e8e2ee'; g.fill(); });
      g.fillStyle = '#5a4e6a'; for (var dd = 0; dd < 3; dd++) { g.beginPath(); g.arc(sx2 + (2 + dd * 5) * UI, sy2 + 0.5 * UI, 1.3 * UI, 0, TAU); g.fill(); } g.restore(); }
    if (MUT === 'ghost') drawMaster(S.knight.pose, 0.5);
    // the dummy wobbles on its post
    var wb = S.wob ? S.n - S.wob.n : 99, rot = 0, sq = 0;
    if (wb < 50 && S.wob.tier !== 'miss') { var A = S.wob.amp; rot = A * 0.11 * Math.sin(wb / 3.2) * Math.exp(-wb / 16); sq = -A * 0.05 * Math.exp(-wb / 5); }
    else if (wb < 48) { rot = 0.05 * Math.sin(wb / 4.5) * (1 - wb / 48); sq = 0.02 * Math.abs(Math.sin(wb / 2.2)) * (1 - wb / 48); }   // a miss: the dummy rocks, as if laughing
    KIT.shadow(g, DX, FOOT, 26, 6, 0.36);
    KIT.sprite(g, 'dummy', DX, FOOT, { h: DUMMY_H, rot: rot, squash: sq });
    // the swordswoman (a stray or late swing wobbles her for a moment)
    var sw = S.swing ? S.n - S.swing.n : 99, hx = HX;
    if (S.swing && (S.swing.tier === 'barely' || S.swing.tier === 'miss') && sw < 26) hx += Math.sin(sw / 2.3) * (S.swing.tier === 'miss' ? 4 : 3) * Math.exp(-sw / 10);
    KIT.shadow(g, hx, FOOT, 26, 6, 0.36);
    cast.hero.draw(g, hx, FOOT, { h: HERO_H, facing: 1 });
    drawSparks();
    // the star: a glint where it was earned
    var sk = S.n - S.starT;
    if (sk >= 0 && sk < 50) { var sx = DX + HERO_H * 0.62, sy = FOOT - DUMMY_H - 4 - sk * 0.5, r = 9 + Math.min(sk, 12) * 0.5; g.save(); g.globalAlpha = 1 - sk / 50; g.translate(sx, sy); g.rotate(sk * 0.06); starPath(r); g.fillStyle = '#ffd84a'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#3a2410'; g.stroke(); starPath(r * 0.45); g.fillStyle = '#fff8d0'; g.fill(); g.restore(); g.save(); g.globalAlpha = clamp(1.4 - sk / 36, 0, 1); txt('SKILL STAR', sx + 16, sy + 5 * UI, 12 * UI, '#fff2a0', 'left'); g.restore(); }
    if (grade.cardOpen()) { var ca = clamp((S.n - S.cardN) / 16, 0, 1); g.fillStyle = 'rgba(10,4,12,' + (0.5 * ca).toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
    else { drawHud(st); drawStrip(st); }
    grade.draw(g, { bounds: { x: 0, y: 0, w: W, h: H } });
    if (judge.busy()) judge.draw(g, null, { bounds: { x: 0, y: 0, w: W, h: H }, calScale: PHONE ? 2 : 2 });
  }
  function starPath(r) { g.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; if (i) g.lineTo(Math.cos(a) * q, Math.sin(a) * q); else g.moveTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); }

  /* ---------------------------------------------------------------- state for checks */
  window.__state = function () {
    var st = songT(), gs = grade.state();
    return { t: Math.round(S.n * STEP), song: Math.round(st), section: S.sec >= 0 ? SONG.sections[S.sec].name : null, auto: S.auto, profile: PR.profile,
      master: S.knight.pose, swing: S.swing ? { age: S.n - S.swing.n, tier: S.swing.tier } : null, grade: gs, failed: S.failed,
      actors: [
        { id: 'master', x: KX, y: FOOT, facing: 'right', target: 'hero', asset: 'drill-master', pose: S.knight.pose },
        { id: 'hero', x: HX, y: FOOT, facing: 'right', target: 'dummy', asset: 'sword' },
        { id: 'dummy', x: DX, y: FOOT, facing: 'right', target: null, noFace: 'training dummy (prop)' }
      ], cues: C.length, log: S.logs.slice(-40) };
  };
  // drawn boxes (canvas logical px) of everyone on screen, for the layout checks
  window.__boxes = function () {
    var M = ART.meta.poses[S.knight.pose], sc = MASTER_H / ART.meta.poses.idle.h;
    return { view: { w: W, h: H }, hud: hudRects(), drawn: grade.lastDrawn(),
      units: [{ id: 'master', x: KX - masterX(M) * sc, y: FOOT - M.h * sc, w: M.w * sc, h: M.h * sc }, { id: 'hero', x: HX - HERO_H * 0.3, y: FOOT - HERO_H, w: HERO_H * 0.62, h: HERO_H },
        { id: 'dummy', x: DX - DUMMY_H * 0.34, y: FOOT - DUMMY_H, w: DUMMY_H * 0.68, h: DUMMY_H }] };
  };
  // one character alone (tools/sprites/sheet.py)
  window.__cast = { draw: function (gg, id, x, footY, h, want, pose) {
    if (id === 'master') { var im = IMG[pose || 'idle'], M = ART.meta.poses[pose || 'idle'], sc = h / ART.meta.poses.idle.h; gg.imageSmoothingEnabled = true; gg.drawImage(im, x - masterX(M) * sc, footY - M.h * sc, M.w * sc, M.h * sc); return true; }
    if (id === 'hero') { var a = KIT.actor('sword', { h: h }); if (pose && pose !== 'idle') { var pk = pose.split(':'); a.pose(pk[0], +pk[1]); } for (var u = 0; u < 30; u++) a.update(STEP, { facing: want }); return a.draw(gg, x, footY, { h: h, facing: want, shadow: false }); }
    return false;
  } };
  // checks: run n more fixed steps and draw once (the same step() the live loop runs)
  // checks: a strike at song time ms (on the judged clock), as a player's key would give
  window.__strikeAt = function (ms) { strike({ clock: S.t0 + ms + S.lag }, false); };
  window.__advance = function (n, noDraw) { for (var i = 0; i < n; i++) step(); if (!noDraw) draw(); return S.n; };
  window.__song = { cues: C, ms: MS, end: END, t0: function () { return S.t0; }, logs: function () { return S.logs.slice(); } };

  /* ---------------------------------------------------------------- page */
  function fit() { var dpr = Math.min(3, window.devicePixelRatio || 1), cw = Math.max(200, cv.parentNode.clientWidth || W); cv.width = Math.round(cw * dpr); cv.height = Math.round(cw * dpr * H / W); if (FROZEN) draw(); }
  var FROZEN = false;
  function keyName(e) { return e.key === ' ' ? 'space' : (e.key || '').toLowerCase(); }
  window.addEventListener('keydown', function (e) {
    var k = keyName(e);
    if (judge && judge.busy()) { if (k === 'z' || k === 'space' || k === 'enter') judge.key('confirm', e); else if (k === 'x' || k === 'escape') judge.key('back', e); else if (k === 'arrowleft') judge.key('left', e); else if (k === 'arrowright') judge.key('right', e); e.preventDefault(); return; }
    if (e.repeat) return;
    if (k === 'z' || k === 'space' || k === 'j' || k === 'k' || k === 'enter') { e.preventDefault(); if (grade.cardOpen() && S.n - S.cardN > 90) { restart(); return; } keyQ.push(e); }
    else if (k === 'r') restart();
    else if (k === 'p') setAuto(!S.auto);
    else if (k === 'c') judge.calibrate();
  });
  cv.addEventListener('pointerdown', function (e) {
    if (judge.busy()) { var r = cv.getBoundingClientRect(); judge.pointer((e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height, e); return; }
    if (grade.cardOpen() && S.n - S.cardN > 90) { restart(); return; }
    keyQ.push(e);
  });
  function restart() { var a = S ? S.auto : PR.auto; reset(); setAuto(a); var pe = document.getElementById('pending'); if (pe) pe.hidden = true; }
  function addHist(res) {
    hist.unshift(res); if (hist.length > 5) hist.pop();
    var t = document.getElementById('resTable'); if (!t) return;
    var COLS = { superb: '#ffd84a', ok: '#8ff0ff', retry: '#ff8a5a' };
    t.innerHTML = '<tr><th>Song</th><th>Score</th><th>Grade</th><th>Worst</th></tr>' + hist.map(function (r, i) { return '<tr><td>' + (i ? '-' + i : 'last') + '</td><td>' + Math.round(r.score * 100) + '%</td><td><span class="sw" style="background:' + COLS[r.grade] + '"></span>' + r.label + '</td><td>' + (r.worst || '-') + '</td></tr>'; }).join('');
  }
  var LABELS = [];
  function refreshLabels() { LABELS.forEach(function (f) { f(); }); }
  function bindRange(id, key, fmt) {
    var el = document.getElementById(id), o = document.getElementById(id + 'O'); el.value = PR[key]; o.textContent = fmt(PR[key]);
    el.addEventListener('input', function () { PR[key] = +el.value; refreshLabels(); document.getElementById('pending').hidden = false; });
    LABELS.push(function () { o.textContent = fmt(PR[key]); });
  }
  function wire() {
    bindRange('barely', 'barely', function (v) { return Math.round(v * PR.good) + ' ms (' + Math.round(v * 100) + '%)'; });
    bindRange('good', 'good', function (v) { return v + ' ms'; });
    bindRange('superb', 'superb', function (v) { return Math.round(v * 100) + '%'; });
    bindRange('ok', 'ok', function (v) { return Math.round(v * 100) + '%'; });
    var sb = document.getElementById('soundBtn');
    sb.addEventListener('click', function () {
      if (judge.isUnlocked() && sb.getAttribute('data-on') === '1') { var m = judge.mute(); grade.mute(m); sb.textContent = m ? 'Sound: muted' : 'Sound: on'; sb.setAttribute('aria-pressed', m ? 'false' : 'true'); return; }
      judge.unlock(); grade.unlock(); sb.setAttribute('data-on', '1'); sb.textContent = 'Sound: on'; sb.setAttribute('aria-pressed', 'true');
    });
    document.getElementById('autoBtn').addEventListener('click', function () { setAuto(!S.auto); });
    document.getElementById('restartBtn').addEventListener('click', restart);
    document.getElementById('calBtn').addEventListener('click', function () { judge.calibrate(); });
    var cb = document.getElementById('chalBtn');
    cb.textContent = 'Perfect challenge: ' + (PR.challenge ? 'on' : 'off'); cb.setAttribute('aria-pressed', PR.challenge ? 'true' : 'false');
    cb.addEventListener('click', function () { PR.challenge = !PR.challenge; cb.textContent = 'Perfect challenge: ' + (PR.challenge ? 'on' : 'off'); cb.setAttribute('aria-pressed', PR.challenge ? 'true' : 'false'); restart(); });
    var pb = document.getElementById('perfBtn');
    var NAMES = { human: 'human', perfect: 'flawless', struggle: 'struggling' }, NEXT = { human: 'perfect', perfect: 'struggle', struggle: 'human' };
    function pbText() { pb.textContent = 'Autopilot style: ' + NAMES[PR.profile]; }
    pbText(); pb.addEventListener('click', function () { PR.profile = NEXT[PR.profile]; pbText(); restart(); setAuto(true); });
    window.addEventListener('resize', fit);
  }

  KIT.ready(function () {
    loadArt(function () {
      layoutHud(); reset(); setAuto(PR.auto); wire(); fit();
      if (HAS_T) {
        var n = Math.round(T0 / STEP); for (var i = 0; i < n; i++) step();
        if (FREEZE) { FROZEN = true; draw(); window.__frozen = true; return; }
      }
      window.__frozen = true;
      var acc = 0, last = performance.now();
      (function loop(now) { acc += Math.min(250, now - last); last = now; while (acc >= STEP) { step(); acc -= STEP; } draw(); requestAnimationFrame(loop); })(last);
    });
  });
})();
