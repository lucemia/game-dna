/* A-22 boss-telegraphs demo: a pixel boss arena (256x144 native). The boss's attacks come from the module, driven by the
   pattern data in patterns/cinderclaw.json (inlined as window.__BT_PATTERN). The hero (pixel-kit actor palette with a 4-frame
   side walk, strike frames and a held sword) is flown by a seeded autopilot that dodges with tg.escape(); any key takes over.
   Everything advances in step(); ?t=<ms>&freeze=1 replays the same steps. ASCII only. */
(function () {
  'use strict';
  const Q = new URLSearchParams(location.search), PXS = window.GameDNA_PixelScene, BT = window.GameDNA_BossTelegraphs;
  const T0 = Q.has('t') ? Math.max(0, +Q.get('t') || 0) : null, FREEZE = Q.get('freeze') === '1', MUT = Q.get('mutant') || '';
  const STEP = 1000 / 60, VW = 256, VH = 144, SEED = (+Q.get('seed') || 7) >>> 0;
  const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  const buf = document.createElement('canvas'); buf.width = VW; buf.height = VH;
  const g = buf.getContext('2d');
  const P = { minTelegraphMs: 600, speedUp: 'data', color: 'red', ground: 'stone', bar: 'top', banner: 'on', auto: 'on' };
  for (const k in P) if (Q.has(k)) P[k] = Q.get(k);
  P.minTelegraphMs = +P.minTelegraphMs || 600;
  let PATTERN = JSON.parse(JSON.stringify(window.__BT_PATTERN));
  if (MUT === 'short') { PATTERN.minTelegraphMs = 0; Object.keys(PATTERN.attacks).forEach(k => { PATTERN.attacks[k].windupMs = 250; }); }

  /* ---------------- seeded random ---------------- */
  function mkRng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------------- art: hero (pixel-kit actor palette, 4-frame side walk, strike frames, held sword) ---------------- */
  const OLN = '#1a1024';
  function mkc(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); return c; }
  function outline(c, col) {
    const x = c.getContext('2d'), w = c.width, h = c.height, d = x.getImageData(0, 0, w, h).data, add = [];
    const op = (X, Y) => X >= 0 && Y >= 0 && X < w && Y < h && d[(Y * w + X) * 4 + 3] > 0;
    for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) if (!op(X, Y) && (op(X + 1, Y) || op(X - 1, Y) || op(X, Y + 1) || op(X, Y - 1))) add.push([X, Y]);
    x.fillStyle = col; add.forEach(([X, Y]) => x.fillRect(X, Y, 1, 1)); return c;
  }
  const HPAL = { h: '#b8642c', H: '#7a3c1c', s: '#f8c8a0', S: '#d09068', e: '#2a1428', c: '#3c72e4', C: '#98c4ff', 1: '#2442a4', b: '#5c3420', y: '#ffe070', 2: '#5c3420', 3: '#3a2014' };
  const HEAD = ['....oooooo....', '...ohhhhhho...', '..ohhhhHhhho..', '..oHhhhhhhho..', '..oHHhhsssso..', '..oHHhssesso..', '..oHHhsssSo...', '...oHHssSSo...'];
  const BODY = { mid: ['...oo1cc1oo...', '..o11cCc11o...', '..o1cCcc11o...', '..o1bsbbb1o...', '...oc1c11o....'],
    fwd: ['...oo1cc1oo...', '..o11ccCc1o...', '..o1cccCCso...', '..o1bbbbb1o...', '...oc1c11o....'],
    back: ['...oo1cc1oo...', '..o1Ccc111o...', '.osCccc111o...', '..o1bbbbb1o...', '...oc1c11o....'] };
  const LEG = { pass: ['...o2o22o.....', '...o3o33o.....', '...oooooo.....'], a: ['..o2oo22o.....', '..o3o.o33o....', '..ooo.oooo....'], b: ['..o22o.o2o....', '..o33o.o3o....', '..oooo.ooo....'] };
  const ACT = {
    down: ['....oooooo....', '...ohhhhhho...', '..ohhhHhhhho..', '..ohhhhhhhHo..', '..oHhsssshHo..', '..ohsesseSho..', '..oHsssssSHo..', '...osssSSSo...', '..oo1ccc11oo..', '.os1ccCcc11so.', '.oS1ccccC11So.', '.oo1bbybb11oo.', '...oc1cc11o...', '...o2oo22oo...', '...o3o.o33o...', '...ooo.oooo...'],
    up: ['....oooooo....', '...ohhhhhho...', '..ohhhHhhhho..', '..ohhhhhhhHo..', '..oHhhhhhhHo..', '..ohhhHhhHho..', '..oHhhhhhHHo..', '...oHHHHHHo...', '..oo1ccc11oo..', '.os1cccc111so.', '.oS1cccc111So.', '.oo1bbbbb11oo.', '...oc1cc11o...', '...o2oo22oo...', '...o3o.o33o...', '...ooo.oooo...']
  };
  const HERO_FACING = 'right';
  function leftRows(rows) {   // the side rows turned around and lit again from the top left (not a mirror)
    return rows.map(r0 => {
      const r = r0.split('').reverse(), hadC = r0.indexOf('C') >= 0, hadS = r0.indexOf('S') >= 0;
      for (let i = 0; i < r.length; i++) { if (r[i] === 'C') r[i] = 'c'; if (r[i] === 'S') r[i] = 's'; }
      if (hadC) { const i = r.findIndex(ch => ch === 'c'); if (i >= 0) r[i] = 'C'; }
      if (hadS) { let i = -1; for (let k = r.length - 1; k >= 0; k--) if (r[k] === 's') { i = k; break; } if (i >= 0) r[i] = 'S'; }
      return r.join('');
    });
  }
  const HA = { walk: [], strike: {}, up: [], down: [] };
  (function buildHero() {
    const both = rows => ({ right: PXS.strArt(rows, HPAL), left: PXS.strArt(leftRows(rows), HPAL) });
    [['fwd', 'a'], ['mid', 'pass'], ['back', 'b'], ['mid', 'pass']].forEach(([bd, lg]) => HA.walk.push(both(HEAD.concat(BODY[bd], LEG[lg]))));
    Object.entries({ wind: ['back', 'pass'], swing: ['fwd', 'a'], follow: ['fwd', 'b'] }).forEach(([k, [bd, lg]]) => { HA.strike[k] = both(HEAD.concat(BODY[bd], LEG[lg])); });
    ['up', 'down'].forEach(d => [0, 1].forEach(f => {
      const rows = ACT[d].slice();
      if (f === 1) { rows[13] = '...o2o.o22o...'; rows[14] = '..o3oo..o33o..'; rows[15] = '..ooo...oooo..'; }
      HA[d].push(PXS.strArt(rows, HPAL));
    }));
  })();
  const HAND = { fwd: [10, 10], mid: [5, 11], back: [2, 10], down: [2, 10], up: [12, 10] };
  const ANG = { rest: 0.45, wind: -2.25, swing: 0.0, follow: 0.55, down: 2.6, up: 0.55 }, BLADE = 6, SWC = {};
  function swordArt(ang) {
    const key = ang.toFixed(3); if (SWC[key]) return SWC[key];
    const c = mkc(33, 33), x = c.getContext('2d'), dx = Math.cos(ang), dy = Math.sin(ang), seen = {};
    const px = (i, j, col) => { const k = i + ',' + j; if (seen[k] && col !== '#ffffff') return; seen[k] = 1; x.fillStyle = col; x.fillRect(i, j, 1, 1); };
    const gx = Math.round(16 + dx), gy = Math.round(16 + dy);
    px(gx, gy, '#d8a030'); px(Math.round(gx - dy), Math.round(gy + dx), '#ffe070'); px(Math.round(gx + dy), Math.round(gy - dx), '#a8703a');
    for (let i = 2; i <= BLADE + 1; i++) px(Math.round(16 + dx * i), Math.round(16 + dy * i), i === BLADE + 1 ? '#ffffff' : i % 2 ? '#dfe6f2' : '#c4ccdc');
    outline(c, OLN); x.clearRect(16, 16, 1, 1);
    return (SWC[key] = c);
  }
  const VAR = new Map();
  function variant(img, col, amt, keepOutline) {   // every pixel (except the dark outline) pushed toward a colour; opaque
    let m = VAR.get(img); if (!m) VAR.set(img, m = {});
    const key = col + amt; if (m[key]) return m[key];
    const c = mkc(img.width, img.height), x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height), a = d.data, n = parseInt(col.slice(1), 16), R = n >> 16, G = (n >> 8) & 255, B = n & 255;
    for (let i = 0; i < a.length; i += 4) { if (!a[i + 3] || (keepOutline !== false && a[i] + a[i + 1] + a[i + 2] < 90)) continue; a[i] = Math.round(a[i] + (R - a[i]) * amt); a[i + 1] = Math.round(a[i + 1] + (G - a[i + 1]) * amt); a[i + 2] = Math.round(a[i + 2] + (B - a[i + 2]) * amt); }
    x.putImageData(d, 0, 0); return (m[key] = c);
  }

  /* ---------------- art: the boss (code-pixelled frontal crab, shaded lobes lit from the top left) ---------------- */
  const BW = 56, BH = 46, BFX = 28, BFY = 44;   // canvas, feet point
  const SHELL = ['#2a0e16', '#5a1c22', '#8a2e26', '#b44a2a', '#dc7234', '#f8a24a'], CLAW = ['#2a0e16', '#62202a', '#963a2c', '#c45e34', '#ec8c44', '#ffc070'];
  const ROCK = ['#241a24', '#4a3640', '#76585c', '#a88a80'], CREAM = ['#8a5a40', '#c89a6a', '#f0d0a0'];
  function hsh(x, y, s) { let n = Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663) ^ Math.imul((s | 0) + 1, 83492791); n = Math.imul(n ^ (n >>> 13), 0x5bd1e995); n ^= n >>> 15; return (n >>> 0) / 4294967296; }
  function bossArt(pose) {
    // pose: idle0 | idle1 | wind | slam | leap
    const c = mkc(BW, BH), x = c.getContext('2d');
    const put = (X, Y, col) => { if (X < 0 || Y < 0 || X >= BW || Y >= BH) return; x.fillStyle = col; x.fillRect(X, Y, 1, 1); };
    const lobe = (cx, cy, r, sq, ramp, seed, cut) => {
      for (let Y = Math.floor(cy - r / sq) - 1; Y <= cy + r / sq + 1; Y++) for (let X = Math.floor(cx - r) - 1; X <= cx + r + 1; X++) {
        const nx = (X + 0.5 - cx) / r, ny = (Y + 0.5 - cy) * sq / r, d = Math.hypot(nx, ny);
        if (d > 1 || (cut && cut(X, Y))) continue;
        const lit = -(nx * 0.6 + ny * 0.8) + (1 - d) * 0.35 + (hsh(X >> 1, Y >> 1, seed) - 0.5) * 0.35, n = ramp.length;
        const k = lit > 0.55 ? n - 1 : lit > 0.2 ? n - 2 : lit > -0.15 ? n - 3 : lit > -0.5 ? n - 4 : Math.max(1, n - 5);
        put(X, Y, ramp[Math.max(1, k)]);
      }
    };
    const seg = (x0, y0, x1, y1, col, col2) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) { const X = Math.round(x0 + (x1 - x0) * i / n), Y = Math.round(y0 + (y1 - y0) * i / n); put(X, Y, col); if (col2) put(X, Y + 1, col2); } };
    const squash = pose === 'slam' ? 2 : 0, lift = pose === 'leap' ? -2 : 0, by = 26 + squash + lift;
    // legs (three a side), alternating lift
    const legUp = pose === 'idle1' ? 1 : 0;
    [[17, 33, 9, 39, 7, 42], [20, 35, 14, 40, 13, 43], [24, 36, 21, 41, 20, 43]].forEach((L, i) => {
      if (pose === 'leap') { seg(L[0], L[1] - 2, L[2] + 2, L[3] - 4, ROCK[1], ROCK[0]); seg(BW - 1 - L[0], L[1] - 2, BW - 1 - L[2] - 2, L[3] - 4, ROCK[1], ROCK[0]); return; }
      const u = (i % 2 === 0 ? legUp : 1 - legUp) && pose.indexOf('idle') === 0 ? 1 : 0;
      seg(L[0], L[1] + squash, L[2], L[3] - u, ROCK[2], ROCK[0]); seg(L[2], L[3] - u, L[4], L[5] - u, ROCK[1], null);
      const v = (i % 2 === 1 ? legUp : 1 - legUp) && pose.indexOf('idle') === 0 ? 1 : 0;
      seg(BW - 1 - L[0], L[1] + squash, BW - 1 - L[2], L[3] - v, ROCK[1], ROCK[0]); seg(BW - 1 - L[2], L[3] - v, BW - 1 - L[4], L[5] - v, ROCK[0], null);
    });
    // arms and claws
    const clawY = pose === 'wind' ? 10 : pose === 'slam' ? 32 : pose === 'leap' ? 16 : 22, clawX = pose === 'slam' ? 7 : 8;
    seg(17, by + 2, clawX + 3, clawY + 5, CLAW[2], CLAW[1]); seg(BW - 18, by + 2, BW - clawX - 4, clawY + 5, CLAW[1], CLAW[0]);
    const pincer = side => (X, Y) => { const cx = side < 0 ? clawX : BW - 1 - clawX; const dx = (X - cx) * side, dy = Y - clawY; return dy < -1 && dx > -2 && dx < 2 + (-dy - 1); };
    lobe(clawX, clawY, 7.2, 1.05, CLAW, 3, pincer(-1)); lobe(BW - 1 - clawX, clawY, 7.2, 1.05, CLAW, 4, pincer(1));
    // shell, spikes, belly plates
    lobe(BFX, by, 15.5, 1.22, SHELL, 1);
    [[16, 0], [21, -3], [28, -4], [35, -3], [40, 0]].forEach(([sx, sy], i) => { for (let k = 0; k < 6; k++) { const w = Math.max(0, 2 - (k >> 1)); for (let j = -w; j <= w; j++) put(sx + j + (i < 2 ? -k >> 2 : i > 2 ? k >> 2 : 0), by - 9 + sy - k + squash, j < 0 ? ROCK[3] : j > 0 ? ROCK[1] : ROCK[2]); } });
    for (let r = 0; r < 3; r++) { const yy = by + 4 + r * 3, half = 9 - r * 2; for (let X = BFX - half; X <= BFX + half; X++) put(X, yy, r === 0 ? CREAM[2] : CREAM[1]); put(BFX - half - 1, yy, CREAM[0]); put(BFX + half + 1, yy, CREAM[0]); }
    // mouth
    const mouthGlow = pose === 'wind' || pose === 'slam';
    for (let X = BFX - 5; X <= BFX + 5; X++) { put(X, by + 1, '#1a0810'); put(X, by + 2, mouthGlow ? (Math.abs(X - BFX) < 3 ? '#fff0a0' : '#ff8a30') : '#3a1018'); }
    // eye stalks + eyes (the pupils are drawn per frame toward the target)
    seg(BFX - 6, by - 11, BFX - 7, by - 16, ROCK[1], null); seg(BFX + 6, by - 11, BFX + 7, by - 16, ROCK[1], null);
    const eye = pose === 'wind' || pose === 'slam' ? ['#ff5030', '#ffd0a0'] : ['#ffd040', '#fff8c0'];
    [BFX - 9, BFX + 6].forEach(ex => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (!((i === 0 || i === 3) && (j === 0 || j === 3))) put(ex + i, by - 20 + j, eye[0]); put(ex + 1, by - 20, eye[1]); });
    outline(c, '#140810');
    c.eyes = [[BFX - 9, by - 20], [BFX + 6, by - 20]];
    return c;
  }
  const BOSS = {}; ['idle0', 'idle1', 'wind', 'slam', 'leap'].forEach(p => { BOSS[p] = bossArt(p); });

  /* ---------------- scene ---------------- */
  const ROWS = f => ['PTPPTPTPPTPTPPTP'].concat([1, 2, 3, 4, 5, 6, 7].map(i => (i % 2 ? 'T' : 'P') + f.repeat(14) + (i % 2 ? 'P' : 'T')), ['uRuuRuuuRuuRuuRu']);
  const MAPS = { stone: ROWS('c'), sand: ROWS('s') };
  const SCENES = {};
  function scene() {
    if (!SCENES[P.ground]) SCENES[P.ground] = PXS.scene({ map: MAPS[P.ground] || MAPS.stone, seed: 11, props: [{ k: 'torch', x: 24, y: 28 }, { k: 'torch', x: 232, y: 28 }, { k: 'pillar', x: 20, y: 120 }, { k: 'pillar', x: 236, y: 120 }] });
    return SCENES[P.ground];
  }
  const AR = { x0: 22, x1: 234, y0: 48, y1: 126 };   // where feet may stand (the bottom row is kept for the boss bar when it sits at the bottom)
  // the two stone pillars are solid: the hero's feet may not stand behind or inside them (it would vanish behind the column)
  const PILLARS = [[20, 120], [236, 120]];
  function pillarAt(x, y) { return MUT !== 'wide' && PILLARS.some(([px, py]) => Math.abs(x - px) < 15 && y > py - 50 && y < py + 5); }
  // walkable limits: kept clear of the tree border and the torches, so a tall sprite never hides the hero (?mutant=wide: the old limits)
  // the boss's body: the hero's feet may not stand on it or behind it (the big sprite would hide the hero)
  function behindBoss(x, y) { const B = W.boss; if (!B.alive) return false; return MUT === 'wide' ? Math.hypot(x - B.x, (y - B.y) * 1.5) <= 24 : Math.abs(x - B.x) < 31 && y > B.y - 50 && y < B.y + 4; }
  // The drawn floor IS the walkable area: a raised stone wall closes it at the back, low ledges at the sides (and at the front
  // when the boss bar sits at the bottom). The hero's body stops on the wall edge, so it is never hidden by scenery and never
  // stopped by an invisible wall. Mutants for the check: ?mutant=wide (old limits, no walls), ?mutant=inset (r5 limits, no walls).
  const WALLED = MUT !== 'wide' && MUT !== 'inset';
  function floorRect() {
    if (!WALLED) return { x0: 16, y0: 16, x1: 240, y1: 128 };   // the cobbles of the map, as drawn without walls
    return { x0: 27, y0: 55, x1: 229, y1: P.bar === 'bottom' ? 116 : 128 };
  }
  function arena() {
    if (MUT === 'wide') { AR.x0 = 22; AR.x1 = 234; AR.y0 = 48; AR.y1 = P.bar === 'bottom' ? 112 : 126; return AR; }
    if (MUT === 'inset') { AR.x0 = 34; AR.x1 = 222; AR.y0 = 58; AR.y1 = P.bar === 'bottom' ? 112 : 126; return AR; }
    const F = floorRect();
    AR.x0 = F.x0 + 7; AR.x1 = F.x1 - 7; AR.y0 = F.y0 + 3; AR.y1 = F.y1 - 2; return AR;
  }
  // raised stone: cap, brick face, shadow on the floor (sandstone on the sand ground)
  const WALLC = { stone: { cap: ['#5a5068', '#6e6478', '#857c90'], face: ['#3a3448', '#4a4456', '#5a5468'], lip: '#a49cb0', mortar: '#2a2434' },
    sand: { cap: ['#9a7a4c', '#b08e5c', '#c6a470'], face: ['#6e5432', '#806440', '#94744c'], lip: '#e2c690', mortar: '#4e3a22' } };
  const WALLCACHE = {};
  function drawWalls(g0) {
    if (!WALLED) return;
    const key = P.ground + P.bar;
    if (WALLCACHE[key]) { g0.drawImage(WALLCACHE[key], 0, 0); return; }
    const cvw = mkc(VW, VH), gg = cvw.getContext('2d');
    paintWalls(gg); WALLCACHE[key] = cvw; g0.drawImage(cvw, 0, 0);
  }
  function paintWalls(gg) {
    const F = floorRect(), C = WALLC[P.ground] || WALLC.stone, FACE = 12;
    const cap = (x, y, w, h) => {   // flagstone slabs: 6 px rows, staggered 12 px slabs, dark seams, a lit top-left edge
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const X = x + i, Y = y + j, row = Math.floor(Y / 6), off = (row % 2) * 6, sx = Math.floor((X + off) / 12), ry = Y % 6, rx = (X + off) % 12;
        const v = hsh(sx, row, 5);
        gg.fillStyle = ry === 5 || rx === 11 ? C.mortar : ry === 0 || rx === 0 ? C.cap[2] : C.cap[v < 0.35 ? 0 : 1];
        gg.fillRect(X, Y, 1, 1);
      }
    };
    const bricks = (x, y, w, h) => {
      gg.fillStyle = C.face[1]; gg.fillRect(x, y, w, h);
      for (let j = 0; j < h; j += 4) { gg.fillStyle = C.mortar; gg.fillRect(x, y + j + 3, w, 1); const off = (j / 4) % 2 ? 4 : 0; for (let i = off; i < w; i += 8) gg.fillRect(x + i, y + j, 1, 3); gg.fillStyle = C.face[2]; for (let i = off + 1; i < w; i += 8) gg.fillRect(x + i, y + j, 6, 1); }
    };
    // back wall: cap from the tree line down to the face, brick face, lip, soft shadow on the floor
    cap(16, 16, 224, F.y0 - FACE - 16); bricks(16, F.y0 - FACE, 224, FACE);
    gg.fillStyle = C.lip; gg.fillRect(16, F.y0 - FACE, 224, 1);
    // side ledges (cap + inner face line), front ledge when the floor stops above the hedge
    const sideTop = F.y0 - FACE;
    cap(16, sideTop, F.x0 - 16, 128 - sideTop); cap(F.x1, sideTop, 240 - F.x1, 128 - sideTop);
    gg.fillStyle = C.face[0]; gg.fillRect(F.x0 - 2, F.y0, 2, F.y1 - F.y0); gg.fillRect(F.x1, F.y0, 2, F.y1 - F.y0);
    gg.fillStyle = C.lip; gg.fillRect(F.x0 - 3, sideTop, 1, F.y1 - sideTop); gg.fillRect(F.x1 + 2, sideTop, 1, F.y1 - sideTop);
    if (F.y1 < 128) { cap(F.x0 - 3, F.y1, F.x1 - F.x0 + 6, 3); bricks(F.x0 - 3, F.y1 + 3, F.x1 - F.x0 + 6, 125 - F.y1); gg.fillStyle = C.lip; gg.fillRect(F.x0 - 3, F.y1, F.x1 - F.x0 + 6, 1); }
    // shadow cast on the floor by the back wall and the side ledges
    gg.fillStyle = 'rgba(16,6,20,0.28)'; gg.fillRect(F.x0, F.y0, F.x1 - F.x0, 3); gg.fillRect(F.x0, F.y0, 2, F.y1 - F.y0);
    gg.fillStyle = 'rgba(16,6,20,0.14)'; gg.fillRect(F.x0, F.y0 + 3, F.x1 - F.x0, 2);
  }
  const ANCH = [[168, 86], [96, 82], [150, 108], [120, 80]];

  /* ---------------- game state ---------------- */
  let W, simT, events, rand, tg, keys = {}, taps = {};
  const counters = { warn: 0, dodged: 0, hits: 0 };
  function log(ev, extra) { const e = Object.assign({ t: Math.round(simT), ev }, extra || {}); events.push(e); if (events.length > 600) events.shift(); return e; }
  function reset() {
    arena();
    simT = 0; events = []; rand = mkRng(SEED);
    counters.warn = 0; counters.dodged = 0; counters.hits = 0;
    W = { t: 0, scene: 'fight', sceneT: 0, shake: 0,
      hero: { id: 'hero', x: 70, y: 104, dir: 'right', moving: false, walk: 0, frame: 1, strike: -1, cd: 0, hp: 6, maxHp: 6, inv: 0, flash: 0, kb: null, react: 0, reactFor: -1, greedy: 0, target: 'boss', vx: 0, vy: 0 },
      boss: { id: 'boss', x: ANCH[0][0], y: ANCH[0][1], z: 0, hp: 72, maxHp: 72, pose: 'idle', poseT: 0, flash: 0, leap: null, anchor: 0, attacks: 0, alive: true, deadT: 0 },
      fx: [], seenTel: {} };
    if (tg) tg.clear();
  }
  function bossInfo() {
    const B = W.boss;
    if (W.t < 30) return null;
    return { id: 'boss', x: B.x, y: B.y, hp: B.hp, maxHp: B.maxHp, alive: B.alive };
  }
  function makeTg() {
    tg = BT.create({
      view: { w: VW, h: VH }, pattern: PATTERN, name: 'Cinderclaw', skin: 'pixel16',
      params: { minTelegraphMs: P.minTelegraphMs, speedUp: P.speedUp, color: P.color, bar: P.bar, banner: P.banner, style: 'pixel', seed: SEED },
      boss: bossInfo,
      targets: () => W.scene === 'fight' ? [{ id: 'hero', x: W.hero.x, y: W.hero.y, r: 5 }] : [],
      onHit: (id, info) => { if (id === 'hero' && MUT !== 'nohit') hurtHero(info); },
      onResolve: r => { counters.warn++; if (r.hits.indexOf('hero') < 0) { counters.dodged++; log('dodge', { attack: r.attack, shape: r.shape, frames: r.frames }); } else log('resolveHit', { attack: r.attack, shape: r.shape, frames: r.frames }); W.boss.pose = 'slam'; W.boss.poseT = 10; W.shake = 6; },
      onAttack: a => { W.boss.pose = 'wind'; W.boss.poseT = Math.round(a.windupMs / STEP); W.boss.attacks++; log('attack', { name: a.name, phase: a.phase, windupMs: a.windupMs }); },
      onPhase: (n, info) => { log('phase', { phase: n, label: info.label, title: info.title }); },
      uiRects: () => [{ x: 3, y: 3, w: 50, h: 11 }],
      avoid: () => { const H = W.hero, B = W.boss, out = [{ x: H.x - 8, y: H.y - 18, w: 16, h: 20 }]; if (B.alive) out.push({ x: B.x - BFX + 4, y: B.y - BFY - B.z + 2, w: BW - 8, h: BH - 2 }); return out; },
      canStand: (x, y) => x > AR.x0 && x < AR.x1 && y > AR.y0 && y < AR.y1 && !pillarAt(x, y) && !behindBoss(x, y)
    });
  }

  /* ---------------- rules ---------------- */
  function hurtHero(info) {
    const H = W.hero;
    if (H.inv > 0) { log('hitBlocked', { attack: info.attack }); return; }
    H.hp = Math.max(0, H.hp - 1); H.inv = 50; H.flash = 10; counters.hits++;
    const a = Math.atan2(H.y - W.boss.y, H.x - W.boss.x); H.kb = { x: Math.cos(a) * 1.6, y: Math.sin(a) * 1.2, t: 8 }; H.strike = -1;
    log('hit', { attack: info.attack, shape: info.shape, hp: H.hp });
    for (let i = 0; i < 8; i++) W.fx.push({ k: 'spark', x: H.x, y: H.y - 8, vx: Math.cos(i * 0.785) * 1.2, vy: Math.sin(i * 0.785) * 1.2 - 0.4, t: 0, life: 14, col: i % 2 ? '#ffe0a0' : '#ff6a4a' });
  }
  function hitBoss() {
    const B = W.boss; if (!B.alive || B.z > 2) return false;
    B.hp = Math.max(0, B.hp - 2); B.flash = 9;
    log('bossHit', { hp: B.hp });
    const H = W.hero, ang = Math.atan2(B.y - 10 - (H.y - 8), B.x - H.x);
    for (let i = 0; i < 7; i++) W.fx.push({ k: 'spark', x: B.x - Math.cos(ang) * 12, y: B.y - 12 - Math.sin(ang) * 6, vx: Math.cos(ang + Math.PI + (i - 3) * 0.4) * 1.3, vy: Math.sin(ang + Math.PI + (i - 3) * 0.4) * 1.3, t: 0, life: 12, col: i % 2 ? '#ffffff' : '#ffd070' });
    if (B.hp <= 0) { B.alive = false; B.deadT = 0; log('victory', {}); W.scene = 'victory'; W.sceneT = 0; }
    return true;
  }
  function faceTo(x, y) { const H = W.hero, dx = x - H.x, dy = y - H.y; H.dir = Math.abs(dx) >= Math.abs(dy) * 0.7 ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
  function pilot() {
    // returns {mx, my, atk}: dodge first (after a short, seeded reaction delay), otherwise close in and swing
    const H = W.hero, B = W.boss, out = { mx: 0, my: 0, atk: false };
    if (W.scene !== 'fight' || !B.alive) return out;
    const esc = tg.escape(H.x, H.y, 5, { margin: 4 });
    const atk = tg.stats().attacks;
    if (esc) {   // react once per attack, after a short seeded delay (sometimes one greedy swing first)
      if (H.reactFor !== atk) { H.reactFor = atk; H.react = 6 + Math.floor(rand() * 14); H.greedy = rand() < 0.22 ? 1 : 0; }
      if (H.react > 0) { H.react--; if (H.greedy && H.cd === 0 && Math.hypot(B.x - H.x, B.y - H.y) < 41) out.atk = true; return out; }
      const dx = esc.x - H.x, dy = esc.y - H.y, d = Math.hypot(dx, dy) || 1; out.mx = dx / d; out.my = dy / d; return out;
    }
    if (B.leap) return out;
    // stand a little below-left or below-right of the boss, outside its body; never walk back into a shape that is still filling
    const side = H.x < B.x ? -1 : 1, gx = B.x + side * 34, gy = B.y + 6, dx = gx - H.x, dy = gy - H.y, d = Math.hypot(dx, dy);
    if (d > 3) { if (tg.danger(H.x + dx / d * 1.1, H.y + dy / d * 1.1, 9) >= 0) return out; out.mx = dx / d; out.my = dy / d; return out; }
    if (H.cd === 0) out.atk = true;
    return out;
  }
  function step() {
    W.t++; simT += STEP; W.sceneT++;
    const H = W.hero, B = W.boss;
    if (W.scene === 'victory') {
      B.deadT++; tg.step(STEP); H.strike = -1; H.moving = false; if (H.flash > 0) H.flash--;
      if (B.deadT < 70 && B.deadT % 6 === 0) { for (let i = 0; i < 4; i++) W.fx.push({ k: 'dust', x: B.x - 20 + ((B.deadT * 7 + i * 13) % 40), y: B.y, vx: (i - 1.5) * 0.15, vy: -0.3, t: 0, life: 24 }); W.shake = 2; }
      tickFx();
      if (W.sceneT > 200) { reset(); makeTg(); }
      return;
    }
    // input
    let inp;
    if (P.auto === 'on') inp = pilot();
    else {
      inp = { mx: (keys.right ? 1 : 0) - (keys.left ? 1 : 0), my: (keys.down ? 1 : 0) - (keys.up ? 1 : 0), atk: !!taps.atk }; taps = {};
      if (!inp.mx && !inp.my && touchGoal) { const dx = touchGoal.x - H.x, dy = touchGoal.y - H.y, d = Math.hypot(dx, dy); if (d > 2 && !(touchGoal.strike && Math.hypot(B.x - H.x, (B.y - H.y) * 1.3) < 39)) { inp.mx = dx / d; inp.my = dy / d; } else { if (touchGoal.strike) inp.atk = true; touchGoal = null; } }
    }
    // hero
    if (H.inv > 0) H.inv--; if (H.flash > 0) H.flash--; if (H.cd > 0) H.cd--;
    const px0 = H.x, py0 = H.y;
    if (H.kb) { H.x += H.kb.x; H.y += H.kb.y; if (--H.kb.t <= 0) H.kb = null; }
    H.vx = 0; H.vy = 0;
    if (H.strike >= 0) {
      H.strike++;
      if (H.strike === 7 && Math.hypot(B.x - H.x, (B.y - H.y) * 1.3) < 41) hitBoss();
      if (H.strike >= 18) H.strike = -1;
    } else if ((inp.mx || inp.my) && !H.kb) {
      const n = Math.hypot(inp.mx, inp.my) || 1, sp = 1.1;
      const nx = H.x + inp.mx / n * sp, ny = H.y + inp.my / n * sp;
      const okB = !behindBoss(nx, ny) || B.z > 6;
      if (okB) { H.x = nx; H.y = ny; } else if (!behindBoss(nx, H.y)) H.x = nx; else if (!behindBoss(H.x, ny)) H.y = ny;   // slide along the boss
      H.vx = inp.mx / n * sp; H.vy = inp.my / n * sp;
      faceTo(H.x + inp.mx * 10, H.y + inp.my * 10); H.moving = true; H.walk += sp; H.frame = Math.floor(H.walk / 5) % 4;
      H.target = null;
    } else { H.moving = false; H.frame = 1; H.target = 'boss'; if (B.alive) faceTo(B.x, B.y - 6); }
    if (inp.atk && H.strike < 0 && H.cd === 0 && !H.kb) { H.strike = 0; H.cd = 26; H.target = 'boss'; faceTo(B.x, B.y - 6); if (H.dir === 'up' || H.dir === 'down') H.dir = B.x >= H.x ? 'right' : 'left'; log('strike', {}); }
    H.x = Math.max(AR.x0, Math.min(AR.x1, H.x)); H.y = Math.max(AR.y0, Math.min(AR.y1, H.y));
    if (pillarAt(H.x, H.y)) { if (!pillarAt(H.x, py0)) H.y = py0; else if (!pillarAt(px0, H.y)) H.x = px0; else { H.x = px0; H.y = py0; } }
    // boss: poses and a leap to the next spot after every third attack (only while it recovers)
    if (B.flash > 0) B.flash--;
    if (B.poseT > 0 && --B.poseT === 0) B.pose = 'idle';
    if (B.leap) {
      const L = B.leap; L.t++;
      const k = Math.min(1, L.t / L.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      B.x = L.x0 + (L.x1 - L.x0) * e; B.y = L.y0 + (L.y1 - L.y0) * e; B.z = Math.sin(k * Math.PI) * 10;
      if (k >= 1) { B.leap = null; B.z = 0; W.shake = 5; for (let i = 0; i < 10; i++) W.fx.push({ k: 'dust', x: B.x + (i - 4.5) * 4, y: B.y, vx: (i - 4.5) * 0.12, vy: -0.25 - (i % 3) * 0.1, t: 0, life: 22 }); log('land', { anchor: B.anchor }); }
    } else if (!tg.busy() && B.attacks > 0 && B.attacks % 3 === 0 && B.lastLeap !== B.attacks && W.t > 60) {
      B.lastLeap = B.attacks; B.anchor = (B.anchor + 1) % ANCH.length;
      let to = ANCH[B.anchor];
      const covers = a => Math.hypot(a[0] - H.x, a[1] - H.y) < 30 || (MUT !== 'wide' && Math.abs(a[0] - H.x) < 30 && H.y > a[1] - 50 && H.y < a[1] + 8);   // never land on or in front of the hero
      for (let k = 0; k < ANCH.length && covers(to); k++) { B.anchor = (B.anchor + 1) % ANCH.length; to = ANCH[B.anchor]; }
      B.leap = { x0: B.x, y0: B.y, x1: to[0], y1: to[1], t: 0, dur: 40 }; B.pose = 'leap'; B.poseT = 40; log('leap', { to: B.anchor });
    }
    tg.step(STEP);
    // which telegraphs are new (for the counters in the side panel)
    tg.telegraphs().forEach(q => { if (!W.seenTel[q.id]) { W.seenTel[q.id] = 1; log('telegraph', { id: q.id, attack: q.attack, type: q.type }); } });
    tickFx();
    if (H.hp <= 0) { log('down', {}); reset(); makeTg(); }
  }
  function tickFx() {
    if (W.shake > 0) W.shake--;
    W.fx.forEach(f => { f.t++; f.x += f.vx; f.y += f.vy; if (f.k === 'spark') f.vy += 0.06; else f.vy *= 0.94; });
    W.fx = W.fx.filter(f => f.t < f.life);
  }

  /* ---------------- drawing ---------------- */
  function drawHero(gg, d, X0, Y0) {
    // d: {dir, moving, frame, strike, flash}
    const side = d.dir === 'left' || d.dir === 'right', flip = side && PXS.flipX({ facing: HERO_FACING }, d.dir);
    const sk = d.strike == null || d.strike < 0 ? null : d.strike < 5 ? 'wind' : d.strike < 10 ? 'swing' : d.strike < 15 ? 'follow' : null;
    let img = side ? (sk ? HA.strike[sk] : HA.walk[d.moving ? d.frame : 1])[flip ? 'left' : 'right'] : HA[d.dir][d.moving ? d.frame % 2 : 0];
    if (d.flash > 8) img = variant(img, '#ffffff', 0.85); else if (d.flash > 0) img = variant(img, '#ff3a2a', 0.55);
    const X = X0 - 7, Y = Y0 - 15;
    let hand, ang, front = true;
    if (!side) { hand = d.dir === 'down' ? HAND.down : HAND.up; ang = d.dir === 'down' ? ANG.down : ANG.up; front = d.dir === 'down'; }
    else if (sk) { hand = sk === 'wind' ? HAND.back : HAND.fwd; ang = ANG[sk]; front = sk !== 'wind'; }
    else { const body = ['fwd', 'mid', 'back', 'mid'][d.moving ? d.frame : 1]; hand = HAND[body]; ang = flip ? 0.1 : ANG.rest; }
    const hx = flip ? 13 - hand[0] + (sk ? 0 : 1) : hand[0], a2 = flip ? Math.PI - ang : ang, sword = () => gg.drawImage(swordArt(a2), X + hx - 16, Y + hand[1] - 16);
    const swordFront = side ? (flip ? !!(sk && sk !== 'wind') : front) : front;
    if (!swordFront) sword();
    gg.drawImage(img, X, Y);
    if (swordFront) sword();
    if ((sk === 'swing' || sk === 'follow') && !d.noFx) {   // the slash smear (an effect, not part of the sprite)
      const t = d.strike - 5, sx = X + hx, sy = Y + hand[1], dir = flip ? -1 : 1;
      gg.fillStyle = t < 4 ? 'rgba(255,255,255,0.85)' : 'rgba(220,235,255,0.5)';
      for (let i = 0; i < 9; i++) { const a = -1.1 + i * 0.26, r = 9; gg.fillRect(Math.round(sx + dir * Math.cos(a) * r), Math.round(sy + Math.sin(a) * r), 1, 1); if (i > 1 && i < 8) gg.fillRect(Math.round(sx + dir * Math.cos(a) * (r - 1)), Math.round(sy + Math.sin(a) * (r - 1)), 1, 1); }
    }
  }
  function bossImg() {
    const B = W.boss;
    let p = B.leap ? 'leap' : B.pose === 'wind' ? 'wind' : B.pose === 'slam' ? 'slam' : (Math.floor(W.t / 22) % 2 ? 'idle1' : 'idle0');
    let img = BOSS[p];
    if (B.flash > 5) img = variant(img, '#ffffff', 0.85); else if (B.flash > 0) img = variant(img, '#ff8060', 0.3);
    return { img, p };
  }
  function drawBoss(gg, X0, Y0, dead) {
    const B = W.boss, bi = bossImg(), img = bi.img, X = Math.round(X0 - BFX), Y = Math.round(Y0 - BFY - B.z);
    if (dead) {   // sinks into the ground in bands
      const k = Math.min(1, B.deadT / 70), cut = Math.round(BH * k);
      if (k >= 1) return;
      gg.drawImage(variant(BOSS.idle0, '#3a2030', Math.min(0.8, k * 1.4)), 0, 0, BW, BH - cut, X, Y + cut, BW, BH - cut);
      return;
    }
    gg.drawImage(img, X, Y);
    // pupils look at the hero
    if (B.flash <= 5) {
      const H = W.hero, dx = Math.sign(Math.round((H.x - B.x) / 12)), dy = H.y - 8 < B.y - 26 ? 0 : 1;
      BOSS[bi.p].eyes.forEach(([ex, ey]) => { gg.fillStyle = '#1a0810'; gg.fillRect(X + ex + 1 + dx, Y + ey + 1 + dy, 2, 2); });
    }
  }
  function shadow(gg, x, y, rx, a) {
    gg.fillStyle = 'rgba(16,6,20,' + a + ')';
    for (let j = -2; j <= 2; j++) { const w = Math.round(rx * Math.sqrt(1 - (j * j) / 6.5)); gg.fillRect(Math.round(x - w), Math.round(y + j), w * 2, 1); }
  }
  function heart(gg, x, y, full) {
    const rows = ['.oo.oo.', 'orrorRo', 'orrrrRo', '.orrRo.', '..oRo..', '...o...'], c = full ? { r: '#ff5a4a', R: '#b02838' } : { r: '#4a3440', R: '#3a2a34' };
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const ch = r[i]; if (ch === '.') continue; gg.fillStyle = ch === 'o' ? '#140810' : c[ch]; gg.fillRect(x + i, y + j, 1, 1); } });
    if (full) { gg.fillStyle = '#ffd0c0'; gg.fillRect(x + 1, y + 1, 1, 1); }
  }
  function render() {
    const H = W.hero, B = W.boss, sc = scene(), tms = simT;
    g.save();
    const sh = W.shake > 0 && !matchReduced ? ((W.shake % 2) ? 1 : -1) : 0;
    g.translate(sh, 0);
    sc.drawGround(g, tms);
    drawWalls(g);
    const FR = floorRect();
    g.save(); g.beginPath(); g.rect(FR.x0, FR.y0, FR.x1 - FR.x0, FR.y1 - FR.y0); g.clip();
    tg.drawGround(g);                                   // telegraphs: on the arena floor, under every character
    g.restore();
    const list = sc.sorted(tms);
    list.push({ y: B.y, draw: gg => { shadow(gg, B.x, B.y, B.leap ? 15 - B.z * 0.2 : 17, B.leap ? 0.3 : 0.42); drawBoss(gg, B.x, B.y, !B.alive); } });
    list.push({ y: H.y, draw: gg => { shadow(gg, H.x, H.y, 6, 0.4); drawHero(gg, { dir: H.dir, moving: H.moving, frame: H.frame, strike: H.strike, flash: H.flash }, Math.round(H.x), Math.round(H.y)); } });
    list.sort((a, b) => a.y - b.y).forEach(o => o.draw(g));
    W.fx.forEach(f => {
      if (f.k === 'spark') { g.fillStyle = f.col; g.fillRect(Math.round(f.x), Math.round(f.y), 1, 1); }
      else { const a = 1 - f.t / f.life; g.fillStyle = 'rgba(200,180,160,' + (0.55 * a).toFixed(2) + ')'; const r = 1 + Math.floor(f.t / 8); g.fillRect(Math.round(f.x - r), Math.round(f.y - r), r * 2, r); }
    });
    g.restore();
    // hero hearts (game HUD)
    g.fillStyle = 'rgba(20,10,18,0.78)'; g.fillRect(3, 3, 50, 11); g.fillStyle = '#140810'; g.fillRect(3, 13, 50, 1);
    for (let i = 0; i < H.maxHp; i++) heart(g, 5 + i * 8, 5, i < H.hp);
    tg.drawHud(g);                                      // boss bar + phase banner, after the game's HUD
    if (W.scene === 'victory' && W.sceneT > 40) {
      const a = Math.min(1, (W.sceneT - 40) / 12), w = 112, x = (VW - w) / 2, hb = { x: H.x - 10, y: H.y - 20, w: 20, h: 24 };
      const y = [30, 56, 104].find(yy => !(hb.y < yy + 26 && yy < hb.y + hb.h)) || 30;
      g.globalAlpha = a; g.fillStyle = '#140c18'; g.fillRect(x, y, w, 26); g.fillStyle = '#2a1c30'; g.fillRect(x + 1, y + 1, w - 2, 24); g.fillStyle = '#ffd166'; g.fillRect(x + 1, y + 1, w - 2, 1);
      ptxt(g, 'VICTORY', x + (w - 7 * 12 + 2) / 2, y + 5, '#ffe0a0', 2); g.globalAlpha = 1;
    }
    // present: integer device-pixel scale
    ctx.imageSmoothingEnabled = false; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(buf, 0, 0, cv.width, cv.height);
  }
  // a 5x7 font for the demo's victory plate (the module has its own)
  const F57 = { V: '10001,10001,10001,10001,10001,01010,00100', I: '01110,00100,00100,00100,00100,00100,01110', C: '01110,10001,10000,10000,10000,10001,01110', T: '11111,00100,00100,00100,00100,00100,00100', O: '01110,10001,10001,10001,10001,10001,01110', R: '11110,10001,10001,11110,10100,10010,10001', Y: '10001,10001,01010,00100,00100,00100,00100' };
  function ptxt(gg, s, x, y, col, sc) { let xx = Math.round(x); for (const ch of s) { const r = (F57[ch] || F57.O).split(','); for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) if (r[j][i] === '1') { gg.fillStyle = '#140810'; gg.fillRect(xx + i * sc + sc, y + j * sc + sc, sc, sc); } for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) if (r[j][i] === '1') { gg.fillStyle = col; gg.fillRect(xx + i * sc, y + j * sc, sc, sc); } xx += 6 * sc; } }
  let matchReduced = false; try { matchReduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { }

  /* ---------------- stage size: whole device pixels per art pixel where it fits ---------------- */
  function fit() {
    const st = document.getElementById('stage'), cssW = Math.min(st.clientWidth || VW, 1024), dpr = window.devicePixelRatio || 1;
    const ks = Math.floor(cssW / VW);
    let wCss = ks >= 2 ? ks * VW : cssW;
    const dev = Math.max(VW, Math.round(wCss * dpr / VW) * VW);
    cv.width = dev; cv.height = dev * VH / VW;
    cv.style.width = wCss + 'px'; cv.style.height = Math.round(wCss * VH / VW) + 'px';
  }

  /* ---------------- text state for checks and critics ---------------- */
  window.__state = () => {
    const H = W.hero, B = W.boss, st = tg.state();
    const side = H.dir === 'left' || H.dir === 'right';
    return { t: Math.round(simT), frame: W.t, scene: W.scene, auto: P.auto, ground: P.ground, floor: floorRect(), walk: Object.assign({}, AR),
      actors: [
        Object.assign({ id: 'hero', x: Math.round(H.x), y: Math.round(H.y), facing: side ? H.dir : null, target: H.target === 'boss' ? 'boss' : null, vx: Math.round(H.vx * 100) / 100, vy: Math.round(H.vy * 100) / 100, hp: H.hp, strike: H.strike, moving: H.moving, frame: H.frame, flash: H.flash, inv: H.inv }, side ? {} : { noFace: 'top-down ' + H.dir + ' frame' }),
        { id: 'boss', x: Math.round(B.x), y: Math.round(B.y), z: Math.round(B.z), facing: null, noFace: 'frontal art, left-right symmetric; never turns (eye orbs turn red while winding up)', target: 'hero', hp: B.hp, maxHp: B.maxHp, pose: B.leap ? 'leap' : B.pose, alive: B.alive, flash: B.flash }
      ],
      phase: st.phase, bar: st.bar, banner: st.banner, telegraphs: st.telegraphs, attack: st.attack, minFrames: st.minFrames, speed: st.speed,
      counters: Object.assign({}, counters), event: events.length ? events[events.length - 1] : null, events: events.slice(-14), stats: tg.stats() };
  };
  window.__events = () => events.slice();
  window.__btCast = { draw: function (gg, id, x, footY, want, pose) {
    pose = pose || {};
    if (id === 'hero') { drawHero(gg, { dir: pose.dir || want, moving: pose.frame != null, frame: pose.frame || 0, strike: pose.strike == null ? -1 : pose.strike, flash: 0, noFx: true }, x, footY); return true; }
    if (id === 'boss') { const img = BOSS[pose.pose || 'idle0']; gg.drawImage(img, Math.round(x - BFX), Math.round(footY - BFY)); return true; }
    return false;
  } };

  /* ---------------- side panel ---------------- */
  const $ = id => document.getElementById(id);
  function panel() {
    const st = tg.state(), e = events.length ? events[events.length - 1] : null;
    $('sPhase').textContent = st.phase + ' / ' + st.phases; $('sWarn').textContent = counters.warn; $('sDodged').textContent = counters.dodged; $('sHit').textContent = counters.hits;
    const tl = st.telegraphs.filter(q => q.state === 'fill');
    $('now').innerHTML = tl.length ? '<b>' + tl[0].attack + '</b>: ' + tl.length + ' shape' + (tl.length > 1 ? 's' : '') + ' filling, ' + Math.round(tl[0].k * 100) + '% (' + Math.round(tl[0].framesLeft * STEP) + ' ms left)'
      : W.scene === 'victory' ? '<b>Victory.</b> The fight restarts in a moment.' : st.attack ? 'Resolving <b>' + st.attack + '</b>' : 'The boss is recovering. Close in and strike.';
  }
  function syncControls() {
    $('minMs').value = P.minTelegraphMs; $('minMsOut').textContent = P.minTelegraphMs + 'ms';
    $('speedUp').value = P.speedUp; $('color').value = P.color; $('banner').value = P.banner;
    document.querySelectorAll('#ground button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === P.ground)));
    document.querySelectorAll('#bar button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === P.bar)));
    $('autoBtn').setAttribute('aria-pressed', String(P.auto === 'on'));
  }
  function applyParams(restart) {
    tg.setParams({ minTelegraphMs: P.minTelegraphMs, speedUp: P.speedUp, color: P.color, banner: P.banner, bar: P.bar });
    if (restart) { reset(); makeTg(); }
    syncControls();
  }
  $('minMs').addEventListener('input', e => { P.minTelegraphMs = +e.target.value; applyParams(false); });
  $('speedUp').addEventListener('change', e => { P.speedUp = e.target.value; applyParams(false); });
  $('color').addEventListener('change', e => { P.color = e.target.value; applyParams(false); });
  $('banner').addEventListener('change', e => { P.banner = e.target.value; applyParams(false); });
  document.querySelectorAll('#ground button').forEach(b => b.addEventListener('click', () => { P.ground = b.dataset.v; syncControls(); }));
  document.querySelectorAll('#bar button').forEach(b => b.addEventListener('click', () => { P.bar = b.dataset.v; applyParams(true); }));
  $('autoBtn').addEventListener('click', () => { P.auto = P.auto === 'on' ? 'off' : 'on'; syncControls(); });
  $('restartBtn').addEventListener('click', () => { reset(); makeTg(); });

  /* ---------------- input ---------------- */
  const KM = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down' };
  addEventListener('keydown', e => {
    if (e.target && /INPUT|SELECT|BUTTON/.test(e.target.tagName) && e.key !== 'z' && e.key !== 'Z' && !KM[e.key]) return;
    const k = KM[e.key];
    if (k || e.key === 'z' || e.key === 'Z' || e.key === ' ') { e.preventDefault(); if (P.auto === 'on') { P.auto = 'off'; syncControls(); } }
    if (k) { keys[k] = true; touchGoal = null; }
    if ((e.key === 'z' || e.key === 'Z' || e.key === ' ') && !e.repeat) taps.atk = true;
    if (e.key === 'r' || e.key === 'R') { reset(); makeTg(); }
  });
  // touch / mouse: tap or drag on the arena to walk there, tap the boss to strike
  let touchGoal = null;
  function arenaPoint(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * VW, y: (e.clientY - r.top) / r.height * VH }; }
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); const p = arenaPoint(e), B = W.boss;
    if (P.auto === 'on') { P.auto = 'off'; syncControls(); }
    if (B.alive && Math.abs(p.x - B.x) < 24 && p.y > B.y - 42 && p.y < B.y + 4) { const H = W.hero; if (Math.hypot(B.x - H.x, (B.y - H.y) * 1.3) < 41) { taps.atk = true; touchGoal = null; } else { const sd = H.x < B.x ? -1 : 1; touchGoal = { x: B.x + sd * 34, y: B.y + 6, strike: true }; } }
    else touchGoal = { x: Math.max(AR.x0, Math.min(AR.x1, p.x)), y: Math.max(AR.y0, Math.min(AR.y1, p.y + 6)) };
    try { cv.setPointerCapture(e.pointerId); } catch (er) { }
  });
  cv.addEventListener('pointermove', e => { if (!e.buttons || !touchGoal) return; const p = arenaPoint(e); touchGoal = { x: Math.max(AR.x0, Math.min(AR.x1, p.x)), y: Math.max(AR.y0, Math.min(AR.y1, p.y + 6)) }; });
  addEventListener('keyup', e => { const k = KM[e.key]; if (k) keys[k] = false; });
  addEventListener('blur', () => { keys = {}; });

  /* ---------------- boot ---------------- */
  reset(); makeTg(); fit(); syncControls();
  addEventListener('resize', () => { fit(); render(); });
  if (T0 !== null) {
    const n = Math.floor(T0 / STEP);
    for (let i = 0; i < n; i++) step();
    render(); panel();
    if (FREEZE) { window.__frozen = true; return; }
  }
  let acc = 0, prev = null;
  function frame(now) {
    if (prev === null) prev = now;
    acc += Math.min(250, now - prev); prev = now;
    while (acc >= STEP) { step(); acc -= STEP; }
    render(); panel();
    requestAnimationFrame(frame);
  }
  render(); panel();
  requestAnimationFrame(frame);
})();
