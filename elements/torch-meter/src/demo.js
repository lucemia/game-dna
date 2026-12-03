/* J-10 demo: a party of three walks a candle-lit crypt corridor. GameDNA_TorchMeter owns the light, the darkness and the
   meter; this page owns the corridor, the party (L-10 rigged heroes from demo-kit), the chests, the lurkers and the dice.
   One clock: the fixed-step frame counter. ?t=<ms>&freeze=1 runs the same steps and draws once. ASCII only. */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search);
  var HAS_T = Q.has('t'), FREEZE = Q.get('freeze') === '1', T0 = HAS_T ? Math.max(0, Number(Q.get('t')) || 0) : 0;
  var SEED = (Number(Q.get('seed')) || 7) >>> 0, STEP = 1000 / 60, TAU = Math.PI * 2;
  var H = 360, W = 640, BH = 440;                    // logical view; phones get a narrower, taller view (400 x 440), the same game
  var WORLD = 2620, FOOT = 296, DOOR_X = 128, GATE_X = 2500, V = 72;
  var PARTY_GAP = 54, HERO_H = 100;
  var KIT = window.GameDNA_DemoKit, SKIN = null;
  try { SKIN = window.GameDNA_Skin ? window.GameDNA_Skin.resolve('gothic') : null; } catch (e) { SKIN = null; }
  var cv = document.getElementById('game'), g = cv.getContext('2d');
  var MUT = Q.get('mutant') || '';

  // ---------------------------------------------------------------- params (URL overrides, page controls)
  var PR = {
    tiers: Q.get('tiers') || 'five', drainPerSec: num(Q.get('drain'), 4.5), torchAmount: num(Q.get('amount'), 60), darkness: num(Q.get('darkness'), 1),
    meter: Q.get('meter') || 'bottom-left', tint: Q.get('tint') || 'warm', eyes: Q.get('eyes') || 'on'
  };
  function num(v, d) { return v == null || v === '' || isNaN(+v) ? d : +v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hash(n) { var x = (n * 374761393 + SEED * 668265263) | 0; x = (x ^ (x >>> 13)) * 1274126177 | 0; x ^= x >>> 16; return (x >>> 0) / 4294967296; }
  function Rng(s) { this.s = (s >>> 0) || 1; }
  Rng.prototype.next = function () { var x = this.s; x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; this.s = x; return x / 4294967296; };

  // ---------------------------------------------------------------- world data
  var BRAZIERS = [870, 1265, 2140];        // between the places where the party stops (chests, lurkers, the gate)
  var SCONCES = [760, 1720];
  var CHESTS = [520, 1040, 1500, 1960, 2340];
  var LURKS = [{ x: 880, id: 'wisp', h: 52 }, { x: 1380, id: 'harpy', h: 84 }, { x: 1830, id: 'wisp', h: 52 }, { x: 2120, id: 'harpy', h: 84 }];

  var S, rng, torch, cast;
  function reset() {
    rng = new Rng(SEED * 2654435761);
    S = { n: 0, lead: clamp(num(Q.get('lead'), 308), DOOR_X + 28 + PARTY_GAP * 2 + 44, GATE_X - 46), vx: 0, face: 1, hp: 60, maxHp: 60, gold: 0, torches: 1, auto: !Q.has('auto') || Q.get('auto') !== '0', manualHeld: 0,
      chests: CHESTS.map(function (x, i) { return { x: x, open: false, base: 10 + Math.floor(hash(i + 11) * 9), t: 0 }; }),
      sconces: SCONCES.map(function (x) { return { x: x, taken: false }; }),
      lurks: LURKS.map(function (L) { return { x: L.x, id: L.id, h: L.h, state: 'wait', t: 0, fx: L.x + 190, face: -1, ambush: null, crit: null, gone: false, hurt: 0, kb: 0 }; }),
      enc: null, castT: -1, pause: 0, outT: 0, ended: false, endT: 0, labels: [], coins: [], pops: [], hitFx: [], log: [], shake: 0 };
    if (torch) torch.clear();
    cast = { sword: KIT.actor('sword', { h: HERO_H }), mage: KIT.actor('mage', { h: HERO_H * 0.97 }), spear: KIT.actor('spear', { h: HERO_H }) };
    S.foeA = {};
    for (var i = 0; i < S.lurks.length; i++) S.foeA[i] = KIT.actor(S.lurks[i].id, { h: S.lurks[i].h });
  }
  var HOVER = { harpy: 0.55, wisp: 0.9 };
  function foeMid(L) { return FOOT - ((HOVER[L.id] || 0) + 0.5) * L.h; }
  // the sword hero steps into a strike (and back): 0..12 steps lunge, then 20 steps back
  function swordDx() {
    var L = S.enc; if (!L) return 0;
    var t = L.state === 'parry' ? L.t : L.state === 'strike' ? L.t - 56 : -1;
    if (t < 0) return 0;
    if (t <= 12) { var k = t / 12; return 30 * k * k * (3 - 2 * k); }
    return 30 * Math.max(0, 1 - (t - 12) / 20);
  }
  function px() { return { sword: S.lead + swordDx(), mage: S.lead - PARTY_GAP - 22, spear: S.lead - PARTY_GAP * 2 - 44 }; }   // even spacing: the staff never reaches a neighbour
  function logEv(k, extra) { var e = { t: Math.round(S.n * STEP), k: k }; if (extra) for (var q in extra) e[q] = extra[q]; S.log.push(e); if (S.log.length > 200) S.log.shift(); }
  function cam() { return clamp(S.lead - W * 0.52, 0, WORLD - W); }
  function staffTip() {
    var x = px().mage, p = cast.mage.point('tip', x, FOOT, { h: HERO_H * 0.97, facing: S.face });
    return p && isFinite(p.x) ? p : { x: x + 20 * S.face, y: FOOT - 90 };
  }
  function walkLimits() { return { min: DOOR_X + 28 + PARTY_GAP * 2 + 44, max: GATE_X - 46 }; }   // rear hero's back at the door, lead's front at the bars

  // ---------------------------------------------------------------- the module
  function makeTorch() {
    torch = GameDNA_TorchMeter.create({
      view: function () { return { w: W, h: H }; }, skin: SKIN || undefined,
      params: { tiers: PR.tiers, drainPerSec: PR.drainPerSec, torchAmount: PR.torchAmount, darkness: PR.darkness, meter: PR.meter, tint: PR.tint, eyes: PR.eyes, seed: SEED, uiScale: uiScale() },
      source: function () { var p = staffTip(); return { x: p.x, y: p.y + 6 }; },
      camera: function () { return { x: cam(), y: 0 }; },
      lights: function () { return BRAZIERS.map(function (x) { return { x: x, y: FOOT - 62, r: 100 }; }); },
      uiRects: function () { return MUT === 'nohud' || MUT === 'hudfirst' ? [] : [hudRect()]; },
      keepClear: function () { return [{ x: 0, y: 66, w: W, h: FOOT - 66 - 100 }]; },   // the banner band and the pops above the party
      avoid: function () { var c = cam(), r = actorRects(); S.labels.forEach(function (l) { var lx = l.foe != null ? S.lurks[l.foe].fx : l.x; r.push({ x: lx - 95 - c, y: l.y - 20, w: 190, h: 60 }); }); S.pops.forEach(function (p2) { r.push({ x: p2.x - 40 - c, y: p2.y - 24, w: 80, h: 50 }); }); r.push({ x: 0, y: 0, w: W, h: 64 }, { x: 0, y: FOOT - 46, w: W, h: H }); S.chests.forEach(function (ch) { r.push({ x: ch.x - 26 - c, y: FOOT - 60, w: 52, h: 60 }); }); return r; },
      onTier: function (n, o) { logEv('tier', { from: o.name, to: n.name }); },
      onOut: function () { logEv('out'); },
      onRefuel: function (r) { logEv('refuel', { light: Math.round(r.light) }); }
    });
  }
  function uiScale() { return W < 600 ? 1.22 : 1; }

  // ---------------------------------------------------------------- rules (one fixed step)
  function step() {
    S.n++;
    var held = (keys.left ? -1 : 0) + (keys.right ? 1 : 0), lim = walkLimits(), moving = false;
    if (held && S.auto) setAuto(false);
    var busy = S.enc || S.castT >= 0 || S.pause > 0 || S.ended;
    var want = 0;
    if (!busy) {
      if (S.auto) {
        if (torch.light() <= 0 && S.outT > 200 && S.torches > 0) startCast();
        else want = 1;
        if (S.lead >= lim.max - 0.5) { S.ended = true; S.endT = 0; logEv('gate', { gold: S.gold }); }
      } else want = held;
    }
    if (S.pause > 0) S.pause--;
    if (want) {
      var nx = clamp(S.lead + want * V * STEP / 1000, lim.min, lim.max);
      if (MUT === 'nowall') nx = S.lead + want * V * STEP / 1000;
      moving = Math.abs(nx - S.lead) > 1e-6; S.lead = nx; S.face = want;
    }
    if (!S.auto && !S.ended && S.lead >= lim.max - 0.5 && MUT !== 'nowall') { S.ended = true; S.endT = 0; logEv('gate', { gold: S.gold }); }   // manual play gets the end card too (R restarts)
    S.vx = moving ? want * V : 0;
    torch.step(STEP, MUT === 'drainstill' ? true : moving);
    S.outT = torch.light() <= 0 ? S.outT + 1 : 0;
    // party animation
    var P = px();
    ['sword', 'mage', 'spear'].forEach(function (k) {
      var a = cast[k];
      if (moving) a.walk(S.vx); else a.walk(0);
      a.update(STEP, { facing: S.face });
    });
    // chests: opened when the lead reaches them
    S.chests.forEach(function (c, i) {
      if (!c.open && Math.abs(S.lead - c.x) < 14 && S.face > 0) {
        c.open = true; c.t = 0;
        var gain = Math.round(torch.loot(c.base)), m = torch.mult().loot;
        S.gold += gain;
        addLabel({ x: c.x, y: FOOT - 200, text: '+' + gain + ' GOLD', sub: m > 1.001 ? 'LOOT \u00d7' + fmt(m) : 'LOOT \u00d71.0', col: '#f2d78e', t: 0, life: 150 });
        for (var k = 0; k < 9; k++) S.coins.push({ x: c.x, y: FOOT - 30, vx: (hash(i * 31 + k) - 0.5) * 2.4, vy: -2.4 - hash(i * 17 + k) * 1.6, t: 0 });
        logEv('chest', { gold: gain, base: c.base, loot: m, tier: torch.tier().name });
        if (S.auto) S.pause = 36;
      }
      if (c.open) c.t++;
    });
    S.sconces.forEach(function (s) {
      if (!s.taken && Math.abs(S.lead - s.x) < 12) { s.taken = true; S.torches++; addLabel({ x: s.x, y: FOOT - 200, text: '+1 TORCH', sub: null, col: '#ffc861', t: 0, life: 110 }); logEv('pickup'); }
    });
    // lurkers
    S.lurks.forEach(function (L, i) { stepLurk(L, i); });
    // casting a torch
    if (S.castT >= 0) {
      S.castT++;
      if (S.castT === 22) { torch.refuel(); S.torches--; }
      if (S.castT > 46) S.castT = -1;
    }
    // effects
    S.labels.forEach(function (l) { l.t++; }); S.labels = S.labels.filter(function (l) { return l.t < l.life; });
    S.pops.forEach(function (l) { l.t++; }); S.pops = S.pops.filter(function (l) { return l.t < 70; });
    S.hitFx.forEach(function (f) { f.t++; }); S.hitFx = S.hitFx.filter(function (f) { return f.t < 16; });
    S.coins.forEach(function (c) { c.t++; c.x += c.vx; c.y += c.vy; c.vy += 0.16; if (c.y > FOOT - 4) { c.y = FOOT - 4; c.vy *= -0.35; c.vx *= 0.6; } });
    S.coins = S.coins.filter(function (c) { return c.t < 90; });
    if (S.shake > 0) S.shake--;
    if (S.ended) { S.endT++; if (S.auto && S.endT > 240) { var keep = S.auto; reset(); S.auto = keep; } }
  }
  function addLabel(l) {
    S.labels.forEach(function (o) { if (o.life - o.t > 9) o.life = o.t + 9; o.end = true; });
    S.labels.push(l);
  }
  function fmt(v) { var s = String(Math.round(v * 100) / 100); return s.indexOf('.') < 0 ? s + '.0' : s; }
  // a torch at (nearly) full light would be wasted: refuse it, keep the torch and say why (r6)
  function startCast() {
    if (S.torches <= 0 || S.castT >= 0 || S.enc) return;
    var l = torch.light();
    if (l > 95 && MUT !== 'castfull') {
      if (S.n - (S.refusedN || -999) > 30) addLabel({ x: S.lead - PARTY_GAP, y: FOOT - 200, text: l >= 99.5 ? 'THE LIGHT IS ALREADY FULL' : 'THE LIGHT IS NEARLY FULL', sub: 'TORCH KEPT', col: '#f2d78e', subCol: '#cfc3a8', t: 0, life: 110 });
      S.refusedN = S.n; logEv('castRefused', { light: Math.round(l) }); return;
    }
    S.castT = 0; cast.mage.play('cast', { dur: 760 }); logEv('cast');
  }
  // the sword hero's strike (r6): no overhead wind-up (the raised arm crossed her face). She braces behind the shield for
  // 4 steps, then the rig is driven from the strike key (k 0.34, the impact) through the follow-through; t = steps since the
  // swing started, the same in ?t=&freeze=1 and in play
  var SWING_K0 = 0.34;
  function swordSwing(t) {
    var a = cast.sword;
    if (t < 0 || t > 26) return;
    if (MUT === 'armface') { if (t === 0) a.play('attack', { dur: 480 }); return; }
    if (t < 4) a.pose('guard', (t + 1) / 4);
    else if (t < 26) a.pose('attack', SWING_K0 + (1 - SWING_K0) * (t - 4) / 21);
    else a.pose(null);
  }

  function stepLurk(L, i) {
    var a = S.foeA[i];
    a.update(STEP, { facing: L.face });
    if (L.gone) return;
    if (L.state === 'wait') {
      if (S.lead >= L.x - 160 && S.lead < L.x + 60 && !S.enc) {
        // the dice: the game's own rng, the tier's multipliers
        L.ambush = rng.next() < torch.surprise(0.25);
        L.crit = rng.next() < torch.crit(0.2);
        L.tier = torch.tier().name; L.pSur = Math.round(torch.surprise(0.25) * 100); L.pCrit = Math.round(torch.crit(0.2) * 100);
        L.state = 'come'; L.t = 0; S.enc = L;
        addLabel({ x: L.fx, y: FOOT - 210, text: L.ambush ? 'AMBUSH!' : 'SPOTTED', sub: 'FIRST STRIKE ' + L.pSur + '%', col: L.ambush ? '#ff6a4a' : '#f2d78e', t: 0, life: 120, foe: i });
        logEv('lurk', { foe: L.id, ambush: L.ambush, crit: L.crit, tier: L.tier, pSurprise: L.pSur, pCrit: L.pCrit });
      }
      return;
    }
    L.t++; L.kb *= 0.86; if (L.kb < 0.05) L.kb = 0;
    var stand = S.lead + 92;
    if (L.state === 'come') {
      L.face = -1; L.fx += (stand - L.fx) * 0.14;
      if (Math.abs(L.fx - stand) < 2 || L.t > 40) { L.fx = stand; L.state = L.ambush ? 'strike' : 'parry'; L.t = 0; if (L.ambush) a.play('attack', { dur: 760 }); }
    } else if (L.state === 'strike') {
      if (L.t === 21) {
        var dmg = L.crit ? 14 : 7; S.hp = Math.max(1, S.hp - dmg); cast.sword.play('hurt', { dur: 340 }); S.shake = L.crit ? 10 : 5;
        S.pops.push({ x: S.lead - 34, y: FOOT - HERO_H - 30, text: '-' + dmg, sub: L.crit ? 'CRIT' : null, col: L.crit ? '#ff5a3a' : '#ffd0b0', t: 0 });
        logEv('hit', { dmg: dmg, crit: L.crit });
        S.hitFx.push({ k: 'claw', x: S.lead + 4, y: FOOT - HERO_H * 0.62, t: 0, big: L.crit ? 1 : 0 });
      }
      if (L.t >= 56) swordSwing(L.t - 56);
      if (L.t === 56 + 12) { a.play('hurt', { dur: 320 }); L.hurt = 1; L.kb = 26; S.hitFx.push({ k: 'slash', x: L.fx - 6, y: foeMid(L), t: 0 }); }
      if (L.t > 56 + 40) { L.state = 'flee'; L.t = 0; }
    } else if (L.state === 'parry') {
      swordSwing(L.t - 1);
      if (L.t === 12) { a.play('hurt', { dur: 320 }); L.hurt = 1; L.kb = 26; S.hitFx.push({ k: 'slash', x: L.fx - 6, y: foeMid(L), t: 0 }); S.labels.forEach(function (lb) { if (lb.foe === i) { lb.sub = 'STRUCK FIRST'; lb.subCol = '#9be38a'; } }); logEv('struck'); }
      if (L.t > 44) { L.state = 'flee'; L.t = 0; }
    } else if (L.state === 'flee') {
      L.face = 1; L.fx += 3.6;
      if (L.t > 70) { L.gone = true; S.enc = null; }
    }
  }

  // ---------------------------------------------------------------- input
  var keys = { left: false, right: false };
  var KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', function (e) {
    var k = KEYS[e.code];
    if (k) { keys[k] = true; e.preventDefault(); return; }
    if (e.code === 'KeyT') { startCast(); if (S.auto) setAuto(false); e.preventDefault(); }
    if (e.code === 'KeyR') { restart(); }
  });
  addEventListener('keyup', function (e) { var k = KEYS[e.code]; if (k) keys[k] = false; });
  cv.addEventListener('pointerdown', function (e) {
    var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W;
    keys[x < W / 2 ? 'left' : 'right'] = true;
    var up = function () { keys.left = keys.right = false; removeEventListener('pointerup', up); };
    addEventListener('pointerup', up);
  });

  // ---------------------------------------------------------------- corridor art (drawn once, cached)
  var BG = null, BGS = 2;
  function bakeCorridor() {
    BG = document.createElement('canvas'); BG.width = WORLD * BGS; BG.height = BH * BGS;
    var c = BG.getContext('2d'); c.setTransform(BGS, 0, 0, BGS, 0, 0);
    // back wall: stone blocks
    c.fillStyle = '#1a1416'; c.fillRect(0, 0, WORLD, BH);
    var top = 30, base = 268;
    for (var row = 0; top + row * 24 < base; row++) {
      var y = top + row * 24, off = (row % 2) * 26;
      for (var x = -off; x < WORLD; x += 52) {
        var k = hash(row * 997 + Math.floor(x / 52) + 50), l = 44 + k * 18, w = 50, h = 22;
        var gr = c.createLinearGradient(0, y, 0, y + h);
        gr.addColorStop(0, 'rgb(' + (l + 10 | 0) + ',' + (l + 2 | 0) + ',' + (l + 4 | 0) + ')'); gr.addColorStop(1, 'rgb(' + (l - 8 | 0) + ',' + (l - 14 | 0) + ',' + (l - 12 | 0) + ')');
        c.fillStyle = gr; rr(c, x + 1, y + 1, w, h, 3); c.fill();
        c.fillStyle = 'rgba(255,230,200,0.06)'; c.fillRect(x + 3, y + 2, w - 6, 1.5);
        if (k > 0.82) { c.strokeStyle = 'rgba(10,6,8,0.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 10 + k * 20, y + 3); c.lineTo(x + 16 + k * 18, y + 11); c.lineTo(x + 12 + k * 22, y + 19); c.stroke(); }
        if (row > 7 && k < 0.18) { c.fillStyle = 'rgba(60,80,40,0.35)'; c.beginPath(); c.ellipse(x + 25, y + h, 18, 5, 0, 0, TAU); c.fill(); }
      }
    }
    // vault shadow at the top, floor shadow at the wall base
    var vg = c.createLinearGradient(0, 0, 0, 110); vg.addColorStop(0, 'rgba(6,3,5,0.95)'); vg.addColorStop(1, 'rgba(6,3,5,0)'); c.fillStyle = vg; c.fillRect(0, 0, WORLD, 110);
    // pillars with pointed arches between them
    for (var px2 = 440; px2 < WORLD - 200; px2 += 240) {
      archRecess(c, px2 + 120, 120, 66, base - 120);
      pillar(c, px2, 40, base);
    }
    // banners on some pillars
    [440, 1160, 1640, 2120].forEach(function (x, i) { banner(c, x, 70, i); });
    // chains
    [600, 1430, 2000].forEach(function (x, i) { chain(c, x, 30, 70 + i * 12); });
    // floor flagstones
    var fg = c.createLinearGradient(0, base, 0, BH); fg.addColorStop(0, '#2a2224'); fg.addColorStop(1, '#100c0e'); c.fillStyle = fg; c.fillRect(0, base, WORLD, BH - base);
    var rows = [base, base + 10, base + 24, base + 44, base + 72, base + 108, base + 150, BH + 2];
    for (var r2 = 0; r2 < rows.length - 1; r2++) {
      var y0 = rows[r2], y1 = rows[r2 + 1], sw = 40 + r2 * 22;
      for (var x2 = -(r2 % 2) * sw / 2; x2 < WORLD; x2 += sw) {
        var kk = hash(r2 * 331 + Math.floor(x2 / sw) + 9000), lv = 34 + kk * 12 - r2 * 2;
        c.fillStyle = 'rgb(' + (lv + 6 | 0) + ',' + (lv | 0) + ',' + (lv + 1 | 0) + ')'; c.fillRect(x2 + 1, y0 + 1, sw - 2, y1 - y0 - 2);
        c.fillStyle = 'rgba(255,230,200,0.05)'; c.fillRect(x2 + 2, y0 + 1, sw - 4, 1);
      }
    }
    var sk = c.createLinearGradient(0, base - 6, 0, base + 14); sk.addColorStop(0, 'rgba(0,0,0,0)'); sk.addColorStop(0.4, 'rgba(0,0,0,0.55)'); sk.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = sk; c.fillRect(0, base - 6, WORLD, 20);
    // the door (west end) and the portcullis (east end)
    door(c, 150, 250, base);
    endWall(c, DOOR_X);
    gate(c, GATE_X, GATE_X + 110, base);
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function archPath(c, cx, top, hw, bottom) {
    c.beginPath(); c.moveTo(cx - hw, bottom); c.lineTo(cx - hw, top + hw * 1.1);
    c.quadraticCurveTo(cx - hw, top, cx, top - hw * 0.35); c.quadraticCurveTo(cx + hw, top, cx + hw, top + hw * 1.1); c.lineTo(cx + hw, bottom); c.closePath();
  }
  function archRecess(c, cx, top, hw, h) {
    archPath(c, cx, top, hw, top + h);
    var gr = c.createLinearGradient(0, top, 0, top + h); gr.addColorStop(0, '#0c080a'); gr.addColorStop(1, '#1c1517'); c.fillStyle = gr; c.fill();
    c.lineWidth = 6; c.strokeStyle = '#4a3e40'; c.stroke(); c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,230,200,0.1)'; c.stroke();
  }
  function pillar(c, x, top, base) {
    var gr = c.createLinearGradient(x - 18, 0, x + 18, 0); gr.addColorStop(0, '#2a2224'); gr.addColorStop(0.35, '#5a4e50'); gr.addColorStop(0.7, '#3e3436'); gr.addColorStop(1, '#1e181a');
    c.fillStyle = gr; c.fillRect(x - 16, top, 32, base - top);
    c.fillStyle = '#5e5254'; c.fillRect(x - 22, top + 46, 44, 8); c.fillRect(x - 22, base - 16, 44, 16);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x - 22, top + 54, 44, 3); c.fillRect(x - 16, base - 19, 32, 3);
    for (var y = top + 60; y < base - 20; y += 30) { c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x - 16, y, 32, 1.5); }
  }
  function banner(c, x, y, i) {
    var w = 30, h = 92;
    c.fillStyle = '#2a1a10'; c.fillRect(x - w / 2 - 4, y - 3, w + 8, 4);
    c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x + w / 2, y); c.lineTo(x + w / 2, y + h); c.lineTo(x + 4, y + h - 10); c.lineTo(x, y + h + 4); c.lineTo(x - 6, y + h - 8); c.lineTo(x - w / 2, y + h); c.closePath();
    var gr = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0); gr.addColorStop(0, '#3a0a0e'); gr.addColorStop(0.5, '#7a1a1e'); gr.addColorStop(1, '#2a060a');
    c.fillStyle = gr; c.fill(); c.strokeStyle = '#8a6a32'; c.lineWidth = 1.2; c.stroke();
    c.strokeStyle = 'rgba(201,160,74,0.75)'; c.lineWidth = 1.5;   // a plain gold sigil: a ring and a bar
    c.beginPath(); c.arc(x, y + 34, 7, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(x, y + 44); c.lineTo(x, y + 62); c.stroke();
  }
  function chain(c, x, y, len) {
    c.strokeStyle = '#3a3436'; c.lineWidth = 2;
    for (var k = 0; k < len; k += 7) { c.beginPath(); c.ellipse(x + Math.sin(k * 0.05) * 1.5, y + k, k % 14 ? 1.6 : 3, 3.6, 0, 0, TAU); c.stroke(); }
  }
  function endWall(c, x1) {   // the corridor's west end: solid masonry over wall and floor, its lit face is where walking stops
    var gr = c.createLinearGradient(0, 0, x1, 0); gr.addColorStop(0, '#0e0a0c'); gr.addColorStop(0.75, '#2a2224'); gr.addColorStop(1, '#4a3e40');
    c.fillStyle = gr; c.fillRect(0, 0, x1, BH);
    for (var y = 20; y < BH; y += 26) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, y, x1 - 6, 2); for (var x = ((y / 26) % 2) * 26; x < x1 - 8; x += 52) c.fillRect(x, y, 2, 26); }
    c.fillStyle = '#6a5c5e'; c.fillRect(x1 - 6, 0, 6, BH); c.fillStyle = 'rgba(255,230,200,0.18)'; c.fillRect(x1 - 6, 0, 1.5, BH);
    var sh = c.createLinearGradient(x1, 0, x1 + 26, 0); sh.addColorStop(0, 'rgba(0,0,0,0.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sh; c.fillRect(x1, 0, 26, BH);
  }
  function door(c, x0, x1, base) {
    var cx = (x0 + x1) / 2, hw = (x1 - x0) / 2;
    archPath(c, cx, 120, hw, base); c.fillStyle = '#3a2416'; c.fill();
    c.save(); archPath(c, cx, 120, hw, base); c.clip();
    for (var p = x0; p < x1; p += 16) { c.fillStyle = (p / 16) % 2 ? '#4a2e1a' : '#42281a'; c.fillRect(p, 80, 15, base); c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(p + 15, 80, 1, base); }
    c.fillStyle = '#2a2224'; c.fillRect(x0, 170, x1 - x0, 6); c.fillRect(x0, 230, x1 - x0, 6);
    c.restore();
    archPath(c, cx, 120, hw, base); c.lineWidth = 8; c.strokeStyle = '#4e4244'; c.stroke();
    c.fillStyle = '#8a6a32'; c.beginPath(); c.arc(x1 - 18, 214, 4, 0, TAU); c.fill();
  }
  function gate(c, x0, x1, base) {
    var cx = (x0 + x1) / 2, hw = (x1 - x0) / 2;
    c.fillStyle = '#100c0e'; c.fillRect(x0 - 6, 30, WORLD - x0 + 6, base - 30);
    // the east end: the portcullis comes down across the whole corridor, floor included (walking stops at its bars)
    var bottom = BH;
    c.fillStyle = '#0c0809'; c.fillRect(x1 + 4, 0, WORLD - x1, BH);
    archPath(c, cx, 110, hw, bottom); c.fillStyle = '#050304'; c.fill();
    c.save(); archPath(c, cx, 110, hw, bottom); c.clip();
    for (var p = x0 + 6; p < x1; p += 14) { var gr = c.createLinearGradient(p - 3, 0, p + 3, 0); gr.addColorStop(0, '#1e1a1c'); gr.addColorStop(0.5, '#6a6264'); gr.addColorStop(1, '#1e1a1c'); c.fillStyle = gr; c.fillRect(p - 2.5, 60, 5, bottom - 60); }
    for (var y = 150; y < bottom; y += 40) { c.fillStyle = '#3e3638'; c.fillRect(x0, y, x1 - x0, 5); }
    c.restore();
    archPath(c, cx, 110, hw, bottom); c.lineWidth = 8; c.strokeStyle = '#4e4244'; c.stroke();
  }

  // ---------------------------------------------------------------- live drawing
  function glow(c, x, y, r, rgb, a) {
    var gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); gr.addColorStop(0.45, 'rgba(' + rgb + ',' + (a * 0.4) + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function flameAt(c, x, y, s, t, lit) {
    var sw = Math.sin(t * 0.011) * 1.6 * s, hh = (14 + Math.sin(t * 0.019) * 2) * s * lit;
    if (hh <= 0.5) return;
    [['#c8321c', 4.2], ['#ff8a2a', 3.0], ['#ffe7a0', 1.6]].forEach(function (L, k) {
      var w = L[1] * s, h = hh * (1 - k * 0.24);
      c.beginPath(); c.moveTo(x - w, y); c.bezierCurveTo(x - w, y - h * 0.5, x + sw * 0.5 - w * 0.2, y - h * 0.75, x + sw, y - h);
      c.bezierCurveTo(x + sw * 0.5 + w * 0.3, y - h * 0.72, x + w, y - h * 0.45, x + w, y); c.quadraticCurveTo(x, y + w * 0.7, x - w, y); c.closePath(); c.fillStyle = L[0]; c.fill();
    });
  }
  function drawChest(c, ch, t) {
    var x = ch.x, y = FOOT - 18, w = 40, h = 26;
    KIT.shadow(c, x, y + 1, 26, 4, 0.5);
    var gr = c.createLinearGradient(0, y - h, 0, y); gr.addColorStop(0, '#6a3e1e'); gr.addColorStop(1, '#3a200e');
    c.fillStyle = gr; rr(c, x - w / 2, y - h, w, h, 3); c.fill();
    c.fillStyle = '#2a2224'; c.fillRect(x - w / 2, y - h + 8, w, 3); c.fillRect(x - w / 2 + 6, y - h, 3, h); c.fillRect(x + w / 2 - 9, y - h, 3, h);
    if (!ch.open) {
      c.fillStyle = '#7a4a24'; rr(c, x - w / 2 - 1, y - h - 10, w + 2, 12, 5); c.fill();
      c.fillStyle = '#2a2224'; c.fillRect(x - w / 2 + 6, y - h - 10, 3, 12); c.fillRect(x + w / 2 - 9, y - h - 10, 3, 12);
      c.fillStyle = '#c9a04a'; c.fillRect(x - 3, y - h - 2, 6, 8);
    } else {
      var k = Math.min(1, ch.t / 10);
      c.fillStyle = '#1a0e08'; c.fillRect(x - w / 2 + 2, y - h - 2, w - 4, 6);
      glow(c, x, y - h, 26 * (1 - Math.min(1, ch.t / 120)) + 6, '255,210,110', 0.55 * (1 - Math.min(1, ch.t / 140)));
      c.save(); c.translate(x, y - h); c.scale(1, -0.35 - 0.65 * k);
      c.fillStyle = '#7a4a24'; rr(c, -w / 2 - 1, 0, w + 2, 12, 5); c.fill(); c.restore();
    }
  }
  function drawSconce(c, s, t) {
    var x = s.x, y = FOOT - 130;
    c.fillStyle = '#2a2224'; c.fillRect(x - 3, y, 6, 22); c.fillRect(x - 10, y + 18, 20, 4); c.fillRect(x - 10, y + 4, 3, 16); c.fillRect(x + 7, y + 4, 3, 16);
    if (!s.taken) {
      c.save(); c.translate(x, y + 10); c.rotate(0.12);
      var hg = c.createLinearGradient(-3, 0, 3, 0); hg.addColorStop(0, '#3a2410'); hg.addColorStop(0.5, '#8a5a2c'); hg.addColorStop(1, '#2a180a');
      c.fillStyle = hg; rr(c, -3, -24, 6, 36, 2); c.fill();
      c.fillStyle = '#3a2c28'; rr(c, -5.5, -34, 11, 12, 3); c.fill();
      c.strokeStyle = '#6a5446'; c.lineWidth = 1; for (var w2 = 0; w2 < 4; w2++) { c.beginPath(); c.moveTo(-5, -32 + w2 * 3); c.lineTo(5, -31 + w2 * 3); c.stroke(); }
      c.fillStyle = '#c9a04a'; c.fillRect(-3.5, -21, 7, 2); c.restore();
      if (Math.abs(S.lead - x) < 240) { c.save(); c.globalAlpha = 0.6 + 0.3 * Math.sin(t * 0.006); if (!S.enc && !S.labels.length) text(c, 'SPARE TORCH', x, y - 52, 9, '#f2d78e', 'center'); c.fillStyle = '#f2d78e'; c.beginPath(); c.moveTo(x, y - 38); c.lineTo(x + 4, y - 44); c.lineTo(x - 4, y - 44); c.closePath(); c.fill(); c.restore(); }
    }
  }
  function drawBrazier(c, x, t) {
    c.save(); c.translate(x, FOOT - 26); c.scale(1, 0.25); glow(c, 0, 0, 100, '255,150,60', 0.35); c.restore();
    KIT.sprite(c, 'brazier', x, FOOT - 26, { h: 56 });   // against the back wall, behind the walking line
  }
  function brazierFlames(c, t) {
    BRAZIERS.forEach(function (x, i) {
      var fy = FOOT - 26 - 56 * 0.62;
      KIT.flame(c, x, fy - 6, 42, t + i * 400);
      flameAt(c, x, fy + 2, 1.35, t + i * 333, 1);
    });
  }
  function actorRects() {
    var c = cam(), P = px(), out = [];
    ['sword', 'mage', 'spear'].forEach(function (k) { out.push({ x: P[k] - 24 - c, y: FOOT - HERO_H - 6, w: 48, h: HERO_H + 8 }); });
    S.lurks.forEach(function (L) { if (L.state !== 'wait' && !L.gone) out.push({ x: L.fx - 30 - c, y: FOOT - L.h * 1.9, w: 60, h: L.h * 1.9 }); });
    return out;
  }
  function hudRect() { var u = uiScale(); return { x: 10, y: 10, w: Math.round(170 * u), h: Math.round(64 * u) }; }

  function render() {
    var dpr = window.devicePixelRatio || 1, cssW = cv.getBoundingClientRect().width || W;
    var ss = clamp(Math.round(cssW * dpr / W * 2) / 2, 1, 4);
    if (cv.width !== Math.round(W * ss) || cv.height !== Math.round(H * ss)) { cv.width = Math.round(W * ss); cv.height = Math.round(H * ss); }
    var t = S.n * STEP, c = cam(), shx = S.shake > 0 ? Math.sin(S.n * 2.7) * S.shake * 0.4 : 0;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);           // full backing store, every frame
    g.setTransform(ss, 0, 0, ss, 0, 0);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.save(); g.translate(shx, 0);
    if (BG) g.drawImage(BG, Math.round((c) * BGS), 0, W * BGS, H * BGS, 0, 0, W, H);
    g.translate(-c, 0);
    BRAZIERS.forEach(function (x) { if (x > c - 160 && x < c + W + 160) drawBrazier(g, x, t); });
    brazierFlames(g, t);
    S.sconces.forEach(function (s) { drawSconce(g, s, t); });
    S.chests.forEach(function (ch) { if (ch.x > c - 60 && ch.x < c + W + 60) drawChest(g, ch, t); });
    S.coins.forEach(function (k) { var a = k.t > 70 ? 1 - (k.t - 70) / 20 : 1; g.globalAlpha = a; g.fillStyle = '#f2c94c'; g.beginPath(); g.ellipse(k.x, k.y, 2.6, 2.6 * Math.abs(Math.cos(k.t * 0.3)) + 0.6, 0, 0, TAU); g.fill(); g.globalAlpha = 1; });
    // party, back to front
    var P = px();
    ['spear', 'mage', 'sword'].forEach(function (k) { cast[k].draw(g, P[k], FOOT, { h: k === 'mage' ? HERO_H * 0.97 : HERO_H, facing: S.face, light: 'right' }); });
    S.lurks.forEach(function (L, i) { if (L.state !== 'wait' && !L.gone) drawLurk(g, L, i); });
    g.restore();
    // the module: darkness after the world, before every light source and the HUD
    if (MUT === 'hudfirst') drawHud(g);
    torch.drawDark(g);
    // emissive things stay bright over the darkness
    g.save(); g.translate(shx - c, 0);
    var tip = staffTip(), lv = torch.state().shownLight / 100;
    if (lv > 0.001) { glow(g, tip.x, tip.y, 26 + 20 * lv, '255,170,80', 0.45); flameAt(g, tip.x, tip.y + 4, 0.9 + 0.5 * lv, t, 0.5 + 0.5 * lv); }
    else { g.fillStyle = '#ff5020'; g.beginPath(); g.arc(tip.x, tip.y + 2, 1.6, 0, TAU); g.fill(); g.strokeStyle = 'rgba(160,150,160,0.45)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(tip.x, tip.y); g.bezierCurveTo(tip.x + 5, tip.y - 6, tip.x - 5, tip.y - 12, tip.x + 1, tip.y - 18); g.stroke(); }
    if (S.castT >= 0 && S.castT < 30) { var k2 = S.castT / 30; glow(g, tip.x, tip.y, 30 + 120 * k2, '255,200,110', 0.5 * (1 - k2)); }
    drawHitFx(g);
    drawLabels(g, c);
    g.restore();
    drawHud(g);
    torch.drawMeter(g);
    if (S.ended) endCard(g);
    if (S.ended && S.auto && S.endT > 200) { g.fillStyle = 'rgba(0,0,0,' + Math.min(1, (S.endT - 200) / 40) + ')'; g.fillRect(0, 0, W, H); }
  }
  // ---------------------------------------------------------------- lurker poses (generated art, demo/art.js) and hit effects
  var POSE = {}, POSE_SC = null;
  function loadPoses() {
    var A = window.TorchMeterDemoArt; if (!A) return;
    Object.keys(A.poses).forEach(function (id) {
      POSE[id] = {};
      Object.keys(A.poses[id]).forEach(function (an) { var P = A.poses[id][an], im = new Image(); im.src = P.src; POSE[id][an] = { im: im, w: P.w, h: P.h, rel: P.rel, cy: P.cy }; });
    });
  }
  function poseScratch(w, h) { if (!POSE_SC) POSE_SC = document.createElement('canvas'); if (POSE_SC.width < w) POSE_SC.width = w; if (POSE_SC.height < h) POSE_SC.height = h; return POSE_SC; }
  function drawLurk(c2, L, i) {
    var a = S.foeA[i], inf = a.info(), P = L.face < 0 && POSE[L.id] && POSE[L.id][inf.anim];
    var flash = L.hurt && a.busy() ? a.hurtFlash() : 0;
    if (!P || !P.im.complete || !P.im.naturalWidth) { a.draw(c2, L.fx + L.kb, FOOT, { h: L.h, facing: L.face, flash: flash }); return; }
    // the pose painting replaces the sprite; the kit's lunge / recoil offset still moves it
    var X = a._xf(), lift = (HOVER[L.id] || 0) * L.h - X.dy * L.h, x = L.fx + L.kb + X.dx * L.h * L.face, dh = L.h * P.rel, dw = dh * P.w / P.h;
    var cy = FOOT - lift - L.h * 0.5;                        // the idle body's middle
    var dx = x - dw / 2, dy = cy - dh * P.cy;
    KIT.shadow(c2, x, FOOT + 1, dw * 0.28, Math.max(1.5, L.h * 0.05), 0.35);
    if (flash > 0.01) {
      var T = c2.getTransform(), dev = Math.sqrt(Math.abs(T.a * T.d)) || 1, cw = Math.ceil(dw * dev) + 2, ch = Math.ceil(dh * dev) + 2, sc = poseScratch(cw, ch), q = sc.getContext('2d');
      q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, cw, ch);
      q.imageSmoothingQuality = 'high'; q.drawImage(P.im, 0, 0, cw - 2, ch - 2);
      q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(255,255,255,' + flash + ')'; q.fillRect(0, 0, cw, ch);
      c2.drawImage(sc, 0, 0, cw - 2, ch - 2, dx, dy, dw, dh);
    } else c2.drawImage(P.im, dx, dy, dw, dh);
  }
  function drawHitFx(c2) {
    S.hitFx.forEach(function (f) {
      var k = f.t / 16, a = f.t < 3 ? 1 : 1 - (f.t - 3) / 13;
      c2.save(); c2.globalCompositeOperation = 'lighter';
      if (f.k === 'slash') {
        // a bright crescent swept down-right across the foe, plus a burst of sparks
        var r = 40 + 10 * Math.min(1, f.t / 4), sweep = Math.min(1, f.t / 4);
        glow(c2, f.x, f.y, 46, '255,220,150', 0.55 * a);
        c2.lineCap = 'round';
        for (var w = 0; w < 3; w++) {
          c2.strokeStyle = w === 2 ? 'rgba(255,255,240,' + a + ')' : 'rgba(255,190,90,' + (0.35 * a) + ')';
          c2.lineWidth = [9, 5, 2.4][w];
          c2.beginPath(); c2.arc(f.x - 18, f.y + 10, r, -1.75, -1.75 + 1.9 * sweep); c2.stroke();
        }
        for (var i = 0; i < 9; i++) {
          var an = hash(i * 13 + f.x) * TAU, d = 8 + f.t * (2.2 + hash(i * 7 + 3) * 2.6), sx = f.x + Math.cos(an) * d, sy = f.y + Math.sin(an) * d;
          c2.strokeStyle = 'rgba(255,214,140,' + a + ')'; c2.lineWidth = 2;
          c2.beginPath(); c2.moveTo(sx, sy); c2.lineTo(sx - Math.cos(an) * 6, sy - Math.sin(an) * 6); c2.stroke();
        }
      } else {
        // three claw rakes across the hero (down-left), red-orange
        var grow = Math.min(1, f.t / 3), len = (f.big ? 50 : 40) * grow;
        glow(c2, f.x, f.y, f.big ? 52 : 40, '255,90,50', 0.45 * a);
        c2.lineCap = 'round';
        for (var j = -1; j <= 1; j++) {
          var ox = f.x + j * 11 + 12, oy = f.y - 22 + j * 3;
          c2.strokeStyle = 'rgba(255,110,60,' + (0.5 * a) + ')'; c2.lineWidth = f.big ? 8 : 6;
          c2.beginPath(); c2.moveTo(ox, oy); c2.lineTo(ox - len * 0.45, oy + len); c2.stroke();
          c2.strokeStyle = 'rgba(255,236,210,' + a + ')'; c2.lineWidth = 2.2;
          c2.beginPath(); c2.moveTo(ox, oy); c2.lineTo(ox - len * 0.45, oy + len); c2.stroke();
        }
      }
      c2.restore();
    });
  }
  function drawLabels(c2, camX) {
    S.labels.forEach(function (l) {
      var k = l.t / l.life, a = l.t < 10 ? l.t / 10 : k > 0.75 ? (1 - k) / 0.25 : 1, y = l.y - Math.min(1, l.t / 20) * 14, x = l.x, hr = hudRect();
      y = Math.max(y, hr.y + hr.h + 10);   // never under the HUD panel (the phone view is taller)
      if (l.foe != null) { var L = S.lurks[l.foe]; x = L.fx; }
      x = clamp(x, camX + 70, camX + W - 70);
      c2.save(); c2.globalAlpha = a;
      text(c2, l.text, x, y, 15, l.col, 'center');
      if (l.sub) text(c2, l.sub, x, y + 19, 11, l.subCol || '#e8dcc4', 'center');
      c2.restore();
    });
    S.pops.forEach(function (p) {
      var a = p.t > 50 ? 1 - (p.t - 50) / 20 : 1, y = p.y - Math.min(18, p.t * 0.6), s = p.t < 8 ? 1 + (8 - p.t) * 0.05 : 1;
      c2.save(); c2.globalAlpha = a; c2.translate(p.x, y); c2.scale(s, s);
      [[1.6, 1.6], [-1.4, 1.2], [1.4, -1.2], [-1.2, -1.2], [0, 2]].forEach(function (o) { text(c2, p.text, o[0], o[1], p.sub ? 22 : 18, 'rgba(10,4,4,0.95)', 'center'); });   // outlined: readable over the red banner
      text(c2, p.text, 0, 0, p.sub ? 22 : 18, p.col, 'center');
      if (p.sub) { text(c2, p.sub, 1, -15, 11, 'rgba(10,4,4,0.95)', 'center'); text(c2, p.sub, 0, -16, 11, '#ffb08a', 'center'); }
      c2.restore();
    });
  }
  function text(c2, s, x, y, size, col, align) {
    if (SKIN && SKIN.text) {
      var sc = size / 7.5, w = SKIN.measure(s, { font: 'ui', scale: sc });
      SKIN.text(c2, s, align === 'center' ? x - w / 2 : align === 'right' ? x - w : x, y, { font: 'ui', scale: sc, color: col }); return w;
    }
    c2.font = '700 ' + size + 'px Georgia, serif'; c2.textAlign = align || 'left'; c2.textBaseline = 'top';
    c2.lineWidth = 3; c2.strokeStyle = '#000'; c2.strokeText(s, x, y); c2.fillStyle = col; c2.fillText(s, x, y); c2.textAlign = 'left';
  }
  function drawHud(c2) {
    var r = hudRect(), u = uiScale();
    if (SKIN && SKIN.frame) SKIN.frame(c2, r, { role: 'window', team: 'a' });
    else { c2.fillStyle = 'rgba(20,14,16,0.9)'; c2.fillRect(r.x, r.y, r.w, r.h); }
    var x = r.x + 14 * u, y = r.y + 10 * u;
    text(c2, 'PARTY', x, y, 10 * u, '#c9a04a');
    text(c2, S.hp + ' / ' + S.maxHp, r.x + r.w - 14 * u, y, 10 * u, '#e6dcc4', 'right');
    var bar = { x: x, y: y + 15 * u, w: r.w - 28 * u, h: 7 * u };
    if (SKIN && SKIN.bar) SKIN.bar(c2, bar, S.hp / S.maxHp, S.hp / S.maxHp > 0.3 ? 'hp' : 'hpLow', {});
    else { c2.fillStyle = '#300'; c2.fillRect(bar.x, bar.y, bar.w, bar.h); c2.fillStyle = '#c33'; c2.fillRect(bar.x, bar.y, bar.w * S.hp / S.maxHp, bar.h); }
    // gold and torches
    c2.fillStyle = '#e0a830'; c2.beginPath(); c2.arc(x + 5 * u, y + 34 * u, 5 * u, 0, TAU); c2.fill(); c2.strokeStyle = '#5a3a0a'; c2.lineWidth = 1; c2.stroke();
    text(c2, String(S.gold), x + 14 * u, y + 28.5 * u, 11 * u, '#f2d78e');
    var tx = r.x + r.w - 14 * u - (SKIN && SKIN.measure ? SKIN.measure('TORCHES ' + S.torches, { font: 'ui', scale: 11 * u / 7.5 }) : 70 * u) - 14 * u;
    c2.save(); c2.translate(tx + 3 * u, y + 41 * u); c2.rotate(-0.2); c2.fillStyle = '#7a4a24'; c2.fillRect(-1.5 * u, -12 * u, 3 * u, 12 * u); c2.fillStyle = '#2e2224'; c2.fillRect(-2.5 * u, -15 * u, 5 * u, 4 * u); c2.restore();
    text(c2, 'TORCHES ' + S.torches, r.x + r.w - 14 * u, y + 28.5 * u, 11 * u, S.torches ? '#ffc861' : '#8a7a70', 'right');
  }
  function endCard(c2) {
    var a = Math.min(1, S.endT / 30), w = 260, h = 70, r = { x: (W - w) / 2, y: 92, w: w, h: h };
    c2.save(); c2.globalAlpha = a;
    if (SKIN && SKIN.frame) SKIN.frame(c2, r, { role: 'window', focus: true }); else { c2.fillStyle = '#1a1014'; c2.fillRect(r.x, r.y, w, h); }
    text(c2, 'THE IRON GATE', W / 2, r.y + 14, 15, '#f2d78e', 'center');
    text(c2, 'GOLD ' + S.gold + '   TORCHES ' + S.torches, W / 2, r.y + 40, 11, '#e6dcc4', 'center');
    c2.restore();
  }

  // ---------------------------------------------------------------- page
  function setAuto(on) { S.auto = on; document.getElementById('autoBtn').textContent = 'Autopilot: ' + (on ? 'on' : 'off'); }
  function restart() { var a = S.auto; reset(); setAuto(a); render(); }
  function applyParams() { torch.setParams({ tiers: PR.tiers, drainPerSec: PR.drainPerSec, torchAmount: PR.torchAmount, darkness: PR.darkness, meter: PR.meter, tint: PR.tint, eyes: PR.eyes, uiScale: uiScale() }); syncUi(); }
  function syncUi() {
    var set = function (id, v, txt) { var el = document.getElementById(id); if (el) el.value = v; var o = document.getElementById(id + 'O'); if (o) o.textContent = txt; };
    set('drain', PR.drainPerSec, PR.drainPerSec + ' / s'); set('amount', PR.torchAmount, '+' + PR.torchAmount); set('dark', PR.darkness, '\u00d7' + PR.darkness);
    [['tiersSeg', PR.tiers], ['cornerSeg', PR.meter], ['tintSeg', PR.tint], ['eyesSeg', PR.eyes]].forEach(function (p) {
      var el = document.getElementById(p[0]); if (!el) return;
      Array.prototype.forEach.call(el.querySelectorAll('button'), function (b) { b.setAttribute('aria-checked', b.dataset.v === p[1] ? 'true' : 'false'); });
    });
    var T = torch.tiers(), cur = torch.tier().index, rows = '<tr><th>Tier</th><th>dark</th><th>loot</th><th>first</th><th>crit</th></tr>';
    T.forEach(function (t, i) { rows += '<tr' + (i === cur ? ' class="on"' : '') + '><td style="color:' + t.color + '">' + t.name + '</td><td>' + t.dark.toFixed(2) + '</td><td>\u00d7' + fmt(t.loot) + '</td><td>\u00d7' + fmt(t.surprise) + '</td><td>\u00d7' + fmt(t.crit) + '</td></tr>'; });
    var tb = document.getElementById('tierTable'); if (tb && tb.dataset.k !== rows) { tb.innerHTML = rows; tb.dataset.k = rows; }
    var info = document.getElementById('info'), st = torch.state();
    if (info) info.innerHTML = '<b>' + st.tierName + '</b> &middot; light ' + Math.round(st.light) + ' &middot; loot &times;' + fmt(torch.mult().loot);
  }
  function wire() {
    var bind = function (id, key) { var el = document.getElementById(id); el.addEventListener('input', function () { PR[key] = +el.value; applyParams(); }); };
    bind('drain', 'drainPerSec'); bind('amount', 'torchAmount'); bind('dark', 'darkness');
    [['tiersSeg', 'tiers'], ['cornerSeg', 'meter'], ['tintSeg', 'tint'], ['eyesSeg', 'eyes']].forEach(function (p) {
      document.getElementById(p[0]).addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; PR[p[1]] = b.dataset.v; applyParams(); });
    });
    document.getElementById('torchBtn').onclick = function () { startCast(); };
    document.getElementById('douseBtn').onclick = function () { torch.spend(25); logEv('spend'); };
    document.getElementById('autoBtn').onclick = function () { setAuto(!S.auto); };
    setAuto(S.auto);
    document.getElementById('restartBtn').onclick = restart;
    var beats = document.getElementById('beats');
    MOMENTS.forEach(function (m) { var b = document.createElement('button'); b.className = 'beat'; b.textContent = m.name; b.onclick = function () { location.search = '?t=' + m.t + '&freeze=1'; }; beats.appendChild(b); });
  }
  var MOMENTS = [{ name: 'Radiant chest', t: 3400 }, { name: 'Struck first', t: 17250 }, { name: 'Gloom ambush', t: 26800 }, { name: 'Eyes in the dark', t: 33500 }, { name: 'New torch', t: 37700 }, { name: 'Iron gate', t: 46600 }];

  function layoutView() {
    var narrow = Math.min(window.innerWidth || 1280, document.documentElement.clientWidth || 1280) < 600;
    var nw = narrow ? 400 : 640;
    var nh = narrow ? 440 : 360;
    if (nw !== W || nh !== H) { W = nw; H = nh; if (torch) { torch.setParams({ uiScale: uiScale() }); torch.layout(); } }
  }

  window.__state = function () {
    var P = px(), c = cam(), st = torch.state(), out = { t: Math.round(S.n * STEP), seed: SEED, view: { w: W, h: H }, cam: Math.round(c), light: st.light, tier: st.tierName, shownDark: st.shownDark,
      eyes: st.eyes, gold: S.gold, hp: S.hp, torches: S.torches, auto: S.auto, ended: S.ended, walk: walkLimits(), lead: Math.round(S.lead * 10) / 10, casting: S.castT >= 0,
      enc: S.enc ? { foe: S.enc.id, state: S.enc.state, ambush: S.enc.ambush, crit: S.enc.crit } : null, meter: st.meter, hud: hudRect(), actors: [] };
    var foe = S.enc && S.enc.state !== 'wait' && S.enc.state !== 'flee' ? S.enc : null, foeId = foe ? foe.id + S.lurks.indexOf(foe) : null;
    ['sword', 'mage', 'spear'].forEach(function (k) {
      out.actors.push({ id: k, x: Math.round(P[k]), facing: S.face > 0 ? 'right' : 'left', target: foeId, vx: S.vx, asset: k, anim: cast[k].info().anim, flash: cast[k].info().anim === 'hurt' });
    });
    S.lurks.forEach(function (L, i) { if (L.state !== 'wait' && !L.gone) out.actors.push({ id: L.id + i, x: Math.round(L.fx), facing: L.face > 0 ? 'right' : 'left', target: L.state === 'flee' ? null : 'sword', vx: L.state === 'flee' ? 216 : 0, asset: L.id, anim: L.state }); });
    out.log = S.log.slice(-30);
    out.torch = torch.stats();
    return out;
  };
  window.__demo = { step: function (n) { for (var i = 0; i < (n || 1); i++) step(); render(); }, torch: function () { return torch; }, cast: function () { return cast; }, labels: function () { return S.labels.map(function (l) { return l.text; }); } };

  function boot() {
    layoutView();
    reset(); makeTorch(); bakeCorridor();
    if (!FREEZE) { wire(); syncUi(); }
    addEventListener('resize', function () { layoutView(); render(); });
    if (HAS_T) { for (var n = Math.floor(T0 / STEP); n > 0; n--) step(); }
    render();
    if (FREEZE) { window.__frozen = true; if (document.getElementById('beats').children.length === 0) wire(); syncUi(); return; }
    var acc = 0, prev = null, uiT = 0;
    function frame(now) {
      if (prev === null) prev = now;
      acc += Math.min(250, now - prev); prev = now;
      while (acc >= STEP) { step(); acc -= STEP; }
      render();
      if (++uiT % 10 === 0) syncUi();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  // boot once the kit and the lurker pose paintings are decoded (the frozen frame is drawn only once)
  KIT.ready(function () {
    loadPoses();
    var ims = []; Object.keys(POSE).forEach(function (id) { Object.keys(POSE[id]).forEach(function (an) { ims.push(POSE[id][an].im); }); });
    Promise.all(ims.map(function (im) { return im.decode ? im.decode().catch(function () {}) : null; })).then(boot);
  });
})();
