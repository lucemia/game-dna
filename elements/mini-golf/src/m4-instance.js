
  /* ---------- the instance: a round of holes, input, autoplay, playback, UI ---------- */
  var SETTLE = 12, SINK = 26, RESULT = 84, CARD_AUTO = 150;
  function create(opt) {
    opt = opt || {};
    var P = {}, k;
    for (k in DEFAULTS) P[k] = DEFAULTS[k];
    var po = opt.params || {};
    for (k in po) if (k in DEFAULTS && po[k] != null && po[k] !== '') P[k] = num(po[k], DEFAULTS[k]);
    P.maxStrokes = clamp(Math.round(P.maxStrokes), 2, 12); P.gap = Math.max(SETTLE + 6, Math.round(P.gap)); P.intro = Math.max(10, Math.round(P.intro)); P.ui = clamp(P.ui, 0.6, 2);
    var SK = null; try { SK = root.GameDNA_Skin && opt.skin != null && opt.skin !== false ? root.GameDNA_Skin.resolve(opt.skin) : null; } catch (e) { SK = null; }
    var FX = { bumps: !(opt.effects === false || (opt.effects && opt.effects.bumps === false)) };
    var types = {}; for (k in TYPES) types[k] = TYPES[k];
    var xt = opt.types || {}; for (k in xt) if (xt[k]) types[k] = xt[k];
    var I = {
      P: P, SK: SK, view: { x: 0, y: 0, w: 640, h: 360 }, L: null, cam: null, course: [], hi: -1, H: null, hf: 0, frame: 0, phase: 'idle', phaseAt: 0,
      ball: null, from: null, strokes: 0, penalties: 0, scores: [], trail: [], parts: [], pops: [], hitT: {}, rng: mkRng(1), seed: (opt.seed >>> 0) || 1,
      aim: { a: 0, p: 40 }, aimShown: false, drag: null, held: {}, pending: null, bot: null, auto: !!opt.auto, ended: null, cardOpen: false, cardAt: 0,
      preview: null, previewKey: '', cache: null, cacheKey: '', events: [], seq: 0, lastBump: null, shots: [], audit: { outside: 0, checks: 0 }, cardRowsDrawn: [], hot: null, result: null, msg: null
    };
    function setCourse(c) { I.course = (c && c.length ? c : COURSE).slice(); if (P.holes > 0) I.course = I.course.slice(0, P.holes); }
    setCourse(opt.course);
    function call(fn, a, b) { if (typeof fn !== 'function') return; try { return fn(a, b); } catch (e) { if (root.console) console.error('mini-golf callback: ' + e.message); } }
    function emit(ev) { ev.seq = ++I.seq; ev.hole = I.hi; ev.holeId = I.H ? I.H.id : null; ev.frame = I.hf; I.events.push(ev); if (I.events.length > 400) I.events.shift(); call(opt.onEvent, ev, api); return ev; }

    /* layout (logical px) */
    function layout() {
      var v = I.view, W = v.w, Hh = v.h, u = P.ui, L = { narrow: W < 620 }, auto = typeof opt.onAuto === 'function';
      if (!L.narrow) {
        var top = Math.round(66 * u), bot = Math.round(34 * u), pw = Math.min(Math.round(228 * u), Math.round(W * 0.3));
        L.holePanel = { x: v.x + 8, y: v.y + 8, w: pw, h: top - 14 };
        L.scorePanel = { x: v.x + W - 8 - pw, y: v.y + 8, w: pw, h: top - 14 };
        var bx = L.holePanel.x + L.holePanel.w + 10, bw = Math.min(Math.round(400 * u), L.scorePanel.x - 10 - bx);
        L.banner = { x: v.x + W / 2 - bw / 2, y: v.y + 6, w: bw, h: top - 10 };
        var bh = bot - 8, bwid = Math.round(112 * u);
        L.btnCard = { x: v.x + W - 8 - bwid, y: v.y + Hh - bot + 4, w: bwid, h: bh };
        if (auto) L.btnAuto = { x: L.btnCard.x - 8 - bwid, y: L.btnCard.y, w: bwid, h: bh };
        L.help = { x: v.x + 8, y: v.y + Hh - bot + 4, w: (L.btnAuto || L.btnCard).x - 16 - v.x, h: bh };
        L.field = { x: v.x + 6, y: v.y + top, w: W - 12, h: Hh - top - bot };
      } else {
        var st = Math.round(58 * u), sb = Math.round(58 * u);
        L.strip = { x: v.x, y: v.y, w: W, h: st }; L.bar = { x: v.x, y: v.y + Hh - sb, w: W, h: sb };
        L.banner = { x: v.x + 4, y: v.y + 3, w: W - 8, h: st - 6 };
        var nb = auto ? 2 : 1, bw2 = Math.round(Math.min(92 * u, (W - 24) / 4));
        L.btnCard = { x: v.x + W - 6 - bw2, y: L.bar.y + 9, w: bw2, h: sb - 18 };
        if (auto) L.btnAuto = { x: L.btnCard.x - 6 - bw2, y: L.btnCard.y, w: bw2, h: sb - 18 };
        L.help = { x: v.x + 8, y: L.bar.y + 6, w: (L.btnAuto || L.btnCard).x - 14 - v.x, h: sb - 12 };
        L.field = { x: v.x + 4, y: v.y + st + 2, w: W - 8, h: Hh - st - sb - 4 };
        L.nb = nb;
      }
      I.L = L; fitCam();
    }
    function fitCam() {
      if (!I.H || !I.L) return;
      var f = I.L.field, bb = I.H.bb, pad = 14, bw = bb.x1 - bb.x0 + pad * 2, bh = bb.y1 - bb.y0 + pad * 2, rot = f.h > f.w * 1.15;
      var s = rot ? Math.min(f.w / bh, f.h / bw) : Math.min(f.w / bw, f.h / bh), cx = (bb.x0 + bb.x1) / 2, cy = (bb.y0 + bb.y1) / 2, fx = f.x + f.w / 2, fy = f.y + f.h / 2;
      I.cam = rot ? { a: 0, b: s, c: -s, d: 0, e: fx + s * cy, f: fy - s * cx, s: s, rot: true } : { a: s, b: 0, c: 0, d: s, e: fx - s * cx, f: fy - s * cy, s: s, rot: false };
    }
    function toScreen(x, y) { var c = I.cam; return c ? [c.a * x + c.c * y + c.e, c.b * x + c.d * y + c.f] : [x, y]; }
    function toWorld(x, y) { var c = I.cam, det = c.a * c.d - c.b * c.c; x -= c.e; y -= c.f; return [(c.d * x - c.c * y) / det, (-c.b * x + c.a * y) / det]; }
    function dirToWorld(dx, dy) { var c = I.cam, det = c.a * c.d - c.b * c.c; return [(c.d * dx - c.c * dy) / det, (-c.b * dx + c.a * dy) / det]; }
    function setView(v) { v = v || {}; I.view = { x: num(v.x, 0), y: num(v.y, 0), w: Math.max(200, num(v.w, 640)), h: Math.max(150, num(v.h, 360)) }; layout(); }
    setView(opt.view);

    /* holes */
    function loadHole(i) {
      I.hi = i; var def = I.course[i];
      I.H = compile(def, types, P); I.hf = 0; I.strokes = 0; I.penalties = 0; I.trail = []; I.parts = []; I.pops = []; I.hitT = {}; I.shots = [];
      I.ball = newBall(def.tee[0], def.tee[1]); I.from = { x: def.tee[0], y: def.tee[1] }; I.rng = mkRng(I.seed * 31 + i * 977 + 7);
      I.aim = { a: Math.round(Math.atan2(def.cup[1] - def.tee[1], def.cup[0] - def.tee[0]) * 360 / Math.PI), p: 40 }; I.aimShown = false; I.drag = null; I.pending = null; I.bot = null; I.result = null; I.msg = null;
      I.cardOpen = false; I.preview = null; I.previewKey = ''; I.cacheKey = ''; I.scriptK = 0; fitCam();
      setPhase('intro'); emit({ kind: 'holeStart', par: def.par, name: def.name, id: def.id, of: I.course.length });
      call(opt.onHoleStart, { hole: i, id: def.id, name: def.name, par: def.par }, api);
    }
    function setPhase(p) { I.phase = p; I.phaseAt = I.hf; }
    function start(o) {
      o = o || {}; if (o.course) setCourse(o.course); if (o.seed != null) I.seed = (o.seed >>> 0) || 1;
      I.scores = []; I.ended = null; I.seq = 0; I.events = []; I.audit = { outside: 0, checks: 0 };
      loadHole(clamp(o.hole | 0, 0, I.course.length - 1));
    }

    /* shooting */
    function shoot(a, p) {
      a = ((Math.round(a) % 720) + 720) % 720; p = clamp(Math.round(p), 1, 100);
      var v = shotVel(I.H, [a, p, 0]);
      I.from = { x: I.ball.x, y: I.ball.y, frame: I.hf }; I.ball = newBall(I.ball.x, I.ball.y, v[0], v[1]); I.strokes++; I.trail = []; I.drag = null; I.aim = { a: a, p: p };
      I.shots.push({ a: a, p: p, frame: I.hf, x: I.from.x, y: I.from.y, stroke: I.strokes });
      setPhase('roll'); I.preview = null;
      emit({ kind: 'shot', stroke: I.strokes, a: a, p: p, x: I.from.x, y: I.from.y, auto: !!I.bot && I.auto });
    }
    // autoplay: a plan from the stored solution or the shot search, then the aim animated toward each planned shot
    function botPlan() {
      var H = I.H, node = { x: I.ball.x, y: I.ball.y, frame: Math.max(I.hf, (I.phase === 'aim' ? I.phaseAt : I.hf)) + Math.max(0, P.gap - SETTLE) };
      var sc = opt.plans && opt.plans[H.id];
      if (sc && (I.scriptK || 0) < sc.length) { I.bot = { plan: sc.slice(I.scriptK || 0), k: 0, at: node.frame, src: 'script', script: true }; return; }
      if (I.strokes === 0 && I.H.def.solution && I.hf <= P.intro) {
        var rp = replay(H, I.H.def.solution);
        if (rp.holed && rp.strokes <= H.par) { I.bot = { plan: I.H.def.solution.slice(), k: 0, at: P.intro, rests: rp.rests, src: 'stored' }; return; }
      }
      var left = Math.max(1, P.maxStrokes - I.strokes), r = solve(H, { from: node, maxStrokes: Math.min(left, H.par + 2 - I.strokes > 0 ? H.par + 2 - I.strokes : left), minStrokes: Math.max(1, H.par - (hashStr(H.id + ':' + I.seed) % 5 < 2 ? 1 : 0) - I.strokes), budget: 160000 });
      if (!r.plan) r = solve(H, { from: node, maxStrokes: Math.min(left, H.par + 2 - I.strokes > 0 ? H.par + 2 - I.strokes : left), budget: 160000 });
      if (r.plan) { I.bot = { plan: r.plan, k: 0, at: node.frame, src: 'search' }; return; }
      // nothing holes out: the best-ranked single shot
      var F = field(H), best = null, shots = shotList(H, node, [0]);
      for (var s = 0; s < shots.length; s++) { var q = simulate(H, node, shots[s]); if (q.water || q.timeout) continue; var d = fieldAt(F, q.x, q.y); if (!best || d < best.d) best = { d: d, shot: shots[s] }; }
      I.bot = { plan: [best ? best.shot : [I.aim.a, 50, 0]], k: 0, at: node.frame, src: 'fallback' };
    }
    function botTick() {
      if (!I.bot) botPlan();
      var b = I.bot, sh = b.plan[b.k]; if (!sh) { I.bot = null; return; }
      var at = b.at + (sh[2] | 0);
      if (I.hf > at) { I.bot = null; botPlan(); b = I.bot; sh = b.plan[b.k]; at = b.at + (sh[2] | 0); }
      var t0 = I.phaseAt, span = Math.max(1, at - t0), u = (I.hf - t0) / span;
      if (b.k0 !== b.k) { b.k0 = b.k; b.fromA = I.aim.a; }
      var da = ((sh[0] - b.fromA) % 720 + 1080) % 720 - 360;
      I.aim.a = b.fromA + da * ease(u / 0.55); I.aim.p = sh[1] * ease((u - 0.3) / 0.5); I.aimShown = true;
      if (I.hf >= at) {
        b.k++; if (b.script) I.scriptK = (I.scriptK || 0) + 1; shoot(sh[0], sh[1]);
        // the next shot of the plan fires `gap` frames after the ball rests (set when it rests)
      }
    }

    /* the 60 Hz tick */
    var acc = 0;
    function update(dt) {
      dt = num(dt, 0); if (!(dt > 0) || !I.H) return;
      acc += dt; var n = 0;
      while (acc >= STEP - 1e-6 && n < 8) { acc -= STEP; tick(); n++; }
      if (n >= 8) acc = 0;
    }
    function tick() {
      I.frame++;
      var H = I.H, ph = I.phase;
      if (ph === 'intro' && I.hf >= P.intro) { setPhase('aim'); ph = 'aim'; if (!I.auto) I.aimShown = true; }
      if (ph === 'aim' && !I.cardOpen) {
        if (I.auto) botTick();
        else {
          var hk = I.held, rate = 1 + Math.min(4, (I.hf - (I.holdAt || 0)) / 30);
          if (hk.left) { I.aim.a -= rate; I.aimShown = true; } if (hk.right) { I.aim.a += rate; I.aimShown = true; }
          if (hk.up) { I.aim.p = clamp(I.aim.p + 1, 0, 100); I.aimShown = true; } if (hk.down) { I.aim.p = clamp(I.aim.p - 1, 0, 100); I.aimShown = true; }
          if (I.pending) { var q = I.pending; I.pending = null; if (q.p >= 4) shoot(q.a, q.p); }
        }
      }
      if (I.phase === 'roll') roll();
      else if (I.phase === 'settle' && I.hf >= I.phaseAt + SETTLE) {
        if (I.strokes >= P.maxStrokes) { finishHole(false); }
        else { setPhase('aim'); if (I.bot) I.bot.at = I.phaseAt - SETTLE + P.gap; I.aim.p = I.auto ? 0 : I.aim.p; if (!I.auto) I.aimShown = true; }
      }
      else if (I.phase === 'splash' && I.hf >= I.phaseAt + WATER_DELAY) {
        I.ball = newBall(I.from.x, I.from.y); I.strokes++; I.penalties++;
        emit({ kind: 'penalty', strokes: I.strokes, x: I.from.x, y: I.from.y });
        setPhase('settle'); I.phaseAt = I.hf - SETTLE + 1; if (I.bot) I.bot = null;
      }
      else if (I.phase === 'sink' && I.hf >= I.phaseAt + SINK) { setPhase('result'); }
      else if (I.phase === 'result' && I.hf >= I.phaseAt + RESULT) { setPhase('card'); I.cardAt = I.hf; emit({ kind: 'card', rows: I.scores.length }); }
      else if (I.phase === 'card' && I.auto && I.hf >= I.phaseAt + CARD_AUTO) next();
      // effects (world units)
      for (var i = I.parts.length - 1; i >= 0; i--) {
        var p = I.parts[i]; p.t++; p.x += p.vx / FPS; p.y += p.vy / FPS; p.vx *= p.drag; p.vy *= p.drag; p.vy += p.gy / FPS; if (p.z != null) { p.z += p.vz / FPS; p.vz -= 260 / FPS; if (p.z < 0) { p.z = 0; p.vz *= -0.3; } }
        if (p.t >= p.life) I.parts.splice(i, 1);
      }
      for (i = I.pops.length - 1; i >= 0; i--) if (++I.pops[i].t >= I.pops[i].life) I.pops.splice(i, 1);
      for (k in I.hitT) I.hitT[k]++;
      if (I.phase === 'aim' && I.aimShown) computePreview();
      I.hf++;
      if (I.ended) return;
    }
    function roll() {
      var H = I.H, b = I.ball, wasSand = b.sand, out = { bumps: [] };
      var r = stepFrame(H, b, I.hf, out);
      out.bumps.forEach(function (bp) {
        var strong = clamp(bp.speed / 300, 0, 1), sp = toScreen(bp.x, bp.y);
        I.hitT[bp.owner] = 0; I.lastBump = bp;
        if (FX.bumps) puff(bp.x, bp.y, bp.nx, bp.ny, bp.kind === 'obstacle' ? (bp.owner.indexOf('bumper') === 0 ? 'bumper' : 'sail') : 'wall', strong);
        var ev = emit({ kind: 'bump', target: bp.owner, what: bp.kind, x: sp[0], y: sp[1], wx: bp.x, wy: bp.y, nx: bp.nx, ny: bp.ny, speed: Math.round(bp.speed), power: strong });
        call(opt.onHit, ev, api);
      });
      if (b.sand && !wasSand) { sandPuff(b.x, b.y); emit({ kind: 'sand', x: b.x, y: b.y }); }
      I.trail.push([b.x, b.y]); if (I.trail.length > 16) I.trail.shift();
      // audit: the ball centre must stay inside the outline and out of blocks (a tunnel otherwise)
      I.audit.checks++;
      var inside = inPoly(H.outline, b.x, b.y); for (var q = 0; inside && q < H.blocks.length; q++) if (inPoly(H.blocks[q], b.x, b.y)) inside = false;
      if (!inside) { I.audit.outside++; }
      if (r === 'holed') {
        I.ball.x = H.cup[0]; I.ball.y = H.cup[1];
        emit({ kind: 'holed', strokes: I.strokes, par: H.par, x: H.cup[0], y: H.cup[1] }); setPhase('sink'); finishHole(true);
      } else if (r === 'water') {
        splash(b.x, b.y); emit({ kind: 'water', x: b.x, y: b.y }); I.splashAt = [b.x, b.y]; setPhase('splash');
      } else if (r === 'rest') {
        emit({ kind: 'rest', x: b.x, y: b.y, strokes: I.strokes }); setPhase('settle'); I.trail = [];
      } else if (I.hf - I.from.frame > MAX_FRAMES) { b.vx = 0; b.vy = 0; emit({ kind: 'rest', x: b.x, y: b.y, strokes: I.strokes, timeout: true }); setPhase('settle'); }
    }
    function finishHole(holed) {
      var H = I.H, s = holed ? I.strokes : P.maxStrokes, d = s - H.par;
      I.scores[I.hi] = s;
      I.result = { hole: I.hi, id: H.id, strokes: s, par: H.par, diff: d, word: holed ? scoreWord(d, H.par, s) : 'PICKED UP', holed: holed, penalties: I.penalties };
      if (holed) { confetti(H.cup[0], H.cup[1], s === 1 ? 80 : d < 0 ? 54 : d === 0 ? 32 : 14); I.pops.push({ word: I.result.word, t: 0, life: SINK + RESULT, good: d < 0 || s === 1, x: H.cup[0], y: H.cup[1] }); }
      else { setPhase('result'); I.pops.push({ word: 'PICKED UP', t: 0, life: RESULT, good: false, x: I.ball.x, y: I.ball.y }); }
      emit({ kind: 'holeEnd', strokes: s, par: H.par, diff: d, holed: holed, word: I.result.word });
      call(opt.onHole, I.result, api);
    }
    function next() {
      if (I.phase !== 'card') return;
      if (I.hi + 1 < I.course.length) { loadHole(I.hi + 1); return; }
      if (!I.ended) {
        var tot = 0, par = 0; I.course.forEach(function (h, i) { tot += I.scores[i] || 0; par += h.par; });
        I.ended = { total: tot, par: par, toPar: tot - par, scores: I.scores.slice(), holes: I.course.length };
        setPhase('final'); emit({ kind: 'roundEnd', total: tot, par: par, toPar: tot - par });
        call(opt.onEnd, I.ended, api);
      }
    }
    /* effects */
    function part(o) { o.t = 0; o.drag = o.drag == null ? 0.9 : o.drag; o.gy = o.gy || 0; I.parts.push(o); if (I.parts.length > 260) I.parts.shift(); }
    function puff(x, y, nx, ny, kind, strong) {
      var R = I.rng, n = kind === 'wall' ? 5 + Math.round(strong * 5) : 8, cols = kind === 'wall' ? ['#f3d9a8', '#ffffff', '#d6a466'] : kind === 'bumper' ? ['#fff6c8', '#ffd34d', '#ffffff'] : ['#fff3dc', '#e8d4a8', '#ffffff'];
      for (var i = 0; i < n; i++) { var a = Math.atan2(ny, nx) + (R() - 0.5) * 2.2, v = 40 + R() * 90 * (0.5 + strong); part({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 14 + R() * 10, size: 0.7 + R() * 0.9, color: cols[i % 3], kind: 'spark' }); }
      part({ x: x, y: y, vx: 0, vy: 0, life: 14, size: 2 + strong * 3, color: kind === 'bumper' ? '#fff3b0' : '#ffffff', kind: 'ring', drag: 1 });
    }
    function sandPuff(x, y) { var R = I.rng; for (var i = 0; i < 22; i++) { var a = R() * TAU, v = 30 + R() * 70; part({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, z: 0, vz: 40 + R() * 60, life: 26 + R() * 16, size: 0.8 + R() * 1.1, color: R() < 0.5 ? '#c9a35e' : '#f6e6b8', kind: 'dust', drag: 0.9 }); }
      part({ x: x, y: y, vx: 0, vy: 0, life: 26, size: 3, color: '#e9d39a', kind: 'ring', drag: 1, wide: 1.6 }); }
    function splash(x, y) {
      var R = I.rng; for (var i = 0; i < 30; i++) { var a = R() * TAU, v = 25 + R() * 70; part({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, z: 0, vz: 80 + R() * 110, life: 34 + R() * 16, size: 0.8 + R() * 1.1, color: R() < 0.5 ? '#ffffff' : '#a8e0ff', kind: 'drop', drag: 0.95 }); }
      part({ x: x, y: y, vx: 0, vy: 0, life: 20, size: 3.5, color: '#0d3a63', kind: 'ring', drag: 1, wide: 2.2 });
      part({ x: x, y: y, vx: 0, vy: 0, life: 40, size: 3, color: '#ffffff', kind: 'ring', drag: 1, wide: 1.4 }); part({ x: x, y: y, vx: 0, vy: 0, life: 48, size: 2, color: '#d6f1ff', kind: 'ring', drag: 1, delay: 8 }); part({ x: x, y: y, vx: 0, vy: 0, life: 54, size: 1, color: '#bfe8ff', kind: 'ring', drag: 1, delay: 16 });
    }
    function confetti(x, y, n) { var R = I.rng, cols = ['#ffd34d', '#ff6b5a', '#5fd1ff', '#9bf06a', '#ffffff', '#c98bff']; for (var i = 0; i < n; i++) { var a = R() * TAU, v = 30 + R() * 110; part({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, z: 0, vz: 90 + R() * 120, life: 60 + R() * 40, size: 1 + R() * 0.9, color: cols[i % 6], kind: 'confetti', drag: 0.96, spin: R() * TAU }); } }

    /* preview: the first part of the path the shot will really take (simulated, so it matches the shot) */
    function computePreview() {
      if (!P.preview || I.aim.p < 2) { I.preview = null; return; }
      var a = Math.round(I.aim.a), p = Math.round(I.aim.p), key = a + ':' + p + ':' + (I.H.movers.length ? I.hf : 0) + ':' + I.ball.x.toFixed(3) + ':' + I.ball.y.toFixed(3);
      if (key === I.previewKey) return; I.previewKey = key;
      var r = simulate(I.H, { x: I.ball.x, y: I.ball.y, frame: I.hf }, [((a % 720) + 720) % 720, clamp(p, 1, 100), 0], { path: true, maxFrames: Math.round(48 * P.preview), untilBumps: Math.round(2 * P.preview) });
      var dots = [], pa = r.path, step = 6.5, next = step, run = 0;
      for (var i = 2; i < pa.length; i += 2) {
        var dx = pa[i] - pa[i - 2], dy = pa[i + 1] - pa[i - 1], seg = Math.sqrt(dx * dx + dy * dy);
        while (seg > 0 && run + seg >= next) { var u = (next - run) / seg; dots.push([pa[i - 2] + dx * u, pa[i - 1] + dy * u, next]); next += step; }
        run += seg;
      }
      I.preview = { dots: dots.slice(0, Math.round(34 * P.preview)), holed: !!r.holed, water: !!r.water };
    }

    /* input */
    function overBtn(x, y) { var L = I.L, b; if ((b = L.btnCard) && x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h) return 'card'; if ((b = L.btnAuto) && x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h) return 'auto'; return null; }
    function maxDrag() { return clamp(Math.min(I.view.w, I.view.h) * 0.32, 90, 190); }
    function key(kname) {
      if (!I.H) return false;
      if (kname === 'card') { if (I.phase === 'card' || I.phase === 'final') return true; I.cardOpen = !I.cardOpen; return true; }
      if (I.cardOpen) { if (kname === 'ok' || kname === 'back') I.cardOpen = false; return true; }
      if (I.phase === 'card') { if (kname === 'ok') next(); return true; }
      if (I.phase !== 'aim') return false;
      if (kname === 'left' || kname === 'right') { I.aim.a += kname === 'left' ? -2 : 2; I.aimShown = true; return true; }
      if (kname === 'up' || kname === 'down') { I.aim.p = clamp(I.aim.p + (kname === 'up' ? 5 : -5), 0, 100); I.aimShown = true; return true; }
      if (kname === 'ok') { if (!I.aimShown) { I.aimShown = true; return true; } I.pending = { a: I.aim.a, p: I.aim.p }; return true; }
      if (kname === 'back') { I.drag = null; I.aim.p = 0; return true; }
      return false;
    }
    function hold(kname, on) { I.held[kname] = !!on; if (on) I.holdAt = I.hf; }
    function pointer(type, x, y, id) {
      if (!I.H) return false; x = num(x, 0); y = num(y, 0);
      if (type === 'down') {
        var b = overBtn(x, y);
        if (b === 'card') { key('card'); return true; }
        if (b === 'auto') { call(opt.onAuto, !I.auto, api); return true; }
        if (I.cardOpen) { I.cardOpen = false; return true; }
        if (I.phase === 'card') { next(); return true; }
        if (I.phase === 'aim' && !I.auto) { I.drag = { x0: x, y0: y, x: x, y: y, id: id }; return true; }
        return false;
      }
      if (type === 'move') { I.hot = overBtn(x, y); if (I.drag && (id == null || I.drag.id == null || id === I.drag.id)) { I.drag.x = x; I.drag.y = y; dragAim(); } return !!I.drag; }
      if (type === 'up' || type === 'cancel') {
        if (!I.drag) return false; I.drag.x = x; I.drag.y = y; dragAim(); var d = I.drag; I.drag = null;
        if (type === 'up' && I.phase === 'aim' && d.p >= 4) I.pending = { a: I.aim.a, p: I.aim.p };
        return true;
      }
      return false;
    }
    function dragAim() {
      var d = I.drag, dx = d.x0 - d.x, dy = d.y0 - d.y, len = Math.sqrt(dx * dx + dy * dy);
      d.p = clamp(Math.round(len / maxDrag() * 100), 0, 100);
      if (len > 3) { var w = dirToWorld(dx, dy); I.aim.a = Math.round(Math.atan2(w[1], w[0]) * 360 / Math.PI); }
      I.aim.p = d.p; I.aimShown = true;
    }

    /* drawing */
    function visibleWorld() {
      var v = I.view, c = [toWorld(v.x, v.y), toWorld(v.x + v.w, v.y), toWorld(v.x, v.y + v.h), toWorld(v.x + v.w, v.y + v.h)];
      return { x0: Math.min(c[0][0], c[1][0], c[2][0], c[3][0]) - 4, y0: Math.min(c[0][1], c[1][1], c[2][1], c[3][1]) - 4, x1: Math.max(c[0][0], c[1][0], c[2][0], c[3][0]) + 4, y1: Math.max(c[0][1], c[1][1], c[2][1], c[3][1]) + 4 };
    }
    function applyCam(g) { var c = I.cam; g.transform(c.a, c.b, c.c, c.d, c.e, c.f); }
    function devScale(g) { var t = g.getTransform ? g.getTransform() : null; return t ? Math.sqrt(t.a * t.a + t.b * t.b) || 1 : 1; }
    function staticLayer(g) {
      var v = I.view, ks = devScale(g), key = I.H.id + ':' + I.hi + ':' + v.x + ',' + v.y + ',' + v.w + ',' + v.h + ':' + ks.toFixed(4) + ':' + I.cam.rot + ':' + I.cam.s.toFixed(5);
      if (key !== I.cacheKey || !I.cache) {
        I.cacheKey = key;
        var doc = root.document, cv = I.cache && I.cache.canvas;
        if (!cv && doc && doc.createElement) cv = doc.createElement('canvas');
        if (!cv) { I.cache = null; return false; }
        cv.width = Math.max(1, Math.ceil(v.w * ks)); cv.height = Math.max(1, Math.ceil(v.h * ks));
        var cg = cv.getContext('2d'); cg.setTransform(ks, 0, 0, ks, -v.x * ks, -v.y * ks); cg.clearRect(v.x, v.y, v.w, v.h);
        cg.save(); applyCam(cg); paintStatic(cg, I.H, visibleWorld(), types);
        I.H.obs.forEach(function (ob) { if (ob.def.drawStatic) try { ob.def.drawStatic(cg, ob.o, { P: P }); } catch (e) { } });
        cg.restore();
        I.cache = { canvas: cv, k: ks };
      }
      g.drawImage(I.cache.canvas, v.x, v.y, v.w, v.h);
      return true;
    }
    function drawScene(g) {
      if (!I.H || !g) return;
      try {
        var v = I.view, t = I.frame / FPS, H = I.H;
        g.save(); g.beginPath(); g.rect(v.x, v.y, v.w, v.h); g.clip();
        if (!staticLayer(g)) { g.save(); applyCam(g); paintStatic(g, H, visibleWorld(), types); g.restore(); }
        g.save(); applyCam(g);
        drawLive(g, t);
        g.restore();
        drawScreenFx(g, t);
        g.restore();
      } catch (e) { if (root.console) console.error('mini-golf drawScene: ' + e.message); }
    }
    function drawLive(g, t) {
      var H = I.H, i, ft = I.hf;
      g.save(); polyPath(g, H.outline); g.clip();
      H.zones.forEach(function (z) {
        if (z.type === 'slope') {
          var l = Math.sqrt(z.ax * z.ax + z.ay * z.ay) || 1, ux = z.ax / l, uy = z.ay / l, bb = z.bb, cx = (bb.x0 + bb.x1) / 2, cy = (bb.y0 + bb.y1) / 2, R = Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0) * 0.75, off = (I.frame * 0.35) % 18;
          g.save(); polyPath(g, z.poly); g.clip(); g.translate(cx, cy); g.rotate(Math.atan2(uy, ux));
          g.strokeStyle = 'rgba(235,255,220,0.5)'; g.lineWidth = 1.05; g.lineCap = 'round'; g.lineJoin = 'round';
          for (var yy = -R, row = 0; yy < R; yy += 17, row++) for (var xx = -R - 20 + off + (row % 2) * 10; xx < R; xx += 20) { var a = 0.18 + 0.32 * (0.5 + 0.5 * Math.sin(xx * 0.05 + row * 1.7)); g.globalAlpha = a; g.beginPath(); g.moveTo(xx - 2.2, yy - 3.2); g.lineTo(xx + 1.6, yy); g.lineTo(xx - 2.2, yy + 3.2); g.stroke(); }
          g.globalAlpha = 1; g.restore();
        } else if (z.type === 'water') {
          g.save(); polyPath(g, z.poly); g.clip(); var bb2 = z.bb, sd = hashStr(z.id) % 97;
          for (i = 0; i < 7; i++) { var px = bb2.x0 + h2(i, sd, 41) * (bb2.x1 - bb2.x0), py = bb2.y0 + h2(i, sd, 42) * (bb2.y1 - bb2.y0), ph = ((I.frame / 90 + h2(i, sd, 43)) % 1);
            g.globalAlpha = 0.45 * (1 - ph); g.strokeStyle = '#d6f1ff'; g.lineWidth = 0.7; g.beginPath(); g.ellipse(px, py, 2 + ph * 9, 1 + ph * 4.5, 0, 0, TAU); g.stroke(); }
          for (i = 0; i < 10; i++) { var sx = bb2.x0 + ((h2(i, sd, 44) * (bb2.x1 - bb2.x0) + I.frame * 0.12) % (bb2.x1 - bb2.x0)), sy = bb2.y0 + h2(i, sd, 45) * (bb2.y1 - bb2.y0);
            g.globalAlpha = 0.35 + 0.35 * Math.sin(I.frame * 0.08 + i); g.strokeStyle = '#ffffff'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(sx - 2.5, sy); g.lineTo(sx + 2.5, sy); g.stroke(); }
          g.globalAlpha = 1; g.restore();
        }
      });
      g.restore();
      H.obs.forEach(function (ob) { var info = { P: P, hit: I.hitT[ob.id] == null ? 999 : I.hitT[ob.id], shadow: 'rgba(14,34,10,0.3)' }; try { if (ob.def.draw) ob.def.draw(g, ob.o, ft, info); else drawGeneric(g, ob, ft, info, false); } catch (e) { } });
      // aim preview dots (under the ball)
      if (I.phase === 'aim' && I.preview && I.aimShown && !I.cardOpen) {
        var D = I.preview.dots, n = D.length, skip = (BALL_R * I.cam.s + 7 + 22 + 58 * I.aim.p / 100 + 16) / I.cam.s;
        for (i = 0; i < n; i++) {
          if (D[i][2] < skip && Math.sqrt((D[i][0] - I.ball.x) * (D[i][0] - I.ball.x) + (D[i][1] - I.ball.y) * (D[i][1] - I.ball.y)) < skip) continue; var al = 1 - i / Math.max(1, n), r = 1.25 * (1 - i / n * 0.45);
          g.globalAlpha = 0.95 * al; blob(g, D[i][0] + 0.35, D[i][1] + 0.45, r + 0.35, 'rgba(10,40,10,0.55)'); blob(g, D[i][0], D[i][1], r, I.preview.water && i > n * 0.6 ? '#9fd8ff' : '#ffffff'); }
        g.globalAlpha = 1;
      }
      // trail
      if (I.trail.length > 2 && I.phase === 'roll') {
        for (i = 1; i < I.trail.length; i++) { g.globalAlpha = i / I.trail.length * 0.4; g.strokeStyle = '#ffffff'; g.lineWidth = BALL_R * 1.5 * i / I.trail.length; g.lineCap = 'round'; g.beginPath(); g.moveTo(I.trail[i - 1][0], I.trail[i - 1][1]); g.lineTo(I.trail[i][0], I.trail[i][1]); g.stroke(); }
        g.globalAlpha = 1;
      }
      // ball
      var b = I.ball;
      if (I.phase === 'sink') { var u = (I.hf - I.phaseAt) / SINK; if (u < 0.6) drawBall(g, lerp(b.x, H.cup[0], u / 0.6), lerp(b.y, H.cup[1], u / 0.6), 1 - 0.45 * u / 0.6, 1); }
      else if (I.phase === 'result' || I.phase === 'card' || I.phase === 'final') { if (I.result && !I.result.holed) drawBall(g, b.x, b.y, 1); }
      else if (I.phase === 'splash') { var w = (I.hf - I.phaseAt) / 14; if (w < 1) drawBall(g, I.splashAt[0], I.splashAt[1], 1 - 0.5 * w, 1 - w); }
      else drawBall(g, b.x, b.y, 1);
      // particles
      for (i = 0; i < I.parts.length; i++) {
        var p = I.parts[i]; if (p.delay && p.t < p.delay) continue; var life = 1 - p.t / p.life;
        if (p.kind === 'ring') { var rr2 = p.size + (p.t / p.life) * 12; g.globalAlpha = life * 0.85; g.strokeStyle = p.color; g.lineWidth = p.wide || 0.9; g.beginPath(); g.arc(p.x, p.y, rr2, 0, TAU); g.stroke(); }
        else if (p.kind === 'confetti') { g.globalAlpha = Math.min(1, life * 2); g.save(); g.translate(p.x, p.y - (p.z || 0)); g.rotate((p.spin || 0) + p.t * 0.25); g.fillStyle = p.color; g.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9); g.restore(); }
        else { g.globalAlpha = Math.min(1, life * 1.6); blob(g, p.x, p.y - (p.z || 0), p.size, p.color); }
      }
      g.globalAlpha = 1;
      H.obs.forEach(function (ob) { var info = { P: P, hit: I.hitT[ob.id] == null ? 999 : I.hitT[ob.id], shadow: 'rgba(14,34,10,0.3)' }; try { if (ob.def.drawTop) ob.def.drawTop(g, ob.o, ft, info); else if (!ob.def.draw && ob.def.moving) drawGeneric(g, ob, ft, info, true); } catch (e) { } });
    }
    function drawScreenFx(g, t) {
      var H = I.H, s = I.cam.s, cs = toScreen(H.cup[0], H.cup[1]), f = I.L.field;
      // flag: pulled out while the ball sinks; faded when the ball is near the cup
      var b = I.ball, dx = b.x - H.cup[0], dy = b.y - H.cup[1], near = Math.sqrt(dx * dx + dy * dy) < 40 && (I.phase === 'aim' || I.phase === 'roll' || I.phase === 'settle');
      var lift = I.phase === 'sink' || I.phase === 'result' || I.phase === 'card' || I.phase === 'final' ? 1 : 0, sf = Math.min(s, 2.1) * Math.min(1, Math.max(0.35, (cs[1] - f.y - 6) / (34 * Math.min(s, 2.1))));
      if (!lift) { g.save(); g.globalAlpha = near ? 0.35 : 1; drawFlag(g, cs[0], cs[1], sf, t, 0); g.restore(); }
      // aim: pull line and power ring (screen px)
      if (I.phase === 'aim' && I.aimShown && I.aim.p > 0 && !I.cardOpen) {
        var bs = toScreen(b.x, b.y), a = I.aim.a * Math.PI / 360, wdx = Math.cos(a), wdy = Math.sin(a), c = I.cam, sx = (c.a * wdx + c.c * wdy) / c.s, sy = (c.b * wdx + c.d * wdy) / c.s, pw = I.aim.p / 100;   // unit vector on screen
        var col = pw < 0.5 ? 'rgb(' + Math.round(110 + 290 * pw) + ',225,90)' : 'rgb(255,' + Math.round(225 - 250 * (pw - 0.5)) + ',' + Math.round(90 - 60 * (pw - 0.5)) + ')';
        var br = BALL_R * s, L1 = br + 7, L2 = br + 7 + 22 + 58 * pw;
        g.save(); g.lineCap = 'round';
        g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 5; g.beginPath(); g.moveTo(bs[0] + sx * L1, bs[1] + sy * L1 + 1); g.lineTo(bs[0] + sx * L2, bs[1] + sy * L2 + 1); g.stroke();
        g.strokeStyle = col; g.lineWidth = 3.2; g.beginPath(); g.moveTo(bs[0] + sx * L1, bs[1] + sy * L1); g.lineTo(bs[0] + sx * L2, bs[1] + sy * L2); g.stroke();
        g.fillStyle = col; g.beginPath(); var hx = bs[0] + sx * (L2 + 7), hy = bs[1] + sy * (L2 + 7); g.moveTo(hx, hy); g.lineTo(hx - sx * 11 - sy * 6.5, hy - sy * 11 + sx * 6.5); g.lineTo(hx - sx * 11 + sy * 6.5, hy - sy * 11 - sx * 6.5); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1; g.stroke();
        // power ring around the ball
        var R = br + 3.5; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(bs[0], bs[1], R, 0, TAU); g.stroke();
        g.strokeStyle = col; g.lineWidth = 2.4; g.beginPath(); g.arc(bs[0], bs[1], R, -Math.PI / 2, -Math.PI / 2 + TAU * pw); g.stroke();
        if (I.drag) { g.save(); g.beginPath(); g.rect(f.x, f.y, f.w, f.h); g.clip(); var dl = Math.min(maxDrag(), Math.hypot(I.drag.x0 - I.drag.x, I.drag.y0 - I.drag.y)) * 0.6; g.setLineDash([4, 4]); g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(bs[0], bs[1]); g.lineTo(bs[0] - sx * (R + dl), bs[1] - sy * (R + dl)); g.stroke(); g.setLineDash([]); g.restore(); }
        var tx = bs[0] + R + 16, ty = bs[1] - R - 10;
        tx = clamp(tx, f.x + 18, f.x + f.w - 18); ty = clamp(ty, f.y + 10, f.y + f.h - 10);
        text(g, Math.round(I.aim.p) + '%', tx, ty, { size: 12, weight: 900, align: 'center', color: '#ffffff', ow: 3.5 });
        g.restore();
      }
      // score word pops over the cup
      I.pops.forEach(function (p) {
        var ps = toScreen(p.x, p.y), u = p.t / p.life, k = p.t < 10 ? easeOut(p.t / 10) * 1.12 : 1.12 - 0.12 * Math.min(1, (p.t - 10) / 10), al = u > 0.82 ? (1 - u) / 0.18 : 1;
        var sz = p.word.length > 9 ? 28 : 34, lift = Math.max(52, CUP_R * I.cam.s + 34);
        var y = clamp(ps[1] - lift - 12 * ease(u * 3), f.y + sz * 0.7 + 4, f.y + f.h - sz * 0.7), x = clamp(ps[0], f.x + 130, f.x + f.w - 130);
        if (ps[1] - lift < f.y + sz) y = clamp(ps[1] + lift, f.y + sz, f.y + f.h - sz * 0.7);
        g.save(); g.translate(x, y); g.scale(k, k); try { g.letterSpacing = '1.5px'; } catch (e) { }
        text(g, p.word, 0, 0, { size: sz, weight: 900, align: 'center', color: p.good ? '#ffe36b' : '#fff6dc', ow: 7, oc: p.good ? '#6b3a06' : '#1e2a20', font: SERIF, alpha: al });
        try { g.letterSpacing = '0px'; } catch (e) { }
        g.restore(); I.popRect = { name: 'scorePop', x: x - 130, y: y - sz * 0.7, w: 260, h: sz * 1.4 };
      });
      if (!I.pops.length) I.popRect = null;
    }
    function drawUI(g) {
      if (!I.H || !g) return;
      try {
        var L = I.L, H = I.H, v = I.view, u = P.ui, tot = 0, par = 0, played = 0;
        I.course.forEach(function (h, i) { if (I.scores[i] != null) { tot += I.scores[i]; par += h.par; played++; } });
        var stroke = I.phase === 'card' || I.phase === 'final' || I.phase === 'result' || I.phase === 'sink' ? (I.result ? I.result.strokes : I.strokes) : I.strokes;
        var intro = I.phase === 'intro' ? (I.hf / P.intro) : -1;
        if (!L.narrow) {
          var hp = L.holePanel; panel(g, hp.x, hp.y, hp.w, hp.h);
          text(g, 'HOLE', hp.x + 14, hp.y + 15, { size: 10.5 * u, weight: 800, color: '#e8c978' });
          var nw = text(g, String(I.hi + 1), hp.x + 14, hp.y + 34, { size: 24 * u, weight: 900, color: '#fff6dc', font: SERIF });
          var sw = text(g, '/' + I.course.length, hp.x + 16 + nw, hp.y + 38, { size: 12 * u, weight: 800, color: '#bfb69a' }), cx0 = hp.x + Math.max(62 * u, 26 + nw + sw);
          text(g, H.name, cx0, hp.y + 17, { size: 14 * u, weight: 800, color: '#fff6dc', maxW: hp.x + hp.w - 10 - cx0, font: SERIF });
          var pw2 = text(g, 'PAR ' + H.par, cx0, hp.y + 37, { size: 12 * u, weight: 900, color: '#9fe08a' });
          text(g, 'STROKE ' + stroke, cx0 + pw2 + 12 * u, hp.y + 37, { size: 12 * u, weight: 900, color: '#f6efd9', maxW: hp.x + hp.w - 10 - (cx0 + pw2 + 12 * u) });
          var sp = L.scorePanel; panel(g, sp.x, sp.y, sp.w, sp.h);
          text(g, 'TOTAL', sp.x + 14, sp.y + 15, { size: 10.5 * u, weight: 800, color: '#e8c978' });
          text(g, String(tot), sp.x + 14, sp.y + 35, { size: 22 * u, weight: 900, color: '#fff6dc', font: SERIF });
          text(g, played ? toParStr(tot - par) : 'E', sp.x + 62 * u, sp.y + 35, { size: 16 * u, weight: 900, color: tot - par < 0 ? '#9fe08a' : tot - par > 0 ? '#ffb38a' : '#f6efd9' });
          // the last holes' scores as chips
          var done = []; for (var q2 = 0; q2 <= I.hi; q2++) if (I.scores[q2] != null || q2 === I.hi) done.push(q2);
          var cx = sp.x + 100 * u, avail = sp.w - 104 * u, nchip = Math.max(0, Math.min(done.length, Math.floor(avail / (20 * u)))), list = done.slice(done.length - nchip);
          for (var ci = 0; ci < list.length; ci++) { var c = list[ci];
            var cr = { x: cx + ci * 20 * u, y: sp.y + 22 * u, w: 18 * u, h: 22 * u }, s2 = I.scores[c], d2 = s2 == null ? null : s2 - I.course[c].par;
            rr(g, cr.x, cr.y, cr.w, cr.h, 4); g.fillStyle = d2 == null ? 'rgba(255,255,255,0.08)' : d2 < 0 ? '#3f8f3a' : d2 > 0 ? '#9a4a2e' : '#4a5a4c'; g.fill();
            if (d2 == null) { g.lineWidth = 1; g.strokeStyle = 'rgba(232,201,120,0.8)'; g.stroke(); }
            text(g, String(c + 1), cr.x + cr.w / 2, cr.y - 6, { size: 8.5 * u, weight: 800, align: 'center', color: '#bfb69a' });
            text(g, s2 == null ? String(stroke) : String(s2), cr.x + cr.w / 2, cr.y + cr.h / 2 + 0.5, { size: 11.5 * u, weight: 900, align: 'center', color: '#fff6dc' });
          }
          drawHelp(g, L.help, false);
        } else {
          var st = L.strip; g.fillStyle = 'rgba(14,26,18,0.92)'; g.fillRect(st.x, st.y, st.w, st.h); g.fillStyle = 'rgba(232,201,120,0.75)'; g.fillRect(st.x, st.y + st.h - 1.5, st.w, 1.5);
          text(g, 'HOLE ' + (I.hi + 1) + '/' + I.course.length, st.x + 10, st.y + 17, { size: 12 * u, weight: 900, color: '#e8c978' });
          text(g, H.name, st.x + 10, st.y + 38, { size: 15 * u, weight: 800, color: '#fff6dc', font: SERIF, maxW: st.w * 0.46 });
          text(g, 'PAR ' + H.par + '   STROKE ' + stroke, st.x + st.w - 10, st.y + 17, { size: 12 * u, weight: 900, align: 'right', color: '#9fe08a' });
          text(g, 'TOTAL ' + tot + '  ' + (played ? toParStr(tot - par) : 'E'), st.x + st.w - 10, st.y + 38, { size: 13.5 * u, weight: 900, align: 'right', color: '#fff6dc' });
          var br = L.bar; g.fillStyle = 'rgba(14,26,18,0.92)'; g.fillRect(br.x, br.y, br.w, br.h); g.fillStyle = 'rgba(232,201,120,0.75)'; g.fillRect(br.x, br.y, br.w, 1.5);
          drawHelp(g, L.help, true);
        }
        button(g, L.btnCard, I.cardOpen ? 'Close card' : 'Score card', { hot: I.hot === 'card', size: 12 * u });
        if (L.btnAuto) button(g, L.btnAuto, I.auto ? 'Stop auto' : 'Autoplay', { hot: I.hot === 'auto', size: 12 * u, top: I.auto ? '#7a4a2a' : null, bottom: I.auto ? '#4e2c16' : null });
        if (intro >= 0) drawBanner(g, intro);
        if (I.phase === 'card' || I.phase === 'final' || I.cardOpen) drawCard(g);
      } catch (e) { if (root.console) console.error('mini-golf drawUI: ' + e.message); }
    }
    function helpText(narrow) {
      if (I.auto) return narrow ? ['Autoplay is putting for you.', 'Tap Stop auto to play.'] : 'Autoplay is putting for you. Press any key or Stop auto to play yourself.';
      if (I.phase === 'card') return narrow ? ['Tap the card', 'for the next hole'] : 'Z or tap the card: next hole.';
      return narrow ? ['Drag back from anywhere and', 'let go to putt'] : 'Drag back and let go to putt  \u00b7  Left / Right aim, Up / Down power, Z putts  \u00b7  C score card';
    }
    function drawHelp(g, r, narrow) {
      var h = helpText(narrow);
      if (narrow) { text(g, h[0], r.x, r.y + r.h * 0.3, { size: 12 * P.ui, weight: 700, color: '#e9e1c8', maxW: r.w }); text(g, h[1], r.x, r.y + r.h * 0.72, { size: 12 * P.ui, weight: 700, color: '#bfb69a', maxW: r.w }); }
      else { rr(g, r.x, r.y, r.w, r.h, 8); g.fillStyle = 'rgba(12,22,16,0.72)'; g.fill(); text(g, h, r.x + 12, r.y + r.h / 2 + 0.5, { size: 12 * P.ui, weight: 700, color: '#e9e1c8', maxW: r.w - 22 }); }
    }
    function drawBanner(g, u) {
      var L = I.L, b = L.banner, H = I.H, a = u < 0.15 ? u / 0.15 : u > 0.85 ? (1 - u) / 0.15 : 1, dy = (1 - easeOut(Math.min(1, u / 0.15))) * -10;
      g.save(); g.globalAlpha = clamp(a, 0, 1); g.translate(0, dy);
      if (L.narrow) { g.fillStyle = '#153222'; g.fillRect(b.x - 4, b.y - 3, b.w + 8, b.h + 6); }
      panel(g, b.x, b.y, b.w, b.h, { top: '#2e5a37', bottom: '#183522', blur: 12 });
      var sm = b.w < 300;
      text(g, 'HOLE ' + (I.hi + 1), b.x + 16, b.y + b.h / 2, { size: sm ? 15 : 18, weight: 900, color: '#ffe08a', font: SERIF });
      text(g, H.name, b.x + b.w / 2 + (sm ? 8 : 4), b.y + b.h / 2, { size: sm ? 16 : 21, weight: 700, align: 'center', color: '#fff6dc', font: SERIF, maxW: b.w - (sm ? 150 : 200) });
      rr(g, b.x + b.w - (sm ? 62 : 74), b.y + b.h / 2 - 12, sm ? 50 : 60, 24, 12); g.fillStyle = '#9fe08a'; g.fill();
      text(g, 'PAR ' + H.par, b.x + b.w - (sm ? 37 : 44), b.y + b.h / 2 + 0.5, { size: sm ? 11.5 : 13, weight: 900, align: 'center', color: '#173b1c' });
      g.restore();
    }
    function cardRect() {
      var v = I.view, n = I.course.length, W = Math.min(480 * P.ui, v.w - 20), avail = v.h - 20, rowH = clamp((avail - 96) / (n + 2), 13, 24), h = 96 + (n + 2) * rowH;
      return { x: v.x + (v.w - W) / 2, y: v.y + Math.max(10, (v.h - h) / 2), w: W, h: h, rowH: rowH };
    }
    function drawCard(g) {
      var r = cardRect(), v = I.view, n = I.course.length, final = I.phase === 'final', rh = r.rowH, fs = clamp(rh * 0.56, 9.5, 13.5);
      g.save(); g.fillStyle = 'rgba(6,14,8,0.55)'; g.fillRect(v.x, v.y, v.w, v.h);
      g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 18; g.shadowOffsetY = 4; rr(g, r.x, r.y, r.w, r.h, 10); g.fillStyle = '#f5edd5'; g.fill(); g.shadowColor = 'transparent';
      g.lineWidth = 1.2; g.strokeStyle = '#b9a879'; g.stroke();
      g.save(); rr(g, r.x, r.y, r.w, r.h, 10); g.clip(); g.fillStyle = '#2f6b3a'; g.fillRect(r.x, r.y, r.w, 40); g.fillStyle = '#e8c978'; g.fillRect(r.x, r.y + 40, r.w, 2); g.restore();
      text(g, final ? 'ROUND COMPLETE' : 'SCORE CARD', r.x + 16, r.y + 20, { size: 17, weight: 900, color: '#fff6dc', font: SERIF, maxW: r.w * 0.55 });
      text(g, opt.courseName || 'Fernbrook Green', r.x + r.w - 16, r.y + 21, { size: 12, weight: 700, align: 'right', color: '#cfe8c4', maxW: r.w * 0.38, italic: true, font: SERIF });
      var cols = [{ k: 'HOLE', x: 0.08, a: 'center' }, { k: 'NAME', x: 0.16, a: 'left' }, { k: 'PAR', x: 0.66, a: 'center' }, { k: 'SCORE', x: 0.79, a: 'center' }, { k: '+/-', x: 0.92, a: 'center' }];
      var y0 = r.y + 52;
      cols.forEach(function (c) { text(g, c.k, r.x + r.w * c.x, y0 + rh / 2 - 2, { size: 10, weight: 900, align: c.a, color: '#7a6a44' }); });
      var tot = 0, par = 0; I.cardRowsDrawn = [];
      for (var i = 0; i < n; i++) {
        var h = I.course[i], y = y0 + rh * (i + 1), s = I.scores[i], cur = i === I.hi && !final, fresh = cur && (I.phase === 'card') && s != null;
        if (cur) { g.fillStyle = 'rgba(232,201,120,0.38)'; g.fillRect(r.x + 8, y, r.w - 16, rh); } else if (i % 2) { g.fillStyle = 'rgba(120,100,60,0.08)'; g.fillRect(r.x + 8, y, r.w - 16, rh); }
        g.fillStyle = 'rgba(120,100,60,0.25)'; g.fillRect(r.x + 8, y + rh - 1, r.w - 16, 1);
        var cy = y + rh / 2 + 0.5;
        text(g, String(i + 1), r.x + r.w * 0.08, cy, { size: fs, weight: 900, align: 'center', color: '#3b3322' });
        text(g, h.name, r.x + r.w * 0.16, cy, { size: fs, weight: 700, color: '#3b3322', maxW: r.w * 0.44, font: SERIF });
        text(g, String(h.par), r.x + r.w * 0.66, cy, { size: fs, weight: 800, align: 'center', color: '#3b3322' });
        if (s != null) {
          tot += s; par += h.par; var d = s - h.par, pk = fresh ? 1 + 0.35 * Math.max(0, 1 - (I.hf - I.cardAt) / 16) : 1;
          g.save(); g.translate(r.x + r.w * 0.79, cy); g.scale(pk, pk);
          if (d < 0 || s === 1) { g.strokeStyle = '#2f7d34'; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, rh * 0.38, 0, TAU); g.stroke(); }
          else if (d > 0) { g.strokeStyle = '#a2472a'; g.lineWidth = 1.3; g.strokeRect(-rh * 0.36, -rh * 0.36, rh * 0.72, rh * 0.72); }
          text(g, String(s), 0, 0, { size: fs * 1.1, weight: 900, align: 'center', color: '#1d3f8a', italic: true, font: SERIF });
          g.restore();
          text(g, toParStr(d), r.x + r.w * 0.92, cy, { size: fs, weight: 900, align: 'center', color: d < 0 ? '#2f7d34' : d > 0 ? '#a2472a' : '#5a5040' });
        } else text(g, '\u2013', r.x + r.w * 0.79, cy, { size: fs, weight: 700, align: 'center', color: '#b0a280' });
        I.cardRowsDrawn.push(h.id);
      }
      var yt = y0 + rh * (n + 1) + 4;
      g.fillStyle = '#2f6b3a'; g.fillRect(r.x + 8, yt, r.w - 16, rh + 2);
      text(g, 'TOTAL', r.x + r.w * 0.16, yt + rh / 2 + 1, { size: fs, weight: 900, color: '#fff6dc' });
      var allPar = 0; I.course.forEach(function (h) { allPar += h.par; });
      text(g, String(allPar), r.x + r.w * 0.66, yt + rh / 2 + 1, { size: fs, weight: 900, align: 'center', color: '#fff6dc' });
      text(g, String(tot), r.x + r.w * 0.79, yt + rh / 2 + 1, { size: fs * 1.1, weight: 900, align: 'center', color: '#ffe08a' });
      text(g, tot ? toParStr(tot - par) : 'E', r.x + r.w * 0.92, yt + rh / 2 + 1, { size: fs, weight: 900, align: 'center', color: '#ffe08a' });
      var msg = final ? (opt.finalHint || 'Well played!') : I.auto ? 'Next hole in a moment\u2026' : 'Z or tap: next hole', cardHot = I.phase === 'card' || final;
      if (I.cardOpen && !cardHot) msg = 'Z, X or tap: back to the hole';
      text(g, msg, r.x + r.w / 2, r.y + r.h - 18, { size: 12, weight: 800, align: 'center', color: '#6b5a34', maxW: r.w - 30 });
      g.restore();
    }

    /* reading */
    function anchor(id) {
      if (!I.H) return null; var s = I.cam.s, p, w;
      if (id === 'ball') { p = toScreen(I.ball.x, I.ball.y); w = BALL_R * 2 * s; return { x: p[0], y: p[1], cy: p[1], left: p[0] - w / 2, top: p[1] - w / 2, w: w, h: w, footY: p[1] + w / 2, visible: true, id: 'ball' }; }
      if (id === 'cup') { p = toScreen(I.H.cup[0], I.H.cup[1]); w = CUP_R * 2 * s; return { x: p[0], y: p[1], cy: p[1], left: p[0] - w / 2, top: p[1] - w / 2, w: w, h: w, footY: p[1] + w / 2, visible: true, id: 'cup' }; }
      for (var i = 0; i < I.H.obs.length; i++) {
        var ob = I.H.obs[i]; if (ob.id !== id) continue;
        var bx = ob.def.box ? ob.def.box(ob.o) : { x: ob.o.x - 8, y: ob.o.y - 8, w: 16, h: 16 }, a = toScreen(bx.x, bx.y), b = toScreen(bx.x + bx.w, bx.y + bx.h);
        var l = Math.min(a[0], b[0]), t2 = Math.min(a[1], b[1]), ww = Math.abs(b[0] - a[0]), hh = Math.abs(b[1] - a[1]); p = toScreen(ob.o.x, ob.o.y);
        return { x: p[0], y: p[1], cy: p[1], left: l, top: t2, w: ww, h: hh, footY: t2 + hh, visible: true, id: id };
      }
      return null;
    }
    function unitRects() {
      if (!I.H) return [];
      var out = [], a = anchor('ball'), c = anchor('cup');
      out.push({ id: 'ball', x: a.left, y: a.top, w: a.w, h: a.h });
      var fh = 30 * Math.min(I.cam.s, 2.1); out.push({ id: 'cup', x: c.left, y: c.top - fh, w: Math.max(c.w, 16 * Math.min(I.cam.s, 2.1)), h: c.h + fh });
      I.H.obs.forEach(function (ob) { var r = anchor(ob.id); if (r) out.push({ id: ob.id, x: r.left, y: r.top, w: r.w, h: r.h }); });
      return out;
    }
    function uiRects() {
      if (!I.L) return [];
      var L = I.L, out = [];
      function add(name, r) { if (r) out.push({ name: name, x: r.x, y: r.y, w: r.w, h: r.h }); }
      if (L.narrow) { add('top', L.strip); add('bottom', L.bar); } else { add('holePanel', L.holePanel); add('scorePanel', L.scorePanel); add('help', L.help); }
      add('cardButton', L.btnCard); add('autoButton', L.btnAuto);
      if (I.phase === 'intro') add('banner', L.banner);
      if (I.phase === 'card' || I.phase === 'final' || I.cardOpen) add('card', cardRect());
      if (I.popRect) out.push(I.popRect);
      return out;
    }
    function state() {
      var tot = 0, par = 0; I.course.forEach(function (h, i) { if (I.scores[i] != null) { tot += I.scores[i]; par += h.par; } });
      return { hole: I.hi, holes: I.course.length, holeId: I.H ? I.H.id : null, name: I.H ? I.H.name : null, par: I.H ? I.H.par : 0, strokes: I.strokes, penalties: I.penalties, phase: I.phase, frame: I.hf,
        ball: I.ball ? { x: +I.ball.x.toFixed(3), y: +I.ball.y.toFixed(3), moving: I.phase === 'roll' } : null, aim: { a: Math.round(I.aim.a), p: Math.round(I.aim.p) },
        total: tot, toPar: tot - par, scores: I.course.map(function (h, i) { return I.scores[i] == null ? null : I.scores[i]; }), card: I.phase === 'card' || I.phase === 'final' || I.cardOpen,
        auto: I.auto, ended: I.ended ? { total: I.ended.total, toPar: I.ended.toPar } : null, result: I.result ? I.result.word : null, plan: I.bot ? I.bot.src : null, rotated: I.cam ? I.cam.rot : false };
    }
    function actors() {
      if (!I.H) return [];
      var a = anchor('ball'), c = anchor('cup'), out = [{ id: 'ball', x: Math.round(a.x), y: Math.round(a.y), noFace: true, vx: I.phase === 'roll' ? Math.round(I.ball.vx) : 0, note: I.phase }, { id: 'cup', x: Math.round(c.x), y: Math.round(c.y), noFace: true }];
      I.H.obs.forEach(function (ob) { var r = anchor(ob.id); if (r) out.push({ id: ob.id, x: Math.round(r.x), y: Math.round(r.y), noFace: true }); });
      return out;
    }

    var api = {
      version: VERSION, start: start, update: update, drawScene: drawScene, drawUI: drawUI, draw: function (g) { drawScene(g); drawUI(g); },
      key: key, hold: hold, pointer: pointer, setView: setView, setAuto: function (on) { I.auto = !!on; I.bot = null; if (!on) I.aim.p = Math.max(I.aim.p, 0); },
      auto: function () { return I.auto; }, shoot: function (a, p) { if (I.phase === 'aim') I.pending = { a: a, p: p }; else return false; return true; },
      next: next, setEffects: function (o) { if (o && 'bumps' in o) FX.bumps = !!o.bumps; }, openCard: function (on) { I.cardOpen = on == null ? !I.cardOpen : !!on; },
      anchor: anchor, unitRects: unitRects, uiRects: uiRects, fieldRect: function () { var f = I.L.field; return { x: f.x, y: f.y, w: f.w, h: f.h }; },
      toScreen: toScreen, toWorld: toWorld, camera: function () { var c = I.cam; return { s: c.s, rot: c.rot, a: c.a, b: c.b, c: c.c, d: c.d, e: c.e, f: c.f }; },
      state: state, actors: actors, events: function () { return I.events.slice(); }, shots: function () { return I.shots.slice(); },
      hole: function () { return I.H ? I.H.def : null; }, holeIndex: function () { return I.hi; }, course: function () { return I.course.slice(); }, scores: function () { return I.scores.slice(); },
      types: function () { return types; }, params: function () { var o = {}; for (var q in P) o[q] = P[q]; return o; },
      setParams: function (o) { for (var q in o) if (q in DEFAULTS) P[q] = num(o[q], P[q]); if (I.H) { var hi = I.hi; I.H = compile(I.course[hi], types, P); I.cacheKey = ''; I.bot = null; I.previewKey = ''; } layout(); },
      cardRows: function () { return I.cardRowsDrawn.slice(); }, audit: function () { return { outside: I.audit.outside, checks: I.audit.checks }; },
      // the shot search and the physics for this instance's types and parameters
      solve: function (hole, o) { var def = typeof hole === 'number' ? I.course[hole] : hole || (I.H && I.H.def); return solve(compile(def, types, P), o); },
      simulate: function (from, shot, o) { return simulate(I.H, from, shot, o); },
      phase: function () { return I.phase; }, frame: function () { return I.hf; },
      _internal: I
    };
    return api;
  }
