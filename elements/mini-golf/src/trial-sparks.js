GAME.flags.builtinBumps = false;                                     // the module's own bump puffs off
const fx = GameDNA_HitSparks.create({ view: GAME.fieldRect(), seed: 1, params: { hitstop: 0, shake: 0 },
  getObstacles: () => GAME.unitRects(), uiRects: () => GAME.uiRects() });
GAME.addons.push({ name: 'hit-sparks',
  onHit(ev) { fx.hit(ev.x, ev.y, { dir: ev.nx >= 0 ? 1 : -1, crit: ev.power > 0.8, target: ev.target }); },
  update(game, info) { fx.update(info.dt); }, draw(g, layer) { if (layer === 'fx') fx.draw(g, 0, 0); }, onHoleStart() { fx.clear(); } });
