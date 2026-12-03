/* Brand playable kit: P-00 ad-shell wired into the P-02 Sort Rush starter through its extension points only. */
(function () {
  var STEP = 1000 / 60, cfg = window.BRAND_KIT || {};
  var skin = GAME.skin(), b = skin.brand, pal = skin.palette || {}, copy = skin.copy || {};
  GAME.flags.builtinHint = false;   // the shell's tutorial hand and idle hint replace the starter's arrow
  function toNative(x, y) { var L = GAME.layout || { dpr: 1, k: 1 }, s = L.dpr * L.k; return { x: x * s, y: y * s }; }
  function round() { return GAME.scene === 'play' && GAME.V ? GAME.V.state() : null; }
  var ad = GameDNA_AdShell.create({
    canvas: document.getElementById('game'),
    brand: { name: b ? b.name + ' ' + b.kind : skin.name, tagline: copy.tagline || '', monogram: (b ? b.name : skin.name).charAt(0),
      colors: { primary: pal.accent || '#e07a35', accent: b ? b.colors[2] : '#f2c230', ink: pal.ink || '#333333', cream: pal.paper || '#fff8ec', bg: [pal.sky || '#cfe6ee', pal.ground || '#b9834f'] } },
    cta: cfg.cta || { label: 'Play the full game', url: 'https://example.com/' },
    hint: function () {
      var s = round(); if (!s || s.phase === 'card' || s.phase === 'end') return null;
      var bins = GAME.V.lib.bins, it = s.items.filter(function (x) { return x.id === s.active; })[0];
      var bi = it ? bins.map(function (x) { return x.id; }).indexOf(it.bin) : -1; if (bi < 0) bi = Math.floor((bins.length - 1) / 2);
      var a = GAME.anchor('bin-' + bins[bi].id); if (!a) return null;
      var p = toNative(a.left + a.w / 2, a.top + a.h * 0.4);
      return { x: p.x, y: p.y, gesture: 'tap', text: copy.how || 'Tap the right bin' };
    },
    outcome: function () { var s = round(); return s && s.phase === 'card' ? (s.result === 'win' ? 'win' : 'fail') : null; },
    onStart: function () { if (GAME.scene !== 'play') GAME.press('ok'); },
    onRetry: function () { var s = round(); if (s && s.phase !== 'card') GAME.V.start({ seed: s.seed }); else GAME.press('ok'); },
    score: function () { var s = round(); return s ? s.score + ' points, ' + s.stars + ' of 3 stars' : ''; },
    params: { sessionMs: 45000, maxTries: 3, attract: 'off', frame: 'off', idleMs: 3000 }
  });
  window.__adShell = ad;
  GAME.addons.push({
    name: 'ad-shell',
    update: function (game) { if (!ad.update(game.clock.paused ? 0 : STEP)) game.hitStop(1); },
    drawUI: function () { ad.draw(); }
  });
})();
