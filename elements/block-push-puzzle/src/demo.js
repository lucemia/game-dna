/* B-18 demo: GameDNA_BlockPush alone. A loop that plays like the element's pitch: the bot works on a four-crate vault,
   strands a crate (it is marked), rewinds the whole detour with a held undo, takes the right path and lights all four
   plates together; then the vault resets. Any key or tap takes over. Controls change the parameters live. */
(function () {
  'use strict';
  var qs = new URLSearchParams(location.search), STEP = 1000 / 60;
  var FREEZE_AT = qs.has('t') ? Math.max(0, +qs.get('t') || 0) : null, FROZEN = FREEZE_AT !== null && qs.get('freeze') === '1';
  var BP = GameDNA_BlockPush;
  // tiles are data: the demo's own ice (whoever enters keeps sliding until blocked), drawn by its own function
  var TILES = { ice: { name: 'Ice', ch: '~', slide: true, color: '#7aa8c8', draw: function (ctx, x, y, info) {
    ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.fillRect(x + 2, y + 3, 5, 1); ctx.fillRect(x + 3, y + 4, 2, 1); ctx.fillRect(x + 9 + Math.floor(info.hash * 3), y + 10, 4, 1);
    ctx.fillStyle = 'rgba(30,60,110,0.35)'; ctx.fillRect(x + 1, y + 14, 14, 1); if (!info.same.right) ctx.fillRect(x + 15, y + 1, 1, 14);
    ctx.fillStyle = 'rgba(220,245,255,0.55)'; if (!info.same.up) ctx.fillRect(x, y, 16, 1); if (!info.same.left) ctx.fillRect(x, y, 1, 16);
  } } };
  var VAULTS = {
    lamps: LEVELS.filter(function (l) { return l.name === 'Four Lamps'; })[0],
    gate: LEVELS[0],
    knot: LEVELS[LEVELS.length - 1],
    frost: { id: 'frost', name: 'Frost Hall', map: ['#########', '#.  ~~ .#', '# $~~~~ #', '#@ ~##~ #', '# $~~~~ #', '#   ~~  #', '#########'], min: 13, solution: 'drrdruuulldlu', botMistake: true }
  };
  var P = { level: qs.get('level') || 'lamps', walkMs: +(qs.get('walkMs') || 150), rewindMs: +(qs.get('rewindMs') || 120), deadHints: qs.get('deadHints') || 'on', showMin: qs.get('showMin') || 'on', botMistake: qs.get('botMistake') || 'on' };
  if (!VAULTS[P.level]) P.level = 'lamps';
  var auto = qs.get('auto') !== '0', C = null, loopT = 0, frame = 0;
  function make() {
    var L = VAULTS[P.level];
    C = BP.create({ level: L, tiles: TILES, auto: auto, params: { walkMs: P.walkMs, rewindMs: P.rewindMs, deadHints: P.deadHints, showMin: P.showMin, botMistake: P.botMistake, lightMs: 1100 } });
    loopT = 0;
  }
  var canvas = document.getElementById('screen'), g = canvas.getContext('2d'), world = document.createElement('canvas'), wg = world.getContext('2d');
  var cssW = 960, cssH = 600, dpr = 1, K = 1, KD = 1, ox = 0, oy = 0;
  function fit() {
    canvas.style.width = '0px'; var st = document.getElementById('stage'), vw = Math.min(st ? st.clientWidth : 960, 1280), narrow = vw < 620;
    cssW = Math.max(300, Math.floor(vw)); cssH = narrow ? Math.max(560, Math.min(760, Math.round(cssW * 1.75))) : Math.max(460, Math.round(cssW * 0.56));
    dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px'; canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
  }
  function layout() {
    var sz = C.size(), R = C.layout({ w: cssW, h: cssH }), wW = sz.w, wH = sz.h + 8;
    KD = Math.max(1, Math.floor(Math.min((R.field.w - 16) * dpr / wW, (R.field.h - 8) * dpr / wH))); K = KD / dpr;
    ox = Math.round((R.field.x + (R.field.w - wW * K) / 2) * dpr) / dpr; oy = Math.round((R.field.y + (R.field.h - wH * K) / 2 + 8 * K) * dpr) / dpr;
  }
  function tick() {
    frame++;
    while (keyQ.length) {
      var k = keyQ.shift();
      if (k === 'auto') { auto = !auto; C.setAuto(auto); continue; }
      if (auto && (typeof k === 'string' || k.tap || k.swipe)) { auto = false; C.setAuto(false); }
      if (k.hold) C.setHeld(k.hold, k.on);
      else if (k.tap) { if (!C.tapUI(k.x, k.y, { w: cssW, h: cssH })) C.tapCell(Math.floor((k.x - ox) / (16 * K)), Math.floor((k.y - oy) / (16 * K))); }
      else if (k.swipe) C.key(k.swipe);
      else C.key(k);
    }
    C.update(STEP);
    if (C.solved()) { loopT += STEP; if (loopT > 3600 && auto) make(); }
  }
  function background() {
    var gr = g.createRadialGradient(cssW / 2, cssH * 0.45, 40, cssW / 2, cssH * 0.5, Math.max(cssW, cssH) * 0.75);
    gr.addColorStop(0, '#2a2036'); gr.addColorStop(0.6, '#171220'); gr.addColorStop(1, '#0a070e'); g.fillStyle = gr; g.fillRect(0, 0, cssW, cssH);
    g.fillStyle = 'rgba(255,240,220,0.025)'; for (var y = 0, r = 0; y < cssH; y += 22, r++) { g.fillRect(0, y, cssW, 1); for (var x = (r & 1) * 30; x < cssW; x += 60) g.fillRect(x, y, 1, 22); }
    for (var i = 0; i < 24; i++) { var hx = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1), hy = Math.abs((Math.sin(i * 78.233) * 12345.678) % 1), py = (hy * cssH - frame * (0.15 + (i % 5) * 0.05)) % cssH; if (py < 0) py += cssH; g.fillStyle = 'rgba(255,220,160,' + (0.08 + (i % 4) * 0.04).toFixed(3) + ')'; g.fillRect(Math.round(hx * cssW + Math.sin((frame + i * 40) / 90) * 8), Math.round(py), 2, 2); }
  }
  function render() {
    layout();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); background();
    var sz = C.size(), wW = sz.w, wH = sz.h + 8;
    if (world.width !== wW || world.height !== wH) { world.width = wW; world.height = wH; } else wg.clearRect(0, 0, wW, wH);
    wg.imageSmoothingEnabled = false; C.drawWorld(wg, 0, 8);
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(world, Math.round(ox * dpr), Math.round((oy - 8 * K) * dpr), wW * KD, wH * KD);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    C.drawUI(g, { w: cssW, h: cssH }, { label: auto ? 'Demo: autoplay' : 'Demo: your turn', solvedTitle: 'ALL PLATES LIT' });
  }
  // controls
  var ctl = document.getElementById('controls');
  function add(html, on) { var d = document.createElement('label'); d.innerHTML = html; ctl.appendChild(d); var el = d.querySelector('select, input, button'); el.addEventListener(el.tagName === 'BUTTON' ? 'click' : 'input', function () { on(el); }); return el; }
  add('<b>Vault</b><select><option value="lamps">Four Lamps (4 crates)</option><option value="gate">Gatehouse (2 crates)</option><option value="frost">Frost Hall (ice tiles)</option><option value="knot">Keeper\'s Knot (4 crates)</option></select>', function (el) { P.level = el.value; make(); }).value = P.level;
  add('<b>Walk ms per tile</b><input type="range" min="80" max="300" step="10">', function (el) { P.walkMs = +el.value; C.params.walkMs = P.walkMs; }).value = P.walkMs;
  add('<b>Rewind ms per move</b><input type="range" min="40" max="300" step="10">', function (el) { P.rewindMs = +el.value; C.params.rewindMs = P.rewindMs; }).value = P.rewindMs;
  add('<b>Stuck-crate hints</b><select><option>on</option><option>off</option></select>', function (el) { P.deadHints = el.value; C.params.deadHints = P.deadHints; }).value = P.deadHints;
  add('<b>Show the fewest moves</b><select><option>on</option><option>off</option></select>', function (el) { P.showMin = el.value; C.params.showMin = P.showMin; }).value = P.showMin;
  add('<b>Autoplay makes a mistake</b><select><option>on</option><option>off</option></select>', function (el) { P.botMistake = el.value; make(); }).value = P.botMistake;
  add('<b>Autoplay</b><button>Toggle (P)</button>', function () { keyQ.push('auto'); });
  add('<b>Vault</b><button>Restart (R)</button>', function () { keyQ.push('restart'); });
  // input: a key queue (a 0 ms tap still counts), held directions and undo, taps and swipes
  var keyQ = [], KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', a: 'left', s: 'down', d: 'right', z: 'undo', Z: 'undo', u: 'undo', Backspace: 'undo', r: 'restart', R: 'restart', p: 'auto', P: 'auto' }, HOLD = { up: 1, down: 1, left: 1, right: 1, undo: 1 };
  addEventListener('keydown', function (e) { if (e.target && /SELECT|INPUT/.test(e.target.tagName)) return; var k = KEYS[e.key]; if (!k) return; e.preventDefault(); if (e.repeat) return; keyQ.push(k); if (HOLD[k]) keyQ.push({ hold: k, on: true }); });
  addEventListener('keyup', function (e) { var k = KEYS[e.key]; if (k && HOLD[k]) keyQ.push({ hold: k, on: false }); });
  var touch = null;
  canvas.addEventListener('pointerdown', function (e) { e.preventDefault(); var r = canvas.getBoundingClientRect(); touch = { x: (e.clientX - r.left) * cssW / r.width, y: (e.clientY - r.top) * cssH / r.height, id: e.pointerId }; });
  canvas.addEventListener('pointerup', function (e) { if (!touch) return; var r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) * cssW / r.width, y = (e.clientY - r.top) * cssH / r.height, dx = x - touch.x, dy = y - touch.y; keyQ.push(Math.abs(dx) + Math.abs(dy) > 28 ? { swipe: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up') } : { tap: true, x: touch.x, y: touch.y }); touch = null; });
  addEventListener('resize', function () { fit(); if (FROZEN) render(); });
  window.__state = function () {
    var acts = C ? C.actors().map(function (a) { var o = {}; for (var k in a) o[k] = a[k]; o.x = +(ox + a.x * K).toFixed(1); o.y = +(oy + a.y * K).toFixed(1); return o; }) : [];
    return { t: Math.round(frame * STEP), level: P.level, auto: auto, puzzle: C ? C.state() : null, actors: acts };
  };
  window.__demo = { step: function (n) { for (var i = 0; i < (n || 1); i++) tick(); }, render: render, C: function () { return C; }, press: function (k) { keyQ.push(k); } };
  // the preview sheet tool (tools/sprites/sheet.py) draws the keeper alone with the module's own frames
  window.__bpCast = { draw: function (g2, id, x, footY, want, pose) { if (id === 'crate') return BP.drawCrate(g2, x - 8, footY - 15, pose && pose.state | 0); return BP.drawHero(g2, x, footY, (pose && pose.dir) || want, (pose && pose.pose) || 'idle', pose && pose.frame | 0); } };
  fit(); make();
  if (FROZEN) { var n = Math.floor(FREEZE_AT / STEP); for (var i = 0; i < n; i++) tick(); render(); window.__frozen = true; return; }
  var last = performance.now(), acc = 0;
  (function loop(now) { acc += Math.min(250, now - last); last = now; while (acc >= STEP) { tick(); acc -= STEP; } render(); requestAnimationFrame(loop); })(last);
})();
