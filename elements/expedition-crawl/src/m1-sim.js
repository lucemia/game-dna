
  /* ======================= 1. Helpers ======================= */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(v, d) { return v == null || v === '' || isNaN(+v) ? d : +v; }
  function copy(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function mulberry(seed) { var s = (seed >>> 0) || 1; var f = function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.state = function () { return s; }; return f; }
  function hashStr(str) { var h = 2166136261; str = String(str); for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function pickW(list, r) { var tot = 0, i; for (i = 0; i < list.length; i++) tot += list[i].w || 0; var x = r * tot; for (i = 0; i < list.length; i++) { x -= list[i].w || 0; if (x < 0) return list[i]; } return list[list.length - 1]; }
  function rint(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }

  /* Merge user content over the built-in tables (whole entries replace; null removes). */
  function mergeContent(c) {
    c = c || {};
    function m(base, add) { var o = {}, k; for (k in base) o[k] = base[k]; if (add) for (k in add) { if (add[k] === null) delete o[k]; else o[k] = add[k]; } return o; }
    var packs = m(PACKS, c.packs), ev = m(EVENTS, c.events);
    return { skills: m(SKILLS, c.skills), classes: m(CLASSES, c.classes), enemies: m(ENEMIES, c.enemies), packs: packs, curios: m(CURIOS, c.curios), traps: m(TRAPS, c.traps),
      events: ev, dungeon: m(DUNGEON, c.dungeon), shop: c.shop ? m(SHOP, c.shop) : SHOP, party: c.party || PARTY };
  }

  /* ======================= 2. Ranks: the A-24 rank-positions module =======================
   * Every rank question goes through GameDNA_RankPositions (required, loaded before this module). The battle keeps one A-24
   * instance per fight; units are registered with their skills' "use from" and "hits" ranks; A-24 answers usable / targets and
   * performs moves, push / pull, swaps and the close-up or corpse on a fall. See RK_* below. */
  var RK = null;   // set by bindRanks()

  /* ======================= 3. The dungeon (seeded) ======================= */
  function buildDungeon(C, rng) {
    var D = C.dungeon, cols = D.cols, rows = D.rows, mid = Math.floor(rows / 2), rooms = [], edges = [], byCR = {}, c, r, i;
    function add(c, r) { var o = { id: 'r' + rooms.length, c: c, r: r, ev: null, visited: false, scouted: false, done: false }; rooms.push(o); byCR[c + ',' + r] = o; return o; }
    add(0, mid);
    for (c = 1; c < cols - 1; c++) { var rs = []; for (r = 0; r < rows; r++) rs.push(r); var keep = rows === 1 ? 1 : 2 + (rng() < 0.4 ? 1 : 0); keep = Math.min(keep, rows);
      while (rs.length > keep) rs.splice(Math.floor(rng() * rs.length), 1); rs.forEach(function (rr) { add(c, rr); }); }
    add(cols - 1, mid);
    function colRooms(cc) { return rooms.filter(function (o) { return o.c === cc; }); }
    function link(a, b) { for (var k = 0; k < edges.length; k++) if ((edges[k].a === a.id && edges[k].b === b.id) || (edges[k].a === b.id && edges[k].b === a.id)) return; var n = rint(rng, D.segMin, D.segMax), segs = [];
      for (var s = 0; s < n; s++) segs.push({ ev: null, done: false, seen: false }); edges.push({ id: 'e' + edges.length, a: a.id, b: b.id, segs: segs, walked: false }); }
    for (c = 0; c < cols - 1; c++) {
      var A = colRooms(c), B = colRooms(c + 1);
      A.forEach(function (a) { var best = B.slice().sort(function (x, y) { return Math.abs(x.r - a.r) - Math.abs(y.r - a.r) || x.r - y.r; }); link(a, best[0]); if (best[1] && Math.abs(best[1].r - a.r) <= 1 && rng() < D.extraLinks) link(a, best[1]); });
      B.forEach(function (b) { var has = edges.some(function (e) { return e.b === b.id && A.some(function (a) { return a.id === e.a; }); }); if (!has) { var near = A.slice().sort(function (x, y) { return Math.abs(x.r - b.r) - Math.abs(y.r - b.r); })[0]; link(near, b); } });
    }
    var first = rooms[0], boss = rooms[rooms.length - 1], names = (D.rooms || []).slice();
    for (i = names.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), tn = names[i]; names[i] = names[j]; names[j] = tn; }
    rooms.forEach(function (o, n) { o.name = o === first ? D.start || 'Entrance' : o === boss ? D.boss || 'Lair' : names[(n - 1) % Math.max(1, names.length)] || 'Hall'; });
    rooms.forEach(function (o) {
      if (o === first) o.ev = { kind: 'none' };
      else if (o === boss) o.ev = { kind: 'battle', tier: 'boss' };
      else o.ev = copy(pickW(o.c >= D.tier2From ? C.events.room2 : C.events.room, rng()));
      if (o.ev.kind === 'battle') o.ev.pack = rollPack(C, o.ev.tier, rng);
    });
    edges.forEach(function (e) { var deep = Math.max(roomById(rooms, e.a).c, roomById(rooms, e.b).c) >= D.tier2From;
      e.segs.forEach(function (s) { s.ev = copy(pickW(deep ? C.events.corridor2 : C.events.corridor, rng())); if (s.ev.kind === 'battle') s.ev.pack = rollPack(C, s.ev.tier, rng); }); });
    first.visited = true; first.done = true;
    return { name: D.name, rooms: rooms, edges: edges, start: first.id, boss: boss.id, cols: cols, rows: rows };
  }
  function rollPack(C, tier, rng) { var list = C.packs[tier] || C.packs[1]; return list[Math.floor(rng() * list.length)].slice(); }
  function roomById(rooms, id) { for (var i = 0; i < rooms.length; i++) if (rooms[i].id === id) return rooms[i]; return null; }
  function exitsOf(dg, roomId) { return dg.edges.filter(function (e) { return e.a === roomId || e.b === roomId; }).map(function (e) { return { edge: e.id, to: e.a === roomId ? e.b : e.a }; }); }
  function pathTo(dg, from, to) {   // BFS over rooms: list of room ids from -> to
    var prev = {}, q = [from], seen = {}; seen[from] = 1;
    while (q.length) { var x = q.shift(); if (x === to) break; exitsOf(dg, x).forEach(function (o) { if (!seen[o.to]) { seen[o.to] = 1; prev[o.to] = x; q.push(o.to); } }); }
    if (!seen[to]) return null; var p = [to]; while (p[0] !== from) p.unshift(prev[p[0]]); return p;
  }
