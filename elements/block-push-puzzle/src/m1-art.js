
  /* =====================================================================================================
     Art: everything drawn in code, 1 art px = 1 world px (16 per tile), light from the top left, cached canvases.
     A 3/4 top-down view: walls and crates are raised blocks (a lit top face and a darker front face), the hero is a
     16 x 22 sprite whose feet stand 2 px above the bottom of its tile.
     ===================================================================================================== */
  var CACHE = {};
  function mkCanvas(w, h) { if (typeof document === 'undefined') return null; var c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }
  function cached(key, fn) { if (CACHE[key] !== undefined) return CACHE[key]; var v = null; try { v = fn(); } catch (e) { warn('art ' + key, e); } CACHE[key] = v; return v; }
  function Pix(w, h) {
    var px = new Array(w * h);
    var P = {
      w: w, h: h,
      set: function (x, y, c) { x = x | 0; y = y | 0; if (x < 0 || y < 0 || x >= w || y >= h || !c) return; px[y * w + x] = c; },
      get: function (x, y) { x = x | 0; y = y | 0; return x < 0 || y < 0 || x >= w || y >= h ? null : px[y * w + x] || null; },
      r: function (x, y, ww, hh, c) { for (var j = 0; j < hh; j++) for (var i = 0; i < ww; i++) P.set(x + i, y + j, c); },
      // filled ellipse with a light ramp (dark..light), light from the upper left
      ball: function (cx, cy, rx, ry, ramp) {
        for (var y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (var x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          var nx = (x + 0.5 - cx) / Math.max(0.5, rx), ny = (y + 0.5 - cy) / Math.max(0.5, ry), d = nx * nx + ny * ny; if (d > 1) continue;
          var lum = -0.55 * nx - 0.55 * ny + 0.5 * Math.sqrt(Math.max(0, 1 - d)), k = lum > 0.62 ? 3 : lum > 0.25 ? 2 : lum > -0.2 ? 1 : 0;
          P.set(x, y, ramp[Math.min(ramp.length - 1, k)]);
        }
      },
      outline: function (col) {
        var add = [], x, y, g = function (X, Y) { return X >= 0 && Y >= 0 && X < w && Y < h && px[Y * w + X]; };
        for (y = 0; y < h; y++) for (x = 0; x < w; x++) { if (px[y * w + x]) continue; if (g(x + 1, y) || g(x - 1, y) || g(x, y + 1) || g(x, y - 1)) add.push(y * w + x); }
        add.forEach(function (i) { px[i] = col; });
      },
      canvas: function () { var c = mkCanvas(w, h); if (!c) return null; var g = c.getContext('2d'); for (var i = 0; i < w * h; i++) if (px[i]) { g.fillStyle = px[i]; g.fillRect(i % w, (i / w) | 0, 1, 1); } return c; }
    };
    return P;
  }
  function mirror(c) { if (!c) return c; var o = mkCanvas(c.width, c.height), g = o.getContext('2d'); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); return o; }
  function mixHex(a, b, t) { var A = parseInt(a.slice(1), 16), Bv = parseInt(b.slice(1), 16), r = Math.round(((A >> 16) & 255) * (1 - t) + ((Bv >> 16) & 255) * t), g = Math.round(((A >> 8) & 255) * (1 - t) + ((Bv >> 8) & 255) * t), bl = Math.round((A & 255) * (1 - t) + (Bv & 255) * t); return '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1); }

  /* ---------- palette (pixel16-like, warm stone vault, crimson keeper, teal plates) ---------- */
  var C = {
    OL: '#1a1220', ink: '#0e0a14',
    floor: ['#3c3330', '#4c413b', '#594c44', '#66584d', '#76675a'],
    mortar: '#2c2422',
    wallTop: ['#1e1a28', '#2c2739', '#3a3449', '#4a425b', '#5e5571', '#776d8a'],
    wallFront: ['#16121d', '#221c2c', '#2e263a', '#3a3048', '#463a56'],
    moss: ['#2e4a2a', '#4a6e36', '#6a8e44'],
    wood: ['#4a2a16', '#6e4222', '#94602e', '#b47e40', '#d6a25c', '#ecc48a'],
    brass: ['#6a4a18', '#a8782a', '#d8a840', '#f6d878'],
    plate: ['#1e2a2e', '#2e3e42', '#4a5e60', '#6a8280', '#8ca6a0'],
    rune: ['#1e4a4c', '#2a6a6a'], lit: ['#2ec4b0', '#7cf0dc', '#d8fff4', '#ffffff'],
    cloak: ['#4a1620', '#7a2430', '#a83a3c', '#cc5a4c', '#e8866a'],
    scarf: ['#8a5a14', '#d09a2c', '#f2c858'],
    skin: ['#a8685a', '#d8946e', '#f4c49a'], hair: '#4a2a1c',
    pants: ['#2a2238', '#3c3250'], boot: ['#2e1a12', '#5a361e', '#7a4c2a'],
    red: ['#7a1020', '#d83a3a', '#ff7a6a']
  };

  /* ---------- the keeper: 16 x 22, feet on row 21, facings down / up / right (left = the right frames mirrored: no
     asymmetric gear is baked in, light from the top). Poses: idle, walk 0-3 (legs alternate, arms swing against them,
     1 px bob on the passing frames), push 0-3 (arms stretched toward the crate, body leaning in, legs striding). ---------- */
  var HERO = { w: 16, h: 22, foot: 21, cx: 8 };
  function legsFront(P, f, push) {
    // f: -1 idle, 0..3 walk. contact frames 0 / 2 put one boot 1 px lower (nearer) and lift the other
    var lift = f === 0 ? [0, 1] : f === 2 ? [1, 0] : [0, 0], spread = push ? 1 : 0;
    [[4 - spread, lift[0]], [9 + spread, lift[1]]].forEach(function (L) {
      var x = L[0], up = L[1];
      P.r(x + 1, 17, 2, 3 - up, C.pants[1]); P.set(x + 1, 17, C.pants[0]);
      P.r(x, 19 - up, 3, 2, C.boot[1]); P.r(x, 19 - up, 3, 1, C.boot[2]); P.set(x + 2, 20 - up, C.boot[0]);
    });
  }
  function paintFront(P, back, f, pose) {
    var walk = pose === 'walk' || pose === 'push', bob = walk && (f === 1 || f === 3) ? -1 : 0, push = pose === 'push', lean = push ? 1 : 0;
    legsFront(P, walk ? f : -1, push);
    var oy = bob + (back ? 0 : lean) - (back ? lean : 0);
    // cloak body: rows 11..17, widening, lit on the left
    for (var y = 11; y <= 17; y++) {
      var half = y < 13 ? 4 : y < 16 ? 5 : 5, x0 = 8 - half, x1 = 7 + half;
      for (var x = x0; x <= x1; x++) P.set(x, y + oy, x <= x0 + 1 ? C.cloak[3] : x >= x1 - 1 ? C.cloak[1] : C.cloak[2]);
      if (y === 17) for (x = x0; x <= x1; x++) P.set(x, y + oy, C.cloak[1]);
    }
    if (!back) { P.r(7, 12 + oy, 2, 5, C.cloak[1]); P.set(7, 12 + oy, C.cloak[0]); }   // front opening of the cloak
    else { P.r(7, 12 + oy, 1, 5, C.cloak[1]); }                                        // back seam
    // belt and buckle
    P.r(4, 15 + oy, 8, 1, C.boot[0]); if (!back) { P.set(7, 15 + oy, C.brass[2]); P.set(8, 15 + oy, C.brass[1]); }
    // scarf
    P.r(4, 10 + oy, 8, 2, C.scarf[1]); P.r(4, 10 + oy, 8, 1, C.scarf[2]); P.set(11, 11 + oy, C.scarf[0]); P.set(4, 11 + oy, C.scarf[1]);
    if (back) { P.r(9, 12 + oy, 2, 2, C.scarf[1]); P.set(10, 13 + oy, C.scarf[0]); }   // scarf tail
    // arms
    var sw = walk && !push ? (f === 0 ? 1 : f === 2 ? -1 : 0) : 0;
    if (push && !back) {
      // pushing toward the viewer: forearms forward, both hands low in front of the cloak, on the crate's back face
      [[3, 1], [11, -1]].forEach(function (A) { var x = A[0]; P.r(x, 12 + oy, 2, 3, C.cloak[A[1] > 0 ? 3 : 1]); P.r(x + A[1], 15 + oy, 2, 2, C.cloak[2]); P.r(x + A[1], 17 + oy, 2, 2, C.skin[2]); P.set(x + A[1] + 1, 18 + oy, C.skin[1]); });
    } else if (push && back) {
      // pushing away from the viewer: both arms reach up and out from the shoulders past the hood, open hands on the crate
      [[1, 1, 3], [13, -1, 1]].forEach(function (A) {
        var x = A[0], d = A[1];
        P.r(x + d, 11 + oy, 2, 3, C.cloak[A[2]]); P.r(x, 9 + oy, 2, 2, C.cloak[A[2]]); P.set(x + (d > 0 ? 1 : 0), 9 + oy, C.cloak[0]);   // upper arm, forearm
        P.r(x, 7 + oy, 2, 2, C.skin[2]); P.set(x + (d > 0 ? 0 : 1), 6 + oy, C.skin[1]);                                                  // open hand
      });
    } else {
      [[2, sw, 3], [12, -sw, 1]].forEach(function (A) { var x = A[0], s = A[1]; P.r(x, 12 + oy, 2, 3 + s, C.cloak[A[2]]); P.r(x, 15 + oy + s, 2, 1, C.skin[back ? 1 : 2]); });
    }
    // hood: an oval, lit upper left; front face opening
    var hy = oy + (push && !back ? 1 : 0);
    if (back) P.ball(7.5, 5.4 + hy, 4.7, 4.9, [C.cloak[0], C.cloak[1], C.cloak[2], C.cloak[3]]);   // seen from behind: a narrower, darker hood
    else P.ball(7.5, 5.6 + hy, 5.6, 5.2, [C.cloak[1], C.cloak[2], C.cloak[3], C.cloak[4]]);
    P.set(7, 0 + hy, C.cloak[2]); P.set(8, 0 + hy, C.cloak[1]);
    if (!back) {
      for (var yy = 5; yy <= 9; yy++) for (var xx = 4; xx <= 11; xx++) { var dx = (xx + 0.5 - 8) / 3.9, dy = (yy + 0.5 - 7.6) / 2.6; if (dx * dx + dy * dy <= 1) P.set(xx, yy + hy, yy <= 5 ? C.hair : C.skin[2]); }
      P.r(4, 5 + hy, 8, 1, C.hair); P.set(5, 6 + hy, C.hair); P.set(10, 6 + hy, C.hair);
      P.set(10, 8 + hy, C.skin[1]); P.set(10, 9 + hy, C.skin[1]); P.set(9, 9 + hy, C.skin[1]);
      P.r(6, 7 + hy, 1, 2, C.OL); P.r(9, 7 + hy, 1, 2, C.OL);    // 1 x 2 px eyes
      P.set(5, 8 + hy, '#f08a7a'); P.set(10, 8 + hy, '#e07a6a');  // cheeks
    } else {
      P.r(7, 2 + hy, 1, 7, C.cloak[0]); P.set(5, 3 + hy, C.cloak[4]); P.set(6, 2 + hy, C.cloak[4]); P.set(5, 4 + hy, C.cloak[3]);   // hood seam and gloss
      P.r(4, 10 + oy, 8, 1, C.scarf[0]); P.r(4, 11 + oy, 8, 1, C.scarf[1]); P.set(4, 11 + oy, C.scarf[2]);                          // neck: the scarf under the hood's shadow
      P.r(3, 11 + oy, 1, 1, C.cloak[3]); P.r(12, 11 + oy, 1, 1, C.cloak[1]);                                                       // shoulders wider than the hood
    }
  }
  function paintSide(P, f, pose) {
    // faces right
    var walk = pose === 'walk' || pose === 'push', push = pose === 'push', bob = walk && (f === 1 || f === 3) ? -1 : 0, lean = push ? 1 : 0;
    // legs: contact frames stride (front boot ahead, back boot behind), passing frames gather under the body
    var st = !walk || f === 1 || f === 3 ? 0 : (f === 0 ? 1 : -1), wide = push ? 1 : 0;
    var legs = st === 0 ? [[6, 0], [8, 0]] : [[6 - 2 - wide, 0], [8 + 2 + wide, 0]];
    if (st === -1) legs = [[8 + 2 + wide, 0], [6 - 2 - wide, 0]];
    legs.forEach(function (L, k) {
      var x = L[0], far = k === 0, col = far ? C.pants[0] : C.pants[1];
      P.r(x, 17 + bob, 2, 3 - bob, col);
      P.r(x, 19, 3, 2, far ? C.boot[0] : C.boot[1]); P.r(x, 19, 3, 1, far ? C.boot[1] : C.boot[2]); P.set(x + 2, 20, C.boot[0]);
    });
    var oy = bob, ox = lean;
    for (var y = 11; y <= 17; y++) {
      var x0 = 4 + (y > 14 ? -1 : 0) + ox, x1 = 10 + (y > 14 ? 1 : 0) + ox - (y > 15 ? 1 : 0);
      for (var x = x0; x <= x1; x++) P.set(x, y + oy, x <= x0 + 1 ? C.cloak[3] : x >= x1 - 1 ? C.cloak[1] : C.cloak[2]);
    }
    P.r(4 + ox, 15 + oy, 7, 1, C.boot[0]); P.set(9 + ox, 15 + oy, C.brass[2]);
    P.r(5 + ox, 10 + oy, 7, 2, C.scarf[1]); P.r(5 + ox, 10 + oy, 7, 1, C.scarf[2]); P.r(3 + ox, 11 + oy, 2, 2, C.scarf[1]); P.set(3 + ox, 13 + oy, C.scarf[0]);   // scarf tail behind
    // hood (profile): oval, face opening on the right
    P.ball(7.3 + ox, 5.6 + oy, 5.4, 5.2, [C.cloak[1], C.cloak[2], C.cloak[3], C.cloak[4]]);
    P.set(6 + ox, 0 + oy, C.cloak[2]);
    for (var yy = 4; yy <= 9; yy++) for (var xx = 8; xx <= 13; xx++) { var dx = (xx + 0.5 - 11.2 - ox) / 2.6, dy = (yy + 0.5 - 7.4) / 2.6; if (dx * dx + dy * dy <= 1) P.set(xx + ox, yy + oy, yy <= 5 ? C.hair : C.skin[2]); }
    P.set(13 + ox, 7 + oy, C.skin[2]); P.set(13 + ox, 8 + oy, C.skin[1]);   // nose
    P.r(11 + ox, 7 + oy, 1, 2, C.OL); P.set(10 + ox, 9 + oy, C.skin[1]); P.set(10 + ox, 8 + oy, '#f08a7a');
    // near arm: swings against the near leg while walking; held straight out to the crate while pushing
    if (push) { P.r(6 + ox, 12 + oy, 7, 2, C.cloak[3]); P.r(6 + ox, 13 + oy, 7, 1, C.cloak[1]); P.r(13 + ox, 12 + oy, 2, 2, C.skin[2]); P.set(14 + ox, 13 + oy, C.skin[1]); }
    else { var s = walk ? (f === 0 ? -2 : f === 2 ? 2 : 0) : 0; P.r(6 + s, 12 + oy, 2, 3, C.cloak[3]); P.r(6 + s, 13 + oy, 1, 2, C.cloak[2]); P.r(6 + s * 2, 15 + oy, 2, 1, C.skin[2]); }
  }
  function heroCanvas(dir, pose, frame) {
    var side = dir === 'left' || dir === 'right', f = pose === 'idle' ? -1 : frame & 3;
    var key = 'hero:' + (side ? 'side' : dir) + ':' + pose + ':' + f;
    var base = cached(key, function () { var P = Pix(HERO.w, HERO.h); if (side) paintSide(P, f, pose); else paintFront(P, dir === 'up', f, pose); P.outline(C.OL); return P.canvas(); });
    return dir === 'left' ? cached(key + ':L', function () { return mirror(base); }) : base;
  }

  /* ---------- tiles ---------- */
  function floorCanvas(v, color) {
    return cached('floor:' + (v & 7) + ':' + (color || ''), function () {
      var P = Pix(16, 16), F = color ? [mixHex(color, '#000000', 0.32), mixHex(color, '#000000', 0.16), color, mixHex(color, '#ffffff', 0.12), mixHex(color, '#ffffff', 0.24)] : C.floor;
      var mort = color ? mixHex(color, '#000000', 0.45) : C.mortar;
      // two flagstones per tile, staggered by v; mortar lines; a lit top-left edge on each stone
      var split = 4 + (v % 3) * 3, hor = v & 1;
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
        var n = hsh(x >> 1, y >> 1, 97 + v * 13), col = n > 0.8 ? F[3] : n < 0.15 ? F[1] : F[2];
        P.set(x, y, col);
      }
      if (hor) { P.r(0, split, 16, 1, mort); P.r(0, split + 1, 16, 1, F[3]); P.r(0, 15, 16, 1, mort); P.r(15, 0, 1, 16, mort); P.r(0, 0, 16, 1, F[4]); P.r(0, 0, 1, 16, F[3]); P.r(split + 3, 0, 1, split, mort); P.r(split + 4, 0, 1, split, F[3]); }
      else { P.r(split, 0, 1, 16, mort); P.r(split + 1, 0, 1, 16, F[3]); P.r(15, 0, 1, 16, mort); P.r(0, 15, 16, 1, mort); P.r(0, 0, 16, 1, F[4]); P.r(0, 0, 1, 16, F[3]); P.r(split + 1, 8 + (v & 2), 14 - split, 1, mort); }
      // a few pebbles / wear marks
      for (var k = 0; k < 3; k++) { var px = 2 + Math.floor(hsh(k, v, 41) * 12), py = 2 + Math.floor(hsh(v, k, 43) * 12); P.set(px, py, F[0]); P.set(px + 1, py, F[1]); }
      return P.canvas();
    });
  }
  function plateCanvas(lit) {
    return cached('plate:' + (lit ? 1 : 0), function () {
      var P = Pix(16, 16), x, y;
      for (y = 0; y < 16; y++) for (x = 0; x < 16; x++) {
        var dx = x + 0.5 - 8, dy = y + 0.5 - 8, d = Math.sqrt(dx * dx + dy * dy);
        if (d > 7.2) continue;
        if (d > 6.2) P.set(x, y, C.mortar);
        else if (d > 5.2) P.set(x, y, (dx + dy < 0) ? C.plate[4] : C.plate[2]);
        else if (d > 4.4) P.set(x, y, (dx + dy < 0) ? C.plate[1] : C.plate[3]);
        else P.set(x, y, lit ? (d < 2 ? C.lit[3] : d < 3.4 ? C.lit[2] : C.lit[1]) : (d < 2.2 ? C.rune[1] : C.plate[0]));
      }
      // rune: a small diamond with four ticks
      var rc = lit ? C.lit[0] : C.rune[1], rc2 = lit ? '#ffffff' : C.rune[0];
      [[8, 5], [11, 8], [8, 11], [5, 8]].forEach(function (q) { P.set(q[0] - (q[0] > 8 ? 1 : 0), q[1] - (q[1] > 8 ? 1 : 0), rc); });
      P.set(7, 7, rc2); P.set(8, 7, rc2); P.set(7, 8, rc2); P.set(8, 8, rc2);
      return P.canvas();
    });
  }
  // wall cell: a raised block of dressed stone. mask bits: 1 = wall above, 2 = wall right, 4 = wall below, 8 = wall left.
  // The top face is laid in courses of small blocks (lit top-left edges, dark joints), the front face (shown where no wall is
  // below) is 7 px of larger bricks with a lit lip; a little moss in the joints of some blocks.
  function wallCanvas(mask, v) {
    return cached('wall:' + mask + ':' + (v & 3), function () {
      var P = Pix(16, 16), up = mask & 1, rt = mask & 2, dn = mask & 4, lf = mask & 8, T = C.wallTop, Fr = C.wallFront, x, y;
      var topH = dn ? 16 : 9;
      for (y = 0; y < topH; y++) for (x = 0; x < 16; x++) {
        var row = Math.floor(y / 4), off = (row & 1) ? 4 : 0, bx = Math.floor((x + off) / 8), by = y % 4, bxx = (x + off) % 8;
        var tone = hsh(bx + v * 3, row + v * 7, 211), base = tone > 0.7 ? 4 : tone > 0.35 ? 3 : 2, col = T[base];
        if (by === 3 || bxx === 7) col = T[0];                       // joints
        else if (by === 0 || bxx === 0) col = T[Math.min(5, base + 1)];   // lit top-left edge of each block
        else if (by === 2 && bxx === 6) col = T[base - 1];
        P.set(x, y, col);
      }
      // moss in a few joints
      for (var m = 0; m < 3; m++) if (hsh(m, v, 61) > 0.55) { var mx = Math.floor(hsh(m, v, 63) * 14) + 1, my = Math.floor(hsh(v, m, 67) * Math.max(1, topH - 2)); P.set(mx, my, C.moss[1]); P.set(mx + 1, my, C.moss[0]); if (hsh(m, v, 69) > 0.5) P.set(mx, my - 1, C.moss[2]); }
      if (!up) { P.r(0, 0, 16, 1, C.OL); P.r(0, 1, 16, 1, T[5]); }
      if (!lf) { P.r(0, 0, 1, topH, C.OL); P.r(1, up ? 0 : 1, 1, topH - (up ? 0 : 1), T[4]); }
      if (!rt) { P.r(15, 0, 1, topH, C.OL); P.r(14, up ? 0 : 1, 1, topH - (up ? 0 : 1), T[1]); }
      if (!dn) {
        P.r(0, 9, 16, 1, T[5]);                                        // the lit lip of the top face
        for (y = 10; y < 16; y++) for (x = 0; x < 16; x++) {
          var r2 = y - 10, off2 = r2 < 3 ? 0 : 5, joint = ((x + off2) % 10 === 0) || r2 === 2 || y === 15;
          var c2 = joint ? Fr[0] : r2 === 0 || r2 === 3 ? Fr[3] : ((x + off2) % 10 === 1 ? Fr[4] : Fr[2]);
          P.set(x, y, c2);
        }
        P.r(0, 10, 16, 1, Fr[1]);                                      // shadow under the lip
        if (!lf) P.r(0, 9, 1, 7, C.OL); if (!rt) P.r(15, 9, 1, 7, C.OL);
        P.r(0, 15, 16, 1, C.OL);
      }
      return P.canvas();
    });
  }
  // a wall lantern on a front face: iron bracket, a glass with a candle; lit = 0..1
  function lanternCanvas(lit) {
    var k = lit >= 1 ? 2 : lit > 0 ? 1 : 0;
    return cached('lantern:' + k, function () {
      var P = Pix(8, 11), glass = k === 2 ? ['#ffb84a', '#ffe08a', '#fff8d8'] : k === 1 ? ['#a8642a', '#d89a48', '#f0c878'] : ['#3a2a22', '#4a3a2e', '#5e4a38'];
      P.r(3, 0, 2, 1, '#5a5468'); P.r(2, 1, 4, 1, '#3a3446');                         // hook and cap
      P.r(1, 2, 6, 1, '#4a4458'); P.r(1, 8, 6, 1, '#3a3446');
      P.r(1, 3, 6, 5, glass[0]); P.r(2, 3, 4, 5, glass[1]); P.r(3, 4, 2, 3, glass[2]);   // glass
      P.r(1, 3, 1, 5, '#2a2434'); P.r(6, 3, 1, 5, '#2a2434'); P.set(4, 3, '#2a2434');      // frame bars
      P.r(3, 9, 2, 1, '#2a2434');
      P.outline(C.OL);
      return P.canvas();
    });
  }
  // crate: a raised wooden box. state: 0 plain, 1 on a plate (rune lit), 2 marked dead (rune red)
  function crateCanvas(state) {
    return cached('crate:' + state, function () {
      var P = Pix(16, 16), W = C.wood, B = C.brass, x, y;
      // top face x 1..14, y 1..10; front face y 11..14
      for (y = 1; y <= 10; y++) for (x = 1; x <= 14; x++) {
        var plank = (y - 1) % 3 === 2, col = plank ? W[1] : (x < 4 ? W[4] : x > 11 ? W[2] : W[3]);
        if (!plank && hsh(x, y, 7) > 0.86) col = W[2];
        P.set(x, y, col);
      }
      P.r(1, 1, 14, 1, W[5]); P.r(1, 1, 1, 10, W[4]);
      for (y = 11; y <= 14; y++) for (x = 1; x <= 14; x++) P.set(x, y, x % 4 === 1 ? W[0] : y === 11 ? W[2] : W[1]);
      P.r(1, 11, 14, 1, W[0]);
      // brass corners
      [[1, 1], [13, 1], [1, 9], [13, 9]].forEach(function (q) { P.r(q[0], q[1], 2, 2, B[2]); P.set(q[0], q[1], B[3]); P.set(q[0] + 1, q[1] + 1, B[1]); });
      P.r(1, 13, 2, 2, B[1]); P.r(13, 13, 2, 2, B[1]); P.set(1, 13, B[2]); P.set(13, 13, B[2]);
      // rune inset on the lid
      var R = state === 1 ? [C.lit[0], C.lit[1], C.lit[3]] : state === 2 ? [C.red[0], C.red[1], C.red[2]] : ['#3a2414', '#5a3a20', '#7a5530'];
      P.r(6, 4, 4, 4, R[0]); P.r(7, 4, 2, 4, R[1]); P.r(6, 5, 4, 2, R[1]); P.set(7, 5, R[2]); P.set(8, 6, R[2]);
      if (state === 1) { P.set(7, 6, R[2]); P.set(8, 5, R[2]); }
      P.outline(C.OL);
      return P.canvas();
    });
  }
  function shadowCanvas() {
    return cached('shadow', function () { var c = mkCanvas(16, 6); if (!c) return null; var g = c.getContext('2d'); g.fillStyle = 'rgba(10,6,16,0.32)'; g.fillRect(3, 1, 10, 3); g.fillRect(2, 2, 12, 1); g.fillStyle = 'rgba(10,6,16,0.22)'; g.fillRect(4, 4, 8, 1); return c; });
  }
  function glowCanvas(r, col) {
    return cached('glow:' + r + ':' + col, function () {
      var c = mkCanvas(r * 2, r * 2); if (!c) return null; var g = c.getContext('2d'), gr = g.createRadialGradient(r, r, 0, r, r, r);
      gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2); return c;
    });
  }
