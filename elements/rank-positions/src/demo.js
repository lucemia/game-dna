/* A-24 rank-positions demo: a candle-lit crypt skirmish, four heroes against four foes, each side in ranks 1-4.
 * Everything rank-related goes through GameDNA_RankPositions (the module): which skills are usable from where, which
 * targets light up, push / pull / swap / lunge moves, closing up after a fall. Damage numbers are the demo's own.
 * Fixed 60 Hz step; ?t=<ms>&freeze=1 fast-forwards the same steps with autoplay and draws one frame.
 * ASCII only (non-ASCII glyphs are written as \u escapes). */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search);
  var STEP = 1000 / 60, W = 960, H = 540, GROUND = 432;
  var FREEZE_AT = Q.has('t') ? Math.max(0, +Q.get('t') || 0) : null, FROZEN = FREEZE_AT != null && Q.get('freeze') === '1';
  var SET = window.RANK_SKILLSET, Kit = window.GameDNA_DemoKit, GR = window.GameDNA_RankPositions;
  var SKIN = window.GameDNA_Skin ? window.GameDNA_Skin.resolve('gothic') : null;
  var cv = document.getElementById('cv'), g = cv.getContext('2d');
  var P = { fallen: Q.get('fallen') === 'corpse' ? 'corpse' : 'close', plates: Q.get('plates') || 'always', slideMs: +(Q.get('slide') || 340), auto: Q.get('auto') !== '0' || FROZEN };
  var MUTANT = Q.get('mutant') || '';

  /* ---------- content ---------- */
  var HEROES = [
    { id: 'blade', cls: 'blade', art: 'sword', name: 'Blade', hp: 46, spd: 5 },
    { id: 'lancer', cls: 'lancer', art: 'spear', name: 'Lancer', hp: 40, spd: 6 },
    { id: 'archer', cls: 'archer', art: 'archer', name: 'Archer', hp: 32, spd: 7 },
    { id: 'occultist', cls: 'occultist', art: 'mage', name: 'Occultist', hp: 30, spd: 4 }
  ];
  var FOES = {
    ghoul: { cls: 'ghoul', art: 'skeleton', name: 'Bone Ghoul', hp: 22, spd: 3 },
    cultist: { cls: 'cultist', art: 'cultist', name: 'Cultist', hp: 10, spd: 8 },
    imp: { cls: 'imp', art: 'imp', name: 'Ember Imp', hp: 15, spd: 2 },
    wolf: { cls: 'wolf', art: 'wolf', name: 'Grave Wolf', hp: 16, spd: 9 }
  };
  var WAVES = [['ghoul', 'cultist', 'wolf', 'imp'], ['wolf', 'ghoul', 'cultist', 'imp'], ['cultist', 'wolf', 'imp', 'ghoul']];
  var POW = { cleave: 10, 'shield-bash': 6, pierce: 9, hook: 5, charge: 11, longshot: 9, volley: 6, 'point-blank': 8, 'hex-bolt': 9, 'grave-pull': 5,
    rend: 6, 'bone-ram': 4, 'bone-toss': 5, knife: 5, chant: 5, drag: 3, claw: 5, cinder: 5, bite: 6, pounce: 7, bandage: 9, mend: 11 };
  // the opening turns under autoplay: they show a push, a front-rank foe with greyed skills, a pull, a lunge, an area
  // hit and a two-rank pull before the speed order takes over
  var SCRIPT = [
    { actor: 'blade', skill: 'shield-bash', target: 'e:ghoul' },
    { actor: 'e:cultist', skill: 'knife', target: 'blade' },
    { actor: 'lancer', skill: 'hook', target: 'e:imp' },
    { actor: 'e:wolf', skill: 'pounce', target: 'lancer' },
    { actor: 'archer', skill: 'volley', target: null },
    { actor: 'e:imp', skill: 'cinder', target: 'archer' },
    { actor: 'occultist', skill: 'grave-pull', target: 'e:imp' },
    { actor: 'e:ghoul', skill: 'bone-toss', target: 'blade' },
    { actor: 'blade', skill: 'cleave', target: 'e:cultist' }
  ];
  // desktop: the whole 960 x 540 stage. Phone (stage under 600 CSS px): ranks stand 84 apart instead of 104 and the
  // camera shows only the band around the two lines, so the fighters are about 25 % larger on a 390 px screen
  var HERO_SPOTS = [], FOE_SPOTS = [], VIEW = { x: 0, y: 0, w: W, h: H }, PHONE = false;
  function layoutFor(cssW) {
    PHONE = cssW < 600; VIEW = PHONE ? { x: 92, y: 40, w: 776, h: 480 } : { x: 0, y: 0, w: W, h: H };
    var sp = PHONE ? 84 : 104, h0 = PHONE ? 414 : 404, f0 = PHONE ? 546 : 556;
    HERO_SPOTS = [0, 1, 2, 3].map(function (i) { return { x: h0 - i * sp, y: GROUND }; });
    FOE_SPOTS = [0, 1, 2, 3].map(function (i) { return { x: f0 + i * sp, y: GROUND }; });
  }
  layoutFor(innerWidth > 600 ? 900 : innerWidth);
  var HEIGHT = 150;

  /* ---------- state ---------- */
  var S, rp, ACT = {}, pops = [], DUST = [], FX = [], sparks = [], last = '', clockMs = 0;
  // ranged skills fly a projectile from the user to each target between the swing and the hit
  var PROJ = { longshot: 'arrow', volley: 'arrow', 'point-blank': 'arrow', 'bone-toss': 'arrow', cinder: 'fire', 'hex-bolt': 'hex', 'grave-pull': 'hex', chant: 'hex' };
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

  function newRun() {
    S = { wave: 0, units: {}, order: [], turn: null, queue: [], script: SCRIPT.slice(), banner: null, rnd: rng(+(Q.get('seed') || 7)), turnNo: 0, dying: [], result: null, sel: { skill: null, target: null } };
    rp = GR.create({
      ranks: 4, skills: SET.skills, skin: SKIN || undefined,
      params: { fallen: P.fallen, corpseActs: 6, slideMs: P.slideMs, plates: P.plates, ui: uiScale() },
      anchor: anchorOf, uiRects: function () { return []; },
      onMove: function (m) { var A = ACT[m.id]; if (A && (m.kind === 'push' || m.kind === 'pull')) A.play('hurt', { dur: Math.max(260, P.slideMs) }); }
    });
    if (MUTANT === 'nogate') { var u0 = rp.usable; rp.usable = function (a, s) { var r = u0(a, s); if (r.why === 'rank') return { ok: true, why: '' }; return r; }; }
    HEROES.forEach(function (h) { S.units[h.id] = mkUnit(h, 'party', h.id); });
    rp.line('party', HEROES.map(function (h) { return h.id; }), { reset: true });
    startWave(0);
  }
  function mkUnit(spec, side, id) {
    var u = { id: id, side: side, spec: spec, name: spec.name, cls: spec.cls, art: spec.art, hp: spec.hp, maxHp: spec.hp, barHp: spec.hp, guard: false, dead: false, deadAt: -1, alpha: 1 };
    var a = Kit.actor(spec.art, { h: HEIGHT * Kit.rel(spec.art) }); a.loop('idle'); ACT[id] = a; u.face = side === 'party' ? 1 : -1;
    return u;
  }
  function startWave(w) {
    S.wave = w; S.result = null; S.queue = [];
    Object.keys(S.units).forEach(function (id) { if (S.units[id].side === 'foes') { delete S.units[id]; delete ACT[id]; } });
    var ids = WAVES[w % WAVES.length].map(function (k) { var id = 'e:' + k; S.units[id] = mkUnit(FOES[k], 'foes', id); return id; });
    rp.line('foes', ids, { reset: true });
    HEROES.forEach(function (h) { var u = S.units[h.id]; if (u.dead) { u.dead = false; u.alpha = 1; ACT[h.id].reset(); ACT[h.id].loop('idle'); rp.revive(h.id); } u.hp = u.barHp = u.maxHp; u.guard = false; });
    rp.line('party', HEROES.map(function (h) { return h.id; }));
    S.banner = { txt: w === 0 ? 'The Crypt Stirs' : 'Wave ' + (w + 1), sub: 'Each side holds ranks 1 - 4', t0: clockMs, dur: 1600 };
    S.turn = null; S.nextAt = clockMs + 1500; S.enterT0 = clockMs;
  }
  function unit(id) { return S.units[id] || null; }
  function living(side) { return rp.order(side).filter(function (id) { var u = unit(id); return u && !u.dead && !rp.isCorpse(id); }); }
  function spotsOf(side) { return side === 'party' ? HERO_SPOTS : FOE_SPOTS; }
  // while two fighters pass each other the one making way steps toward the viewer and the mover steps back, so they
  // read as walking around each other instead of melting together
  var ENTER_MS = 1300;
  function entering(u) { return u.side === 'foes' && S.enterT0 != null && clockMs - S.enterT0 < ENTER_MS; }
  function placeOf(id) {
    var u = unit(id); if (!u) return null;
    var p = rp.place(id, spotsOf(u.side)) || spotsOf(u.side)[0], m = rp.moving(id), x = p.x, y = p.y;
    if (u.side === 'foes' && S.enterT0 != null) { var ek = Math.min(1, (clockMs - S.enterT0) / ENTER_MS); x += (1 - (1 - Math.pow(1 - ek, 3))) * (480 + 60 * rp.rank(id)); }
    if (m && !u.dead) {
      var bell = Math.sin(Math.PI * m.k);
      if (m.kind === 'make-way' || m.kind === 'close') y -= 9 * bell;            // steps behind (further from the viewer)
      else y += 9 * bell;                                                         // the mover passes in front
    }
    return { x: x, y: y, leap: m && m.kind === 'self' && !u.dead && !ACT[id].rigged ? Math.sin(Math.PI * m.k) * 58 : 0, back: m && (m.kind === 'make-way' || m.kind === 'close') ? Math.sin(Math.PI * m.k) : 0 };
  }
  function anchorOf(id) {
    var u = unit(id), p = placeOf(id), A = ACT[id]; if (!u || !p || !A || entering(u)) return null;
    var b = A.box(p.x, p.y, { h: HEIGHT * Kit.rel(u.art) });
    return { x: p.x, footY: p.y, top: b.y, w: Math.max(48, b.w) };
  }
  function uiScale() { var w = cv.clientWidth || W; return Math.max(3, Math.min(5.4, 1950 / Math.max(300, w))) * (PHONE ? VIEW.w / W * 1.1 : 1); }

  /* ---------- turns ---------- */
  function nextActor() {
    if (S.script.length && P.auto) { var s = S.script[0]; if (unit(s.actor) && !unit(s.actor).dead) return s.actor; S.script = []; }
    for (var guard = 0; guard < 20; guard++) {
      if (!S.queue.length) S.queue = living('party').concat(living('foes')).sort(function (a, b) { return unit(b).spec.spd - unit(a).spec.spd || (a < b ? -1 : 1); });
      var id = S.queue.shift(); if (id && unit(id) && !unit(id).dead && rp.rank(id)) return id;
    }
    return null;
  }
  function chooseFor(id) {
    var u = unit(id), list = SET.classes[u.cls].skills, rnd = S.rnd;
    if (S.script.length && S.script[0].actor === id) { var sc = S.script.shift(); var ok = rp.usable(id, sc.skill).ok; if (ok) return { skill: sc.skill, target: sc.target }; }
    var usable = list.filter(function (s) { return rp.usable(id, s).ok; });
    var hurt = living(u.side).filter(function (a) { return unit(a).hp < unit(a).maxHp * 0.5; });
    var heal = usable.filter(function (s) { var k = rp.skill(s); return k.side === 'ally' && !k.swap; });
    if (heal.length && hurt.length && rnd() < 0.8) { var tl = rp.targets(id, heal[0]).filter(function (t) { return hurt.indexOf(t) >= 0; }); if (tl.length) return { skill: heal[0], target: tl[0] }; }
    usable = usable.filter(function (s) { var k = rp.skill(s); return k.side === 'foe' || (k.swap && rnd() < 0.15) || (k.side === 'self' && u.hp < u.maxHp * 0.3); });
    if (!usable.length) {
      var pl = rp.plan(id, list);
      if (pl.skill) return { skill: pl.skill, target: pl.target };
      return { skill: 'shift', target: pl.shift || (rp.rank(id) > 1 ? -1 : 1) };
    }
    var mv = usable.filter(function (s) { var k = rp.skill(s); return k.push || k.pull || k.self; });
    var pick = mv.length && rnd() < 0.4 ? mv[Math.floor(rnd() * mv.length)] : usable[Math.floor(rnd() * usable.length)];
    var ts = rp.targets(id, pick).slice().sort(function (a, b) { return unit(a).hp - unit(b).hp; });
    return { skill: pick, target: rp.skill(pick).swap ? ts[ts.length - 1] : ts[0] || null };
  }
  function beginTurn() {
    var id = nextActor(); if (!id) return;
    S.turnNo++;
    var u = unit(id), manual = u.side === 'party' && !P.auto;
    S.turn = { actor: id, t0: clockMs, manual: manual, skill: null, target: null, phase: manual ? 'choose' : 'aim', hitDone: false };
    unit(id).guard = false;
    if (manual) { var first = SET.classes[u.cls].skills.filter(function (s) { return rp.usable(id, s).ok; })[0] || null; selectSkill(first); }
    else { var c = chooseFor(id); S.turn.skill = c.skill; S.turn.target = c.target; }
    say(u.name + "'s turn");
  }
  function selectSkill(sk) {
    var T = S.turn; if (!T) return;
    T.skill = sk; T.target = null;
    if (sk && sk !== 'shift') { var tl = rp.targets(T.actor, sk); var k = rp.skill(sk); T.target = k.side === 'self' ? T.actor : tl.length ? tl[0] : null; }
    renderBar(true);
  }
  function confirmTurn() {
    var T = S.turn; if (!T || T.phase !== 'choose' || !T.skill) return;
    if (T.skill !== 'shift' && !rp.usable(T.actor, T.skill).ok) return;
    T.phase = 'act'; T.t0 = clockMs - 700;
  }
  function stepTurn() {
    var T = S.turn; if (!T) return;
    var tt = clockMs - T.t0, u = unit(T.actor), A = ACT[T.actor];
    if (T.phase === 'choose') { rp.aim(T.actor, T.skill === 'shift' ? null : T.skill, T.skill === 'shift' ? null : T.target); return; }
    if (T.phase === 'aim') { rp.aim(T.actor, T.skill === 'shift' ? null : T.skill, tt >= 380 ? T.target : null); if (tt >= 700) T.phase = 'act'; return; }
    if (T.phase === 'act') {
      if (!T.dashed && !T.hitDone) rp.aim(T.actor, T.skill === 'shift' ? null : T.skill, T.skill === 'shift' ? null : T.target); else rp.aim(null);
      var k = T.skill === 'shift' ? null : rp.skill(T.skill), lunge = k && k.self < 0;
      if (lunge && !T.dashed && tt >= 700) {
        // a lunge (the user's own step forward) dashes first and strikes on arrival
        T.dashed = true; T.res = rp.act(T.actor, T.skill, T.target, { defer: true });
        if (T.res.ok) { rp.commit(T.res); T.dashEnd = clockMs + Math.max(200, P.slideMs * 1.25); } else T.dashEnd = clockMs;
      }
      if (!T.animDone && tt >= 700 && (!lunge || clockMs >= T.dashEnd)) {
        T.animDone = true; T.hitT = clockMs + 230;
        var pk = k && k.side === 'foe' ? PROJ[T.skill] : null;
        if (pk) (k.aoe ? rp.targets(T.actor, T.skill) : [T.target]).forEach(function (tid) { if (tid != null) FX.push({ kind: pk, from: T.actor, to: tid, t0: clockMs + 50, dur: 180 }); });
        if (k && k.side === 'foe') A.play(A.rigged && u.art === 'mage' ? 'cast' : 'attack', { dur: 560 });
        else if (k && k.side === 'ally') A.play(A.rigged ? 'cast' : 'guard', { dur: 560 });
        else if (k) A.play('guard', { dur: 520 });
      }
      if (!T.hitDone && T.animDone && clockMs >= (T.skill === 'shift' ? T.t0 + 720 : T.hitT)) { T.hitDone = true; T.hitAt = clockMs; resolve(T); }
      if (T.hitDone && clockMs - T.hitAt > 350) { rp.aim(null); T.phase = 'settle'; }
      return;
    }
    if (T.phase === 'settle') {
      var busy = rp.state().moving.length || S.dying.length || pops.some(function (p) { return clockMs - p.t0 < 500; });
      if (!busy && clockMs - T.hitAt > 800) { S.turn = null; S.nextAt = clockMs + 260; endCheck(); }
    }
  }
  function resolve(T) {
    var u = unit(T.actor);
    if (T.skill === 'shift') { var r0 = rp.act(T.actor, 'shift', T.target); say(u.name + (T.target < 0 ? ' steps forward' : ' falls back') + (r0.moves.length ? '' : ' (no room)')); return; }
    var r = T.res || rp.act(T.actor, T.skill, T.target, { defer: true }), k = rp.skill(T.skill), nm = k ? k.name : T.skill;
    if (!r.ok) { say(u.name + ': ' + nm + ' refused (' + r.why + ')'); return; }
    var hits = r.hit.map(function (id) { return unit(id).name; }).join(', ');
    r.hit.forEach(function (id) {
      var t = unit(id); if (!t || t.dead) return;
      if (k.side === 'foe') {
        var dmg = (POW[T.skill] || 5) + Math.floor(S.rnd() * 3); if (t.guard) dmg = Math.max(1, dmg >> 1);
        t.hp = Math.max(0, t.hp - dmg); popNum(id, String(dmg), 'damage');
        FX.push({ kind: PROJ[T.skill] ? 'burst' : 'slash', to: id, t0: clockMs, dur: 300, col: PROJ[T.skill] === 'fire' ? '#ffb040' : PROJ[T.skill] === 'hex' ? '#c890ff' : '#fff2d0', dir: u.side === 'party' ? 1 : -1 });
        if (!ACT[id].busy() || !rp.moving(id)) ACT[id].play('hurt', { dur: 320 });
        if (t.hp <= 0) { t.dead = true; t.deadAt = clockMs; S.dying.push(id); ACT[id].play('hurt', { dur: 520 }); LOG.push(Math.round(clockMs) + ' fall ' + id); }
      } else if (k.side === 'ally') { if (!k.swap) { var h = Math.min(t.maxHp - t.hp, POW[T.skill] || 8); t.hp += h; popNum(id, '+' + h, 'heal'); FX.push({ kind: 'heal', to: id, t0: clockMs, dur: 700 }); } }
      else { t.guard = true; popNum(id, 'Brace', 'miss'); }
    });
    rp.commit(r, function (id) { return !!unit(id) && !unit(id).dead; });   // moves after the damage: a fighter who fell is not shoved
    var mv = r.moves.filter(function (m) { return m.kind === 'push' || m.kind === 'pull' || m.kind === 'swap' || m.kind === 'self'; })[0];
    var tail = mv ? ' \u2014 ' + unit(mv.id).name + ' ' + (mv.kind === 'push' ? 'pushed' : mv.kind === 'pull' ? 'pulled' : 'moves') + ' to rank ' + mv.to : '';
    say(u.name + ' \u2022 ' + nm + (k.side === 'self' ? '' : ' \u2192 ' + hits) + tail);
  }
  function endCheck() {
    if (!living('foes').length) { S.result = 'win'; S.banner = { txt: 'Victory', sub: 'The line held', t0: clockMs, dur: 2400 }; S.nextAt = clockMs + 2600; }
    else if (!living('party').length) { S.result = 'lose'; S.banner = { txt: 'The Party Falls', sub: 'The crypt keeps them', t0: clockMs, dur: 2400 }; S.nextAt = clockMs + 2600; }
  }
  function popNum(id, str, kind) { var a = anchorOf(id); if (!a) return; pops.push({ id: id, str: str, kind: kind, t0: clockMs, x: a.x, y: a.top - 6 }); }
  var LOG = window.__log = [];
  function say(s) { last = s; LOG.push(Math.round(clockMs) + ' ' + s); if (LOG.length > 400) LOG.shift(); }

  /* ---------- step ---------- */
  function step() {
    clockMs += STEP;
    rp.update(STEP);
    // falls: let the down pose play, then the line closes (or the corpse stays)
    S.dying = S.dying.filter(function (id) { if (clockMs - unit(id).deadAt >= (P.fallen === 'corpse' ? 660 : 960)) { rp.fall(id); return false; } return true; });
    if (S.result && clockMs >= S.nextAt) {
      if (S.result === 'win') startWave(S.wave + 1); else { ACT = {}; newRun(); }
    } else if (!S.result && !S.turn && clockMs >= S.nextAt) beginTurn();
    else if (S.turn) stepTurn();
    Object.keys(S.units).forEach(function (id) {
      var u = S.units[id], A = ACT[id], m = rp.moving(id), vx = 0, base = u.side === 'party' ? 1 : -1;
      if (m && m.kind !== 'push' && m.kind !== 'pull' && !u.dead) {
        var sp = spotsOf(u.side), dx = (sp[Math.min(3, Math.round(m.to) - 1)].x - sp[Math.min(3, Math.max(0, Math.round(m.from) - 1))].x);
        vx = dx / Math.max(0.12, P.slideMs / 1000 * (0.75 + 0.25 * Math.abs(m.to - m.from))) * 1.1;
      }
      if (entering(u)) vx = -400;
      u.vx = vx;
      if (vx && !A.busy()) { if (A.rigged) A.walk(vx); u.face = vx > 0 ? 1 : -1; } else { if (!A.busy() && A.info().loop !== 'idle' && !u.dead) A.loop('idle'); u.face = base; }
      if ((vx || (m && (m.kind === 'push' || m.kind === 'pull'))) && !u.dead && Math.round(clockMs / STEP) % 4 === 0) { var pp = placeOf(id); DUST.push({ x: pp.x - (vx > 0 ? 18 : vx < 0 ? -18 : 0), y: pp.y, t0: clockMs, s: 0.7 + ((id.length * 7 + Math.round(clockMs)) % 5) / 10 }); }
      if (u.dead && (P.fallen === 'close' || !rp.rank(id)) && clockMs - u.deadAt > 760) u.alpha = Math.max(0, u.alpha - STEP / 200);
      A.update(STEP, { vx: vx, facing: u.face });
      if (u.barHp !== u.hp) { u.barHp += (u.hp - u.barHp) * 0.12; if (Math.abs(u.barHp - u.hp) < 0.2) u.barHp = u.hp; }
    });
    pops = pops.filter(function (p) { return clockMs - p.t0 < 950; });
    FX = FX.filter(function (f) { return clockMs - f.t0 < f.dur + 20; });
    DUST = DUST.filter(function (d) { return clockMs - d.t0 < 520; });
  }

  /* ---------- draw ---------- */
  var DPR = 1, UI = 3, BARS = [];
  function fit() {
    var box = document.getElementById('stage');
    cv.style.width = '0px'; cv.style.height = '0px';
    var w = Math.max(280, box.clientWidth); layoutFor(w); var h = Math.round(w * VIEW.h / VIEW.w);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    DPR = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.round(w * DPR); cv.height = Math.round(h * DPR);
    UI = uiScale(); if (rp) rp.set({ ui: UI });
    renderBar(true);
    if (FROZEN && S && S.frozenDone) render();   // a resize clears the canvas: draw the frozen frame again
  }
  function render() {
    var s = cv.width / VIEW.w;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#07050a'; g.fillRect(0, 0, cv.width, cv.height);
    g.setTransform(s, 0, 0, s, -VIEW.x * s, -VIEW.y * s);
    scene();
    rp.drawGround(g);
    drawDust();
    var ids = Object.keys(S.units).sort(function (a, b) { var A = placeOf(a) || { x: 0, y: 0 }, B = placeOf(b) || { x: 0, y: 0 }; return ((unit(a).dead ? 0 : 1) - (unit(b).dead ? 0 : 1)) || (A.y - B.y) || (Math.abs(B.x - 480) - Math.abs(A.x - 480)); });
    ids.forEach(drawUnit);
    drawFx();
    rp.draw(g);
    BARS = []; ids.forEach(drawBar);
    drawPops();
    caption();
    banner();
    window.__frozen = FROZEN;
  }
  function scene() {
    Kit.backdrop(g, 'ruins-night', { x: 0, y: 0, w: W, h: H, groundY: GROUND - 6 });
    // gothic grade: darker, colder sky; warm candle pools near the floor
    var v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(8,4,14,0.72)'); v.addColorStop(0.55, 'rgba(14,6,16,0.42)'); v.addColorStop(1, 'rgba(6,3,8,0.66)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    var t = clockMs;
    Kit.sprite(g, 'brazier', 480, GROUND - 22, { h: 76, shadow: true });
    Kit.sprite(g, 'lamp', 36, GROUND - 40, { h: 170 }); Kit.sprite(g, 'lamp', 924, GROUND - 40, { h: 170 });
    var r = g.createRadialGradient(480, GROUND - 30, 10, 480, GROUND - 30, 330); r.addColorStop(0, 'rgba(255,150,70,0.20)'); r.addColorStop(1, 'rgba(255,120,60,0)');
    g.fillStyle = r; g.fillRect(0, 0, W, H);
    Kit.flame(g, 480, GROUND - 92, 70, t); Kit.flame(g, 36, GROUND - 170, 46, t + 300); Kit.flame(g, 924, GROUND - 170, 46, t + 700);
    var vg = g.createRadialGradient(480, 300, 220, 480, 300, 620); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.62)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
  }
  /* painted fighters are drawn from cleaned copies of the kit art: the hard grey ground strip baked under their feet
     is removed (low-saturation dark pixels in the bottom rows), and the soft ellipse shadow is drawn in code like the
     heroes'. Same anchor maths as the kit: feet at (x, footY), body height h. */
  var CLEAN = {};
  function cleanArt(done) {
    var ART = window.GameDNA_DemoKitArt || { sprites: {} }, keys = Object.keys(ART.sprites).filter(function (k) { return /^(archer|skeleton|cultist|wolf|imp)(@left|@right)?$/.test(k); }), left = keys.length;
    if (!left) return done();
    keys.forEach(function (k) {
      var A = ART.sprites[k], im = new Image();
      im.onload = function () {
        var c = document.createElement('canvas'); c.width = im.width; c.height = im.height; var q = c.getContext('2d'); q.drawImage(im, 0, 0);
        try {
          var y0 = Math.max(0, Math.floor(A.baseline - A.bodyH * 0.1)), d = q.getImageData(0, y0, c.width, c.height - y0), px = d.data;
          for (var i = 0; i < px.length; i += 4) {
            var r = px[i], gg = px[i + 1], bb = px[i + 2], mx = Math.max(r, gg, bb), mn = Math.min(r, gg, bb), sat = mx ? (mx - mn) / mx : 0;
            if (px[i + 3] && sat < 0.3 && mx < 140) px[i + 3] = 0;
          }
          q.putImageData(d, 0, y0);
        } catch (e) { }
        CLEAN[k] = c; if (--left === 0) done();
      };
      im.onerror = function () { if (--left === 0) done(); };
      im.src = A.src;
    });
  }
  var TINTS = [], TDEPTH = 0;   // one scratch layer per nesting level (a hit flash inside a darkened step-behind)
  // draw fn() into a scratch layer the size of box (logical px), tint it, and paste it back (no translucent ghosts)
  function tinted(box, col, amt, fn, op, pasteA) {
    var T = g.getTransform(), sc = T.a, w = Math.ceil(box.w * sc) + 4, h = Math.ceil(box.h * sc) + 4;
    var TINT = TINTS[TDEPTH] || (TINTS[TDEPTH] = document.createElement('canvas'));
    if (TINT.width < w) TINT.width = w; if (TINT.height < h) TINT.height = h;
    var q = TINT.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.clearRect(0, 0, w, h);
    q.setTransform(sc, 0, 0, sc, -box.x * sc + 2, -box.y * sc + 2);
    TDEPTH++; try { fn(q); } finally { TDEPTH--; }
    q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = col; q.globalAlpha = amt; q.fillRect(0, 0, w, h);
    q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); if (op) g.globalCompositeOperation = op; if (pasteA != null) g.globalAlpha *= pasteA;
    g.drawImage(TINT, 0, 0, w, h, T.e + box.x * sc - 2, T.f + box.y * sc - 2, w, h); g.restore();
  }
  /* generated poses (art/gen): attack, hit and fallen frames for the painted fighters, each painted facing the way it
     fights (foes left, the archer right); when a fighter faces the other way the kit sprite is used */
  var POSEIMG = {}, POSESEEN = window.__poses = {};   // art:pose -> frames drawn (the demo check reads it)
  function loadPoses(done) {
    var R = window.RANK_POSES || {}, list = [];
    Object.keys(R).forEach(function (k) { Object.keys(R[k].poses).forEach(function (n) { list.push([k, n]); }); });
    var left = list.length; if (!left) return done();
    list.forEach(function (kn) {
      var im = new Image(); im.onload = im.onerror = function () { if (im.naturalWidth) (POSEIMG[kn[0]] = POSEIMG[kn[0]] || {})[kn[1]] = im; if (--left === 0) done(); };
      im.src = R[kn[0]].poses[kn[1]].src;
    });
  }
  function poseOf(u, A, face) {
    var R = window.RANK_POSES && window.RANK_POSES[u.art]; if (!R || A.rigged || (face > 0 ? 'right' : 'left') !== R.face) return null;
    var n = null, c = A.info();
    if (u.dead && sinkOf(u) > 0) n = 'down';
    else if (c.anim === 'attack' && c.k > 0.1 && c.k < 0.82) n = 'attack';
    else if (c.anim === 'hurt' && c.k < 0.97) n = 'hit';
    return n && POSEIMG[u.art] && POSEIMG[u.art][n] && MUTANT !== 'noposes' ? n : null;
  }
  function paintedDraw(ctx, u, A, x, footY, o) {
    var ART = window.GameDNA_DemoKitArt, M = Kit.meta(u.art) || {}, want = o.face > 0 ? 'right' : 'left', key = u.art + '@' + want, flip = false;
    if (!CLEAN[key] || !ART.sprites[key]) { key = u.art; flip = want !== (M.facing || 'right'); }
    var img = CLEAN[key], S2 = ART.sprites[key]; if (!img || !S2) return;
    var pose = poseOf(u, A, o.face);
    if (pose) {
      var R = window.RANK_POSES[u.art], PS = R.poses[pose], hh = HEIGHT * Kit.rel(u.art), psc = hh / R.bodyH, X0 = A._xf();
      if (pose === 'down') psc = Math.min(psc, 112 / PS.w);          // the fallen body stays inside its own slot
      var dx = pose === 'down' ? 0 : X0.dx * hh * o.face * (pose === 'attack' ? 0.8 : 1);
      if (window.__spriteTrace && o.shadow !== false) window.__spriteTrace.push({ id: u.art, x: x, footY: footY, h: hh, facing: want, native: M.facing || 'right', flipX: false, variant: want, pose: pose });
      if (o.shadow !== false || pose === 'down') POSESEEN[u.art + ':' + pose] = (POSESEEN[u.art + ':' + pose] || 0) + 1;
      if (o.shadow !== false && pose !== 'down') Kit.shadow(ctx, x + dx, footY + hh * 0.012, PS.w * psc * 0.36, Math.max(1.5, hh * 0.05), 0.5);
      ctx.save(); ctx.globalAlpha *= (o.alpha == null ? 1 : o.alpha);
      ctx.translate(x + dx, footY - (pose === 'down' ? -2 : (o.leap || 0))); ctx.rotate((o.lean || 0) * o.face);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(POSEIMG[u.art][pose], -PS.cx * psc, -PS.baseline * psc, PS.w * psc, PS.h * psc);
      ctx.restore();
      return;
    }
    if (window.__spriteTrace && o.shadow !== false) window.__spriteTrace.push({ id: u.art, x: x, footY: footY, h: HEIGHT * Kit.rel(u.art), facing: want, native: M.facing || 'right', flipX: flip, variant: key !== u.art ? want : null });
    var h = HEIGHT * Kit.rel(u.art), sc = h / S2.bodyH, X = A._xf(), f = o.face, lift = (M.hover || 0) * h - X.dy * h + (o.leap || 0);
    var alpha = (o.alpha == null ? 1 : o.alpha) * (o.down ? 1 : X.a), w = S2.bodyW / S2.bodyH * h;
    if (o.shadow !== false) Kit.shadow(ctx, x, footY + h * 0.012, w * 0.42 * (1 - Math.min(0.5, (o.leap || 0) / (h * 3))), Math.max(1.5, h * 0.05), 0.5 * alpha);
    ctx.save(); ctx.globalAlpha *= alpha;
    ctx.translate(x + X.dx * h * f, footY - lift); ctx.rotate((X.rot + (o.lean || 0)) * f); ctx.scale((flip ? -1 : 1) * (1 - X.sq * 0.7), 1 + X.sq);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -S2.cx * sc, -S2.baseline * sc, S2.w * sc, S2.h * sc);
    ctx.restore();
  }
  // how far a fallen fighter has sunk (0 standing .. 1 a low pile at its feet): 450 ms after the hit, over 300 ms
  function sinkOf(u) { return u.dead ? Math.max(0, Math.min(1, (clockMs - u.deadAt - 450) / 300)) : 0; }
  function drawUnit(id) {
    var u = unit(id), p = placeOf(id), A = ACT[id]; if (!u || !p || u.alpha <= 0) return;
    var h = HEIGHT * Kit.rel(u.art), m = rp.moving(id), sink = sinkOf(u);
    var lean = u.vx && !A.rigged ? 0.07 * Math.sign(u.vx) * u.face : 0;
    var box = { x: p.x - h * 1.3, y: p.y - h * 1.6 - (p.leap || 0), w: h * 2.6, h: h * 1.6 + (p.leap || 0) + 2 };   // ends 2 px under the feet: the pile never sinks below the ground
    var drawIt = function (ctx) {
      if (sink > 0 && !poseOf(u, A, u.face)) {
        // squash toward the feet and narrow it to its own slot (a heap, not a tipped sticker)
        // the body tips over backwards (away from the enemy) and lies on the floor, kept inside its own slot
        var bw = A.box(p.x, p.y, { h: h }).w, fit = 1 - (1 - Math.min(1, 84 / h)) * sink, back = u.face > 0 ? -1 : 1;
        ctx.translate(p.x - back * h * 0.5 * fit * sink, p.y - bw * 0.18 * fit * sink); ctx.rotate(back * 1.5 * sink); ctx.scale(fit, fit); ctx.translate(-p.x, -p.y);
      }
      if (A.rigged) A.draw(ctx, p.x, p.y, { h: h, facing: u.face, flash: sink > 0 ? 0 : 'auto', alpha: 1, shadow: sink > 0 ? false : undefined });
      else {
        paintedDraw(ctx, u, A, p.x, p.y, { face: u.face, alpha: 1, leap: p.leap, lean: lean, down: true, shadow: sink > 0 ? false : undefined });
        var fl = sink > 0 ? 0 : A.hurtFlash(); if (fl > 0) paintedFlash(ctx, u, A, p, fl, lean);
      }
    };
    g.save(); g.globalAlpha = u.alpha;
    if (sink > 0) {
      Kit.shadow(g, p.x, p.y + 2, 46, 8, 0.5 * u.alpha);
      tinted(box, '#140c12', 0.62 * sink, drawIt);
      if (rp.isCorpse(id)) candle(p.x + (u.side === 'party' ? 40 : -40), p.y + 2, id);
    } else if (p.back > 0.05 && !A.rigged) tinted(box, '#0c0810', 0.3 * p.back, drawIt);
    else drawIt(g);
    g.restore();
  }
  function paintedFlash(ctx, u, A, p, fl, lean) {
    var h = HEIGHT * Kit.rel(u.art), box = { x: p.x - h * 1.3, y: p.y - h * 1.6 - (p.leap || 0), w: h * 2.6, h: h * 1.75 + (p.leap || 0) };
    // an additive white glow over the solid body: the fighter never turns see-through
    tinted(box, '#fff4e0', 0.55, function (q) { paintedDraw(q, u, A, p.x, p.y, { face: u.face, alpha: u.alpha, leap: p.leap, lean: lean, shadow: false }); }, 'lighter', fl * 0.3);
  }
  function candle(x, y, id) {
    var seed = id.length * 7 + id.charCodeAt(2), fl = 1 + Math.sin(clockMs / 90 + seed) * 0.12, cy = y - 14;
    Kit.shadow(g, x, y + 1, 9, 3, 0.5);
    var cg = g.createLinearGradient(x - 3, 0, x + 3, 0); cg.addColorStop(0, '#efe2c4'); cg.addColorStop(0.6, '#c9b48e'); cg.addColorStop(1, '#8a7656');
    g.fillStyle = cg; g.beginPath(); g.moveTo(x - 3.2, y); g.lineTo(x - 3, cy); g.quadraticCurveTo(x, cy - 2, x + 3, cy); g.lineTo(x + 3.2, y); g.closePath(); g.fill();
    g.fillStyle = 'rgba(240,228,200,0.9)'; g.beginPath(); g.ellipse(x - 1.2, cy + 4, 1.1, 3, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2a1a10'; g.fillRect(x - 0.5, cy - 3, 1, 2.5);
    g.fillStyle = '#ffcf70'; g.beginPath(); g.ellipse(x, cy - 6, 2.3, 4.6 * fl, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff4d0'; g.beginPath(); g.ellipse(x, cy - 5.2, 1, 2.2 * fl, 0, 0, Math.PI * 2); g.fill();
    Kit.flame(g, x, cy - 6, 30, clockMs + seed * 50);
  }
  function partnerOf(T) {
    if (!T || T.skill !== 'shift') return null;
    var ord = rp.order(unit(T.actor).side), r = rp.rank(T.actor) - 1 + (T.target < 0 ? -1 : 1);
    return r >= 0 && r < ord.length ? ord[r] : null;
  }
  // step forward / back preview: a two-way arrow on the floor between the two places and a ring on the partner
  function drawStepPreview() {
    var T = S.turn; if (!T || T.phase !== 'choose' || T.skill !== 'shift') return;
    var pt = partnerOf(T), a = anchorOf(T.actor), b = pt && anchorOf(pt); if (!a || !b) return;
    var y = GROUND + 6, x0 = Math.min(a.x, b.x) + 14, x1 = Math.max(a.x, b.x) - 14, pulse = 0.75 + 0.25 * Math.sin(clockMs / 160);
    g.save(); g.globalAlpha = pulse; g.lineCap = 'round'; g.lineJoin = 'round';
    [['rgba(10,5,8,0.9)', 7], ['#e8be5c', 3.5]].forEach(function (st) {
      g.strokeStyle = st[0]; g.fillStyle = st[0]; g.lineWidth = st[1];
      g.beginPath(); g.moveTo(x0 + 8, y); g.lineTo(x1 - 8, y); g.stroke();
      [[x0, 1], [x1, -1]].forEach(function (e) { g.beginPath(); g.moveTo(e[0], y); g.lineTo(e[0] + 11 * e[1], y - 7); g.lineTo(e[0] + 11 * e[1], y + 7); g.closePath(); g.fill(); g.stroke(); });
    });
    g.strokeStyle = '#e8be5c'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(b.x, GROUND + 2, 34, 9, 0, 0, Math.PI * 2); g.stroke();
    g.restore();
  }
  function fxPoint(id, k) { var a = anchorOf(id); if (!a) return null; return { x: a.x, y: a.footY - (a.footY - a.top) * k }; }
  function drawFx() {
    drawStepPreview();
    FX.forEach(function (f) {
      var age = clockMs - f.t0; if (age < 0) return; var k = Math.min(1, age / f.dur);
      if (f.kind === 'arrow' || f.kind === 'fire' || f.kind === 'hex') {
        if (k >= 1) return;
        var A0 = fxPoint(f.from, 0.62), B0 = fxPoint(f.to, 0.5); if (!A0 || !B0) return;
        var arc = f.kind === 'arrow' ? 30 : 14, x = A0.x + (B0.x - A0.x) * k, y = A0.y + (B0.y - A0.y) * k - Math.sin(Math.PI * k) * arc;
        var dx = B0.x - A0.x, dy = (B0.y - A0.y) - Math.cos(Math.PI * k) * Math.PI * arc, ang = Math.atan2(dy, dx);
        g.save(); g.translate(x, y); g.rotate(ang);
        if (f.kind === 'arrow') {
          g.strokeStyle = 'rgba(255,240,200,0.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-60, 0); g.lineTo(-20, 0); g.stroke();
          g.strokeStyle = '#3a2416'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(-24, 0); g.lineTo(8, 0); g.stroke();
          g.strokeStyle = '#d8b27a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-24, 0); g.lineTo(8, 0); g.stroke();
          g.fillStyle = '#e8e8f0'; g.strokeStyle = '#2a1a10'; g.lineWidth = 1; g.beginPath(); g.moveTo(14, 0); g.lineTo(5, -4); g.lineTo(5, 4); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = '#c8402a'; g.beginPath(); g.moveTo(-24, 0); g.lineTo(-30, -5); g.lineTo(-20, 0); g.lineTo(-30, 5); g.closePath(); g.fill();
        } else {
          var c1 = f.kind === 'fire' ? ['rgba(255,250,220,1)', 'rgba(255,170,60,0.95)', 'rgba(220,60,20,0)'] : ['rgba(250,235,255,1)', 'rgba(190,120,255,0.95)', 'rgba(90,30,160,0)'];
          for (var i = 4; i >= 1; i--) { g.globalAlpha = 0.18 * (5 - i); g.fillStyle = c1[1]; g.beginPath(); g.arc(-i * 9, 0, 9 - i * 1.4, 0, Math.PI * 2); g.fill(); }
          g.globalAlpha = 1; var rg = g.createRadialGradient(0, 0, 0, 0, 0, 15); rg.addColorStop(0, c1[0]); rg.addColorStop(0.45, c1[1]); rg.addColorStop(1, c1[2]);
          g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 15, 0, Math.PI * 2); g.fill();
        }
        g.restore(); return;
      }
      var P = fxPoint(f.to, f.kind === 'heal' ? 0.35 : 0.55); if (!P) return;
      g.save();
      if (f.kind === 'slash') {
        // two quick crossing cuts and a spray of sparks away from the attacker
        var e = 1 - Math.pow(1 - k, 3), a = k < 0.6 ? 1 : (1 - k) / 0.4;
        g.globalAlpha = a; g.lineCap = 'round';
        [[-0.9, 0], [0.75, 70]].forEach(function (c, i) {
          var kk = Math.max(0, Math.min(1, (age - c[1]) / 120)); if (kk <= 0) return;
          g.save(); g.translate(P.x, P.y); g.rotate(c[0]);
          g.strokeStyle = 'rgba(255,170,90,0.5)'; g.lineWidth = 13; g.beginPath(); g.moveTo(-40, 0); g.lineTo(-40 + 80 * kk, 0); g.stroke();
          g.strokeStyle = 'rgba(30,10,8,0.6)'; g.lineWidth = 7; g.beginPath(); g.moveTo(-40, 0); g.lineTo(-40 + 80 * kk, 0); g.stroke();
          g.strokeStyle = f.col; g.lineWidth = 4.5; g.beginPath(); g.moveTo(-40, 0); g.lineTo(-40 + 80 * kk, 0); g.stroke();
          g.restore();
        });
        for (var j = 0; j < 7; j++) { var an = (j / 7 - 0.5) * 1.6 + (f.dir > 0 ? 0 : Math.PI), r0 = 10 + 30 * e, r1 = r0 + 10 * (1 - k);
          g.strokeStyle = j % 2 ? '#ffd890' : '#fff6e0'; g.lineWidth = 2; g.beginPath(); g.moveTo(P.x + Math.cos(an) * r0, P.y + Math.sin(an) * r0); g.lineTo(P.x + Math.cos(an) * r1, P.y + Math.sin(an) * r1); g.stroke(); }
      } else if (f.kind === 'burst') {
        var e2 = 1 - Math.pow(1 - k, 2), a2 = 1 - k;
        var rg2 = g.createRadialGradient(P.x, P.y, 0, P.x, P.y, 34 * e2 + 8); rg2.addColorStop(0, 'rgba(255,255,240,' + a2 + ')'); rg2.addColorStop(0.4, f.col); rg2.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalAlpha = a2; g.fillStyle = rg2; g.beginPath(); g.arc(P.x, P.y, 34 * e2 + 8, 0, Math.PI * 2); g.fill();
        g.globalAlpha = a2; g.strokeStyle = f.col; g.lineWidth = 3; g.beginPath(); g.arc(P.x, P.y, 14 + 34 * e2, 0, Math.PI * 2); g.stroke();
      } else if (f.kind === 'heal') {
        for (var m = 0; m < 6; m++) { var ph = (m * 0.17 + k) % 1, hx = P.x + Math.sin(m * 2.1) * 22, hy = P.y - ph * 70, ha = Math.sin(Math.PI * ph) * (1 - k * 0.6);
          g.globalAlpha = ha; g.fillStyle = '#9ef0a8'; g.fillRect(hx - 1.5, hy - 6, 3, 12); g.fillRect(hx - 6, hy - 1.5, 12, 3); }
      }
      g.restore();
    });
  }
  function drawDust() {
    DUST.forEach(function (d) {
      var k = Math.max(0, Math.min(1, (clockMs - d.t0) / 520)), r = Math.max(0.5, (5 + 16 * k) * d.s), a = 0.32 * (1 - k);
      var gr = g.createRadialGradient(d.x, d.y - r * 0.3, 0, d.x, d.y - r * 0.3, r); gr.addColorStop(0, 'rgba(150,128,110,' + a + ')'); gr.addColorStop(1, 'rgba(120,100,90,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(d.x, d.y - r * 0.3, r, r * 0.55, 0, 0, Math.PI * 2); g.fill();
    });
  }
  function drawBar(id) {
    var u = unit(id), a = anchorOf(id); if (!u || !a || u.dead) return;
    // a bar fades out while another fighter of its side passes close by (swaps, lunges, making way)
    var dmin = 1e9; Object.keys(S.units).forEach(function (o) { var v = unit(o); if (o === id || v.side !== u.side || v.dead) return; var b = placeOf(o); if (b) dmin = Math.min(dmin, Math.abs(b.x - a.x)); });
    var fade = MUTANT === 'nofade' ? 1 : Math.max(0, Math.min(1, (dmin - 70) / 22)); if (fade <= 0) return;
    var w = 62, h = Math.max(5, 1.6 * UI), x = Math.round(a.x - w / 2), y = Math.round(spotsOf(u.side)[0].y + 3 * UI + 8 * UI);
    g.save(); g.globalAlpha = fade; BARS.push({ id: id, x: x - 2, y: y - 2, w: w + 4, h: h + 4, a: fade });
    g.fillStyle = 'rgba(8,4,8,0.9)'; g.fillRect(x - 2, y - 2, w + 4, h + 4);
    g.fillStyle = '#2a1a1c'; g.fillRect(x, y, w, h);
    var f = Math.max(0, u.barHp / u.maxHp), col = u.side === 'party' ? (f < 0.3 ? '#e0a040' : '#6cbf72') : '#c43a30';
    g.fillStyle = col; g.fillRect(x, y, w * f, h);
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x, y, w * f, Math.max(1, h * 0.3));
    if (u.guard) { g.fillStyle = '#9cc0e6'; g.fillRect(x + w + 4, y - 1, 3, h + 2); }
    g.restore();
  }
  function drawPops() {
    pops.forEach(function (p) {
      var an = anchorOf(p.id), px = an ? an.x : p.x;
      var age = clockMs - p.t0, k = age / 950, y = Math.max(VIEW.y + 46 + 8 * UI, p.y) - 26 * (1 - Math.pow(1 - Math.min(1, age / 500), 3)), a = k < 0.75 ? 1 : (1 - k) / 0.25;
      if (SKIN && SKIN.number) {
        g.save(); g.globalAlpha = a; g.translate(px, y); g.scale(UI * 0.95, UI * 0.95);
        try { SKIN.number(g, p.str, 0, 0, { kind: p.kind === 'heal' ? 'heal' : p.kind === 'miss' ? 'miss' : 'damage', align: 'center', baseline: 'bottom', age: age, life: 950, scale: p.kind === 'miss' ? 0.6 : 1 }); } catch (e) { }
        g.restore();
      }
    });
  }
  function textOut(str, x, y, size, col, align) {
    g.font = '700 ' + size + 'px ' + (SKIN && SKIN.fonts ? SKIN.fonts.ui.family : 'Georgia, serif'); g.textAlign = align || 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = Math.max(2, size * 0.16); g.strokeStyle = 'rgba(6,3,5,0.95)'; g.strokeText(str, x, y); g.fillStyle = col; g.fillText(str, x, y);
  }
  function caption() {
    var T = S.turn; if (!T || (T.phase === 'settle' && clockMs - T.hitAt > 700)) return;
    var u = unit(T.actor), k = T.skill && T.skill !== 'shift' ? rp.skill(T.skill) : null;
    var title = u.name + (T.skill === 'shift' ? (T.target < 0 ? ' \u2022 Step forward' : ' \u2022 Step back') : k ? ' \u2022 ' + k.name : ' \u2022 choosing');
    var fs = 6.2 * UI, ps = rp.pipsSize({ scale: UI * 0.9 }), tw = (g.font = '700 ' + fs + 'px Georgia', g.measureText(title).width);
    var CX = VIEW.x + VIEW.w / 2, w = Math.max(tw, ps.w, 220) + 10 * UI, h = fs + ps.h + 9 * UI, x = Math.round(CX - w / 2), y = Math.round(VIEW.y + 8);
    if (SKIN) { g.save(); g.translate(x, y); g.scale(UI / 2, UI / 2); try { SKIN.frame(g, { x: 0, y: 0, w: w / (UI / 2), h: h / (UI / 2) }, { role: 'banner', team: u.side === 'party' ? 'a' : 'b' }); } catch (e) { } g.restore(); }
    else { g.fillStyle = 'rgba(20,12,14,0.9)'; g.fillRect(x, y, w, h); }
    textOut(title, CX, y + 3.5 * UI + fs / 2, fs, u.side === 'party' ? '#f2d78e' : '#f0a08a');
    if (k) rp.drawPips(g, T.skill, Math.round(CX - ps.w / 2), Math.round(y + 5 * UI + fs), { actor: T.animDone || T.dashed ? undefined : T.actor, scale: UI * 0.9 });
    else if (T.skill === 'shift') { var pt = partnerOf(T); textOut(pt ? 'swaps places with ' + unit(pt).name : 'no one to swap with', CX, Math.round(y + 5 * UI + fs + ps.h / 2), 4.6 * UI, '#d8ccae'); }
  }
  function banner() {
    var B = S.banner; if (!B) return; var age = clockMs - B.t0; if (age > B.dur) return;
    var a = Math.min(1, age / 250, (B.dur - age) / 350);
    g.save(); g.globalAlpha = a;
    var y = Math.round(VIEW.y + VIEW.h * 0.36), gr = g.createLinearGradient(0, y - 60, 0, y + 60); gr.addColorStop(0, 'rgba(10,4,8,0)'); gr.addColorStop(0.5, 'rgba(10,4,8,0.78)'); gr.addColorStop(1, 'rgba(10,4,8,0)');
    g.fillStyle = gr; g.fillRect(0, y - 70, W, 140);
    textOut(B.txt.toUpperCase(), VIEW.x + VIEW.w / 2, y - 10, 14 * UI, S.result === 'lose' ? '#e0584a' : '#e8c46a');
    textOut(B.sub, VIEW.x + VIEW.w / 2, y + 7 * UI, 6 * UI, '#d8ccae');
    g.restore();
  }

  /* ---------- skill bar (DOM) ---------- */
  var barKey = '', REFUSED_AT = -1e9;
  function rankText(arr) { if (!arr.length) return '-'; return arr.length > 1 && arr[arr.length - 1] - arr[0] === arr.length - 1 ? arr[0] + '-' + arr[arr.length - 1] : arr.join(','); }
  function renderBar(force) {
    var el = document.getElementById('skills'); if (!el || !S) return;
    var T = S.turn, id = T ? T.actor : null, u = id && unit(id);
    var key = id + '|' + (T && T.skill) + '|' + (T && T.target) + '|' + (id ? rp.rank(id) : 0) + '|' + P.auto + '|' + (T && T.phase) + '|' + UI;
    if (!force && key === barKey) return;
    if (!force && clockMs - REFUSED_AT < 1600) return;     // let the refusal line stay readable for a moment
    barKey = key;
    var head = document.getElementById('who');
    el.classList.toggle('idle', !u);
    if (!u) { head.textContent = S.result ? (S.result === 'win' ? 'Victory: the next wave forms up' : 'The party fell: a new run starts') : 'Waiting for the next turn'; return; }
    var mine = u.side === 'party';
    head.innerHTML = '<b>' + u.name + '</b> stands at <b>rank ' + rp.rank(id) + '</b> \u2014 ' + (mine ? (T.manual ? 'pick a skill, then a lit target' : 'autoplay is choosing (press any key or tap to take over)') : 'an enemy turn: its skills obey the same ranks');
    el.innerHTML = '';
    SET.classes[u.cls].skills.forEach(function (sk, i) {
      var k = rp.skill(sk), us = rp.usable(id, sk), b = document.createElement('button');
      b.className = 'sk' + (us.ok ? '' : ' off') + (T.skill === sk ? ' on' : ''); b.disabled = !mine || !T.manual;
      b.setAttribute('aria-pressed', T.skill === sk ? 'true' : 'false');
      var why = us.ok ? 'Use ' + rankText(k.use) + (k.side === 'self' ? ' \u2022 self' : ' \u2022 hits ' + (k.side === 'ally' ? 'allies ' : '') + rankText(k.hits)) : us.why === 'rank' ? 'Needs rank ' + rankText(k.use) + ' (at ' + rp.rank(id) + ')' : 'No target in reach';
      var move = k.push ? 'Push ' + k.push : k.pull ? 'Pull ' + k.pull : k.self ? (k.self < 0 ? 'Lunge ' + -k.self : 'Step back ' + k.self) : k.swap ? 'Swap' : k.aoe ? 'All in reach' : '';
      b.innerHTML = '<span class="kn">' + (mine ? '<kbd>' + (i + 1) + '</kbd>' : '') + k.name + '</span><canvas></canvas><span class="kw">' + why + '</span>' + (move ? '<span class="km">' + move + '</span>' : '');
      var c = b.querySelector('canvas'), sc = PHONE ? 2.3 : 3, sz = rp.pipsSize({ scale: sc }), dp = Math.min(3, window.devicePixelRatio || 1);
      c.width = Math.ceil((sz.w + 6) * dp); c.height = Math.ceil((sz.h + 6) * dp); c.style.width = (sz.w + 6) + 'px'; c.style.height = (sz.h + 6) + 'px';
      var cg = c.getContext('2d'); cg.setTransform(dp, 0, 0, dp, 0, 0); rp.drawPips(cg, sk, 3, 3, { actor: id, scale: sc });
      b.addEventListener('click', function () { if (!us.ok) { refuse(b, u.name + ' cannot use ' + k.name + ' from rank ' + rp.rank(id) + ' (use ' + rankText(k.use) + ')'); return; } selectSkill(sk); });
      el.appendChild(b);
    });
    if (mine) ['forward', 'back'].forEach(function (d, i) {
      var b = document.createElement('button'), dir = d === 'forward' ? -1 : 1, r = rp.rank(id), n = rp.order('party').length, can = dir < 0 ? r > 1 : r < n;
      b.className = 'sk shift' + (can ? '' : ' off') + (T.skill === 'shift' && T.target === dir ? ' on' : ''); b.disabled = !T.manual;
      b.innerHTML = '<span class="kn"><kbd>' + (i ? 'E' : 'Q') + '</kbd>Step ' + d + '</span><span class="kw">' + (can ? 'Swap places with rank ' + (r + dir) : dir < 0 ? 'Already at the front' : 'Already at the back') + '</span>';
      b.addEventListener('click', function () { if (can) { S.turn.skill = 'shift'; S.turn.target = dir; renderBar(true); } else refuse(b, u.name + (dir < 0 ? ' is already at the front' : ' is already at the back')); });
      el.appendChild(b);
    });
    // keep six card places so the page below never jumps between turns
    while (el.children.length < 6) { var ph = document.createElement('div'); ph.className = 'sk ph'; el.appendChild(ph); }
  }

  /* ---------- input ---------- */
  function refuse(b, msg) {
    say(msg); var n = document.getElementById('now'); if (n) n.textContent = msg;
    var wh = document.getElementById('who'); if (wh) { wh.innerHTML = '<b class="no">' + msg + '</b>'; barKey = ''; REFUSED_AT = clockMs; }
    if (b) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
  }
  function takeOver() { if (P.auto) { P.auto = false; S.script = []; syncControls(); if (S.turn && unit(S.turn.actor).side === 'party' && S.turn.phase === 'aim') { S.turn.manual = true; S.turn.phase = 'choose'; selectSkill(S.turn.skill); } } }
  function setAuto(on) {
    P.auto = on; syncControls();
    var T = S.turn;
    if (on && T && T.manual && T.phase === 'choose') { var c = chooseFor(T.actor); T.manual = false; T.skill = c.skill; T.target = c.target; T.phase = 'aim'; T.t0 = clockMs - 380; renderBar(true); }
  }
  function cycleTarget(d) {
    var T = S.turn; if (!T || T.phase !== 'choose' || !T.skill || T.skill === 'shift') return;
    var tl = rp.targets(T.actor, T.skill); if (!tl.length) return;
    var i = tl.indexOf(T.target); T.target = tl[(i + d + tl.length) % tl.length]; renderBar(true);
  }
  addEventListener('keydown', function (e) {
    var k = e.key; if (e.target && /INPUT|SELECT/.test(e.target.tagName)) return;
    if (k === 'p' || k === 'P') { setAuto(!P.auto); return; }
    var game = /^[1-6qeQEzZxX]$|Arrow|Enter|^ $|Escape/.test(k); if (!game) return;
    e.preventDefault(); takeOver();
    var T = S.turn; if (!T || T.phase !== 'choose') return;
    var list = SET.classes[unit(T.actor).cls].skills;
    if (k >= '1' && k <= '4' && list[+k - 1]) { if (rp.usable(T.actor, list[+k - 1]).ok) selectSkill(list[+k - 1]); else refuse(document.querySelectorAll('#skills .sk')[+k - 1], unit(T.actor).name + ' cannot use ' + rp.skill(list[+k - 1]).name + ' from rank ' + rp.rank(T.actor) + ' (use ' + rankText(rp.skill(list[+k - 1]).use) + ')'); }
    else if (k === 'q' || k === 'Q' || k === '5') { if (rp.rank(T.actor) > 1) { T.skill = 'shift'; T.target = -1; renderBar(true); } }
    else if (k === 'e' || k === 'E' || k === '6') { if (rp.rank(T.actor) < rp.order('party').length) { T.skill = 'shift'; T.target = 1; renderBar(true); } }
    else if (k === 'ArrowLeft' || k === 'ArrowUp') cycleTarget(-1);
    else if (k === 'ArrowRight' || k === 'ArrowDown') cycleTarget(1);
    else if (k === 'z' || k === 'Z' || k === 'Enter' || k === ' ') confirmTurn();
    else if (k === 'Escape') { var f0 = list.filter(function (s) { return rp.usable(T.actor, s).ok; })[0] || null; selectSkill(f0); say('Choice reset to ' + (f0 ? rp.skill(f0).name : 'a step')); }
  });
  cv.addEventListener('pointerdown', function (e) {
    var r = cv.getBoundingClientRect(), x = VIEW.x + (e.clientX - r.left) * VIEW.w / r.width, y = VIEW.y + (e.clientY - r.top) * VIEW.h / r.height;
    takeOver();
    var T = S.turn; if (!T || T.phase !== 'choose' || !T.skill || T.skill === 'shift') return;
    var hit = null; Object.keys(S.units).forEach(function (id) { var a = anchorOf(id); if (a && !unit(id).dead && Math.abs(x - a.x) < a.w * 0.6 && y > a.top - 10 && y < a.footY + 30) hit = id; });
    if (!hit) return;
    if (rp.canHit(T.actor, T.skill, hit)) { if (T.target === hit) confirmTurn(); else { T.target = hit; renderBar(true); } }
    else say(unit(hit).name + ' is out of reach for ' + rp.skill(T.skill).name);
  });

  /* ---------- controls ---------- */
  function syncControls() {
    document.querySelectorAll('[data-k]').forEach(function (b) { b.setAttribute('aria-pressed', String(P[b.dataset.k]) === b.dataset.v ? 'true' : 'false'); });
    var a = document.getElementById('auto'); if (a) a.setAttribute('aria-pressed', P.auto ? 'true' : 'false');
    var sl = document.getElementById('slide'); if (sl) { sl.value = P.slideMs; document.getElementById('slideOut').textContent = P.slideMs + ' ms'; }
  }
  // a new run from the first step: every clock-stamped effect is cleared with the clock
  function restart() { ACT = {}; pops = []; DUST = []; FX = []; clockMs = 0; newRun(); renderBar(true); }
  function wire() {
    document.querySelectorAll('[data-k]').forEach(function (b) { b.addEventListener('click', function () { P[b.dataset.k] = b.dataset.v; rp.set({ fallen: P.fallen, plates: P.plates }); if (b.dataset.k === 'fallen') restart(); syncControls(); }); });
    var a = document.getElementById('auto'); if (a) a.addEventListener('click', function () { setAuto(!P.auto); });
    var rs = document.getElementById('restart'); if (rs) rs.addEventListener('click', restart);
    var sl = document.getElementById('slide'); if (sl) sl.addEventListener('input', function () { P.slideMs = +sl.value; rp.set({ slideMs: P.slideMs }); syncControls(); });
    syncControls();
  }
  function stats() {
    var st = rp.stats(), set = function (id, v) { var e = document.getElementById(id); if (e) e.textContent = v; };
    set('sActs', st.legal); set('sRef', st.illegal); set('sPush', st.pushes + st.pulls); set('sMove', st.swaps + st.shifts + st.selfMoves); set('sClose', st.closes + st.corpses);
    set('sPerm', st.permErrors); var n = document.getElementById('now'); if (n && n.textContent !== last) n.textContent = last;
  }

  /* ---------- state for checks ---------- */
  window.__state = function () {
    var T = S.turn;
    return {
      t: Math.round(clockMs), wave: S.wave + 1, result: S.result,
      ranks: { party: rp.order('party'), foes: rp.order('foes') },
      turn: T ? { actor: T.actor, skill: T.skill, target: T.target, phase: T.phase, manual: T.manual } : null,
      aim: rp.state().aim, moving: rp.state().moving, corpses: rp.order('party').concat(rp.order('foes')).filter(rp.isCorpse),
      usable: T ? SET.classes[unit(T.actor).cls].skills.map(function (s) { return { skill: s, ok: rp.usable(T.actor, s).ok }; }) : [],
      stats: rp.stats(), last: last, banner: S.banner && clockMs - S.banner.t0 < S.banner.dur ? S.banner.txt : null,
      actors: Object.keys(S.units).filter(function (id) { return S.units[id].alpha > 0; }).map(function (id) {
        var u = S.units[id], p = placeOf(id), foe = u.side === 'party' ? living('foes')[0] : living('party')[0];
        var o = { id: id, x: Math.round(p.x), y: Math.round(p.y), facing: u.face > 0 ? 'right' : 'left', target: u.vx ? null : T && T.actor === id && T.target && T.skill !== 'shift' && unit(T.target) && !unit(T.target).dead && unit(T.target).side !== u.side ? T.target : foe || null, vx: Math.round(u.vx || 0), asset: u.art, rank: rp.rank(id), hp: u.hp };
        if (u.dead) o.noFace = 'fallen';
        return o;
      })
    };
  };
  window.__rp = function () { return rp; };
  // marks under the feet drawn this frame (bars + rank numerals), and how many pairs of them overlap
  window.__marks = function () {
    var R = BARS.map(function (b) { return { kind: 'bar', id: b.id, x: b.x, y: b.y, w: b.w, h: b.h }; })
      .concat(rp.lastDrawn().filter(function (d) { return d.kind === 'rank' || d.kind === 'ring'; }).map(function (d) { return { kind: d.kind, id: d.id, x: d.x, y: d.y, w: d.w, h: d.h }; }));
    var over = [];
    for (var i = 0; i < R.length; i++) for (var j = i + 1; j < R.length; j++) {
      var a = R[i], b = R[j]; if (a.id === b.id) continue;
      if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) over.push(a.kind + ':' + a.id + '/' + b.kind + ':' + b.id);
    }
    return { rects: R, overlaps: over, cssScale: cv.clientWidth / VIEW.w };
  };
  window.__view = function () { return { x: VIEW.x, y: VIEW.y, w: VIEW.w, h: VIEW.h, phone: PHONE }; };

  /* ---------- boot ---------- */
  function boot() {
    newRun(); fit(); wire();
    addEventListener('resize', fit);
    if (FROZEN) { var n = Math.floor(FREEZE_AT / STEP); for (var i = 0; i < n; i++) step(); S.frozenDone = true; render(); renderBar(true); stats(); return; }
    if (FREEZE_AT) { var m = Math.floor(FREEZE_AT / STEP); for (var j = 0; j < m; j++) step(); }
    var lastT = performance.now(), acc = 0;
    (function loop(now) {
      acc += Math.min(250, now - lastT); lastT = now;
      while (acc >= STEP) { step(); acc -= STEP; }
      try { render(); renderBar(false); stats(); } catch (e) { if (window.console) console.error(e); }   // one bad frame never stops the loop
      requestAnimationFrame(loop);
    })(lastT);
  }
  Kit.ready(function () { cleanArt(function () { loadPoses(boot); }); });
})();
