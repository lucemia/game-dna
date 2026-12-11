/* quest2 stage: the home page's fixed full-screen stage. One side-scrolling pixel world; the page's scroll position
 * walks the traveller and moves the camera. Everything that moves or glows is done by unmodified Game DNA modules:
 *   I-02 parallax-layers (sky, stars, moon, sun, clouds), I-08 webgl-post, J-01 dynamic-lights, J-03 bloom-glow,
 *   K-01 camera-director, E-06 weather-particles, E-11 modern-particles (embers, smoke), K-02 sprite-stacking (the globe).
 * (J-05 light-shafts was tried and removed: at this scale it gave a haze, not beams.)
 *
 * This file holds no stop of its own. The road is data: stops/_road.json (world, skies, title, end, props) and one
 * stops/<family>.json per stop (landmark, lights, flames, what happens on arrival, caption points, and its MOOD: sky,
 * ambient light, grade, lamp strength, weather, far-layer colours, fog). quest2-sample.mjs hands them over as o.road.
 * The camera position blends the moods of the two anchors it is between; skies change by a soft wipe from the right
 * (the direction of travel), so two suns or a sun and a moon are never on screen together. Sprites load when the
 * camera gets near them. ASCII only.
 *
 * window.Q2Stage.start({canvas, art, meta, mods, road, track, progress: () => p, col: () => px, onReady}) -> api
 *   progress() = scroll position in screen heights; track.walks[k] = the scroll range of the walk to anchor k + 1;
 *   col() = CSS px the text column needs at the left (a stop's landmark is framed to its right).
 */
(function () {
  'use strict';
  var STEP = 1000 / 60;
  var MODS = ['webgl-post/module/webgl-post.js', 'dynamic-lights/module/dynamic-lights.js', 'bloom-glow/module/bloom-glow.js', 'parallax-layers/module/parallax-layers.js',
    'camera-director/module/camera-director.js', 'weather-particles/module/weather-particles.js', 'modern-particles/module/modern-particles.js', 'sprite-stacking/module/sprite-stacking.js'];
  var SHARED = ['ground', 'pines', 'ridge', 'hero'];
  var NUM = ['amb', 'glow', 'over', 'warmth', 'vig', 'sat', 'exp', 'bloom', 'thr', 'lamp', 'fog'];
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ss(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
  function mixHex(a, b, t) { var x = hex(a), y = hex(b); return '#' + [0, 1, 2].map(function (i) { return ('0' + Math.round(lerp(x[i], y[i], t)).toString(16)).slice(-2); }).join(''); }
  function rgba(c, al) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (al == null ? c[3] : al).toFixed(3) + ')'; }
  function mix4(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]; }

  function start(o) {
    var cv = o.canvas, ctx = cv.getContext('2d'), IM = {}, asked = {}, M = o.meta, T = o.track, R = o.road, api = { ready: false };
    var W = R.world, STOPS = R.stops, A = [];          // A: anchors = title, the stops, the end
    var VW = 480, VH = 300, K = 3, GY = 250, wide = true;
    var frame = 0, hero = { x: R.title.hero, face: 1, walk: 0, pose: 0, v: 0 }, camX = 0;
    var post, lights, bloom, cam, wx, fx, stack, running = true, raf = 0, last = 0, acc = 0;
    var flames = [], cores = [], panes = [], LP = {}, lamps = [], SPR = [], KEYS = [], SKY = {}, skyW = 0, skyTmp, tints = {}, fogTile;
    var cur = { a: null, b: null, t: 0, lamp: 1, fog: 0, wipe: 1 }, moodSet = '', wxKind = '';
    var clock = function () { return frame * STEP; };

    // ---------- loading: shared pictures first; a sprite when the camera gets within reach of it ----------
    function img(name) {
      if (asked[name]) return asked[name];
      return (asked[name] = new Promise(function (res, rej) { var i = new Image(); i.onload = function () { IM[name] = i; res(); }; i.onerror = function () { rej(new Error('art ' + name)); }; i.src = o.art + name + '.png'; }));
    }
    function script(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error(src)); }; document.head.appendChild(s); }); }
    function need(cx) {     // everything from 500 px behind the view to 900 px ahead of it
      var ps = [], i, s;
      for (i = 0; i < SPR.length; i++) { s = SPR[i]; if (s.x < cx + VW + 900 && s.x + s.w > cx - 500 && !IM[s.name]) ps.push(img(s.name)); }
      return Promise.all(ps);
    }

    // ---------- the road as anchors ----------
    function build() {
      var t = R.title;
      SPR.push({ name: t.sprite, x: t.x, w: M[t.sprite].w });
      A.push({ kind: 'title', d: t, mood: t.mood, via: t.via, hero: t.hero });
      STOPS.forEach(function (s, k) {
        SPR.push({ name: s.sprite, x: s.x, w: M[s.sprite].w }); if (s.glass) SPR.push({ name: s.glass, x: s.x, w: M[s.sprite].w });
        A.push({ kind: 'stop', k: k, d: s, mood: s.mood, via: s.via, hero: s.x + s.stopAt, arrived: false });
      });
      A.push({ kind: 'end', d: R.end, mood: R.end.mood || STOPS[STOPS.length - 1].mood, hero: R.end.hero });
      if (R.end.sprite) SPR.push({ name: R.end.sprite, x: R.end.x, w: M[R.end.sprite].w });
      R.props.forEach(function (p) { SPR.push({ name: p[0], x: p[1], w: M[p[0]].w }); });
    }
    function local(s, q, top) {      // a point given inside a sprite -> world x, screen y
      if (typeof q === 'string') q = M[s.sprite][q];
      return q[2] === 'ground' ? [s.x + q[0], GY + q[1]] : [s.x + q[0], top + q[1]];
    }

    // ---------- layout ----------
    function measure() {
      var r = cv.parentNode.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 3);
      if (o.scale) K = o.scale; else K = Math.max(1, Math.round(r.height / 336 * dpr) / dpr);
      VW = Math.max(160, Math.ceil(r.width / K)); VH = Math.max(160, Math.ceil(r.height / K));
      wide = r.width >= 900;
      GY = VH - clamp(VH - 282, 22, 64);
      if (cv.width !== VW || cv.height !== VH) { cv.width = VW; cv.height = VH; }
      cv.style.width = VW * K + 'px'; cv.style.height = VH * K + 'px';
      ctx.imageSmoothingEnabled = false;
      // camera frame of every anchor: a stop's landmark sits at 70 % of a wide view (centred on a narrow one), is not cut
      // off at the right, and always leaves the text column free at the left
      var col = wide && o.col ? o.col() / K : 0;
      A.forEach(function (a) {
        var d = a.d, want;
        if (a.kind === 'title') want = d.x + d.focus - VW * (wide ? 0.66 : 0.5);
        else if (a.kind === 'end') want = d.sprite ? d.x + d.focus[wide ? 0 : 1] - VW * (wide ? 0.7 : 0.5) : d.x - VW / 2;
        else {
          want = d.x + d.focus[wide ? 0 : 1] - VW * (wide ? 0.7 : 0.5);
          if (wide) { want = Math.max(want, d.x + M[d.sprite].w + 8 - VW); want = Math.min(want, d.x + (d.bodyLeft || 0) - col); }
        }
        a.cam = Math.round(want); a.key = a.cam + VW / 2;
      });
      // mood keys along the road, by camera centre: each anchor, and an optional in-between mood ("via") half way to the next
      KEYS = [];
      A.forEach(function (a, i) { KEYS.push({ x: a.key, m: a.mood }); if (a.via && A[i + 1]) KEYS.push({ x: (a.key + A[i + 1].key) / 2, m: a.via, via: true }); });
      // skies are drawn wider than the view and shifted, so the moon or sun of each sits where its stop leaves room
      skyW = VW;
      Object.keys(R.skies).forEach(function (n) { var s = R.skies[n], at = s.at[wide ? 0 : 1], f = s.time === 'dusk' ? 0.7 : 0.74; skyW = Math.max(skyW, Math.ceil(VW * (1 - at) / (1 - f))); });
      Object.keys(R.skies).forEach(function (n) {
        var s = R.skies[n], at = s.at[wide ? 0 : 1], f = s.time === 'dusk' ? 0.7 : 0.74, sk = SKY[n] || (SKY[n] = {});
        sk.shift = clamp(Math.round(f * skyW - at * VW), 0, skyW - VW); sk.bx = Math.round(f * skyW) - sk.shift;
        sk.by = s.time === 'dusk' ? Math.round(VH * 0.5) - 2 : Math.round(VH * 0.5 * (s.time === 'day' ? 0.32 : 0.28));
      });
    }
    function leg(p) { var w = T.walks, i = 0; while (i < w.length - 1 && p >= w[i][1]) i++; return i; }
    function camWant(p) {
      var i = leg(p), w = T.walks[i], d = w[1] - w[0], walk = hero.x - VW * (wide ? 0.46 : 0.5);
      return lerp(lerp(A[i].cam, walk, ss(w[0], w[0] + d * 0.34, p)), A[i + 1].cam, ss(w[1] - d * 0.37, w[1], p));
    }
    function heroWant(p) { var i = leg(p), w = T.walks[i]; return lerp(A[i].hero, A[i + 1].hero, ss(w[0], w[1] - 0.12, p)); }

    // ---------- modules ----------
    function offscreen(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').imageSmoothingEnabled = false; return c; }
    function makeSky() {
      var v = { x: 0, y: 0, w: skyW, h: VH }, pr = { layers: 5, ground: 0.99, horizon: 0.5, ambient: 1, detail: 0.6 };
      skyTmp = offscreen(VW, VH);
      Object.keys(R.skies).forEach(function (n) {
        var s = R.skies[n], sk = SKY[n];
        sk.cv = offscreen(skyW, VH);
        if (!sk.mod) sk.mod = window.GameDNA_Parallax.create({ view: v, theme: 'forest', time: s.time, seed: s.seed, params: pr }); else sk.mod.setView(v);
        sk.built = false;
      });
    }
    function sky(n) { var sk = SKY[n]; if (!sk.built) { sk.mod.prebuild(); sk.built = true; } return sk; }
    function setup() {
      var m0 = A[0].mood;
      post = window.GameDNA_Post.create({ canvas: cv, clock: clock, params: { passes: 'grade', look: 'filmic', vignette: m0.vig, warmth: m0.warmth, contrast: 0.26, saturation: m0.sat, exposure: m0.exp } });
      lights = window.GameDNA_Lights.create({ canvas: cv, post: post, clock: clock, camera: function () { return { x: camX, y: 0 }; },
        params: { ambient: m0.amb, tint: m0.tint, shadows: 'off', glow: m0.glow, over: m0.over, blur: 2, maxLights: 28, farLight: 0.3, fade: 0 } });
      bloom = window.GameDNA_Bloom.create({ canvas: cv, post: post, clock: clock, params: { threshold: m0.thr, knee: 0.6, intensity: m0.bloom, radius: 0.85, tint: '#ffe9d0', emissiveGain: 1.15 } });
      // one more pass at the very end of the I-08 chain (its addPass API): the lit picture is read once per ART pixel and
      // cut to a few steps per channel with an ordered dither, so light pools and glows are made of the same square
      // pixels as the sprites instead of smooth gradients laid over them. ?pix=0 switches it off for comparison.
      if (post.addPass && !/[?&]pix=0/.test(location.search)) post.addPass({ name: 'q2-pixel', order: 950, params: { levels: 20 },
        uniforms: function (s, p) { return { uLevels: p.levels }; },
        frag: 'float b2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }\nfloat b4(vec2 a) { return b2(0.5 * a) * 0.25 + b2(a); }\nvoid main() { vec2 g = floor(gameOfUv(vUv)); vec3 c = texture2D(uPrev, uvOfGame(g + 0.5)).rgb; c = floor(c * uLevels + b4(g)) / uLevels; gl_FragColor = vec4(c, 1.0); }' });
      makeSky();
      cam = window.GameDNA_Camera.create({ view: { x: 0, y: 0, w: VW, h: VH }, bounds: { x: W.start, y: 0, w: W.end - W.start, h: VH }, zoom: false, pixel: true, seed: 3,
        params: { view: 'side', follow: 1.5, followY: 9, look: 0, idleLook: 0, deadW: 0, deadH: 0, biasY: 0, frame: 'off', platform: 'off', shake: 1.2, roll: 0 } });
      wx = window.GameDNA_Weather.create({ view: { x: 0, y: 0, w: VW, h: VH }, weather: 'none', seed: 11, ground: function () { return GY; }, params: { density: 0.5, intensity: 0.5, night: 0, wind: 0.2, front: 0.2, cap: 70, fade: 2500 } });
      fx = window.GameDNA_Particles.create({ view: { x: 0, y: 0, w: VW, h: VH }, seed: 5, params: { budget: 500, render: 'crisp', glow: 'on', scale: 1.4, wind: 6 } });
      globe();
      fog(); placeLights();
      cam.cut(camWant(o.progress()) + VW / 2, VH / 2);
      api.active = !!(post && post.active);
    }
    // the turning globe by the observatory: a small voxel model for K-02 (sprite stacking), drawn by the module
    function globe() {
      var G = window.GameDNA_SpriteStack; if (!G) return;
      G.define('q2-globe', function () {
        var r = 13, n = r * 2 + 5, m = G.newModel(n, n, 52), P = 18, c = (n - 1) / 2, x, y, z, d;
        var stone = m.c('#7f88a6'), stone2 = m.c('#666f8e'), brass = m.c('#c9a24a'), sea = m.c('#2f62b0'), sea2 = m.c('#4a86cf'), land = m.c('#5fae58'), land2 = m.c('#b7c86a'), ice = m.c('#e8f0f6');
        for (z = 0; z < P; z++) for (x = 0; x < n; x++) for (y = 0; y < n; y++) {            // pedestal: a wide foot, a square shaft, a cap
          d = Math.max(Math.abs(x - c), Math.abs(y - c));
          if (d <= (z < 3 ? 9 : z > P - 4 ? 7.5 : 5.5)) m.set(x, y, z, (z < 3 || z > P - 4) ? stone : stone2);
        }
        for (z = P; z < P + 3; z++) for (x = -1; x <= 1; x++) for (y = -1; y <= 1; y++) m.set(Math.round(c + x), Math.round(c + y), z, brass);                 // the pin
        for (z = -r; z <= r; z++) for (x = -r; x <= r; x++) for (y = -r; y <= r; y++) {        // the globe, with continents from a few sines
          d = x * x + y * y + z * z; if (d > r * r + 2) continue; if (d < (r - 2) * (r - 2)) continue;
          var lon = Math.atan2(y, x), lat = z / r, v = Math.sin(lon * 2 + lat * 2.2) + Math.sin(lon - lat * 3 + 1.7) * 0.8 + Math.sin(lat * 5 + lon * 3) * 0.25;
          m.set(Math.round(c + x), Math.round(c + y), P + 3 + r + z, Math.abs(lat) > 0.86 ? ice : v > 0.35 ? (v > 1.25 ? land2 : land) : (v < -1.0 ? sea2 : sea));
        }
        for (x = 0; x < 96; x++) { var a = x / 96 * Math.PI * 2; m.set(Math.round(c + Math.cos(a) * (r + 1.6)), Math.round(c + Math.sin(a) * (r + 1.6)), P + 3 + r, brass); m.set(Math.round(c + Math.cos(a) * (r + 2.6)), Math.round(c + Math.sin(a) * (r + 2.6)), P + 3 + r, brass); }   // the brass horizon ring
        m.set(Math.round(c), Math.round(c), P + 3 + r * 2 + 1, brass);
        return m.finish();
      });
      stack = G.create({ voxel: 1, lift: 1, pitch: 0.42, steps: 128, outline: '#1b1f33', shadows: 0, res: 1 });
    }
    // far layers in a mood's colour (made once per colour)
    function tinted(key, src, scale, c) {
      var id = key + c.join(','); if (tints[id]) return tints[id];
      var t = offscreen(Math.round(src.width * scale), Math.round(src.height * scale)), g = t.getContext('2d');
      g.drawImage(src, 0, 0, t.width, t.height); g.globalCompositeOperation = 'source-atop'; g.fillStyle = rgba(c); g.fillRect(0, 0, t.width, t.height); return (tints[id] = t);
    }
    // ground fog: a tile of ragged pixel bands, drifted across the road at two heights
    function fog() {
      var w = 256, h = 40, g, x, y; fogTile = offscreen(w, h); g = fogTile.getContext('2d'); g.fillStyle = '#cfd9f2';
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        var u = x / w * Math.PI * 2, env = Math.sin(y / (h - 1) * Math.PI), v = 0.5 + 0.28 * Math.sin(u * 2 + y * 0.21) + 0.2 * Math.sin(u * 5 - y * 0.13 + 2) + 0.12 * Math.sin(u * 9 + y * 0.4 + 4);
        if (v * env * 1.25 > (BAYER[(x & 3) + (y & 3) * 4] + 0.5) / 16) g.fillRect(x, y, 1, 1);
      }
    }
    function placeLights() {
      lights.clear(); flames = []; cores = []; LP = {}; lamps = []; panes = [];
      function L(id, x, y, e) { LP[id] = { x: x, y: y, r: e.r, i: e.i }; lights.add({ id: id, x: x, y: y, radius: e.r, color: e.c || '#ffcf96', intensity: e.i, flicker: e.f || 0, shadows: false }); if (e.lamp) lamps.push([id, e.i]); }
      lights.add({ id: 'hero', follow: function () { return { x: hero.x + hero.face * 16, y: GY - 12 }; }, radius: 120, color: '#ffc98a', intensity: 0.8, flicker: 0.12, shadows: false }); lamps.push(['hero', 0.8]);
      // title: the lanterns in the tree and under the arch, the campfire (cold in the afternoon: only smoke)
      var t = R.title, tm = M[t.sprite], top = GY - tm.h + 2;
      (tm[t.lanterns] || []).forEach(function (q, i) { L('gl' + i, t.x + q[0], top + q[1], { r: 84, c: '#ffd9a0', i: 1.05, f: 0.1, lamp: 1 }); cores.push([t.x + q[0], top + q[1], 7, '#ffe2b0', 0, t.sprite]); });
      var fire = tm[t.fire]; if (fire) { L('camp', t.x + fire[0], top + fire[1] - 8, { r: 120, c: '#ff9a4a', i: 0.55, f: 0.38 }); flames.push({ x: t.x + fire[0], y: top + fire[1] + 4, w: 13, h: 17, on: true, smoke: !!t.smoke, seed: 1, sp: t.sprite }); }
      R.props.forEach(function (p, i) {
        var e = p[2]; if (!e || !e.lit) return;
        var q = M[p[0]].lantern || [M[p[0]].w / 2, M[p[0]].h / 2], x = p[1] + q[0], y = GY - M[p[0]].h + 2 + q[1];
        L('p' + i, x, y, { r: e.r, c: e.c, i: e.i || 1.1, f: 0.14, lamp: 1 }); cores.push([x, y, e.small ? 5 : 7, e.c || '#ffe0b0', e.small, p[0]]);
      });
      STOPS.concat(R.end.sprite ? [R.end] : []).forEach(function (s, k) {
        var a = A[k + 1], top = GY - M[s.sprite].h + 2; if (!s.fam) s.fam = 'end';
        (s.lights || []).forEach(function (e) {
          var q = e.at ? M[s.sprite][e.at] : null, x = s.x + (q ? (q.x != null ? q.x : q[0]) : e.x), y = e.ground != null ? GY + e.ground : top + (q ? (q.y != null ? q.y : q[1]) : e.y) + (e.dy || 0);
          L(s.fam + e.id, x, y, e); if (e.core) cores.push([x, y, 7, '#ffe0b0', 0, s.sprite]);
          if (a.arrived && e.ia != null) { lights.set(s.fam + e.id, { intensity: e.ia }); LP[s.fam + e.id].i = e.ia; }
        });
        (s.flames || []).forEach(function (f, i) { flames.push({ x: s.x + f.x, y: top + f.y, w: f.w, h: f.h, candle: !!f.candle, on: !!f.on || a.arrived, seed: 2 + k * 20 + i, sp: s.sprite }); });
        (s.panes || []).forEach(function (q) { panes.push([s.x + q[0], top + q[1], q[2], q[3], q[4] || '#ffcf7a', q[5] || 0, s.sprite]); });
      });
      moodSet = '';
    }
    function lightsOf(s, on) {      // a stop's own lights: off while its sprite is missing, back to their set strength when it is in
      (s.lights || []).forEach(function (e) { var id = s.fam + e.id, l = LP[id]; if (!l) return; lights.set(id, { intensity: on ? l.i * (e.lamp ? cur.lamp : 1) : 0 }); });
    }
    function arrive(a, quiet) {
      var s = a.d, top = GY - M[s.sprite].h + 2, i; a.arrived = true;
      (s.lights || []).forEach(function (e) { if (e.ia != null) { lights.set(s.fam + e.id, { intensity: e.ia }); if (LP[s.fam + e.id]) LP[s.fam + e.id].i = e.ia; } });
      for (i = 0; i < flames.length; i++) if (flames[i].x >= s.x && flames[i].x <= s.x + M[s.sprite].w && !flames[i].smoke) flames[i].on = true;
      if (quiet || !s.arrive || !fx || !IM[s.sprite]) return;
      (s.arrive.burst || []).forEach(function (q) { fx.emit('burst', s.x + q[0], top + q[1], { color: q[2] || 'fire', amount: 0.6, size: 0.8 }); lights.flash({ x: s.x + q[0], y: top + q[1] - 2, radius: 170, color: '#ffb066', ms: 520 }); });
      if (s.arrive.flare && bloom) bloom.flare(0.7, { at: { x: s.x + s.arrive.flare[0] - camX, y: top + s.arrive.flare[1] } });
      if (s.arrive.trauma && cam) cam.trauma(s.arrive.trauma);
    }
    // the mood at the camera: the two keys it is between and how far along (held near each key)
    function moodAt(c) {
      var i = 0, a, b, gap; while (i < KEYS.length - 2 && c >= KEYS[i + 1].x) i++;
      a = KEYS[i]; b = KEYS[i + 1]; gap = b.x - a.x;
      cur.a = a.m; cur.b = b.m; cur.t = a.m === b.m ? 0 : ss(a.x + gap * (a.via ? 0.02 : 0.15), b.x - gap * (b.via ? 0.02 : 0.08), c);
    }
    function setMood() {
      var a = cur.a, b = cur.b, t = cur.t, id = a.sky + b.sky + t.toFixed(3); cur.lamp = lerp(a.lamp, b.lamp, t); cur.fog = lerp(a.fog || 0, b.fog || 0, t);
      if (id === moodSet) return; moodSet = id;
      function n(k) { return lerp(a[k], b[k], t); }
      lights.setParams({ ambient: n('amb'), tint: mixHex(a.tint, b.tint, t), glow: n('glow'), over: n('over') });
      post.setParams({ warmth: n('warmth'), vignette: n('vig'), saturation: n('sat'), exposure: n('exp') });
      bloom.setParams({ intensity: n('bloom'), threshold: n('thr') });
      lamps.forEach(function (l) { lights.set(l[0], { intensity: l[1] * cur.lamp }); });
      STOPS.forEach(function (st) { if (st._lit === 0) lightsOf(st, 0); });
      var w = (t > 0.5 ? b : a).wx || { kind: 'none' };
      if (w.kind !== wxKind) { wxKind = w.kind; wx.setWeather(w.kind, 2500); if (w.kind !== 'none') wx.setParams({ density: w.density, intensity: w.intensity, night: w.night || 0, wind: w.wind, front: w.front == null ? 0.2 : w.front, cap: w.cap || 70 }); }
    }
    var emT = 0;
    function embers() {
      emT += STEP; if (emT < 130) return; emT = 0;
      flames.forEach(function (f) {
        if (f.candle || f.x - camX < -60 || f.x - camX > VW + 60) return;
        if (f.on) fx.emit('embers', f.x, f.y - f.h * 0.5, { color: 'fire', amount: 0.16, size: 0.7, life: 1.2, speed: 0.8 });
        if (f.smoke && frame % 3 === 0) fx.emit('smoke', f.x, f.y - 6, { color: 'smoke', amount: 0.22, size: 0.55, life: 1.3, speed: 0.6 });
      });
    }

    // ---------- step ----------
    function step() {
      frame++;
      var p = o.progress(), want = heroWant(p), d = want - hero.x, max = 4.4, i, stopped = false;
      if (Math.abs(d) > 1100) { hero.x = want; cam.cut(camWant(p) + VW / 2, VH / 2); d = 0; }
      var v = clamp(d * 0.14, -max, max); if (Math.abs(d) < 0.4) { v = 0; hero.x = want; }
      hero.x += v; hero.v = v;
      for (i = 1; i < A.length; i++) { if (Math.abs(hero.x - A[i].hero) < 3) stopped = true; if (A[i].kind === 'stop' && !A[i].arrived && hero.x > A[i].hero - 46) arrive(A[i], false); }
      if (Math.abs(v) > 0.25) { hero.face = v > 0 ? 1 : -1; hero.walk += Math.abs(v); hero.pose = 1 + (Math.floor(hero.walk / 9) % 4); }
      else hero.pose = stopped ? 5 : 0;
      if (hero.pose === 5) hero.face = 1;
      cam.update(STEP, { target: { x: camWant(p) + VW / 2, y: VH / 2, vx: 0, vy: 0, facing: hero.face } });
      camX = cam.x;
      moodAt(camX + VW / 2); setMood();
      sky(cur.a.sky).mod.update(STEP); if (cur.b !== cur.a) sky(cur.b.sky).mod.update(STEP);
      wx.update(STEP); fx.update(STEP); embers();
      if (frame % 20 === 0) { need(camX); need(camWant(p)); }
      if (frame % 10 === 0) for (i = 0; i < STOPS.length; i++) { var on = IM[STOPS[i].sprite] ? 1 : 0; if (STOPS[i]._lit !== on) { STOPS[i]._lit = on; lightsOf(STOPS[i], on); } }
    }

    // ---------- draw ----------
    function spr(name, wx0) { var s = IM[name]; if (!s) return; var x = Math.round(wx0 - camX); if (x > VW || x + s.width < 0) return; ctx.drawImage(s, x, GY - s.height + 2); }
    function strip(s, f, y, a, off) { if (a <= 0.01) return; var x = -((((camX * f + (off || 0)) % s.width) + s.width) % s.width); ctx.globalAlpha = a; for (; x < VW; x += s.width) ctx.drawImage(s, Math.round(x), y); ctx.globalAlpha = 1; }
    function far(key, src, scale, f, y, off) {
      var ca = cur.a.far[key], cb = cur.b.far[key];
      strip(ca[3] ? tinted(key, src, scale, ca) : src, f, y, 1, off);
      if (cur.t > 0.005 && cb !== ca) strip(cb[3] ? tinted(key, src, scale, cb) : src, f, y, cur.t, off);
    }
    function flame(f, t) {
      var x0 = Math.round(f.x - camX - f.w / 2), base = Math.round(f.y), i, h, k = f.seed * 1.7;
      if (x0 > VW || x0 + f.w < 0) return;
      for (i = 0; i < f.w; i++) {
        var u = (i + 0.5) / f.w, env = Math.sin(u * Math.PI), n = 0.62 + 0.38 * Math.sin(t * 0.013 + i * 1.3 + k) * Math.sin(t * 0.0071 + i * 0.7 + k * 2);
        h = Math.max(1, Math.round(f.h * env * n));
        ctx.fillStyle = '#d8481f'; ctx.fillRect(x0 + i, base - h, 1, h);
        if (h > 2) { ctx.fillStyle = '#ff9a2e'; ctx.fillRect(x0 + i, base - Math.round(h * 0.68), 1, Math.round(h * 0.68)); }
        if (h > 4 && env > 0.6) { ctx.fillStyle = '#ffe9a0'; ctx.fillRect(x0 + i, base - Math.round(h * 0.36), 1, Math.round(h * 0.36)); }
      }
    }
    function mist(y0, hgt, k) {
      var c = mix4(cur.a.mist[k], cur.b.mist[k], cur.t), g = ctx.createLinearGradient(0, y0, 0, y0 + hgt);
      g.addColorStop(0, rgba(c, 0)); g.addColorStop(1, rgba(c)); ctx.fillStyle = g; ctx.fillRect(0, y0, VW, hgt + 4);
    }
    function fogBand(y, f, speed, a) { if (a <= 0.02) return; ctx.globalAlpha = a; var x = -((((camX * f + clock() * speed) % 256) + 256) % 256); for (; x < VW; x += 256) ctx.drawImage(fogTile, Math.round(x), y); ctx.globalAlpha = 1; }
    function covered(sx, sy) {      // is a screen point behind a landmark? (the glow layer is not hidden by sprites)
      for (var i = 0; i < A.length; i++) { var d = A[i].d; if (!d.sprite) continue; var m = M[d.sprite], x = sx + camX; if (IM[d.sprite] && x > d.x - 16 && x < d.x + m.w + 16 && sy > GY - m.h - 20) return true; }
      return false;
    }
    function draw() {
      var t = clock(), i, x, s, g, a = cur.a, b = cur.b, T2 = cur.t, lampOn = cur.lamp > 0.18;
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      // sky: this mood's, and the next one wiped in from the right as the road goes on
      var sa = sky(a.sky), G = Math.round(VW * 0.7), x0 = Math.round(lerp(VW, -G, T2));
      sa.mod.draw(sa.cv.getContext('2d'), camX * 0.25, 0); ctx.drawImage(sa.cv, -sa.shift, 0);
      if (T2 > 0.005 && b.sky !== a.sky) {
        var sb = sky(b.sky), tg = skyTmp.getContext('2d');
        sb.mod.draw(sb.cv.getContext('2d'), camX * 0.25, 0);
        tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, VW, VH); tg.drawImage(sb.cv, -sb.shift, 0);
        tg.globalCompositeOperation = 'destination-in'; g = tg.createLinearGradient(x0, 0, x0 + G, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); tg.fillStyle = g; tg.fillRect(0, 0, VW, VH);
        ctx.drawImage(skyTmp, 0, 0);
      }
      var wa = 1 - clamp((sa.bx - x0) / G, 0, 1) * (b.sky !== a.sky ? 1 : 0);
      sun(a, sa, wa); if (T2 > 0.005 && b.sky !== a.sky) sun(b, SKY[b.sky], clamp((SKY[b.sky].bx - x0) / G, 0, 1));
      wash(); aurora(lerp(a.aurora || 0, b.aurora || 0, T2));
      // hand-drawn ridges, far tree line, mist, near tree line: each in this mood's colour with the next one faded over it
      var bh = Math.round(M.ridge.h * 1.6), fh = Math.round(M.pines.h * 1.3);
      far('back', IM.ridge, 1.6, 0.08, GY - bh - 40, 140);
      far('ridge', IM.ridge, 1, 0.14, GY - M.ridge.h - 26);
      far('trees', IM.pines, 1.3, 0.3, GY - fh - 30, 90);
      mist(GY - 110, 110, 0);
      fogBand(GY - 92, 0.34, 0.004, cur.fog * 0.5);
      far('near', IM.pines, 1, 0.5, GY - IM.pines.height + 4);
      mist(GY - 56, 56, 1);
      fogBand(GY - 58, 0.6, 0.007, cur.fog * 0.6);
      if (lights.active) lights.markFar();
      wx.drawBack(ctx, camX, 0);
      for (i = 0; i < R.props.length; i++) spr(R.props[i][0], R.props[i][1]);
      spr(R.title.sprite, R.title.x);
      for (i = 0; i < STOPS.length; i++) {
        spr(STOPS[i].sprite, STOPS[i].x);
        if (STOPS[i].stack && stack) { s = STOPS[i]; x = s.x + s.stack.x - camX; if (x > -40 && x < VW + 40) stack.drawModel(ctx, s.stack.model, Math.round(x), GY - 3, t * s.stack.spin, { scale: 1, shadow: false }); }
      }
      if (R.end.sprite) spr(R.end.sprite, R.end.x);
      if (lampOn) for (i = 0; i < panes.length; i++) { x = Math.round(panes[i][0] - camX); if (x < -40 || x > VW + 8 || !IM[panes[i][6]]) continue; s = Math.round(panes[i][1]); ctx.globalAlpha = 0.8; ctx.fillStyle = panes[i][4]; ctx.fillRect(x, s, panes[i][2], panes[i][3]); ctx.fillStyle = '#fff3c4'; ctx.fillRect(x + 2, s + 2, panes[i][2] - 4, Math.max(1, Math.round(panes[i][3] * 0.3))); ctx.globalAlpha = 1; ctx.fillStyle = '#3a2c2a'; ctx.fillRect(x + (panes[i][2] >> 1), s, 1, panes[i][3]); ctx.fillRect(x, s + (panes[i][3] >> 1), panes[i][2], 1); }
      s = IM.ground; x = -(((camX % s.width) + s.width) % s.width);
      for (; x < VW; x += s.width) ctx.drawImage(s, Math.round(x), GY - M.ground.top);
      for (i = 0; i < flames.length; i++) if (flames[i].on && IM[flames[i].sp]) flame(flames[i], t);
      // burning lanterns: the glass panes drawn lit once the lamps are on (the sprites carry dark glass)
      if (lampOn) for (i = 0; i < cores.length; i++) { if (cores[i][4] || !IM[cores[i][5]]) continue; x = Math.round(cores[i][0] - camX); if (x < -8 || x > VW + 8) continue; s = Math.round(cores[i][1]); ctx.fillStyle = '#ffcf7a'; ctx.fillRect(x - 3, s - 3, 6, 7); ctx.fillStyle = '#fff3c4'; ctx.fillRect(x - 2, s - 2, 4, 4); ctx.fillStyle = '#3a2c2a'; ctx.fillRect(x, s - 3, 1, 7); ctx.fillRect(x - 3, s, 6, 1); }
      var hw = M.hero.w, hx = Math.round(hero.x - camX - hw / 2), hy = GY - M.hero.h + 2;
      if (hero.face < 0) { ctx.save(); ctx.translate(hx + hw, 0); ctx.scale(-1, 1); ctx.drawImage(IM.hero, hero.pose * hw, 0, hw, M.hero.h, 0, hy, hw, M.hero.h); ctx.restore(); }
      else ctx.drawImage(IM.hero, hero.pose * hw, 0, hw, M.hero.h, hx, hy, hw, M.hero.h);
      fx.draw(ctx, -camX, 0);
      wx.drawFront(ctx, camX, 0);
      if (lights.active) {
        var e = bloom.emissive(), k = clamp(cur.lamp, 0, 1);
        if (e) {
          e.imageSmoothingEnabled = false;
          for (i = 0; i < STOPS.length; i++) if (STOPS[i].glass && IM[STOPS[i].glass] && IM[STOPS[i].sprite]) { e.globalAlpha = A[i + 1].arrived ? 0.85 : 0.6; e.drawImage(IM[STOPS[i].glass], Math.round(STOPS[i].x - camX), GY - M[STOPS[i].sprite].h + 2); e.globalAlpha = 1; }
          if (lampOn) for (i = 0; i < cores.length; i++) if (IM[cores[i][5]]) bloom.glow(cores[i][0] - camX, cores[i][1], cores[i][2], cores[i][3], k);
          if (lampOn) for (i = 0; i < panes.length; i++) if (IM[panes[i][6]]) bloom.glow(panes[i][0] + panes[i][2] / 2 - camX, panes[i][1] + panes[i][3] / 2, Math.max(panes[i][2], panes[i][3]) * (panes[i][5] ? 1.4 : 0.6), panes[i][4], (panes[i][5] || 0.5) * k);
          for (i = 0; i < flames.length; i++) if (flames[i].on && !flames[i].candle && IM[flames[i].sp]) bloom.glow(flames[i].x - camX, flames[i].y - flames[i].h * 0.4, flames[i].w * 0.6, '#ffb060', 0.5);
          bloom.glow(hero.x + hero.face * 14 - camX, GY - 13, 5, '#ffe6b8', 0.9 * Math.max(0.25, k));
          // the sun or moon of each sky glows where the wipe shows it, unless a landmark stands in front
          body(a, sa, 1 - clamp((sa.bx - x0) / G, 0, 1) * (b.sky !== a.sky ? 1 : 0));
          if (T2 > 0.005 && b.sky !== a.sky) body(b, SKY[b.sky], clamp((SKY[b.sky].bx - x0) / G, 0, 1));
        }
        lights.render();
      } else flat();
    }
    var suns = {};
    function sunImg(r, c1, c2) {      // a pixel disc with a dithered halo
      var id = r + c1 + c2; if (suns[id]) return suns[id];
      var n = r * 2 + 17, c = offscreen(n, n), g = c.getContext('2d'), x, y, d, m = (n - 1) / 2;
      for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
        d = Math.sqrt((x - m) * (x - m) + (y - m) * (y - m));
        if (d <= r - 2.5) g.fillStyle = c2; else if (d <= r) g.fillStyle = c1; else if (d <= r + 8 && (1 - (d - r) / 8) * 0.8 > (BAYER[(x & 3) + (y & 3) * 4] + 0.5) / 16) g.fillStyle = c1; else continue;
        g.fillRect(x, y, 1, 1);
      }
      return (suns[id] = c);
    }
    function sun(m, sk, al) { if (!m.sun || al <= 0.02) return; var c = sunImg(m.sun.r, m.sun.c, m.sun.c2); ctx.globalAlpha = al; ctx.drawImage(c, sk.bx - (c.width - 1) / 2, sk.by - (c.height - 1) / 2); ctx.globalAlpha = 1; }
    function wash() {
      var z = [0, 0, 0, 0], ca = cur.a.wash || z, cb = cur.b.wash || z, c = mix4(ca[3] ? ca : [cb[0], cb[1], cb[2], 0], cb[3] ? cb : [ca[0], ca[1], ca[2], 0], cur.t); if (c[3] < 0.01) return;
      var g = ctx.createLinearGradient(0, 0, 0, GY - 60); g.addColorStop(0, rgba(c, lerp(ca[4] || 0, cb[4] || 0, cur.t))); g.addColorStop(1, rgba(c)); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, GY - 60);
    }
    // aurora: two slow curtains of vertical pixel streaks, bright at the lower edge and fading upward (a mood's "aurora" 0..1)
    function aurora(al) {
      if (al <= 0.02) return;
      var t = clock() * 0.00012, x, u, y0, h, a, c;
      for (c = 0; c < 2; c++) for (x = 0; x < VW; x += 2) {
        u = (x + camX * 0.1) * (c ? 0.017 : 0.011) + c * 2.4;
        y0 = Math.round(VH * (c ? 0.3 : 0.2) + (Math.sin(u * 1.3 + t * 5) + 0.6 * Math.sin(u * 2.9 - t * 3 + 1.3)) * (c ? 10 : 16));
        h = Math.round((c ? 30 : 52) + 18 * Math.sin(u * 3.7 + t * 4 + c));
        a = al * (c ? 0.5 : 0.8) * (0.45 + 0.4 * Math.sin(u * 5.1 + t * 6) * Math.sin(u * 0.9 - t * 2));
        if (a <= 0.03) continue;
        ctx.globalAlpha = a; ctx.fillStyle = '#7dffb8'; ctx.fillRect(x, y0 - 3, 2, 3);
        ctx.globalAlpha = a * 0.7; ctx.fillStyle = '#3fe89a'; ctx.fillRect(x, y0 - Math.round(h * 0.4), 2, Math.round(h * 0.4) - 3);
        ctx.globalAlpha = a * 0.4; ctx.fillStyle = '#35c8b0'; ctx.fillRect(x, y0 - Math.round(h * 0.75), 2, Math.round(h * 0.35));
        ctx.globalAlpha = a * 0.2; ctx.fillStyle = '#8a7cf0'; ctx.fillRect(x, y0 - h, 2, Math.round(h * 0.25));
      }
      ctx.globalAlpha = 1;
    }
    function body(m, sk, al) { if (m.body && al > 0.02 && !covered(sk.bx, sk.by)) bloom.glow(sk.bx, sk.by, m.body.r, m.body.c, m.body.a * al); }
    // no WebGL: darken the picture by the mood and add plain warm pools where the lights are
    function flat() {
      var amb = lerp(cur.a.amb, cur.b.amb, cur.t), k = clamp(cur.lamp, 0, 1), d = ss(0.3, 0.95, amb);
      ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = mixHex('#4a4f86', '#ffffff', d); ctx.fillRect(0, 0, VW, VH);
      ctx.globalCompositeOperation = 'lighter';
      Object.keys(LP).map(function (id) { return LP[id]; }).concat([{ x: hero.x + hero.face * 14, y: GY - 15, r: 78, i: 0.95 }]).forEach(function (l) {
        var x = l.x - camX; if (!l.i || x < -l.r || x > VW + l.r) return;
        var g = ctx.createRadialGradient(x, l.y, 0, x, l.y, l.r);
        g.addColorStop(0, 'rgba(255,176,100,' + (0.4 * k * Math.min(1, l.i)).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,176,100,0)');
        ctx.fillStyle = g; ctx.fillRect(x - l.r, l.y - l.r, l.r * 2, l.r * 2);
      });
      ctx.globalCompositeOperation = 'source-over';
    }

    // ---------- loop ----------
    var fpsN = 0, fpsT = 0, slow = 0, worst = 0;
    function tick(now) {
      raf = 0; if (!running) return;
      if (last) { var dt = now - last; fpsN++; fpsT += dt; if (dt > 25) slow++; if (dt > worst) worst = dt; }
      if (!last) last = now; acc += Math.min(100, now - last); last = now;
      var n = 0; while (acc >= STEP - 0.001 && n < 5) { step(); acc -= STEP; n++; }
      if (n) draw();
      raf = requestAnimationFrame(tick);
    }
    function settle(p) { for (var i = 1; i < A.length; i++) if (A[i].kind === 'stop' && !A[i].arrived && heroWant(p) > A[i].hero - 46) arrive(A[i], true); }
    api.pause = function () { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; };
    api.resume = function () { if (!api.ready || (running && raf)) return; running = true; last = 0; raf = requestAnimationFrame(tick); };
    api.resize = function () {
      if (!api.ready) return; var ow = VW, oh = VH; measure(); if (ow === VW && oh === VH) return;
      var v = { x: 0, y: 0, w: VW, h: VH };
      makeSky(); cam.setView(v); cam.setBounds({ x: W.start, y: 0, w: W.end - W.start, h: VH });
      placeLights(); cam.cut(camWant(o.progress()) + VW / 2, VH / 2); draw();
    };
    api.prepare = function (p) { var h = hero.x; hero.x = heroWant(p); var c = camWant(p); hero.x = h; return need(c); };   // load what a scroll position shows
    api.frameAt = function (p, opts) {
      var keep = o.progress; o.progress = function () { return p; };
      hero.x = heroWant(p); cam.cut(camWant(p) + VW / 2, VH / 2); settle(p);
      for (var i = 0; i < (opts && opts.steps || 90); i++) step();
      draw(); if (post && post.renderNow) post.renderNow();
      o.progress = keep;
    };
    api.point = function (name) {   // screen px (CSS) of a named point of a stop, for the page's caption lines
      for (var i = 0; i < STOPS.length; i++) { var s = STOPS[i]; if (s.points && s.points[name]) { if (!IM[s.sprite]) return null; var q = local(s, s.points[name], GY - M[s.sprite].h + 2); return { x: (q[0] - camX) * K, y: q[1] * K }; } }
      return null;
    };
    api.shade = function (k) { var a = A[k + 1]; return a && a.mood.amb > 0.8 ? 0.72 : 0.74; };
    api.colRight = function (k) { var a = A[k + 1]; return (a.d.x + (a.d.bodyLeft || 0) - a.cam) * K; };   // CSS px where stop k's landmark begins, at its stop
    api.loaded = function () { return Object.keys(IM); };
    api.fps = function (reset) { var r = { frames: fpsN, avgMs: fpsN ? fpsT / fpsN : 0, fps: fpsT ? 1000 * fpsN / fpsT : 0, over25ms: slow, worstMs: worst }; if (reset) { fpsN = fpsT = slow = worst = 0; } return r; };
    api.stats = function () { return { ready: api.ready, active: api.active, vw: VW, vh: VH, k: K, gy: GY, camX: camX, hero: hero.x, pose: hero.pose, arrived: A.filter(function (a) { return a.arrived; }).map(function (a) { return a.d.fam; }), sky: [cur.a && cur.a.sky, cur.b && cur.b.sky, cur.t], lamp: cur.lamp, images: Object.keys(IM).length, frame: frame, post: post && post.stats && post.stats(), lights: lights && lights.stats && lights.stats() }; };

    build();
    Promise.all(SHARED.map(img)).then(function () { return MODS.reduce(function (p, m) { return p.then(function () { return script(o.mods + m); }); }, Promise.resolve()); }).then(function () {
      measure(); var p = o.progress(); hero.x = heroWant(p); settle0(p); return need(camWant(p));
    }).then(function () {
      setup(); api.ready = true;
      for (var i = 0; i < 30; i++) step();
      draw();
      if (o.onReady) o.onReady(api);
      if (!o.manual) raf = requestAnimationFrame(tick);
    }).catch(function (e) { api.error = String(e && e.message || e); if (window.console) console.error('quest2 stage:', e); if (o.onError) o.onError(e); });
    function settle0(p) { for (var i = 1; i < A.length; i++) if (A[i].kind === 'stop' && heroWant(p) > A[i].hero - 46) A[i].arrived = true; }   // before the lights exist: just mark
    return api;
  }
  window.Q2Stage = { start: start };
})();
