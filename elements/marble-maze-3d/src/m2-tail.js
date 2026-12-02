
  // ------------------------------------------------------------------ public surface
  var API = {
    VERSION: VERSION, DT: DT, LEVELS: /*@@LEVELS_JSON@@*/[], DEFAULTS: DEFAULTS, PALETTES: null, MARBLES: null, CHARS: CH,
    create: function (o) { return create(o); },
    compile: compile, check: checkLevel, simulate: simulate, plan: function (def) { var L = compile(def); return planRoute(L, L.start || [0, 0], L.gems.map(function (g, i) { return i; })); },
    sim: function (def, params) { var S = makeSim(def, params); return { S: S, step: function (stick) { stepSim(S, stick, DT); return S; }, bot: makeBot(S), auto: function () { return botInput(S, this.bot); } }; },
    moverAt: moverAt, fmtTime: function (ms) { if (ms == null || !isFinite(ms)) return '--:--.--'; var cs = Math.round(Math.max(0, ms) / 10), m = Math.floor(cs / 6000), r = cs % 6000, s = Math.floor(r / 100), c = r % 100; return m + ':' + (s < 10 ? '0' : '') + s + '.' + (c < 10 ? '0' : '') + c; }
  };
  try { API.PALETTES = PALETTES; API.MARBLES = MARBLES; } catch (e) { }
  root.GameDNA_MarbleMaze3D = API;
})(typeof window !== 'undefined' ? window : globalThis);
