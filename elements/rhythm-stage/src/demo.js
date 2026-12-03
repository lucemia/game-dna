/* The F-06 demo panel: parameter controls (applied by reloading with query parameters, so every setting is a
   reproducible URL) and a live event log fed from the starter's event site. */
(function () {
  var qs = new URLSearchParams(location.search), D = { automode: 'perfect', section: '', perfect: 45, good: 100, lead: 1, superb: 0.85 };
  Object.keys(D).forEach(function (k) {
    var el = document.getElementById(k), v = qs.has(k) ? qs.get(k) : (k === 'automode' && qs.get('auto') === '0' ? 'off' : D[k]);
    el.value = v; var out = document.getElementById('v-' + k);
    var show = function () { out.textContent = k === 'superb' ? Math.round(el.value * 100) + '%' : el.tagName === 'SELECT' ? el.options[el.selectedIndex].text.split(' (')[0] : el.value; };
    show(); el.addEventListener('input', show);
  });
  document.getElementById('restart').addEventListener('click', function () {
    var q = new URLSearchParams();
    Object.keys(D).forEach(function (k) { var v = document.getElementById(k).value; if (String(v) !== String(D[k])) q.set(k, v); });
    if (q.get('automode') === 'off') { q.delete('automode'); q.set('auto', '0'); }
    location.search = q.toString();
  });
  if (qs.get('auto') !== '0') { GAME.autoplay.on = true; GAME.autoplay.mode = qs.get('automode') || 'perfect'; }
  var lines = [], logEl = document.getElementById('log'), dirty = false;
  GAME.addons.push({
    name: 'demo-log',
    onEvent: function (ev) {
      var st = GAME.stage, b = st ? Math.round(st.beatOf(ev.t) * 100) / 100 : 0, bar = Math.floor(b / 4 + 1e-6), at = 'bar ' + bar + ' beat ' + (b - bar * 4 + 1).toFixed(2);
      if (ev.kind === 'call') lines.push(at + '  CALL     ' + ev.cue + (ev.action === 'release' ? ' (release)' : ''));
      else if (ev.kind === 'rate') lines.push(at + '  ' + (ev.rating.toUpperCase() + '         ').slice(0, 9) + ev.cue + (ev.action === 'release' ? ' (release)' : '') + (ev.delta == null ? '  (no press)' : '  ' + (ev.delta > 0 ? '+' : '') + ev.delta + ' ms'));
      else if (ev.kind === 'stray') lines.push(at + '  STRAY    press with no note in reach');
      else if (ev.kind === 'section') lines.push('--- part ' + (ev.index + 1) + ': ' + ev.name + ' ---');
      else if (ev.kind === 'end') lines.push('=== ' + ev.name + '  score ' + Math.round(ev.score * 100) + '%  weakest: ' + ev.worst + ' ===');
      else return;
      if (lines.length > 7) lines.shift(); dirty = true;
    },
    update: function () { if (dirty && GAME.clock.frame % 6 === 0) { logEl.textContent = lines.join('\n'); dirty = false; } }
  });
})();
