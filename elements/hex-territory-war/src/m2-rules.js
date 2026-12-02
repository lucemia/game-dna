
  /* =====================================================================================================
     Factions and rules. Invented names; muted colours chosen to read apart on the terrain and to suggest no real party or
     country. A faction entry: {id, name, color, crest ('sun' | 'wave' | 'leaf' | 'star' | 'tower' | 'moon' | custom draw)}. */
  var FACTIONS = [
    { id: 'amber', name: 'Amber Court', color: '#d6a23c', crest: 'sun' },
    { id: 'tide', name: 'Tidewardens', color: '#3d9e98', crest: 'wave' },
    { id: 'plum', name: 'Plum Concord', color: '#9a6cc0', crest: 'star' },
    { id: 'rose', name: 'Rosehold', color: '#c8607a', crest: 'leaf' },
    { id: 'moss', name: 'Mossguard', color: '#7f9a46', crest: 'tower' },
    { id: 'slate', name: 'Slate Pact', color: '#6c82b0', crest: 'moon' }
  ];
  var DEFAULTS = {
    factions: 4,         // 3-6 factions in play (the first n of the list)
    player: 0,           // index of the player's faction (it moves first every turn)
    edge: 1.2,           // defender weight in every battle round, times the region's terrain defense
    reinfMin: 3,         // reinforcements per turn: max(reinfMin, ceil(regions held / reinfDiv))
    reinfDiv: 3,
    aiAttacks: 4,        // attacks per computer turn (best odds first)
    autoAttacks: 6,      // attacks when the computer plays the player's turn (autoplay)
    turns: 30,           // turn limit: then factions rank by regions held
    startTroops: 3,      // average troops per region at the start
    maxTroops: 99,       // a region holds at most this many
    islands: 0, land: 560, regions: 0,   // map: 0 = by seed
    speed: 1,            // playback speed multiplier (0 = instant)
    follow: 'on',        // camera glides to a computer battle that is off screen
    labels: 'auto'       // region names: 'auto' (by zoom), 'on', 'off'
  };

  /* The rules state. Pure: no drawing, no clock. Every change is also an event in S.out (drained by the instance). */
  function newWar(map, factions, P, seed) {
    var nR = map.regions.length, nF = factions.length;
    var S = { map: map, F: factions, P: P, owner: new Array(nR), troops: new Array(nR), turn: 1, cur: P.player, player: P.player,
      rand: rng((seed >>> 0) * 2654435761 >>> 0 || 7), over: null, out: [], seq: 0, attacksThisTurn: 0, battles: 0, captures: 0 };
    var r = S.rand, adj = map.regions.map(function (g) { return g.adj; });
    // capitals far apart on the region graph, then each faction in turn claims the next free region next to its land
    var hop = function (a) { var d = new Array(nR).fill(1e9), q = [a]; d[a] = 0; for (var k = 0; k < q.length; k++) adj[q[k]].forEach(function (b) { if (d[b] > d[q[k]] + 1) { d[b] = d[q[k]] + 1; q.push(b); } }); return d; };
    var caps = [Math.floor(r() * nR)], hops = [hop(caps[0])];
    while (caps.length < nF) {
      var best = -1, bd = -1;
      for (var i = 0; i < nR; i++) { var md = 1e9; hops.forEach(function (h) { md = Math.min(md, h[i]); }); if (md > bd) { bd = md; best = i; } }
      caps.push(best); hops.push(hop(best));
    }
    for (i = 0; i < nR; i++) S.owner[i] = -1;
    var quota = factions.map(function (f, k) { return Math.floor(nR / nF) + (k < nR % nF ? 1 : 0); }), have = factions.map(function () { return 1; });
    caps.forEach(function (c, f) { S.owner[c] = f; });
    var left = nR - nF, guard = 0;
    while (left > 0 && guard++ < 10000) {
      for (var f = 0; f < nF && left > 0; f++) {
        if (have[f] >= quota[f]) continue;
        var pick = -1, pd = 1e9;
        for (i = 0; i < nR; i++) {
          if (S.owner[i] >= 0) continue;
          var touch = adj[i].some(function (b) { return S.owner[b] === f; }), d = hops[f][i] + (touch ? 0 : 1000);
          if (d < pd) { pd = d; pick = i; }
        }
        if (pick < 0) continue;
        S.owner[pick] = f; have[f]++; left--;
      }
    }
    for (i = 0; i < nR; i++) if (S.owner[i] < 0) S.owner[i] = i % nF;
    // troops: 2 per region, then the rest of each faction's budget one at a time on random regions of its own
    for (i = 0; i < nR; i++) S.troops[i] = 2;
    for (f = 0; f < nF; f++) {
      var mine = []; for (i = 0; i < nR; i++) if (S.owner[i] === f) mine.push(i);
      var extra = Math.max(0, Math.round(mine.length * (P.startTroops - 2)));
      for (var x = 0; x < extra && mine.length; x++) S.troops[mine[Math.floor(r() * mine.length)]]++;
    }
    S.start = { owner: S.owner.slice(), troops: S.troops.slice() };
    return S;
  }
  function emit(S, ev) { ev.seq = ++S.seq; ev.turn = ev.turn == null ? S.turn : ev.turn; S.out.push(ev); return ev; }
  function regionsOf(S, f) { var a = []; for (var i = 0; i < S.owner.length; i++) if (S.owner[i] === f) a.push(i); return a; }
  function adjacent(S, a, b) { return S.map.regions[a] && S.map.regions[a].adj.indexOf(b) >= 0; }
  function edgeOf(S, to) { return S.P.edge * num(S.map.regions[to].defense, 1); }
  function enemyAdj(S, i) { var f = S.owner[i]; return S.map.regions[i].adj.filter(function (b) { return S.owner[b] !== f; }); }
  function reinforceCount(S, f) { var n = regionsOf(S, f).length; return n ? Math.max(S.P.reinfMin, Math.ceil(n / S.P.reinfDiv)) : 0; }
  function reinforce(S, f) {
    var mine = regionsOf(S, f); if (!mine.length) return 0;
    var n = reinforceCount(S, f), front = mine.filter(function (i) { return enemyAdj(S, i).length; }), tgt = (front.length ? front : mine).slice();
    tgt.sort(function (a, b) { return S.troops[a] - S.troops[b] || a - b; });
    var add = {}, given = 0;
    for (var x = 0, tries = 0; x < n && tries < n * tgt.length + 1; tries++) {
      var i = tgt[tries % tgt.length]; if (S.troops[i] >= S.P.maxTroops) continue;
      S.troops[i]++; add[i] = (add[i] || 0) + 1; x++; given++;
    }
    var adds = Object.keys(add).map(Number).sort(function (a, b) { return a - b; }).map(function (i) { return { region: i, n: add[i], troops: S.troops[i] }; });
    emit(S, { kind: 'reinforce', faction: f, total: given, rule: n, adds: adds });
    return given;
  }
  function canAttack(S, f, from, to) {
    var R = S.map.regions;
    if (S.over || from == null || to == null || !R[from] || !R[to]) return 'no region';
    if (S.owner[from] !== f) return 'not yours';
    if (S.owner[to] === f) return 'own region';
    if (S.troops[from] < 2) return 'needs 2 troops';
    if (!adjacent(S, from, to)) return 'not adjacent';
    return null;
  }
  function battle(S, from, to) {
    var f = S.owner[from], why = canAttack(S, f, from, to);
    if (why) return null;
    var def = S.owner[to], a = S.troops[from] - 1, d = S.troops[to], a0 = a, d0 = d, edge = edgeOf(S, to), sea = S.map.regions[from].sea.indexOf(to) >= 0;
    var atkEv = emit(S, { kind: 'attack', faction: f, from: from, to: to, atk: f, def: def, a0: a0, d0: d0, edge: edge, sea: sea, terrain: S.map.regions[to].terrain });
    var n = 0;
    while (a > 0 && d > 0) {
      var lost = S.rand() < a / (a + d * edge) ? 'def' : 'atk';
      if (lost === 'def') d--; else a--;
      emit(S, { kind: 'round', faction: f, from: from, to: to, i: n++, a: a, d: d, lost: lost });
    }
    atkEv.rounds = n;
    var won = d === 0 && a > 0;
    S.troops[from] = 1;
    if (won) { S.owner[to] = f; S.troops[to] = Math.min(S.P.maxTroops, a); emit(S, { kind: 'capture', faction: f, from: from, to: to, prev: def, troops: S.troops[to], left: 1, rounds: n }); S.captures++; }
    else { S.troops[to] = d; emit(S, { kind: 'hold', faction: def, attacker: f, from: from, to: to, troops: d, left: 1, rounds: n }); }
    S.battles++; S.attacksThisTurn++;
    if (won && !regionsOf(S, def).length) emit(S, { kind: 'eliminated', faction: def, by: f });
    checkOver(S);
    return { won: won, a: a, d: d, rounds: n };
  }
  function bestAttack(S, f) {
    var best = null;
    for (var i = 0; i < S.owner.length; i++) {
      if (S.owner[i] !== f || S.troops[i] < 2) continue;
      var t = enemyAdj(S, i);
      for (var k = 0; k < t.length; k++) {
        var u = t[k], m = S.troops[i] - 1 - S.troops[u] * edgeOf(S, u);
        if (m > 0 && (!best || m > best.margin + 1e-9)) best = { from: i, to: u, margin: m };
      }
    }
    return best;
  }
  function ranking(S) {
    return S.F.map(function (fd, f) { var mine = regionsOf(S, f), tr = 0; mine.forEach(function (i) { tr += S.troops[i]; }); return { faction: f, id: fd.id, regions: mine.length, troops: tr }; })
      .sort(function (a, b) { return b.regions - a.regions || b.troops - a.troops || a.faction - b.faction; });
  }
  function checkOver(S) {
    if (S.over) return S.over;
    var mine = regionsOf(S, S.player).length, nR = S.owner.length, rank = null;
    var lead = -1; for (var f = 0; f < S.F.length; f++) if (regionsOf(S, f).length === nR) lead = f;
    if (!mine && !S.spectate) S.over = { result: 'lose', reason: 'eliminated' };   // under autoplay the war goes on without the player
    else if (mine === nR) S.over = { result: 'win', reason: 'conquest' };
    else if (lead >= 0) S.over = { result: 'lose', reason: 'conquered', winner: lead };
    else if (S.turn > S.P.turns) { rank = ranking(S); var pos = 0; rank.forEach(function (x, k) { if (x.faction === S.player) pos = k + 1; }); S.over = { result: pos === 1 ? 'win' : 'lose', reason: 'turns', place: pos }; }
    if (S.over) { S.over.ranking = rank || ranking(S); S.over.turn = Math.min(S.turn, S.P.turns); emit(S, { kind: 'end', faction: S.player, result: S.over.result, reason: S.over.reason, winner: S.over.winner == null ? (S.over.ranking || [])[0] && S.over.ranking[0].faction : S.over.winner, place: S.over.place || (S.over.result === 'win' ? 1 : 0), ranking: S.over.ranking }); }
    return S.over;
  }
  function beginTurn(S, f) {
    S.cur = f; S.attacksThisTurn = 0;
    emit(S, { kind: 'turnStart', faction: f, mine: f === S.player });
    reinforce(S, f);
  }
  function endTurn(S) {
    if (S.over) return;
    emit(S, { kind: 'turnEnd', faction: S.cur, attacks: S.attacksThisTurn });
    var nF = S.F.length, f = S.cur;
    for (var k = 1; k <= nF; k++) {
      var nf = (f + k) % nF;
      if (nf === S.player) { S.turn++; if (checkOver(S)) return; }
      if (regionsOf(S, nf).length) { beginTurn(S, nf); return; }
    }
  }
  // the computer plays faction f's turn: up to `cap` attacks, best odds first, then ends the turn
  function aiTurn(S, cap) {
    for (var n = 0; n < cap && !S.over; n++) { var b = bestAttack(S, S.cur); if (!b) break; battle(S, b.from, b.to); }
    endTurn(S);
  }
