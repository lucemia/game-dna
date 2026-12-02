
  // check(hole, {types, params, maxStrokes, budget}) -> {ok, problems, strokes, plan, sims}: the data is valid AND the
  // shot search holes it within par (the check a level jam or CI runs on every new hole).
  function allTypes(extra) { var T = {}, k; for (k in TYPES) T[k] = TYPES[k]; for (k in (extra || {})) if (extra[k]) T[k] = extra[k]; return T; }
  function params(o) { var P = {}, k; for (k in DEFAULTS) P[k] = DEFAULTS[k]; for (k in (o || {})) if (k in DEFAULTS) P[k] = num(o[k], DEFAULTS[k]); return P; }
  function check(hole, o) {
    o = o || {}; var T = allTypes(o.types), problems = validate(hole, T);
    if (problems.length) return { ok: false, problems: problems, strokes: null, plan: null, sims: 0 };
    var H = compile(hole, T, params(o.params)), r = solve(H, { maxStrokes: o.maxStrokes || hole.par, budget: o.budget });
    if (!r.ok) problems.push(r.plan ? 'holed in ' + r.strokes + ', over par ' + hole.par : 'not holed within par ' + hole.par + ' (closest ' + Math.round(r.best) + ' units, ' + r.sims + ' shots tried)');
    return { ok: r.ok, problems: problems, strokes: r.strokes, plan: r.plan, sims: r.sims, trace: r.trace };
  }
  root.GameDNA_MiniGolf = {
    version: VERSION, create: create, COURSE: COURSE, TYPES: TYPES, DEFAULTS: DEFAULTS,
    BALL_R: BALL_R, CUP_R: CUP_R, WALL_T: WALL_T, STEP: STEP, WATER_DELAY: WATER_DELAY,
    validate: function (hole, types) { return validate(hole, allTypes(types)); },
    compile: function (hole, types, p) { return compile(hole, allTypes(types), params(p)); },
    simulate: simulate, stepFrame: stepFrame, newBall: newBall, replay: replay,
    solve: function (hole, o) { o = o || {}; var H = hole && hole.segs ? hole : compile(hole, allTypes(o.types), params(o.params)); return solve(H, o); },
    check: check,
    text: function (g, s, x, y, o) { return text(g, s, x, y, o); },
    drawBall: function (g, x, y, k) { drawBall(g, x, y, k); },
    drawFlag: function (g, x, y, s, t) { drawFlag(g, x, y, s, t || 0, 0); },
    scoreWord: function (strokes, par) { return scoreWord(strokes - par, par, strokes); },
    _truncated: function () { return { n: TRUNC.n, list: TRUNC.list.slice() }; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
