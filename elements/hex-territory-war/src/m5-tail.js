
  /* ---------- the global ---------- */
  var API = {
    version: VERSION, create: create, generate: function (o, terrains) { var t = {}, k; for (k in TERRAINS) t[k] = TERRAINS[k]; for (k in (terrains || {})) t[k] = terrains[k]; return generate(o, t); },
    TERRAINS: TERRAINS, FACTIONS: FACTIONS, DEFAULTS: DEFAULTS,
    crest: function (g, fd, x, y, r) { crest(g, fd, x, y, r); }, text: text, textBox: textBox,
    _truncated: function () { return { n: TRUNC.n, list: TRUNC.list.slice() }; },
    // the pure rules for checks (node): no drawing, no clock
    _rules: { newWar: newWar, beginTurn: beginTurn, endTurn: endTurn, aiTurn: aiTurn, battle: battle, canAttack: canAttack, reinforce: reinforce, reinforceCount: reinforceCount, bestAttack: bestAttack, checkOver: checkOver, ranking: ranking, makeGrid: makeGrid, regionsOf: regionsOf }
  };
  root.GameDNA_HexTerritoryWar = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this);
