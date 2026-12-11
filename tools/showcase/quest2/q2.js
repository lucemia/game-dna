/* quest2 page script: scroll position -> which text layer is up, the ruler, the seen count, search, list view.
 * The stage itself (stage.js and the element modules) is loaded only on the live page, after the page has loaded.
 * ASCII only. */
(function () {
  'use strict';
  var D = document, H = D.documentElement, $ = function (s, r) { return (r || D).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };
  var DATA = JSON.parse($('#q2-data').textContent), LIVE = H.classList.contains('q2-live');
  var TR = DATA.track, END = TR.end, RANGE = TR.range, GO = TR.go;   // scroll track in screen heights (quest2-sample.mjs TRACK)
  var secs = {}, stage = null, vh = window.innerHeight;
  $$('.q2-sec').forEach(function (s) { secs[s.getAttribute('data-sec')] = s; });

  // ---------- seen ----------
  var seen = {};
  try { (JSON.parse(localStorage.getItem('gamedna.quest2') || '{}').seen || []).forEach(function (id) { seen[id] = 1; }); } catch (e) {}
  function fmt(s, v) { return Object.keys(v).reduce(function (o, k) { return o.split('{' + k + '}').join(v[k]); }, s); }
  function seenSync() {
    var n = Object.keys(seen).length; $$('[data-seen]').forEach(function (el) { el.textContent = fmt(DATA.str.seen, { n: n, total: DATA.total }); });
    $$('.q2-thumbs a').forEach(function (a) { a.classList.toggle('is-seen', !!seen[a.getAttribute('data-id')]); });
  }
  function markSeen(id) { if (!id || seen[id]) return; seen[id] = 1; try { localStorage.setItem('gamedna.quest2', JSON.stringify({ seen: Object.keys(seen) })); } catch (e) {} seenSync(); }
  $$('.q2-thumbs a').forEach(function (a) {
    var th = $('.q2-th', a), n = +th.getAttribute('data-n'), tm = 0, look = 0, f = 0;
    th.style.setProperty('--n', n);
    function play() {
      if (tm) return; th.style.setProperty('--strip', 'url("' + new URL(th.getAttribute('data-strip'), location.href).href + '")'); th.classList.add('is-play');
      tm = setInterval(function () { f = (f + 1) % n; th.style.setProperty('--f', f); }, 110);
      look = setTimeout(function () { markSeen(a.getAttribute('data-id')); }, 900);
    }
    function stop() { clearInterval(tm); clearTimeout(look); tm = 0; th.classList.remove('is-play'); }
    a.addEventListener('pointerenter', play); a.addEventListener('pointerleave', stop); a.addEventListener('focus', play); a.addEventListener('blur', stop);
    a.addEventListener('click', function () { markSeen(a.getAttribute('data-id')); });
  });
  seenSync();

  // ---------- view toggle ----------
  var vb = $('[data-view]');
  if (vb) {
    var isList = H.getAttribute('data-q2-view') === 'list'; vb.textContent = isList ? DATA.str.stage : DATA.str.list;
    vb.addEventListener('click', function () { try { localStorage.setItem('gamedna.quest2.view', isList ? 'stage' : 'list'); } catch (e) {} location.reload(); });
  }

  // ---------- search ----------
  var sb = $('.q2-search'), si = $('input', sb), sl = $('ul', sb), sel = 0, hits = [];
  function sOpen() { sb.hidden = false; si.value = ''; sRender(); si.focus(); }
  function sClose() { sb.hidden = true; }
  function sRender() {
    var q = si.value.trim().toLowerCase(); sl.textContent = ''; sel = 0;
    // rank: a word of the name starts with the query, then the family name matches, then anything else
    function rank(e) { var n = e[1].toLowerCase(), f = DATA.fams[e[3]][1].toLowerCase(); if (!q) return 0; if ((' ' + n).indexOf(' ' + q) >= 0) return 0; if ((' ' + f).indexOf(' ' + q) >= 0) return 1; return (n + ' ' + e[2] + ' ' + e[0]).toLowerCase().indexOf(q) >= 0 ? 2 : -1; }
    hits = DATA.els.map(function (e, i) { return [rank(e), i, e]; }).filter(function (t) { return t[0] >= 0; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).slice(0, 30).map(function (t) { return t[2]; });
    if (!hits.length) { var li0 = D.createElement('li'); li0.textContent = DATA.str.sNone; sl.appendChild(li0); return; }
    hits.forEach(function (e, i) {
      var li = D.createElement('li'), b = D.createElement('b'), s = D.createElement('span'); li.setAttribute('role', 'option'); li.setAttribute('aria-selected', i === 0);
      b.textContent = e[1]; s.textContent = DATA.fams[e[3]][0] + ' ' + DATA.fams[e[3]][1]; if (DATA.here.indexOf(e[3]) >= 0) s.className = 'is-here';
      li.appendChild(b); li.appendChild(s); li.addEventListener('click', function () { sGo(e); }); sl.appendChild(li);
    });
  }
  function sMove(d) { if (!hits.length) return; sel = (sel + d + hits.length) % hits.length; $$('li', sl).forEach(function (li, i) { li.setAttribute('aria-selected', i === sel); if (i === sel) li.scrollIntoView({ block: 'nearest' }); }); }
  function sGo(e) { markSeen(e[0]); location.href = DATA.page + e[0] + '/'; }
  $$('[data-search]').forEach(function (b) { b.addEventListener('click', sOpen); });
  si.addEventListener('input', sRender);
  sb.addEventListener('click', function (ev) { if (ev.target === sb) sClose(); });
  D.addEventListener('keydown', function (ev) {
    if (!sb.hidden) {
      if (ev.key === 'Escape') { sClose(); ev.preventDefault(); } else if (ev.key === 'ArrowDown') { sMove(1); ev.preventDefault(); } else if (ev.key === 'ArrowUp') { sMove(-1); ev.preventDefault(); }
      else if (ev.key === 'Enter' && hits[sel]) { sGo(hits[sel]); ev.preventDefault(); }
      return;
    }
    if (ev.key === '/' && !/^(INPUT|TEXTAREA)$/.test((ev.target || {}).tagName || '')) { sOpen(); ev.preventDefault(); }
  });

  window.__q2 = { live: LIVE, track: DATA.track, stops: DATA.stops, state: function () { return { live: LIVE, p: LIVE ? progress() : null, on: Object.keys(secs).filter(function (k) { return secs[k].classList.contains('is-on'); }), seen: Object.keys(seen).length, stage: stage && stage.stats ? stage.stats() : null, error: stage && stage.error || null }; } };
  if (!LIVE) return;

  // ---------- live: scroll drives everything ----------
  var main = $('.q2-main'), stEl = $('#q2-stage'), mark = $('.q2-mark'), ol = $('.q2-ruler ol'), override = null;
  function progress() { if (override != null) return override; return Math.max(0, Math.min(END, window.scrollY / vh)); }
  function layout() { vh = window.innerHeight; main.style.height = Math.round((END + 1) * vh) + 'px'; if (stage && stage.resize) stage.resize(); columns(); sync(); }
  // the text column of a stop ends where its landmark begins (the stage frames the landmark to the right of colNeed())
  var GAP = 28, COLMIN = 400;
  function pad() { return Math.max(20, Math.min(72, window.innerWidth * 0.05)); }
  function colNeed() { return pad() + COLMIN + GAP; }
  function columns() {
    DATA.stops.forEach(function (f, k) {
      var sec = secs['stop' + k]; if (!sec) return;
      if (stage && stage.ready && window.innerWidth >= 900) sec.style.setProperty('--colw', Math.round(Math.max(COLMIN, Math.min(640, stage.colRight(k) - pad() - GAP))) + 'px'); else sec.style.removeProperty('--colw');
      paginate(sec);
    });
  }
  // a stop with more elements than three rows hold: pages of three rows, turned with the arrows under the grid
  function paginate(sec) {
    var ul = $('.q2-thumbs', sec), pg = $('.q2-pager', sec), lis = $$('li', ul), wide = window.innerWidth >= 900;
    lis.forEach(function (li) { li.hidden = false; }); pg.hidden = true; sec.classList.remove('q2-tight'); ul.style.minHeight = ''; if (lis.length <= 6) sec.classList.add('q2-few');
    if (!wide || !LIVE || !lis.length) return;
    // rows that fit between the top of the grid and the ruler. Everything fits: done. Else drop the description lines
    // (q2-tight); only if it still does not fit, turn pages.
    var cols, gap, rows;
    function grid() { cols = getComputedStyle(ul).gridTemplateColumns.split(' ').length; gap = parseFloat(getComputedStyle(ul).rowGap) || 14; rows = Math.ceil(lis.length / cols); }
    grid();
    var below = 0, avail = $('.q2-ruler').getBoundingClientRect().top - 44 - (sec.offsetTop + ul.offsetTop) - below, rowH;
    function tall() { rowH = Math.max.apply(null, lis.slice(0, cols).map(function (li) { return li.offsetHeight; })); return rows * rowH + (rows - 1) * gap; }
    if (tall() <= avail) return;
    if (sec.classList.contains('q2-few')) { sec.classList.remove('q2-few'); grid(); if (tall() <= avail) return; }   // two big columns do not fit: three smaller ones
    sec.classList.add('q2-tight'); if (tall() <= avail) return;
    var fit = Math.max(1, Math.floor((avail - 42 + gap) / (rowH + gap))), pages = Math.ceil(lis.length / (cols * fit)), per = Math.min(cols * fit, Math.ceil(lis.length / pages));
    var cur = Math.max(0, Math.min(pages - 1, +sec.getAttribute('data-pg') || 0)); sec.setAttribute('data-pg', cur);
    ul.style.minHeight = ''; var full = fit * rowH + (fit - 1) * gap;
    lis.forEach(function (li, i) { li.hidden = Math.floor(i / per) !== cur; });
    ul.style.minHeight = Math.round(full) + 'px';
    pg.hidden = false; $('span', pg).textContent = fmt(DATA.str.pager, { a: cur + 1, b: pages });
    $$('button', pg).forEach(function (b) { var d = +b.getAttribute('data-page'); b.disabled = cur + d < 0 || cur + d >= pages; });
  }
  $$('.q2-pager button').forEach(function (b) { b.addEventListener('click', function () { var sec = b.closest('.q2-sec'); sec.setAttribute('data-pg', (+sec.getAttribute('data-pg') || 0) + (+b.getAttribute('data-page'))); paginate(sec); }); });
  function ss(a, b, v) { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); }
  function sync() {
    var p = progress(), k, text = false;
    for (k in secs) { var on = p >= RANGE[k][0] && p < RANGE[k][1]; secs[k].classList.toggle('is-on', on); if (on && k.indexOf('next') < 0) text = true; }
    H.style.setProperty('--shade', text ? '1' : '0');
    for (k in secs) if (secs[k].classList.contains('is-on') && k.indexOf('next') < 0 && window.innerWidth >= 900) {
      var st = k.indexOf('stop') === 0, cx = st && stage && stage.ready ? stage.colRight(+k.slice(4)) - 10 : secs[k].getBoundingClientRect().right + 60;
      H.style.setProperty('--colx', Math.round(cx) + 'px'); H.style.setProperty('--sa', k === 'hero' ? '.46' : st ? String(stage && stage.ready ? stage.shade(+k.slice(4)) : 0.74) : '.5');
    }
    // ruler: the mark slides from the previous tick to this station's tick, then on to the next one
    var I = DATA.at.idx, P = [Math.max(0, I[0] - 1)].concat(I, [Math.max(I[I.length - 1], DATA.at.count - 1)]), at = P[0], w = ol.getBoundingClientRect().width;
    TR.walks.forEach(function (wk, i) { at += ss(wk[0], wk[1], p) * (P[i + 1] - P[i]); });
    var here = p < TR.walks[0][1] - 0.2 ? -1 : Math.round(at); $$('li', ol).forEach(function (li, i) { li.classList.toggle('is-at', i === here); });
    mark.style.setProperty('--x', (at / (DATA.at.count - 1) * w).toFixed(1) + 'px');
  }
  var ticking = false;
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; sync(); }); } }, { passive: true });
  window.addEventListener('resize', layout);
  function go(name) { window.scrollTo({ top: Math.round(GO[name] * vh), behavior: 'smooth' }); }
  $$('[data-go]').forEach(function (a) { a.addEventListener('click', function (ev) { ev.preventDefault(); go(a.getAttribute('data-go')); history.replaceState(null, '', a.getAttribute('href')); }); });
  $('.q2-skip').addEventListener('click', function () { var f = $('.q2-thumbs a'); if (f) setTimeout(function () { f.focus({ preventScroll: true }); }, 700); });
  // keyboard focus lands in a layer that is not up: walk there
  D.addEventListener('focusin', function (ev) { var s = ev.target.closest && ev.target.closest('.q2-sec'); if (s && !s.classList.contains('is-on')) { var k = s.getAttribute('data-sec'); if (GO[k] != null) window.scrollTo(0, Math.round(GO[k] * vh)); } });
  layout();
  DATA.stops.forEach(function (f, k) { if (location.hash === '#stop-' + f) window.scrollTo(0, Math.round(GO['stop' + k] * vh)); });
  if (location.hash === '#ahead') window.scrollTo(0, Math.round(GO.end * vh));
  window.__q2.go = function (p) { window.scrollTo(0, Math.round(p * vh)); sync(); };
  window.__q2.hold = function (p) { override = p; sync(); };

  // ---------- the stage: after load, when the browser is idle ----------
  function noteTick() {
    if (stage && stage.ready) $$('.q2-sec.is-on .q2-note').forEach(function (note) {
      var q = stage.point(note.getAttribute('data-point')), st = stage.stats();
      if (q) { note.style.setProperty('--nx', Math.round(q.x) + 'px'); note.style.setProperty('--ny', Math.round(q.y + stEl.getBoundingClientRect().height - st.vh * st.k) + 'px'); note.classList.add('is-set'); } else note.classList.remove('is-set');
    });
    requestAnimationFrame(noteTick);
  }
  function boot() {
    var s = D.createElement('script'); s.src = DATA.stage;
    s.onload = function () {
      stage = window.Q2Stage.start({ canvas: $('#q2-canvas'), art: DATA.art, meta: DATA.meta, mods: DATA.mods, track: TR, progress: progress, road: DATA.road, col: colNeed, manual: /[?&]manual=1/.test(location.search),
        onReady: function () { stEl.classList.add('is-live'); H.classList.add('q2-stage-on'); columns(); requestAnimationFrame(noteTick); } });
      window.__q2.stageApi = stage;
    };
    D.head.appendChild(s);
  }
  D.addEventListener('visibilitychange', function () { if (!stage || !stage.ready) return; if (D.hidden) stage.pause(); else stage.resume(); });
  function later() { if (window.requestIdleCallback) requestIdleCallback(boot, { timeout: 1200 }); else setTimeout(boot, 200); }
  if (D.readyState === 'complete') later(); else window.addEventListener('load', later);
})();
