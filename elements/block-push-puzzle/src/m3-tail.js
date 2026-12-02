
  var API = {
    VERSION: VERSION, TILES: TILES, DIRS: DIRS,
    create: create, parse: parse, solve: solve, rules: rules, tileTable: tileTable,
    // draw helpers for pages that show the art alone (preview sheets, level thumbnails)
    drawHero: function (ctx, x, footY, dir, pose, frame) { var c = heroCanvas(dir || 'down', pose || 'idle', frame | 0); if (c) ctx.drawImage(c, Math.round(x) - HERO.cx, Math.round(footY) - HERO.foot); return !!c; },
    drawCrate: function (ctx, x, y, state) { var c = crateCanvas(state | 0); if (c) ctx.drawImage(c, Math.round(x), Math.round(y)); return !!c; },
    hero: HERO
  };
  root.GameDNA_BlockPush = API;
  if (typeof module !== 'undefined' && module && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this);
