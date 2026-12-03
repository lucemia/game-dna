
    /* ---------- text and windows (gothic skin when loaded, own drawing otherwise) ---------- */
    function T(ctx, str, x, y, size, o) {   // engraved capitals (skin 'ui' font)
      o = o || {}; var sk = getSkin();
      if (sk && sk.text) return sk.text(ctx, str, x, y, { font: o.font || 'ui', scale: size / 7.5, color: o.color || 'text.main', color2: o.color2, align: o.align, alpha: o.alpha });
      ctx.save(); ctx.font = '700 ' + size + 'px ' + SERIF; ctx.textBaseline = 'top'; ctx.textAlign = o.align || 'left'; ctx.fillStyle = o.color && o.color[0] === '#' ? o.color : '#e6dcc4'; ctx.fillText(String(str).toUpperCase(), x, y); var w = ctx.measureText(String(str).toUpperCase()).width; ctx.restore(); return w;
    }
    function B(ctx, str, x, y, size, col, align, weight) {   // body text (mixed case serif)
      ctx.save(); ctx.font = (weight || 400) + ' ' + size + 'px ' + SERIF; ctx.textBaseline = 'top'; ctx.textAlign = align || 'left';
      ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillText(str, x, y + Math.max(1, size * 0.08)); ctx.fillStyle = col || '#e6dcc4'; ctx.fillText(str, x, y); var w = ctx.measureText(str).width; ctx.restore(); return w;
    }
    function wrap(ctx, str, size, weight, maxW) { var words = str.split(' '), out = [], cur = ''; words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (cur && bw(ctx, t, size, weight) > maxW) { out.push(cur); cur = w; } else cur = t; }); if (cur) out.push(cur); return out; }
    function bw(ctx, str, size, weight) { ctx.save(); ctx.font = (weight || 400) + ' ' + size + 'px ' + SERIF; var w = ctx.measureText(str).width; ctx.restore(); return w; }
    function win(ctx, r, st, u) {   // a gothic window; the skin draws in its native px, so scale by 2u
      var sk = getSkin(), z = 2 * u;
      if (sk && sk.frame) { ctx.save(); ctx.translate(r.x, r.y); ctx.scale(z, z); sk.frame(ctx, { x: 0, y: 0, w: r.w / z, h: r.h / z }, st || {}); ctx.restore(); return; }
      ctx.save(); ctx.fillStyle = '#1a1214'; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.strokeStyle = (st && st.focus) ? '#f2d78e' : '#6e4c1a'; ctx.lineWidth = 2 * u; ctx.strokeRect(r.x + u, r.y + u, r.w - 2 * u, r.h - 2 * u); ctx.restore();
    }
    function bar(ctx, r, frac, kind) {
      var sk = getSkin();
      if (sk && sk.bar) { sk.bar(ctx, r, frac, kind); return; }
      ctx.fillStyle = '#0a0708'; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.fillStyle = kind === 'enemy' ? '#b02a24' : '#7aa05a'; ctx.fillRect(r.x, r.y, r.w * clamp(frac, 0, 1), r.h);
    }
    function zone(z) { (S.zones = S.zones || []).push(z); }

    /* ---------- bars under the feet: one slot per rank, never wider than the rank spacing ----------
     * barSlot(id) -> {hp: {x, y, w, h}, extra: {x, y, w, h}} in screen px: HP, then a second slot an addon (stress) may fill. */
    function barSlot(id) {
      var a = anchor(id), L = lastL; if (!a || !L) return null;
      var q = squeeze(), w = Math.min(SP * (q ? q.c : 1) * L.s * 0.78, 96 * L.u), h = Math.max(4, 6 * L.u * Math.min(1, L.s * 1.6)), y = a.footY + rankUi() * 8 + 3;
      return { hp: { x: a.x - w / 2, y: y, w: w, h: h }, extra: { x: a.x - w / 2, y: y + h + 3 * L.u, w: w, h: Math.max(3, h * 0.6) } };
    }
    function rankUi() { return lastL ? clamp(lastL.s * 2.2, 1.1, 2.4) : 2; }
    function drawBars(ctx) {
      units().forEach(function (u) {
        if (!u.alive || (u.side === 'b' && u.appear < 0.6)) return;
        if (S.battle && S.battle.F.moving(u.id)) return;   // two units sliding past each other: their bars wait until both stand in their ranks
        var sl = barSlot(u.id); if (!sl) return;
        bar(ctx, sl.hp, u.hp / u.max, u.side === 'b' ? 'enemy' : u.hp / u.max < 0.3 ? 'hpLow' : 'hp');
        uiRects.push({ name: 'bar-' + u.id, x: sl.hp.x - 1, y: sl.hp.y - 1, w: sl.hp.w + 2, h: sl.extra.y + sl.extra.h - sl.hp.y + 2, owner: u.id });
        call('drawBar', ctx, { id: u.id, side: u.side, slot: sl.extra, unit: u }, api);
        if (u.stun || u.guard) {   // status chip above the head (never on the rank numeral or the bars)
          var an = anchor(u.id), uu = lastL.u, txt2 = u.stun ? 'STUNNED' : 'GUARD', fsz = 8.5 * uu, tw2 = bw(ctx, txt2, fsz * 1.15, 700) + 14 * uu, cy2 = an.top - 22 * uu;
          ctx.save(); ctx.fillStyle = 'rgba(12,8,9,0.82)'; ctx.strokeStyle = u.stun ? '#e8c060' : '#a9b8cc'; ctx.lineWidth = 1.2 * uu; ctx.beginPath(); ctx.roundRect(an.x - tw2 / 2, cy2 - 2 * uu, tw2, fsz + 8 * uu, 3 * uu); ctx.fill(); ctx.stroke(); ctx.restore();
          T(ctx, txt2, an.x, cy2 + 1.5 * uu, fsz, { align: 'center', color: u.stun ? '#e8c060' : '#c6d2e2' }); }
      });
    }
    /* ---------- the turn strip: who acts in which order this round ---------- */
    function chip(ctx, u, x, y, r, cur) {
      ctx.save();
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); var g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r); g.addColorStop(0, u.side === 'a' ? '#3c4658' : '#4a0c10'); g.addColorStop(1, '#0c090a'); ctx.fillStyle = g; ctx.fill();
      ctx.clip();
      if (u.side === 'a' && art && art.cutout && art.cutout.drawHead) art.cutout.drawHead(ctx, u.art, x, y + r * 0.25, r * 0.95, { facing: 1 });
      else { var sp = spriteOf(u.art, 'left'); if (sp) { var img = sp.img, ih = img.height || 1, iw = img.width || 1, sc = (r * 3.2) / ih; ctx.save(); ctx.translate(x, y - r * 0.85); if (sp.flip) ctx.scale(-1, 1); ctx.drawImage(img, -iw * sc / 2, 0, iw * sc, ih * sc); ctx.restore(); } }
      ctx.restore();
      ctx.save(); ctx.lineWidth = cur ? 3 : 2; ctx.strokeStyle = cur ? '#f2d78e' : u.side === 'a' ? '#7d8ea8' : '#8e1c1f'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r + 1.5, 0, 7); ctx.stroke(); ctx.restore();
    }
    function drawStrip(ctx, L) {
      var b = S.battle; if (!b || b.phase === 'intro' || b.phase === 'outro') return;
      var ids = (b.cur ? [b.cur] : []).concat(b.order).filter(function (id) { return b.units[id] && b.units[id].alive; });
      if (!ids.length) return;
      var u = L.u, r = Math.max(13, 17 * u * (L.mode === 'tall' ? 0.9 : 1)), gap = r * 2 + 8 * u, n = Math.max(ids.length, b.roundN || 0), w = n * gap + 70 * u, x0 = L.view.x + L.view.w / 2 - w / 2, y0 = L.view.y + 6 * u;
      var rect = { x: x0, y: y0, w: w, h: r * 2 + 12 * u }; win(ctx, rect, { role: 'plate' }, u * 0.8);
      T(ctx, 'R' + b.round, x0 + 12 * u, y0 + rect.h / 2 - 6 * u, 10 * u, { color: 'text.title', color2: 'text.title2' });
      ids.forEach(function (id, i) { chip(ctx, b.units[id], x0 + 56 * u + i * gap + (i ? 6 * u : 0), y0 + rect.h / 2, i === 0 && b.cur ? r * 1.1 : r, i === 0 && !!b.cur); });
      uiRects.push({ name: 'turnStrip', x: rect.x, y: rect.y, w: rect.w, h: rect.h });
    }
    function drawBanner(ctx, L) {
      var bn = S.banner; if (!bn) return;
      var u = L.u, a = Math.min(1, bn.t / 220, (bn.dur - bn.t) / 300); if (a <= 0) return;
      var size = (bn.kind === 'title' ? 20 : 15) * u * (L.mode === 'tall' ? 0.95 : 1), tw = bw(ctx, bn.text, size, 700) + 56 * u, h = size + 20 * u;
      var y = L.view.y + (S.battle && S.battle.phase !== 'intro' ? 60 * u : 14 * u) + (1 - Math.min(1, bn.t / 220)) * -8 * u;
      var x = L.view.x + L.view.w / 2 - tw / 2;
      ctx.save(); ctx.globalAlpha = a;
      win(ctx, { x: x, y: y, w: tw, h: h }, { role: 'banner', alert: bn.kind === 'bad' }, u * 0.8);
      B(ctx, bn.text, x + tw / 2, y + (h - size) / 2 - 1 * u, size, bn.kind === 'bad' ? '#f0b090' : bn.kind === 'good' ? '#f2d78e' : '#e6dcc4', 'center', 700);
      ctx.restore();
      uiRects.push({ name: 'banner', x: x, y: y, w: tw, h: h });
    }
    function drawNotes(ctx, L) {
      var b = S.battle, u = L.u;
      units().forEach(function (t) {
        if (!t.missT || t.missT <= 0) return; var a = anchor(t.id); if (!a) return; var k = 1 - t.missT;
        ctx.save(); ctx.globalAlpha = Math.min(1, t.missT * 3); T(ctx, t.note || 'Miss', a.x, a.top - 26 * u - k * 16 * u, 12 * u, { align: 'center', color: '#d0c8b8' }); ctx.restore();
      });
      if (b && b.note && b.phase === 'post') { var a2 = anchor(b.note.unit); if (a2) T(ctx, b.note.text, a2.x, a2.top - 26 * u, 12 * u, { align: 'center', color: '#e8c060' }); }
      // built-in hit numbers (GAME.flags.builtinNumbers / params.numbers = 'off' turns them off)
      var sk = getSkin();
      pops.forEach(function (p) { var a3 = anchor(p.id); if (!a3) return; var k2 = p.t / p.dur, y = a3.top - 8 * u - Math.sin(Math.min(1, k2 * 2.2) * Math.PI / 2) * 30 * u;
        ctx.save(); ctx.globalAlpha = k2 > 0.75 ? (1 - k2) / 0.25 : 1;
        if (sk && sk.number) { ctx.translate(a3.x + p.dx * u, y); ctx.scale(u * 2.6, u * 2.6); sk.number(ctx, p.text, 0, 0, { kind: p.kind, align: 'center', baseline: 'bottom', age: p.t, life: p.dur }); }
        else B(ctx, p.text, a3.x, y - 20 * u, 20 * u, p.kind === 'heal' ? '#a8d896' : '#f4d27a', 'center', 700);
        ctx.restore(); });
    }
    function drawWorldUI(ctx, L) {
      if (!S) return; L = L || lastL;
      ctx.save(); ctx.beginPath(); ctx.rect(L.view.x, L.view.y, L.view.w, L.view.h); ctx.clip();
      try {
        if (S.battle) S.battle.F.rp.draw(ctx);
        drawBars(ctx); drawNotes(ctx, L); drawStrip(ctx, L); drawBanner(ctx, L);
      } catch (e) { stats.drawErrors++; if (stats.drawErrors < 4 && root.console) console.error('expedition-crawl ui:', e); }
      ctx.restore();
    }

    /* ---------- skill icons, drawn in code (gold line art on an iron medallion) ---------- */
    function icon(ctx, kind, x, y, r, on) {
      ctx.save(); ctx.translate(x, y);
      var g = ctx.createRadialGradient(-r * 0.3, -r * 0.4, 1, 0, 0, r); g.addColorStop(0, on ? '#4a3a30' : '#2a2422'); g.addColorStop(1, '#0c0909');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.08); ctx.strokeStyle = on ? '#c9a04a' : '#5a5048'; ctx.stroke();
      var c = on ? '#f2d78e' : '#8a8278', d = r * 0.55; ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = Math.max(1.6, r * 0.11); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      switch (kind) {
        case 'mace': ctx.moveTo(-d, d); ctx.lineTo(d * 0.3, -d * 0.3); ctx.stroke(); ctx.beginPath(); ctx.arc(d * 0.45, -d * 0.45, d * 0.38, 0, 7); ctx.fill(); break;
        case 'shield': ctx.moveTo(0, -d); ctx.lineTo(d * 0.85, -d * 0.6); ctx.lineTo(d * 0.7, d * 0.3); ctx.lineTo(0, d); ctx.lineTo(-d * 0.7, d * 0.3); ctx.lineTo(-d * 0.85, -d * 0.6); ctx.closePath(); ctx.stroke(); break;
        case 'guard': ctx.moveTo(0, -d); ctx.lineTo(d * 0.85, -d * 0.6); ctx.lineTo(d * 0.7, d * 0.3); ctx.lineTo(0, d); ctx.lineTo(-d * 0.7, d * 0.3); ctx.lineTo(-d * 0.85, -d * 0.6); ctx.closePath(); ctx.fill(); break;
        case 'rally': ctx.moveTo(-d * 0.6, d); ctx.lineTo(-d * 0.6, -d); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-d * 0.6, -d); ctx.lineTo(d * 0.8, -d * 0.6); ctx.lineTo(-d * 0.6, -d * 0.1); ctx.fill(); break;
        case 'sword': case 'lunge': ctx.moveTo(-d, d); ctx.lineTo(d, -d); ctx.moveTo(-d * 0.75, d * 0.2); ctx.lineTo(-d * 0.2, d * 0.75); ctx.stroke(); if (kind === 'lunge') { ctx.beginPath(); ctx.moveTo(d * 0.2, d * 0.9); ctx.lineTo(d * 0.9, d * 0.9); ctx.lineTo(d * 0.6, d * 0.6); ctx.stroke(); } break;
        case 'feint': ctx.arc(0, 0, d * 0.8, 0.3, 4.5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-d * 0.1, -d * 0.95); ctx.lineTo(-d * 0.45, -d * 0.55); ctx.stroke(); break;
        case 'retreat': ctx.moveTo(d, 0); ctx.lineTo(-d, 0); ctx.moveTo(-d * 0.4, -d * 0.6); ctx.lineTo(-d, 0); ctx.lineTo(-d * 0.4, d * 0.6); ctx.stroke(); break;
        case 'spear': case 'pin': ctx.moveTo(-d, d); ctx.lineTo(d * 0.6, -d * 0.6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(d, -d); ctx.lineTo(d * 0.3, -d * 0.75); ctx.lineTo(d * 0.75, -d * 0.3); ctx.closePath(); ctx.fill(); if (kind === 'pin') { ctx.beginPath(); ctx.arc(-d * 0.3, d * 0.3, d * 0.3, 0, 7); ctx.stroke(); } break;
        case 'sweep': ctx.arc(0, d * 0.6, d * 1.1, -2.6, -0.5); ctx.stroke(); break;
        case 'hook': ctx.moveTo(d * 0.2, -d); ctx.lineTo(d * 0.2, d * 0.3); ctx.arc(-d * 0.2, d * 0.3, d * 0.4, 0, Math.PI); ctx.stroke(); break;
        case 'ember': ctx.moveTo(0, d); ctx.quadraticCurveTo(-d, d * 0.2, 0, -d); ctx.quadraticCurveTo(d, d * 0.2, 0, d); ctx.fill(); break;
        case 'chill': for (var i = 0; i < 3; i++) { var a = i * Math.PI / 3; ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d); ctx.lineTo(-Math.cos(a) * d, -Math.sin(a) * d); } ctx.stroke(); break;
        case 'mend': ctx.moveTo(0, -d); ctx.lineTo(0, d); ctx.moveTo(-d, 0); ctx.lineTo(d, 0); ctx.lineWidth *= 1.5; ctx.stroke(); break;
        case 'staff': ctx.moveTo(-d * 0.6, d); ctx.lineTo(d * 0.4, -d * 0.6); ctx.stroke(); ctx.beginPath(); ctx.arc(d * 0.5, -d * 0.7, d * 0.25, 0, 7); ctx.fill(); break;
        case 'move': ctx.moveTo(-d, -d * 0.35); ctx.lineTo(d, -d * 0.35); ctx.lineTo(d * 0.5, -d * 0.8); ctx.moveTo(d, d * 0.35); ctx.lineTo(-d, d * 0.35); ctx.lineTo(-d * 0.5, d * 0.8); ctx.stroke(); break;
        case 'pass': ctx.arc(0, 0, d * 0.75, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -d * 0.45); ctx.lineTo(0, 0); ctx.lineTo(d * 0.35, d * 0.2); ctx.stroke(); break;
        case 'flee': ctx.moveTo(d * 0.5, -d); ctx.lineTo(-d * 0.2, -d * 0.1); ctx.lineTo(d * 0.3, d * 0.2); ctx.lineTo(-d * 0.3, d); ctx.stroke(); break;
        case 'torch': ctx.moveTo(0, d); ctx.lineTo(0, -d * 0.1); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-d * 0.35, -d * 0.1); ctx.quadraticCurveTo(-d * 0.4, -d * 0.7, 0, -d * 1.05); ctx.quadraticCurveTo(d * 0.4, -d * 0.7, d * 0.35, -d * 0.1); ctx.fill(); break;
        case 'food': ctx.arc(0, d * 0.1, d * 0.75, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(-d * 0.3, -d * 0.2); ctx.lineTo(-d * 0.1, -d * 0.9); ctx.moveTo(d * 0.25, -d * 0.2); ctx.lineTo(d * 0.4, -d * 0.8); ctx.stroke(); break;
        case 'key': ctx.arc(-d * 0.45, 0, d * 0.38, 0, 7); ctx.moveTo(-d * 0.07, 0); ctx.lineTo(d, 0); ctx.moveTo(d * 0.75, 0); ctx.lineTo(d * 0.75, d * 0.4); ctx.moveTo(d * 0.45, 0); ctx.lineTo(d * 0.45, d * 0.3); ctx.stroke(); break;
        case 'gold': ctx.arc(-d * 0.25, d * 0.2, d * 0.5, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(d * 0.35, -d * 0.2, d * 0.5, 0, 7); ctx.stroke(); break;
        default: ctx.arc(0, 0, d * 0.5, 0, 7); ctx.fill();
      }
      ctx.restore();
    }

    /* ---------- HUD ---------- */
    function hudRect(name, r) { uiRects.push({ name: name, x: r.x, y: r.y, w: r.w, h: r.h }); }
    function drawParty(ctx, r, u, cols) {
      var b = S.battle, hs = S.heroes.slice().sort(function (x, y) { return (y.alive ? 1 : 0) - (x.alive ? 1 : 0) || x.rank - y.rank; });
      var rowsN = Math.ceil(hs.length / cols), rw = r.w / cols, rh = r.h / rowsN;
      hs.forEach(function (h, i) {
        var cx = r.x + (i % cols) * rw, cy = r.y + Math.floor(i / cols) * rh, cur = b && b.cur === h.id, rank = h.alive ? (b ? b.F.rankOf(h.id) : h.rank) : 0;
        if (cur) { ctx.save(); ctx.fillStyle = 'rgba(122,18,24,0.35)'; ctx.fillRect(cx + 2 * u, cy + 2 * u, rw - 4 * u, rh - 4 * u); ctx.strokeStyle = 'rgba(242,215,142,0.7)'; ctx.lineWidth = 1.5 * u; ctx.strokeRect(cx + 2 * u, cy + 2 * u, rw - 4 * u, rh - 4 * u); ctx.restore(); }
        var pr = Math.min(rh * 0.36, 20 * u), px = cx + 10 * u + pr, py = cy + rh / 2;
        chip(ctx, h, px, py, pr, cur);
        if (!h.alive) { ctx.save(); ctx.fillStyle = 'rgba(8,4,4,0.6)'; ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.fill(); ctx.restore(); }
        var tx = px + pr + 9 * u, tw = cx + rw - 10 * u - tx, fs = Math.max(12, 13 * u);
        B(ctx, h.name, tx, cy + rh * 0.12, fs, h.alive ? '#e6dcc4' : '#6c6256', 'left', 700);
        var nx = tx + bw(ctx, h.name, fs, 700) + 8 * u, room = cx + rw - 8 * u - nx, sub = cols > 1 ? (rank ? 'rank ' + rank : 'fallen') : rank ? h.cls + '  \u00b7  rank ' + rank : h.cls + '  \u00b7  fallen';
        if (bw(ctx, sub, fs * 0.82) > room) sub = rank ? h.cls + ' \u00b7 rank ' + rank : h.cls + ' \u00b7 down';
        if (bw(ctx, sub, fs * 0.82) > room) sub = rank ? 'rank ' + rank : 'fallen';
        if (bw(ctx, sub, fs * 0.82) > room) sub = rank ? 'rank ' + rank : 'down';
        B(ctx, sub, nx, cy + rh * 0.12 + fs * 0.12, fs * 0.82, '#a89a80');
        var by = cy + rh * 0.12 + fs + 6 * u, bh = Math.max(6, 7 * u);
        bar(ctx, { x: tx, y: by, w: tw * 0.66, h: bh }, h.hp / h.max, h.hp / h.max < 0.3 ? 'hpLow' : 'hp');
        B(ctx, h.hp + ' / ' + h.max, tx + tw * 0.66 + 6 * u, by - fs * 0.25, fs * 0.85, '#d8ccae');
        call('drawPartyRow', ctx, { id: h.id, rect: { x: tx, y: by + bh + 4 * u, w: tw * 0.66, h: Math.max(4, 5 * u) }, unit: h }, api);
      });
    }
    function drawActions(ctx, r, u, tall) {
      var b = S.battle, pr = S.prompt;
      if (b && b.phase === 'pick') return drawPick(ctx, r, u, tall);
      if (pr) return drawPrompt(ctx, r, u);
      var fs = Math.max(13, 14 * u), y = r.y + 12 * u;
      if (b) {
        var cu = b.cur ? b.units[b.cur] : null, a = b.action;
        if (cu && b.phase === 'act' && a) {
          T(ctx, cu.name, r.x + 14 * u, y, 11 * u, { color: cu.side === 'a' ? 'text.title' : '#e0a090', color2: cu.side === 'a' ? 'text.title2' : null });
          var what = a.kind === 'skill' ? C.skills[a.skill].name : a.kind === 'move' ? 'Moves' : a.kind === 'flee' ? 'Tries to flee' : 'Waits';
          B(ctx, what + (a.target && a.kind === 'skill' && !C.skills[a.skill].self ? '  \u2192  ' + (b.units[a.target] ? b.units[a.target].name : '') : ''), r.x + 14 * u, y + 24 * u, fs * 1.15, '#e6dcc4', 'left', 700);
        } else if (b.phase === 'intro') B(ctx, b.surprise ? 'Surprised! The ranks are thrown into disorder.' : 'Steel yourselves.', r.x + 14 * u, y + 10 * u, fs, '#b9ab8e');
        else { T(ctx, 'Round ' + Math.max(1, b.round), r.x + 14 * u, y, 11 * u, { color: 'text.title', color2: 'text.title2' });
          (b.lines || []).forEach(function (l, i, arr) { B(ctx, l, r.x + 14 * u, y + 26 * u + i * (fs + 8 * u), fs, i === arr.length - 1 ? '#e6dcc4' : '#8a7c68', 'left', i === arr.length - 1 ? 700 : 400); });
          if (S.auto) B(ctx, 'Autoplay (P to take over)', r.x + 14 * u, r.y + r.h - fs - 8 * u, fs * 0.9, '#c9a04a'); }
        return;
      }
      if (S.mode === 'end') { B(ctx, S.result === 'victory' ? 'The colossus lies in pieces. The expedition is complete.' : S.result === 'defeat' ? 'No one returns from the abbey.' : 'The party leaves the abbey with what it carries.', r.x + 14 * u, y + 8 * u, fs * 1.1, '#e6dcc4', 'left', 700); return; }
      // where the party is: the room or the passage, its segments (what is known of them) and where the party stands
      var here = roomById(S.dg.rooms, S.room), there = S.strip.right ? roomById(S.dg.rooms, S.strip.right) : null, inRoom = inRoomL();
      T(ctx, inRoom || !there ? here.name : 'Passage to the ' + (there.visited || there.scouted || there.id === S.dg.boss ? there.name : 'unknown'), r.x + 14 * u, y, 11 * u, { color: 'text.title', color2: 'text.title2' });
      B(ctx, S.dg.name + '  \u00b7  room ' + (S.dg.rooms.filter(function (q) { return q.visited; }).length) + ' of ' + S.dg.rooms.length, r.x + r.w - 14 * u, y, fs * 0.82, '#a89a80', 'right');
      if (S.strip.edge) {
        var n = S.strip.n, x0 = r.x + 40 * u, x1 = r.x + r.w - 40 * u, ly = y + 52 * u, span = S.strip.len - ROOM_W, ir = Math.min(15 * u, (x1 - x0) / (n + 2) * 0.3);
        ctx.save(); ctx.strokeStyle = 'rgba(201,160,74,0.45)'; ctx.lineWidth = 2 * u; ctx.setLineDash([4 * u, 5 * u]); ctx.beginPath(); ctx.moveTo(x0, ly); ctx.lineTo(x1, ly); ctx.stroke(); ctx.restore();
        var wx = function (w) { return x0 + (x1 - x0) * clamp((w - ROOM_W * 0.5) / (span), 0, 1); };
        icon(ctx, 'guard', x0, ly, ir * 0.9, true); icon(ctx, there && there.id === S.dg.boss ? 'rally' : 'guard', x1, ly, ir * 0.9, !!there && (there.visited || there.scouted));
        for (var i = 0; i < n; i++) { var sg = segAt(i), known = sg.seen || sg.scouted, ev = sg.ev.kind, kind = sg.done ? 'pass' : !known ? null : ev === 'battle' ? 'sword' : ev === 'trap' ? 'pin' : ev === 'curio' ? 'gold' : 'pass';
          var sx = wx(segX(i)); if (kind) icon(ctx, kind, sx, ly, ir, !sg.done); else { ctx.save(); ctx.fillStyle = '#1a1214'; ctx.strokeStyle = '#5a5048'; ctx.lineWidth = 1.5 * u; ctx.beginPath(); ctx.arc(sx, ly, ir, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); B(ctx, '?', sx, ly - ir * 0.7, ir * 1.3, '#8a8278', 'center', 700); } }
        var px = wx(S.px - 1.5 * SP); ctx.save(); ctx.fillStyle = '#f2d78e'; ctx.beginPath(); ctx.moveTo(px, ly - ir - 4 * u); ctx.lineTo(px - 6 * u, ly - ir - 14 * u); ctx.lineTo(px + 6 * u, ly - ir - 14 * u); ctx.closePath(); ctx.fill(); ctx.restore();
      } else B(ctx, 'Choose a passage on the map to the right.', r.x + 14 * u, y + 40 * u, fs, '#d8ccae');
      var tc = !!P.touch, lines = S.flee ? ['The party runs back!'] : S.auto ? [tc ? 'Autoplay explores (tap to take over).' : 'Autoplay explores (P to take over).'] : S.strip.edge ? [tc ? 'Hold the right side of the view to walk on, the left to turn back.' : 'Hold \u2192 to walk on, \u2190 to turn back.  T lights a torch.', inRoom ? (tc ? 'Tap the map to choose another passage.' : 'Z: choose another passage.') : (tc ? 'Tap the torch to light one.' : 'Unknown segments may hide foes, traps or curios.')] : [tc ? 'Tap a passage.' : 'Z: choose a path.'];
      var wl = []; lines.forEach(function (l, i) { wrap(ctx, l, fs, i ? 400 : 700, r.w - 28 * u).forEach(function (q) { wl.push([q, i]); }); });
      wl.forEach(function (q, k) { B(ctx, q[0], r.x + 14 * u, r.y + r.h - (wl.length - k) * (fs + 7 * u) - 4 * u, fs, q[1] ? '#b9ab8e' : '#e6dcc4', 'left', q[1] ? 400 : 700); });
    }
    function drawPrompt(ctx, r, u) {
      var pr = S.prompt, fs = Math.max(13, 14 * u), y = r.y + 10 * u;
      var title = pr.kind === 'choose' ? 'Choose a path' : pr.kind === 'trap' ? pr.name + ' spotted' : pr.name;
      T(ctx, title, r.x + 14 * u, y, 11 * u, { color: 'text.title', color2: 'text.title2' });
      if (pr.kind === 'trap') B(ctx, 'Disarm chance ' + Math.round(pr.chance * 100) + '%', r.x + r.w - 14 * u, y, fs * 0.85, '#b9ab8e', 'right');
      var rowH = Math.min(30 * u, (r.h - 34 * u) / Math.max(1, pr.opts.length)), y0 = y + 22 * u;
      pr.opts.forEach(function (o, i) {
        var ry = y0 + i * rowH, rr = { x: r.x + 8 * u, y: ry, w: r.w - 16 * u, h: rowH - 3 * u }, sel = i === pr.sel;
        if (sel) { var sk = getSkin(); if (sk && sk.frame) { ctx.save(); ctx.translate(rr.x, rr.y); ctx.scale(2 * u, 2 * u); sk.frame(ctx, { x: 0, y: 0, w: rr.w / (2 * u), h: rr.h / (2 * u) }, { role: 'row' }); ctx.restore(); } else { ctx.fillStyle = 'rgba(122,18,24,0.55)'; ctx.fillRect(rr.x, rr.y, rr.w, rr.h); } }
        B(ctx, (i + 1) + '.  ' + (o.label || o), rr.x + 10 * u, rr.y + (rr.h - fs) / 2, fs, sel ? '#f8e2a2' : '#d8ccae', 'left', sel ? 700 : 400);
        zone({ kind: 'opt', i: i, x: rr.x, y: rr.y, w: rr.w, h: rr.h });
      });
    }
    function drawPick(ctx, r, u, tall) {
      var b = S.battle, cu = b.units[b.cur], acts = pickActs(cu), fs = Math.max(12, 13 * u), rp = b.F.rp;
      var head = cu.name + ' acts', y = r.y + 8 * u;
      T(ctx, head, r.x + 12 * u, y, 10.5 * u, { color: 'text.title', color2: 'text.title2' });
      var sel = acts[b.sel], tgt = b.stage === 'target' ? b.tlist[b.tsel] : null;
      var tc = !!P.touch, hint = S.auto ? (tc ? 'Autoplay chooses (tap to take over)' : 'Autoplay chooses (P to take over)') : b.stage === 'target' ? (sel.id === 'move' ? 'Pick an ally to swap with' : 'Pick a target') + (tc ? ': tap it' : '  (Z confirm, X back)') : tc ? 'Tap a skill' : '\u2190 \u2192 / 1-4 choose, Z confirm';
      var hs = fs * 0.82, hw = r.w - 24 * u - bw(ctx, head.toUpperCase(), 11 * u, 700) - 20 * u; while (hs > 9 && bw(ctx, hint, hs) > hw) hs -= 0.5;
      B(ctx, hint, r.x + r.w - 12 * u, y, hs, '#a89a80', 'right');
      // aim through A-24 (rings, chevrons, dimmed outsiders)
      var top = y + 22 * u, sw = (r.w - 24 * u) / 4, sh = tall ? 104 * u : 128 * u;
      for (var i = 0; i < 4; i++) {
        var a = acts[i], sk = C.skills[a.skill] || {}, dn = b.deny && b.deny.i === i ? b.deny : null, rr = { x: r.x + 12 * u + i * sw + (dn ? Math.sin(dn.t / 22) * 5 * u * Math.max(0, 1 - dn.t / 400) : 0), y: top, w: sw - 6 * u, h: sh }, on = i === b.sel;
        ctx.save(); if (!a.ok) ctx.globalAlpha = 0.55; win(ctx, rr, { role: 'window', focus: on, disabled: !a.ok, alert: !!dn }, u * 0.8); ctx.restore();
        var ir = Math.min(rr.w * 0.2, 22 * u);
        icon(ctx, sk.icon, rr.x + rr.w / 2, rr.y + 10 * u + ir, ir, a.ok);
        T(ctx, (i + 1) + '', rr.x + 9 * u, rr.y + 7 * u, 9 * u, { color: a.ok ? 'text.gold' : 'text.dim' });
        var nm = sk.name || '', nfs = Math.max(10, Math.min(fs, (rr.w - 10 * u) / Math.max(1, bw(ctx, nm, 10, 700)) * 10));
        B(ctx, nm, rr.x + rr.w / 2, rr.y + 16 * u + ir * 2, nfs, a.ok ? '#e6dcc4' : '#7c705e', 'center', 700);
        var p1 = rp.pipsSize ? rp.pipsSize({ scale: 1 }) : { w: 1, h: 1 }, psc = Math.min(2.8 * u, (rr.w - 14 * u) / Math.max(1, p1.w)), ps = { w: p1.w * psc, h: p1.h * psc };
        if (rp.drawPips) rp.drawPips(ctx, a.skill, rr.x + rr.w / 2 - ps.w / 2, rr.y + rr.h - ps.h - 10 * u, { actor: cu.id, scale: psc });
        zone({ kind: 'act', i: i, x: rr.x, y: rr.y, w: rr.w, h: rr.h });
      }
      // Move / Pass / Flee
      var by = top + sh + 8 * u, bh2 = Math.min(32 * u, r.y + r.h - by - 6 * u), names = ['Move', 'Pass', 'Flee'], ex = (r.w - 24 * u) / 3;
      for (var j = 0; j < 3; j++) {
        var a2 = acts[4 + j], q = { x: r.x + 12 * u + j * ex, y: by, w: ex - 6 * u, h: bh2 }, on2 = b.sel === 4 + j;
        ctx.save(); if (!a2.ok) ctx.globalAlpha = 0.5; win(ctx, q, { role: 'plate', focus: on2 }, u * 0.7); ctx.restore();
        icon(ctx, ['move', 'pass', 'flee'][j], q.x + 16 * u, q.y + q.h / 2, Math.min(11 * u, q.h * 0.36), a2.ok);
        B(ctx, names[j], q.x + 32 * u, q.y + (q.h - fs) / 2, fs, a2.ok ? (on2 ? '#f8e2a2' : '#d8ccae') : '#6c6256', 'left', 700);
        zone({ kind: 'act', i: 4 + j, x: q.x, y: q.y, w: q.w, h: q.h });
      }
      if (b.deny) { ctx.save(); ctx.globalAlpha = Math.min(1, (1100 - b.deny.t) / 250); B(ctx, b.deny.text, r.x + r.w / 2, by + bh2 + 4 * u, fs * 0.9, '#f0a080', 'center', 700); ctx.restore(); }
      // unit zones for tapping a target
      if (b.stage === 'target' && !S.auto) b.tlist.forEach(function (id) { var an = anchor(id); if (an) zone({ kind: 'unit', id: id, x: an.left - 10, y: an.top, w: an.w + 20, h: an.footY - an.top + 10 }); });
    }
    function drawSupplies(ctx, r, u) {
      var items = [['torch', S.supplies.torch, 'Torches'], ['food', S.supplies.food, 'Food'], ['key', S.supplies.key, 'Keys'], ['gold', S.gold, 'Gold']], w = r.w / 4, fs = Math.max(13, 15 * u);
      items.forEach(function (it, i) { var x = r.x + i * w, ir = Math.min(13 * u, r.h * 0.3); icon(ctx, it[0], x + ir + 4 * u, r.y + r.h / 2, ir, true);
        B(ctx, String(it[1]), x + ir * 2 + 10 * u, r.y + r.h / 2 - fs * 0.62, fs, '#f2d78e', 'left', 700);
        if (it[0] === 'torch') zone({ kind: 'torch', x: x, y: r.y, w: w, h: r.h }); });
    }
    function drawLight(ctx, r, u) {
      if (P.light === 'off') return;
      var fs = Math.max(11, 12 * u), names = ['Radiant', 'Dim', 'Shadowy', 'Dark', 'Pitch black'];
      T(ctx, 'Torchlight', r.x, r.y, 9 * u, { color: 'text.label' });
      B(ctx, names[lightTier()], r.x + r.w, r.y - 2 * u, fs, lightTier() >= 3 ? '#e2482e' : '#e8be5c', 'right', 700);
      bar(ctx, { x: r.x, y: r.y + 16 * u, w: r.w, h: Math.max(6, 8 * u) }, S.light / 100, 'charge');
    }
    function drawMap(ctx, r, u) {
      var dg = S.dg, cw = r.w / dg.cols, rh = r.h / dg.rows, rr = Math.min(cw, rh) * 0.24, pr = S.prompt, sel = pr && pr.kind === 'choose' ? pr.opts[pr.sel] : null;
      function P2(room) { return { x: r.x + (room.c + 0.5) * cw, y: r.y + (room.r + 0.5) * rh }; }
      dg.edges.forEach(function (e) { var a = roomById(dg.rooms, e.a), c = roomById(dg.rooms, e.b), pa = P2(a), pc = P2(c), known = a.visited || c.visited || e.walked;
        var hot = (sel && sel.edge === e.id) || S.strip.edge === e.id;
        ctx.save(); ctx.strokeStyle = hot ? '#f2d78e' : known ? 'rgba(201,160,74,0.55)' : 'rgba(120,100,80,0.25)'; ctx.lineWidth = (hot ? 2.6 : 1.6) * u; ctx.setLineDash(known ? [] : [3 * u, 4 * u]);
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pc.x, pc.y); ctx.stroke(); ctx.setLineDash([]);
        e.segs.forEach(function (s2, i) { var k = (i + 0.5) / e.segs.length, x = pa.x + (pc.x - pa.x) * k, y = pa.y + (pc.y - pa.y) * k; ctx.fillStyle = s2.done ? 'rgba(201,160,74,0.6)' : s2.seen || s2.scouted ? (s2.ev.kind === 'battle' ? '#c0282a' : s2.ev.kind === 'trap' ? '#e8a040' : s2.ev.kind === 'curio' ? '#f2d78e' : '#6c6256') : 'rgba(90,80,70,0.6)';
          ctx.beginPath(); ctx.arc(x, y, 2.2 * u, 0, 7); ctx.fill(); });
        ctx.restore(); });
      dg.rooms.forEach(function (room) { var p = toPx(P2(room)), here = room.id === S.room, boss = room.id === dg.boss;
        function toPx(q) { return q; }
        ctx.save(); ctx.fillStyle = here ? '#7a1218' : room.visited ? '#3a2e26' : room.scouted ? '#2a2420' : '#141010'; ctx.strokeStyle = boss ? '#e2482e' : here ? '#f2d78e' : room.visited || room.scouted ? '#c9a04a' : '#4a4038';
        ctx.lineWidth = (here ? 2.4 : 1.5) * u; ctx.beginPath(); ctx.rect(p.x - rr, p.y - rr, rr * 2, rr * 2); ctx.fill(); ctx.stroke();
        if (boss) { ctx.fillStyle = '#e2482e'; ctx.beginPath(); ctx.moveTo(p.x, p.y - rr * 0.6); ctx.lineTo(p.x + rr * 0.5, p.y + rr * 0.5); ctx.lineTo(p.x - rr * 0.5, p.y + rr * 0.5); ctx.fill(); }
        else if ((room.visited || room.scouted) && !room.done && room.ev.kind !== 'none') { ctx.fillStyle = room.ev.kind === 'battle' ? '#c0282a' : '#f2d78e'; ctx.beginPath(); ctx.arc(p.x, p.y, rr * 0.35, 0, 7); ctx.fill(); }
        ctx.restore(); });
      zone({ kind: 'path', x: r.x, y: r.y, w: r.w, h: r.h });
    }
    function drawHUD(ctx, L) {
      if (!S) return; L = L || lastL; var H = L.hud, u = L.u; S.zones = [];
      ctx.save();
      var bg = ctx.createLinearGradient(0, H.y, 0, H.y + H.h); bg.addColorStop(0, '#120c0d'); bg.addColorStop(1, '#070506'); ctx.fillStyle = bg; ctx.fillRect(H.x, H.y, H.w, H.h);
      ctx.fillStyle = '#6e4c1a'; ctx.fillRect(H.x, H.y, H.w, Math.max(1, 2 * u)); ctx.fillStyle = 'rgba(242,215,142,0.35)'; ctx.fillRect(H.x, H.y + 2 * u, H.w, 1);
      try {
        var pad = 8 * u, R;
        if (L.mode === 'wide') {
          R = { party: { x: H.x + pad, y: H.y + pad, w: 400 * u, h: H.h - pad * 2 }, act: { x: H.x + 416 * u, y: H.y + pad, w: 500 * u, h: H.h - pad * 2 }, exp: { x: H.x + 924 * u, y: H.y + pad, w: H.w - 932 * u, h: H.h - pad * 2 } };
        } else {
          var y = H.y + pad, ph = 128 * u, ah = 206 * u;
          R = { party: { x: H.x + pad, y: y, w: H.w - pad * 2, h: ph }, act: { x: H.x + pad, y: y + ph + pad, w: H.w - pad * 2, h: ah }, exp: { x: H.x + pad, y: y + ph + ah + pad * 2, w: H.w - pad * 2, h: Math.max(140 * u, H.y + H.h - (y + ph + ah + pad * 2) - pad) } };
        }
        win(ctx, R.party, {}, u * 0.8); win(ctx, R.act, {}, u * 0.8); win(ctx, R.exp, {}, u * 0.8);
        hudRect('party', R.party); hudRect('actions', R.act); hudRect('expedition', R.exp);
        var ins = 8 * u;
        drawParty(ctx, { x: R.party.x + ins, y: R.party.y + ins * 0.6, w: R.party.w - ins * 2, h: R.party.h - ins * 1.2 }, u, L.mode === 'wide' ? 1 : 2);
        drawActions(ctx, { x: R.act.x + 2 * u, y: R.act.y + 4 * u, w: R.act.w - 4 * u, h: R.act.h - 8 * u }, u, L.mode === 'tall');
        var E = R.exp, sh = 40 * u;
        drawSupplies(ctx, { x: E.x + ins, y: E.y + ins, w: E.w - ins * 2, h: sh }, u);
        drawLight(ctx, { x: E.x + ins + 4 * u, y: E.y + ins + sh + 4 * u, w: E.w - ins * 2 - 8 * u, h: 30 * u }, u);
        var my = E.y + ins + sh + (P.light === 'off' ? 8 : 40) * u;
        drawMap(ctx, { x: E.x + ins, y: my, w: E.w - ins * 2, h: E.y + E.h - my - ins }, u);
      } catch (e) { stats.drawErrors++; if (stats.drawErrors < 4 && root.console) console.error('expedition-crawl hud:', e); }
      ctx.restore();
    }
    // everything in the recommended order (hosts with their own layers call the four passes themselves)
    function draw(ctx, L) { drawWorld(ctx, L); drawDark(ctx, L); drawWorldUI(ctx, L); drawHUD(ctx, L); }
