
    /* ======================= 5. Drawing =======================
     * Screen = the host's canvas in logical px (css px). layoutOf(W, H) splits it into the world VIEW (top) and the HUD (bottom).
     * World units: feet on y = 0, the view shows world y -400..70 and WORLD_W world px across (1280 wide, 1000 on tall screens).
     * Nothing here changes the game state: every moving thing is advanced in update(). */
    var actors = {}, uiRects = [], lastView = null, lastL = null, skin = null, pops = [], cache = {};
    var SERIF = 'Georgia, "Times New Roman", serif';
    function getSkin() { if (skin) return skin; var A = root.GameDNA_Skin; if (A && A.resolve) { try { skin = A.resolve(options.skin || 'gothic'); } catch (e) { skin = null; } } return skin; }
    function layoutOf(W, H) {
      var L;
      if (W / H >= 1.1) {
        var u = Math.min(W / 1280, H / 720), sw = 1280 * u, sh = 720 * u, sx = (W - sw) / 2, sy = (H - sh) / 2;
        L = { mode: 'wide', W: W, H: H, u: u, stage: { x: sx, y: sy, w: sw, h: sh }, view: { x: sx, y: sy, w: sw, h: 470 * u }, worldW: 1280, hud: { x: sx, y: sy + 470 * u, w: sw, h: 250 * u } };
      } else {
        // phones: a tall hall (about 40 % of the screen) seen closer (1000 world px across), the characters drawn 1.15x
        var u2 = clamp(W / 430, 0.82, 1.3), vh = Math.round(clamp(H * 0.4, W * 0.62, W * 0.95)), wv = 1000;
        L = { mode: 'tall', W: W, H: H, u: u2, stage: { x: 0, y: 0, w: W, h: H }, view: { x: 0, y: 0, w: W, h: vh }, worldW: wv, hud: { x: 0, y: vh, w: W, h: H - vh } };
      }
      L.s = L.view.w / L.worldW; L.boost = L.mode === 'tall' ? 1.15 : 1;
      L.top = L.mode === 'tall' ? Math.max(490, L.view.h / L.s - 84) : 400; return L;
    }
    // phones only: a battle's two lines are drawn a little closer together (display only; the world positions never change),
    // eased in over the battle's first 0.5 s and out over its outro, so the whole fight fits the closer view
    function squeeze() {
      var L = lastL, b = S && S.battle; if (!L || L.mode !== 'tall' || !b) return null;
      var lo = b.bx - GAP - 3 * SP - 70, hi = b.bx + GAP + (b.boss ? 44 + 3 * 150 + 36 + 120 : 3 * SPB + 70), mid = (lo + hi) / 2;
      var c = Math.min(1, (L.worldW - 24) / (hi - lo)), e = b.phase === 'outro' ? 1 - clamp(b.timer / 900, 0, 1) : clamp((b.age || 0) / 500, 0, 1);
      e = e * e * (3 - 2 * e); return { mid: b.bx + (mid - b.bx) * e, c: 1 - (1 - c) * e };
    }
    function dispX(x) { var q = squeeze(); return q ? q.mid + (x - q.mid) * q.c : x; }
    function camX() { if (!S) return 0; var q = squeeze(); if (q) return q.mid; var half = lastL ? lastL.worldW / 2 : 640, len = S.strip ? S.strip.len : ROOM_W; return len <= half * 2 ? len / 2 : clamp(S.cam, half - 16, len - half + 16); }
    function toScreen(wx, wy) { var L = lastL; if (!L) return { x: wx, y: wy }; return { x: L.view.x + L.view.w / 2 + (wx - camX()) * L.s, y: L.view.y + (wy + L.top) * L.s }; }
    function devK(ctx) { var m = ctx.getTransform ? ctx.getTransform() : null; return m ? Math.max(1, Math.min(4, Math.round(Math.hypot(m.a, m.b) * 4) / 4)) : 1; }
    function mk(w, h) { var c = typeof OffscreenCanvas !== 'undefined' && !root.document ? new OffscreenCanvas(w, h) : root.document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
    function noise(i, j, s) { var h = Math.imul((i | 0) * 374761393 + (j | 0) * 668265263 + (s | 0) * 2147483647, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
    function flick(seed) { var t = S ? S.t / 1000 : 0; return 0.82 + 0.1 * Math.sin(t * 9.3 + seed) + 0.08 * Math.sin(t * 23.1 + seed * 3.7); }

    /* ---------- art: L-10 heroes and painted foes ---------- */
    function actorOf(u) {
      if (!art || !art.cutout || !u.art) return null;
      var a = actors[u.id]; if (a && a.art === u.art) return a;
      if (!art.cutout.has || !art.cutout.has(u.art)) return null;
      a = art.cutout.actor(u.art, { h: u.h }); a.art = u.art; actors[u.id] = a; return a;
    }
    var ANIM = { attack: 'attack', slash: 'slash', cast: 'cast', guard: 'guard', cheer: 'cast', walk: null };
    function syncArt(dt) {
      if (!S || !art || !art.cutout) return;
      S.heroes.forEach(function (u) {
        var a = actorOf(u); if (!a) return;
        var walking = !S.battle && Math.abs(S.vx) > 1, mv = S.battle ? S.battle.F.moving(u.id) : null;
        if (!u.alive) a.pose('hurt', 0.7);
        else if (u.act && u.act.kind === 'skill' && ANIM[u.act.anim]) a.pose(u.act.anim === 'cheer' && u.art !== 'mage' ? 'guard' : u.art === 'warden' && u.act.anim === 'slash' ? 'attack' : ANIM[u.act.anim], Math.min(1, u.act.t / u.act.dur));   // the warden's big shield: no cross-body slash
        else if (u.act && u.act.kind === 'pass') a.pose('guard', Math.min(1, u.act.t / u.act.dur) * 0.6);
        else if (u.hurt > 0 && !mv) a.pose('hurt', 1 - u.hurt);
        else {
          a.pose(null);
          if (walking) a.loop('walk', { speed: Math.abs(S.vx) / (art.cutout.walkSpeed(u.art) * u.h) });
          else if (mv) a.loop('walk', { speed: 1.1 });
          else a.loop('idle');
        }
        if (u.flash >= 0.99 && u.alive) a.play('hurt', { dur: 420 });
        a.update(dt, { vx: walking ? S.vx : 0, h: u.h, facing: u.face });
      });
    }
    function spriteOf(key, want) {   // painted sprite for want ('left' | 'right'): the painted variant when the art ships one, else a mirror
      var sp = art && art.sprites; if (!sp) return null;
      var meta = (art.meta && art.meta[key]) || { facing: 'right' }, native = sp[key];
      if (!native) return null;
      if (want === meta.facing) return { img: native, flip: false };
      var v = sp[key + '@' + want]; if (v) return { img: v, flip: false };
      return { img: native, flip: true };
    }
    var layer = null, layerG = null;
    function layerFor(w, h) { if (!layer || layer.width < w || layer.height < h) { layer = mk(Math.max(w, layer ? layer.width : 0), Math.max(h, layer ? layer.height : 0)); layerG = layer.getContext('2d'); } return layerG; }
    function drawFoe(ctx, u, L) {
      var s = L.s, p = toScreen(dispX(u.x), 0), sp = spriteOf(u.art, u.face < 0 ? 'left' : 'right');
      var h = u.h * s * L.boost, t = S.t / 1000, k = u.act ? u.act.t / u.act.dur : 0;
      var lunge = u.act && u.act.kind === 'skill' ? Math.sin(Math.PI * clamp((k - 0.15) / 0.55, 0, 1)) * 46 * s : 0;
      var dx = -lunge * (u.face < 0 ? 1 : -1) + u.hurt * u.hurt * 16 * s * (u.face < 0 ? 1 : -1), hov = u.hover ? (u.hover + Math.sin(t * 2.2 + hashStr(u.id) % 7) * 6) * s : 0;
      var breathe = 1 + Math.sin(t * 2.4 + (hashStr(u.id) % 11)) * 0.014, sink = u.alive ? 0 : clamp(u.dead, 0, 1), gone = u.alive ? 0 : clamp(u.gone || 0, 0, 1);
      if (gone >= 1) return;
      var gone0 = gone;
      if (!u.alive) gone = Math.max(gone, clamp((sink - 0.35) / 0.65, 0, 1));
      // a corpse that holds its rank: its painted remains lie across the slot (fading in as the standing body fades out; fading out when the corpse goes)
      if (!u.alive && (u.corpse || u.rem)) {
        var ra = u.corpse ? clamp((sink - 0.35) / 0.65, 0, 1) : 1 - gone0;
        var drew = ra > 0 && drawRemains(ctx, u, L, ra);
        if (!drew && u.corpse && sink >= 1 && !remainsOf(u)) { corpseMark(ctx, p.x, p.y, s, u); return; }   // a foe without painted remains (added content): the old stain and candle
        if (!u.corpse || sink >= 1) return;
      }
      if (!u.alive && gone >= 1) return;
      var x = p.x + dx, y = p.y - hov;
      // contact shadow
      ctx.save(); ctx.globalAlpha = 0.45 * (1 - sink * 0.6); var sh = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, h * 0.32); sh.addColorStop(0, 'rgba(0,0,0,0.75)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(p.x, p.y + 2 * s, h * 0.3, h * 0.07, 0, 0, 7); ctx.fill(); ctx.restore();
      if (!sp) { ctx.save(); ctx.fillStyle = '#2a1416'; ctx.beginPath(); ctx.ellipse(x, y - h / 2, h * 0.22, h * 0.48, 0, 0, 7); ctx.fill(); ctx.restore(); return; }
      var img = sp.img, iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight, sc = h / ih, w = iw * sc;
      // painted action poses (attack, hit; the hit pose is also the falling pose), scaled with the idle sprite and lined up on its body
      var PM = art.meta && art.meta.poses && art.meta.poses[u.art];   // attackEnd: a wind-up pose (the Colossus's raised fists) gives way when the blow lands (k 0.42)
      var pname = !u.alive ? 'hit' : u.act && u.act.kind === 'skill' && k > 0.12 && k < ((PM && PM.attackEnd) || 0.84) ? 'attack' : u.hurt > 0.18 && !(u.missT > 0) ? 'hit' : null;
      var pimg = pname && PM && PM[pname] && u.face < 0 ? art.sprites[u.art + '~' + pname] : null;
      if (pimg && (pimg.width || pimg.naturalWidth)) {
        var bw0 = w, pw = (pimg.width || pimg.naturalWidth) * sc, ph = (pimg.height || pimg.naturalHeight) * sc;
        x += (PM.baseCx - 0.5) * bw0 - (PM[pname].cx - 0.5) * pw; img = pimg; iw = pimg.width || pimg.naturalWidth; ih = pimg.height || pimg.naturalHeight; w = pw; h = ph;
      } else pname = null;
      var dk = devK(ctx), lw = Math.ceil(w * dk) + 4, lh = Math.ceil(h * dk) + 4, g = layerFor(lw, lh);
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, Math.min(layer.width, lw + 6), Math.min(layer.height, lh + 6));   // past the used box too: scaled reads sample one px beyond it g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.save(); if (sp.flip) { g.translate(lw, 0); g.scale(-1, 1); } g.imageSmoothingQuality = 'high'; g.drawImage(img, 2, 2, w * dk, h * dk); g.restore();
      g.globalCompositeOperation = 'source-atop';
      if (u.tint) { g.globalAlpha = u.tint === 'colossus' ? 1 : 0.4; g.fillStyle = u.tint === 'colossus' ? 'rgba(30,20,38,0.46)' : u.tint; g.fillRect(0, 0, lw, lh); g.globalAlpha = 1; }
      var dark = Math.max(1 - (u.appear == null ? 1 : u.appear), sink * 0.62);
      if (dark > 0) { g.fillStyle = 'rgba(20,12,18,' + dark.toFixed(3) + ')'; g.fillRect(0, 0, lw, lh); }
      if (u.flash > 0) { g.fillStyle = 'rgba(255,246,228,' + (0.8 * Math.min(1, u.flash * 1.6)).toFixed(3) + ')'; g.fillRect(0, 0, lw, lh); }
      // the warm candle rim on the side facing the party
      g.globalCompositeOperation = 'source-atop'; var rg = g.createLinearGradient(0, 0, lw, 0); rg.addColorStop(0, 'rgba(255,170,90,0.16)'); rg.addColorStop(0.35, 'rgba(255,170,90,0)'); g.fillStyle = rg; g.fillRect(0, 0, lw, lh);
      g.globalCompositeOperation = 'source-over';
      ctx.save();
      var sy = sink > 0 ? 1 : breathe, sxk = 1, dw = lw / dk, dh = lh / dk;   // a falling foe keeps its shape: it recoils, darkens and fades (no squash)
      if (gone > 0) ctx.globalAlpha *= 1 - gone;
      var lean = u.act && u.act.kind === 'skill' ? (k < 0.3 ? -0.07 * k / 0.3 : k < 0.55 ? -0.07 + 0.19 * (k - 0.3) / 0.25 : 0.12 * (1 - (k - 0.55) / 0.45)) : 0;
      if (pname) lean *= 0.3;
      lean -= u.hurt * u.hurt * (pname ? 0.03 : 0.1); lean *= u.face < 0 ? -1 : 1;
      ctx.translate(Math.round((x) * dk) / dk, Math.round((y + sink * 10 * s) * dk) / dk); ctx.rotate(lean * (1 - sink)); ctx.scale(sxk, sy);
      ctx.drawImage(layer, 0, 0, lw, lh, -dw / 2, -dh + 2 / dk, dw, dh);
      ctx.restore();
    }
    // painted remains (generated per foe in round 6, art.meta.remains): same scale as the living foe, at most the foe rank spacing wide
    function remainsOf(u) {
      var R = art && art.meta && art.meta.remains && art.meta.remains[u.art], im = R && art.sprites && art.sprites[u.art + '~fallen'];
      return im && (im.width || im.naturalWidth) ? { R: R, img: im } : null;
    }
    function remainsBox(u, L) {   // screen box of the remains image and of its opaque part
      var r = remainsOf(u); if (!r || !L) return null;
      var s = L.s, q = squeeze(), p = toScreen(dispX(u.x), 0), sc = u.h * s * L.boost / r.R.baseH, bx = r.R.box;
      var iw = (r.img.width || r.img.naturalWidth) * sc, ih = (r.img.height || r.img.naturalHeight) * sc, ow = (bx[2] - bx[0]) * iw, cap = SPB * 1.05 * s * (q ? q.c : 1);
      if (ow > cap) { var f = cap / ow; iw *= f; ih *= f; ow = cap; }
      var x = p.x - ((bx[0] + bx[2]) / 2) * iw, y = p.y + 4 * s - bx[3] * ih;
      return { r: r, x: x, y: y, w: iw, h: ih, ox: x + bx[0] * iw, oy: y + bx[1] * ih, ow: ow, oh: (bx[3] - bx[1]) * ih, foot: p };
    }
    function drawRemains(ctx, u, L, a) {
      var B = remainsBox(u, L); if (!B) return false; var s = L.s, p = B.foot;
      ctx.save(); ctx.globalAlpha *= a;
      var g0 = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, B.ow * 0.6); g0.addColorStop(0, 'rgba(10,5,8,0.7)'); g0.addColorStop(1, 'rgba(10,5,8,0)');
      ctx.fillStyle = g0; ctx.beginPath(); ctx.ellipse(p.x, p.y + 3 * s, B.ow * 0.6, 12 * s, 0, 0, 7); ctx.fill();
      if (u.corpse) candle(ctx, B.ox + B.ow * 0.82, B.oy + B.oh * 0.45, s, hashStr(u.id) % 13);   // a votive candle set behind the body
      var dk = devK(ctx), lw = Math.ceil(B.w * dk) + 4, lh = Math.ceil(B.h * dk) + 4, g = layerFor(lw, lh);
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, Math.min(layer.width, lw + 6), Math.min(layer.height, lh + 6)); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.imageSmoothingQuality = 'high'; g.drawImage(B.r.img, 2, 2, B.w * dk, B.h * dk);
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(30,22,30,0.42)'; g.fillRect(0, 0, lw, lh);   // dimmed and cooled: it is dead
      var rg = g.createLinearGradient(0, 0, lw, 0); rg.addColorStop(0, 'rgba(255,170,90,0.12)'); rg.addColorStop(0.4, 'rgba(255,170,90,0)'); g.fillStyle = rg; g.fillRect(0, 0, lw, lh);
      g.globalCompositeOperation = 'source-over';
      ctx.drawImage(layer, 0, 0, lw, lh, Math.round((B.x - 2 / dk) * dk) / dk, Math.round((B.y - 2 / dk) * dk) / dk, lw / dk, lh / dk);
      ctx.restore(); return true;
    }
    // what holds a fallen foe's rank: a dark stain where it fell, a few faint embers of smoke, and a votive candle
    function corpseMark(ctx, x, y, s, u) {
      ctx.save(); var g = ctx.createRadialGradient(x, y, 2, x, y, 58 * s); g.addColorStop(0, 'rgba(10,5,8,0.85)'); g.addColorStop(0.6, 'rgba(14,8,12,0.55)'); g.addColorStop(1, 'rgba(14,8,12,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y + 2 * s, 58 * s, 14 * s, 0, 0, 7); ctx.fill();
      var t = S.t / 1000; for (var j = 0; j < 4; j++) { var k = ((t * 0.35 + j / 4 + (hashStr(u.id) % 7) / 7) % 1), px = x - 14 * s + j * 9 * s + Math.sin(t + j) * 4 * s, py = y - 6 * s - k * 70 * s, r = (6 + 16 * k) * s;
        var sg = ctx.createRadialGradient(px, py, 0, px, py, r); sg.addColorStop(0, 'rgba(70,62,72,' + (0.22 * (1 - k)).toFixed(3) + ')'); sg.addColorStop(1, 'rgba(70,62,72,0)'); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill(); }
      ctx.restore();
      candle(ctx, x + 22 * s, y + 2 * s, s, hashStr(u.id) % 13);
    }
    // a votive candle beside a corpse that still holds its rank (lit by the module clock)
    function candle(ctx, x, y, s, seed) {
      var cy = y - 16 * s, fl = 0.85 + 0.15 * flick(seed);
      ctx.save(); var sh = ctx.createRadialGradient(x, y, 0, x, y, 10 * s); sh.addColorStop(0, 'rgba(0,0,0,0.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(x, y, 10 * s, 3.5 * s, 0, 0, 7); ctx.fill();
      var cg = ctx.createLinearGradient(x - 4 * s, 0, x + 4 * s, 0); cg.addColorStop(0, '#efe2c4'); cg.addColorStop(0.6, '#c9b48e'); cg.addColorStop(1, '#7a6648');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(x - 4 * s, y); ctx.lineTo(x - 3.6 * s, cy); ctx.quadraticCurveTo(x, cy - 2.5 * s, x + 3.6 * s, cy); ctx.lineTo(x + 4 * s, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(245,232,205,0.9)'; ctx.beginPath(); ctx.ellipse(x - 1.4 * s, cy + 5 * s, 1.3 * s, 3.6 * s, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#2a1a10'; ctx.fillRect(x - 0.6 * s, cy - 3.5 * s, 1.2 * s, 3 * s);
      ctx.globalCompositeOperation = 'lighter'; var gl = ctx.createRadialGradient(x, cy - 7 * s, 0, x, cy - 7 * s, 34 * s); gl.addColorStop(0, 'rgba(255,190,100,' + (0.42 * fl).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, cy - 7 * s, 34 * s, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#ffcf70'; ctx.beginPath(); ctx.ellipse(x, cy - 7 * s, 2.6 * s, 5.4 * s * fl, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff4d0'; ctx.beginPath(); ctx.ellipse(x, cy - 6 * s, 1.1 * s, 2.6 * s * fl, 0, 0, 7); ctx.fill();
      ctx.restore();
    }
    function drawHero(ctx, u, L) {
      var s = L.s, p = toScreen(dispX(u.x), 0), a = actorOf(u), k = u.act ? u.act.t / u.act.dur : 0, hb = u.h * s * L.boost;
      var step = u.act && u.act.kind === 'skill' && u.act.anim !== 'cast' && u.act.anim !== 'guard' && u.act.anim !== 'cheer' ? Math.sin(Math.PI * clamp((k - 0.1) / 0.6, 0, 1)) * 40 * s : 0;
      var x = p.x + step * u.face - u.hurt * u.hurt * 14 * s * u.face;
      if (!u.alive) {   // a fallen hero sinks into a dark heap at its own slot, then fades (never stacked, never left under the living)
        var sink = clamp(u.dead, 0, 1), gone = Math.max(clamp(u.gone || 0, 0, 1), clamp((sink - 0.35) / 0.65, 0, 1)); if (gone >= 1 || !a) return;
        ctx.save(); ctx.globalAlpha *= 1 - gone; ctx.translate(p.x, p.y); ctx.scale(1 - 0.35 * sink, 1 - 0.58 * sink); ctx.translate(-p.x, -p.y);
        if ('filter' in ctx) ctx.filter = 'brightness(' + (1 - 0.6 * sink).toFixed(3) + ') saturate(' + (1 - 0.5 * sink).toFixed(3) + ')';
        a.draw(ctx, p.x, p.y, { h: hb, facing: u.face, flash: 0, light: null, shadow: false }); ctx.restore(); return;
      }
      if (a && a.draw(ctx, x, p.y, { h: hb, facing: u.face, flash: 'auto', light: 'auto', swoosh: false, shadowAlpha: 0.5 })) return;
      ctx.save(); ctx.fillStyle = '#3a3240'; ctx.beginPath(); ctx.ellipse(x, p.y - u.h * s / 2, u.h * s * 0.18, u.h * s * 0.48, 0, 0, 7); ctx.fill(); ctx.restore();
    }

    /* ---------- scenery ---------- */
    function brickTex(k, kind) {
      var key = kind + k; if (cache[key]) return cache[key];
      var T = 256, c = mk(T * k, T * k), g = c.getContext('2d'); g.scale(k, k);
      var room = kind === 'room', bh = room ? 42 : 28, bw = room ? 112 : 64, base = room ? [52, 44, 46] : [44, 37, 36];
      g.fillStyle = 'rgb(14,10,10)'; g.fillRect(0, 0, T, T);
      for (var row = 0; row * bh < T; row++) {
        var off = (row % 2) * bw / 2;
        for (var col = -1; col * bw < T + bw; col++) {
          var x = col * bw + off, y = row * bh, n = noise(col + (row % 2) * 31, row, room ? 5 : 3), v = 0.72 + n * 0.45;
          var gr = g.createLinearGradient(x, y, x, y + bh); var c0 = base.map(function (q) { return Math.round(q * v * 1.25); }), c1 = base.map(function (q) { return Math.round(q * v * 0.7); });
          gr.addColorStop(0, 'rgb(' + c0 + ')'); gr.addColorStop(1, 'rgb(' + c1 + ')'); g.fillStyle = gr;
          var ins = 2.2, rr = 3;
          for (var wrap = -1; wrap <= 1; wrap++) { var xx = x + wrap * T; g.beginPath(); g.roundRect ? g.roundRect(xx + ins, y + ins, bw - ins * 2, bh - ins * 2, rr) : g.rect(xx + ins, y + ins, bw - ins * 2, bh - ins * 2); g.fill();
            g.fillStyle = 'rgba(255,230,200,' + (0.05 + n * 0.05) + ')'; g.fillRect(xx + ins + 1, y + ins, bw - ins * 2 - 2, 1.4); g.fillStyle = gr; }
          // pits, cracks and moss
          for (var q = 0; q < 6; q++) { var px = x + noise(col, row, q + 9) * bw, py = y + noise(row, col, q + 17) * bh; g.fillStyle = 'rgba(0,0,0,' + (0.18 + noise(q, col, row) * 0.2) + ')'; g.fillRect(((px % T) + T) % T, py, 1.6, 1.2); }
          if (noise(col, row, 77) < (room ? 0.22 : 0.12)) { g.fillStyle = 'rgba(70,86,48,0.35)'; g.beginPath(); g.ellipse(((x + bw * 0.3) % T + T) % T, y + bh - 3, bw * 0.28, 4, 0, 0, 7); g.fill(); }
          if (noise(col, row, 51) < 0.1) { g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 0.9; g.beginPath(); var cx0 = ((x + bw * noise(row, col, 3)) % T + T) % T; g.moveTo(cx0, y + 3); g.lineTo(cx0 + 4, y + bh * 0.5); g.lineTo(cx0 - 2, y + bh - 3); g.stroke(); }
        }
      }
      cache[key] = c; return c;
    }
    function floorTex(k, kind) {
      var key = 'floor' + kind + k; if (cache[key]) return cache[key];
      var T = 256, H = 110, c = mk(T * k, H * k), g = c.getContext('2d'); g.scale(k, k);
      g.fillStyle = '#0e0a09'; g.fillRect(0, 0, T, H);
      var rows = [[0, 26, 48], [26, 34, 56], [60, 50, 64]];
      rows.forEach(function (R, ri) { var y = R[0], h = R[1], w = kind === 'room' ? R[2] * 1.4 : R[2], off = ri * 19;
        for (var x = -w; x < T + w; x += w) { var n = noise(Math.round((x + off) / w), ri, kind === 'room' ? 8 : 4), v = 0.65 + n * 0.5, xx = x + off;
          var gr = g.createLinearGradient(0, y, 0, y + h), b = kind === 'room' ? [56, 50, 52] : [50, 42, 38];
          gr.addColorStop(0, 'rgb(' + b.map(function (q) { return Math.round(q * v * (0.75 + ri * 0.15)); }) + ')'); gr.addColorStop(1, 'rgb(' + b.map(function (q) { return Math.round(q * v * 0.5); }) + ')');
          g.fillStyle = gr;
          for (var wrap = -1; wrap <= 1; wrap++) { var x2 = xx + wrap * T; g.beginPath(); g.moveTo(x2 + 2, y + 2); g.lineTo(x2 + w - 2, y + 2); g.lineTo(x2 + w - 2 + ri * 2, y + h - 1.5); g.lineTo(x2 + 2 + ri * 2, y + h - 1.5); g.closePath(); g.fill();
            g.fillStyle = 'rgba(255,220,180,0.07)'; g.fillRect(x2 + 3, y + 2, w - 6, 1.2); g.fillStyle = gr; }
        } });
      cache[key] = c; return c;
    }
    function fillTex(ctx, tex, k, x0, y0, w, h, ox, oy, scale) {   // tile `tex` (made at device scale k) into a screen rect, offset by world ox
      var tw = tex.width / k * scale, th = tex.height / k * scale; if (tw < 1 || th < 1) return;
      var sx = x0 - (((ox * scale) % tw) + tw) % tw;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
      for (var y = y0 - (((oy * scale) % th) + th) % th; y < y0 + h; y += th) for (var x = sx; x < x0 + w; x += tw) ctx.drawImage(tex, Math.floor(x * 8) / 8, Math.floor(y * 8) / 8, tw + 0.5, th + 0.5);
      ctx.restore();
    }
    function regionAt(wx) { if (!S.strip) return 'room'; if (wx < ROOM_W) return 'room'; if (!S.strip.edge) return 'void'; if (wx < ROOM_W + S.strip.n * SEG) return 'corr'; if (wx < S.strip.len) return 'room'; return 'void'; }
    function drawScenery(ctx, L) {
      lastL = L; var V = L.view, s = L.s, k = devK(ctx), cam = camX(), wx0 = cam - L.worldW / 2 - 60, wx1 = cam + L.worldW / 2 + 60;
      var Y = function (wy) { return V.y + (wy + L.top) * s; }, X = function (wx) { return V.x + V.w / 2 + (wx - cam) * s; };
      ctx.fillStyle = '#070505'; ctx.fillRect(V.x, V.y, V.w, V.h);
      // spans of rooms and corridor across the visible range
      var spans = [], rx = S.strip.edge ? ROOM_W + S.strip.n * SEG : null;
      spans.push({ kind: 'room', a: 0, b: ROOM_W });
      if (S.strip.edge) { spans.push({ kind: 'corr', a: ROOM_W, b: rx }); spans.push({ kind: 'room', a: rx, b: rx + ROOM_W }); }
      spans.forEach(function (sp) {
        if (sp.b < wx0 || sp.a > wx1) return;
        var a = Math.max(sp.a, wx0), b = Math.min(sp.b, wx1), x0 = X(a), w = X(b) - x0, room = sp.kind === 'room';
        var tall = L.mode === 'tall', vt = -Math.max(400, L.top), top = room || tall ? vt : -330, wallBot = -36, cgEnd = tall ? vt + 320 : room ? -170 : -220;
        fillTex(ctx, brickTex(k, room ? 'room' : 'corr'), k, x0, Y(top), w, Y(wallBot) - Y(top), a, top, s);
        fillTex(ctx, floorTex(k, room ? 'room' : 'corr'), k, x0, Y(wallBot), w, Y(90) - Y(wallBot), a, 0, s);
        // ceiling: vault darkness, and in the corridor a low ceiling band with beams
        var cg = ctx.createLinearGradient(0, Y(vt), 0, Y(cgEnd)); cg.addColorStop(0, 'rgba(4,2,3,1)'); cg.addColorStop(0.55, 'rgba(4,2,3,0.75)'); cg.addColorStop(1, 'rgba(4,2,3,0)');
        ctx.fillStyle = cg; ctx.fillRect(x0, Y(vt), w, Y(cgEnd) - Y(vt));
        if (!room && !tall) { ctx.fillStyle = '#0a0607'; ctx.fillRect(x0, Y(vt), w, Y(-330) - Y(vt)); }
        if (!room && tall) { var bg2 = ctx.createLinearGradient(0, Y(-362), 0, Y(-330)); bg2.addColorStop(0, '#24170f'); bg2.addColorStop(1, '#0a0607'); ctx.fillStyle = bg2; ctx.fillRect(x0, Y(-362), w, Y(-330) - Y(-362)); ctx.fillStyle = 'rgba(255,210,160,0.12)'; ctx.fillRect(x0, Y(-362), w, 1.5 * s); }
        // wall base: a plinth line and the floor's shadow under the wall
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x0, Y(wallBot), w, 10 * s);
        var pl = ctx.createLinearGradient(0, Y(wallBot - 16), 0, Y(wallBot)); pl.addColorStop(0, '#4a3e38'); pl.addColorStop(1, '#1c1513'); ctx.fillStyle = pl; ctx.fillRect(x0, Y(wallBot - 16), w, 16 * s);
        // floor front fade
        var fg = ctx.createLinearGradient(0, Y(30), 0, Y(90)); fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(1, 'rgba(0,0,0,0.75)'); ctx.fillStyle = fg; ctx.fillRect(x0, Y(30), w, Y(90) - Y(30));
      });
      // architecture: corridor pillars and arches; candles; banners; room windows and braziers; door arches; end walls
      var p, i;
      if (L.mode === 'tall') {   // phones see the upper hall: a gallery of dark lancet niches above the beam line
        var n0 = Math.floor(wx0 / 300) - 1; for (i = n0; i <= n0 + Math.ceil((wx1 - wx0) / 300) + 2; i++) { p = i * 300 + 150; if (p > 40 && p < S.strip.len - 40) niche(ctx, X(p), Y, s, L); }
      }
      if (S.strip.edge) {
        for (p = ROOM_W + 150; p < rx - 100; p += 300) if (p > wx0 - 200 && p < wx1 + 200) pillar(ctx, X(p), Y, s, false);
        for (i = 0; i <= S.strip.n; i++) { p = ROOM_W + i * SEG; if (i > 0 && i < S.strip.n && p > wx0 - 100 && p < wx1 + 100) sconce(ctx, X(p), Y(-205), s, i); }
        for (i = 0; i < S.strip.n; i++) { p = segX(i) + 150; if (noise(i, hashStr(S.strip.edge), 2) < 0.55 && p > wx0 - 100 && p < wx1 + 100) banner(ctx, X(p), Y(-318), s, i); }
        if (ROOM_W > wx0 - 300 && ROOM_W < wx1 + 300) doorArch(ctx, X(ROOM_W), Y, s);
        if (rx > wx0 - 300 && rx < wx1 + 300) doorArch(ctx, X(rx), Y, s);
      }
      [0, rx].forEach(function (r0, ri) { if (r0 == null) return; if (r0 + ROOM_W < wx0 - 200 || r0 > wx1 + 200) return;
        var rid = ri === 0 ? S.room : S.strip.right, boss = rid && S.dg && rid === S.dg.boss;
        if (boss) {   // the boss hall: no window; a pair of great banners and candles on both sides of them
          [420, 880].forEach(function (o, j) { banner(ctx, X(r0 + o), Y(-372), s * 1.25, 40 + j); });
          [230, 650, 1090].forEach(function (o, j) { sconce(ctx, X(r0 + o), Y(-215), s, 50 + j); });
        } else {
          windowArch(ctx, X(r0 + ROOM_W * 0.5), Y, s, ri);
          [260, 880].forEach(function (o, j) { sconce(ctx, X(r0 + o), Y(-215), s, 20 + ri * 2 + j); });
        }
        if (r0 + ROOM_W >= S.strip.len - 1) {   // the strip's last room: its exits are a dark archway in the right wall (the passages the map lists)
          var ax = X(r0 + ROOM_W - 190), aw = 150 * s, at = Y(-300), ab = Y(-30);
          var dg = ctx.createLinearGradient(0, at, 0, ab); dg.addColorStop(0, '#020101'); dg.addColorStop(1, '#0c0807');
          ctx.fillStyle = dg; ctx.beginPath(); ctx.moveTo(ax - aw / 2, ab); ctx.lineTo(ax - aw / 2, at + 40 * s); ctx.quadraticCurveTo(ax, at - 50 * s, ax + aw / 2, at + 40 * s); ctx.lineTo(ax + aw / 2, ab); ctx.closePath(); ctx.fill();
          doorArch(ctx, ax, Y, s);
        }   // rooms are lit by wall candles (nothing stands on the party's floor)
      });
      // floor clutter (rubble, a skull, bones) at seeded spots along the back of the floor, and a slow ground mist
      var t = S.t / 1000;
      ctx.save(); for (var m = 0; m < 3; m++) { var mx = ((t * (8 + m * 5) + m * 400) % 900) - 450; for (var q = -2; q <= 2; q++) { var cxm = V.x + V.w / 2 + (mx + q * 900 - ((cam * (0.9 + m * 0.05)) % 900)) * s;
        var mg = ctx.createRadialGradient(cxm, Y(30), 2, cxm, Y(30), 420 * s); mg.addColorStop(0, 'rgba(120,110,120,0.07)'); mg.addColorStop(1, 'rgba(120,110,120,0)'); ctx.fillStyle = mg; ctx.fillRect(cxm - 420 * s, Y(-40), 840 * s, Y(74) - Y(-40)); } } ctx.restore();
      // the walls at both ends of the strip: the party stops at their faces
      endWall(ctx, X(0), Y, s, -1, S.room === S.dg.start);
      endWall(ctx, X(S.strip.len), Y, s, 1, false);
    }
    function niche(ctx, x, Y, s, L) {
      var w = 74 * s, bot = Y(-420), top = Y(-Math.min(660, L.top - 60)), mid = top + (bot - top) * 0.35;
      ctx.save();
      function arch(dx) { ctx.beginPath(); ctx.moveTo(x - w / 2 - dx, bot); ctx.lineTo(x - w / 2 - dx, mid); ctx.quadraticCurveTo(x - w / 2 - dx, top - dx * 0.4, x, top - dx * 1.2); ctx.quadraticCurveTo(x + w / 2 + dx, top - dx * 0.4, x + w / 2 + dx, mid); ctx.lineTo(x + w / 2 + dx, bot); ctx.closePath(); }
      arch(9 * s); ctx.fillStyle = '#2c231f'; ctx.fill(); ctx.strokeStyle = 'rgba(255,215,170,0.10)'; ctx.lineWidth = 1.5 * s; ctx.stroke();
      arch(0); var g = ctx.createLinearGradient(0, top, 0, bot); g.addColorStop(0, '#040203'); g.addColorStop(1, '#0d0807'); ctx.fillStyle = g; ctx.fill();
      ctx.fillStyle = '#3a2f29'; ctx.fillRect(x - w / 2 - 14 * s, bot, w + 28 * s, 9 * s); ctx.fillStyle = 'rgba(255,220,180,0.12)'; ctx.fillRect(x - w / 2 - 14 * s, bot, w + 28 * s, 1.5 * s);
      ctx.restore();
    }
    function clutter(ctx, x, y, s, n) {
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineJoin = 'round';
      if (n < 0.14) {   // a skull and a bone
        var g = ctx.createRadialGradient(-4, -10, 1, 0, -7, 11); g.addColorStop(0, '#d8ccb0'); g.addColorStop(1, '#5a4e3c'); ctx.fillStyle = g; ctx.strokeStyle = '#120c08'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, -8, 8, Math.PI * 0.9, Math.PI * 2.1); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#120a08'; ctx.beginPath(); ctx.ellipse(-3, -6, 1.8, 2.2, 0, 0, 7); ctx.ellipse(3, -6, 1.8, 2.2, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = '#8a7c62'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(12, -1); ctx.lineTo(34, -4); ctx.stroke();
      } else {           // rubble: a few chipped stones
        for (var i = 0; i < 4; i++) { var rx = (i - 1.5) * 11 + noise(i, n * 100, 1) * 6, rr = 4 + noise(i, n * 100, 2) * 6, gr = ctx.createLinearGradient(rx, -rr * 2, rx, 0);
          gr.addColorStop(0, '#6a5e56'); gr.addColorStop(1, '#221a17'); ctx.fillStyle = gr; ctx.strokeStyle = '#0c0807'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(rx - rr, 0); ctx.lineTo(rx - rr * 0.6, -rr * 1.2); ctx.lineTo(rx + rr * 0.5, -rr * 1.4); ctx.lineTo(rx + rr, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      }
      ctx.restore();
    }
    function pillar(ctx, x, Y, s) {
      var w = 46 * s, top = Y(-330), bot = Y(-30);
      var g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0); g.addColorStop(0, '#5a4c44'); g.addColorStop(0.35, '#3a2f2b'); g.addColorStop(1, '#130e0d');
      ctx.fillStyle = g; ctx.fillRect(x - w / 2, top, w, bot - top);
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; for (var j = 0; j < 9; j++) ctx.fillRect(x - w / 2, top + (j + 0.5) * (bot - top) / 9, w, 1.4 * s);
      // capital and base
      ctx.fillStyle = '#4c403a'; ctx.fillRect(x - w * 0.7, top, w * 1.4, 10 * s); ctx.fillRect(x - w * 0.68, bot - 14 * s, w * 1.36, 14 * s);
      ctx.fillStyle = 'rgba(255,220,180,0.12)'; ctx.fillRect(x - w * 0.7, top, w * 1.4, 2 * s); ctx.fillRect(x - w * 0.68, bot - 14 * s, w * 1.36, 2 * s);
      ctx.fillStyle = '#0c0808'; ctx.fillRect(x - w * 0.7, top + 10 * s, w * 1.4, 3 * s);
    }
    function sconce(ctx, x, y, s, seed) {
      var f = flick(seed * 1.7), r = 230 * s * f;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var g = ctx.createRadialGradient(x, y - 18 * s, 2, x, y - 18 * s, r); g.addColorStop(0, 'rgba(255,170,80,' + (0.30 * f).toFixed(3) + ')'); g.addColorStop(0.35, 'rgba(200,100,40,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
      // iron bracket and dish
      ctx.strokeStyle = '#120b08'; ctx.lineWidth = 4 * s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y + 26 * s); ctx.quadraticCurveTo(x + 14 * s, y + 10 * s, x, y); ctx.stroke();
      ctx.strokeStyle = '#5a4a3c'; ctx.lineWidth = 1.6 * s; ctx.stroke();
      ctx.fillStyle = '#2a201a'; ctx.beginPath(); ctx.ellipse(x, y, 12 * s, 4 * s, 0, 0, 7); ctx.fill();
      // candle stub with wax drips, then the flame
      var cg = ctx.createLinearGradient(x - 5 * s, 0, x + 5 * s, 0); cg.addColorStop(0, '#f0e2c0'); cg.addColorStop(1, '#9a8458'); ctx.fillStyle = cg; ctx.fillRect(x - 5 * s, y - 20 * s, 10 * s, 20 * s);
      ctx.fillStyle = '#efe0bc'; ctx.beginPath(); ctx.ellipse(x - 3 * s, y - 8 * s, 2 * s, 5 * s, 0, 0, 7); ctx.fill();
      flame(ctx, x, y - 21 * s, 11 * s * f, seed);
    }
    function flame(ctx, x, y, h, seed) {
      var t = S ? S.t / 1000 : 0, sway = Math.sin(t * 7 + seed) * h * 0.12;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var g = ctx.createRadialGradient(x, y - h * 0.4, 0, x, y - h * 0.4, h * 2.4); g.addColorStop(0, 'rgba(255,200,120,0.55)'); g.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - h * 0.4, h * 2.4, 0, 7); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ff9a3c'; ctx.beginPath(); ctx.moveTo(x - h * 0.42, y); ctx.quadraticCurveTo(x - h * 0.4, y - h * 0.7, x + sway, y - h * 1.6); ctx.quadraticCurveTo(x + h * 0.42, y - h * 0.7, x + h * 0.42, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.moveTo(x - h * 0.2, y); ctx.quadraticCurveTo(x - h * 0.2, y - h * 0.5, x + sway * 0.6, y - h); ctx.quadraticCurveTo(x + h * 0.2, y - h * 0.5, x + h * 0.2, y); ctx.closePath(); ctx.fill();
    }
    function banner(ctx, x, y, s, seed) {
      var w = 56 * s, h = 150 * s, t = S.t / 1000, sw = Math.sin(t * 0.9 + seed) * 3 * s;
      ctx.strokeStyle = '#1a120e'; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.moveTo(x - w * 0.62, y); ctx.lineTo(x + w * 0.62, y); ctx.stroke();
      ctx.fillStyle = '#b08a44'; ctx.beginPath(); ctx.arc(x - w * 0.62, y, 3.5 * s, 0, 7); ctx.arc(x + w * 0.62, y, 3.5 * s, 0, 7); ctx.fill();
      var g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0); g.addColorStop(0, '#5a0c12'); g.addColorStop(0.4, '#3e070b'); g.addColorStop(1, '#170204');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - w / 2, y + 2 * s);
      ctx.lineTo(x + w / 2, y + 2 * s); ctx.lineTo(x + w / 2 + sw, y + h); ctx.lineTo(x + w * 0.22 + sw, y + h - 12 * s); ctx.lineTo(x + w * 0.02 + sw, y + h + 6 * s); ctx.lineTo(x - w * 0.24 + sw, y + h - 14 * s); ctx.lineTo(x - w / 2 + sw, y + h - 2 * s); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(201,160,74,0.75)'; ctx.lineWidth = 1.4 * s; ctx.strokeRect(x - w * 0.36, y + 12 * s, w * 0.72, h * 0.62);
      // an original sigil: a chalice under a star
      ctx.fillStyle = 'rgba(214,176,96,0.88)'; ctx.beginPath(); ctx.moveTo(x - 13 * s, y + 40 * s); ctx.quadraticCurveTo(x - 12 * s, y + 66 * s, x, y + 68 * s); ctx.quadraticCurveTo(x + 12 * s, y + 66 * s, x + 13 * s, y + 40 * s); ctx.closePath(); ctx.fill();
      ctx.fillRect(x - 2 * s, y + 67 * s, 4 * s, 16 * s); ctx.beginPath(); ctx.ellipse(x, y + 86 * s, 11 * s, 3.5 * s, 0, 0, 7); ctx.fill();
      ctx.beginPath(); for (var q = 0; q < 10; q++) { var ang = -Math.PI / 2 + q * Math.PI / 5, rr = q % 2 ? 3 * s : 7 * s; ctx.lineTo(x + Math.cos(ang) * rr, y + 28 * s + Math.sin(ang) * rr); } ctx.closePath(); ctx.fill();
    }
    function doorArch(ctx, x, Y, s) {
      var w = 150 * s, top = Y(-330), bot = Y(-30), th = 34 * s;
      ctx.save();
      // the opening is a dim recess (it hides where the room's wall meets the corridor's)
      var rg = ctx.createLinearGradient(0, top - 50 * s, 0, bot); rg.addColorStop(0, 'rgba(6,3,3,0.96)'); rg.addColorStop(1, 'rgba(14,9,8,0.82)'); ctx.fillStyle = rg;
      ctx.beginPath(); ctx.moveTo(x - w / 2, bot); ctx.lineTo(x - w / 2, top + 40 * s); ctx.quadraticCurveTo(x, top - 50 * s, x + w / 2, top + 40 * s); ctx.lineTo(x + w / 2, bot); ctx.closePath(); ctx.fill();
      var g = ctx.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, '#2a211d'); g.addColorStop(0.5, '#5a4a40'); g.addColorStop(1, '#2a211d');
      ctx.fillStyle = g;
      ctx.fillRect(x - w / 2 - th, top, th, bot - top); ctx.fillRect(x + w / 2, top, th, bot - top);
      ctx.beginPath(); ctx.moveTo(x - w / 2 - th, top + 40 * s); ctx.quadraticCurveTo(x, top - 50 * s, x + w / 2 + th, top + 40 * s); ctx.lineTo(x + w / 2 + th, top); ctx.lineTo(x - w / 2 - th, top); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.5 * s; for (var j = 1; j < 8; j++) { var yy = top + j * (bot - top) / 8; ctx.beginPath(); ctx.moveTo(x - w / 2 - th, yy); ctx.lineTo(x - w / 2, yy); ctx.moveTo(x + w / 2, yy); ctx.lineTo(x + w / 2 + th, yy); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,220,170,0.14)'; ctx.fillRect(x - w / 2 - th, top, 3 * s, bot - top); ctx.fillRect(x + w / 2, top, 3 * s, bot - top);
      // keystone
      ctx.fillStyle = '#6a584c'; ctx.beginPath(); ctx.moveTo(x - 14 * s, top - 4 * s); ctx.lineTo(x + 14 * s, top - 4 * s); ctx.lineTo(x + 10 * s, top + 22 * s); ctx.lineTo(x - 10 * s, top + 22 * s); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    function windowArch(ctx, x, Y, s, seed) {
      var w = 130 * s, top = Y(-360), bot = Y(-150);
      ctx.save();
      ctx.beginPath(); ctx.moveTo(x - w / 2, bot); ctx.lineTo(x - w / 2, top + w * 0.5); ctx.quadraticCurveTo(x - w / 2, top, x, top - w * 0.15); ctx.quadraticCurveTo(x + w / 2, top, x + w / 2, top + w * 0.5); ctx.lineTo(x + w / 2, bot); ctx.closePath();
      ctx.fillStyle = '#16110f'; ctx.fill(); ctx.lineWidth = 10 * s; ctx.strokeStyle = '#3c302a'; ctx.stroke(); ctx.lineWidth = 2 * s; ctx.strokeStyle = 'rgba(255,220,170,0.15)'; ctx.stroke();
      ctx.clip();
      var g = ctx.createLinearGradient(0, top, 0, bot); g.addColorStop(0, '#3e5470'); g.addColorStop(1, '#141c28'); ctx.fillStyle = g; ctx.fillRect(x - w, top - w, w * 2, bot - top + w * 2);
      // glass panes (leaded), a moon glow
      ctx.fillStyle = 'rgba(220,235,255,0.25)'; ctx.beginPath(); ctx.arc(x + w * 0.18, top + w * 0.35, w * 0.16, 0, 7); ctx.fill();
      ctx.strokeStyle = '#0c0a0a'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(x, top - w); ctx.lineTo(x, bot); for (var j = 1; j < 5; j++) { ctx.moveTo(x - w, top + j * (bot - top) / 5); ctx.lineTo(x + w, top + j * (bot - top) / 5); } ctx.stroke();
      ctx.beginPath(); ctx.arc(x, top + w * 0.42, w * 0.22, 0, 7); ctx.stroke();
      ctx.restore();
      // cold light on the floor under the window
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; var fg = ctx.createRadialGradient(x, Y(10), 2, x, Y(10), w * 1.5); fg.addColorStop(0, 'rgba(90,120,170,0.16)'); fg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = fg; ctx.fillRect(x - w * 1.6, Y(-40), w * 3.2, Y(70) - Y(-40)); ctx.restore();
    }
    function brazier(ctx, x, y, s, seed) {
      var img = art && art.sprites && art.sprites.brazier, h = 96 * s, f = flick(seed * 2.3 + 1); if (!img) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; var r = 300 * s * f, g = ctx.createRadialGradient(x, y - h, 4, x, y - h, r); g.addColorStop(0, 'rgba(255,150,60,' + (0.34 * f).toFixed(3) + ')'); g.addColorStop(0.4, 'rgba(190,80,30,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - h - r, r * 2, r * 2); ctx.restore();
      if (img) { var w = img.width * h / img.height; ctx.save(); ctx.translate(x, y + 4 * s); var sq = 1 + 0.03 * (f - 0.9); ctx.scale(1, 1); ctx.drawImage(img, -w / 2, -h, w, h);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.18 + 0.14 * (f - 0.82) / 0.18; ctx.beginPath(); ctx.rect(-w / 2, -h, w, h * 0.5); ctx.clip(); ctx.drawImage(img, -w / 2, -h * sq, w, h); ctx.restore(); }
    }
    function endWall(ctx, x, Y, s, dir, gateOut) {
      // a solid pier with a sealed iron door: the strip ends here and so does the walking
      var w = 260 * s, x0 = dir < 0 ? x - w : x, top = Y(-Math.max(400, lastL.top)), bot = Y(90), k = devK(ctx);
      ctx.fillStyle = '#0d0909'; ctx.fillRect(x0, top, w, bot - top);
      fillTex(ctx, brickTex(k, 'room'), k, x0, top, w, bot - top, 37, 0, s * 1.15); ctx.fillStyle = 'rgba(8,5,6,0.62)'; ctx.fillRect(x0, top, w, bot - top);
      var face = dir < 0 ? x : x, g = ctx.createLinearGradient(face - dir * 30 * s, 0, face, 0); g.addColorStop(0, '#0d0909'); g.addColorStop(1, '#3a2e29');
      ctx.fillStyle = g; ctx.fillRect(Math.min(face, face - dir * 30 * s), top, 30 * s, bot - top);
      ctx.fillStyle = 'rgba(255,215,170,0.18)'; ctx.fillRect(face - (dir < 0 ? 2 * s : 0), top, 2 * s, bot - top);
      // door in the face
      var dw = 26 * s, dx = dir < 0 ? face - dw - 4 * s : face + 4 * s, dt = Y(-250), db = Y(-36);
      ctx.fillStyle = '#1e1410'; ctx.fillRect(dx, dt, dw, db - dt);
      ctx.strokeStyle = '#5a4636'; ctx.lineWidth = 2 * s; ctx.strokeRect(dx, dt, dw, db - dt);
      ctx.fillStyle = '#8a6a3c'; for (var j = 0; j < 5; j++) { ctx.beginPath(); ctx.arc(dx + dw / 2, dt + (j + 0.5) * (db - dt) / 5, 2.4 * s, 0, 7); ctx.fill(); }
    }
    function drawProps(ctx, L) {
      var s = L.s;
      if (S.strip.edge) for (var i = 0; i < S.strip.n; i++) {
        var sg = segAt(i), ev = sg.ev, x = toScreen(segX(i) + 40, 0);
        if (ev.kind === 'curio') curio(ctx, C.curios[ev.curio], x.x, x.y, s, sg.done);
        if (ev.kind === 'trap' && (sg.seen || sg.scouted) && !S.battle) trap(ctx, C.traps[ev.trap], x.x, x.y, s, sg.done);
      }
      // the next room's curio (and the current room's opened one)
      [[S.room, 700], [S.strip.right, ROOM_W + S.strip.n * SEG + 700]].forEach(function (q) { if (!q[0]) return; var r = roomById(S.dg.rooms, q[0]); if (r.ev.kind !== 'curio') return; if (q[0] === S.room && q[1] === 700 && S.strip.right === q[0]) return;
        var p = toScreen(q[1] + 140, -34); curio(ctx, C.curios[r.ev.curio], p.x, p.y, s * 0.82, r.done); });   // a room's curio stands at the back of the floor
    }
    // curios are painted props (demo-kit and painted-impasto art); a searched one is drawn darker (its glow gone)
    var LOOK = { crates: { id: 'crates', h: 112 }, crystal: { id: 'crystal', h: 104 }, campfire: { id: 'campfire', h: 96 }, lamp: { id: 'lamp', off: 'lamp-off', h: 196 }, stone: { id: 'stone', h: 110 } };
    function curio(ctx, cu, x, y, s, opened) {
      if (!cu || !art || !art.sprites) return; var L = LOOK[cu.look] || LOOK.crates, img = (opened && L.off && art.sprites[L.off]) || art.sprites[L.id]; if (!img) return;
      var h = L.h * s, w = img.width * h / img.height;
      ctx.save(); var sh = ctx.createRadialGradient(x, y, 1, x, y, w * 0.6); sh.addColorStop(0, 'rgba(0,0,0,0.6)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(x, y + 2 * s, w * 0.6, 10 * s, 0, 0, 7); ctx.fill();
      if (opened && !L.off && 'filter' in ctx) ctx.filter = 'brightness(0.55) saturate(0.6)';
      ctx.drawImage(img, x - w / 2, y - h + 3 * s, w, h); ctx.restore();
      if (!opened && cu.look === 'campfire') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; var f = flick(7), g = ctx.createRadialGradient(x, y - h * 0.35, 2, x, y - h * 0.35, 150 * s); g.addColorStop(0, 'rgba(255,150,60,' + (0.3 * f).toFixed(3) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - 150 * s, y - h - 150 * s, 300 * s, 300 * s); ctx.restore(); }
      if (!opened && cu.look === 'lamp') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; var f2 = flick(3), g2 = ctx.createRadialGradient(x + w * 0.22, y - h * 0.7, 2, x + w * 0.22, y - h * 0.7, 120 * s); g2.addColorStop(0, 'rgba(255,190,100,' + (0.32 * f2).toFixed(3) + ')'); g2.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g2; ctx.fillRect(x - 130 * s, y - h - 60 * s, 300 * s, 260 * s); ctx.restore(); }
      if (!opened && cu.needs) {   // a padlock glint on a locked cache
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; var gl = ctx.createRadialGradient(x, y - h * 0.45, 0, x, y - h * 0.45, 18 * s); gl.addColorStop(0, 'rgba(255,220,140,' + (0.35 + 0.2 * Math.sin(S.t / 300)).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gl; ctx.fillRect(x - 20 * s, y - h * 0.45 - 20 * s, 40 * s, 40 * s); ctx.restore(); }
    }
    // traps are effects, not props: a taut wire glinting across the floor, or gas seeping from a crack
    function trap(ctx, tr, x, y, s, sprung) {
      if (!tr) return; var t = S.t / 1000; ctx.save();
      if (tr.look === 'spikes') {
        if (!sprung) { ctx.strokeStyle = 'rgba(210,200,180,0.55)'; ctx.lineWidth = 1.2 * s; ctx.beginPath(); ctx.moveTo(x - 70 * s, y - 14 * s); ctx.lineTo(x + 70 * s, y - 10 * s); ctx.stroke();
          var gx = x - 70 * s + ((t * 60) % 140) * s; ctx.globalCompositeOperation = 'lighter'; var g = ctx.createRadialGradient(gx, y - 12 * s, 0, gx, y - 12 * s, 7 * s); g.addColorStop(0, 'rgba(255,240,200,0.9)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(gx - 8 * s, y - 20 * s, 16 * s, 16 * s); }
      } else if (!sprung) {
        for (var j = 0; j < 6; j++) { var k = ((t * 0.45 + j / 6) % 1), px = x + Math.sin(j * 2.1 + t * 0.8) * 24 * s, py = y - 4 * s - k * 120 * s, r = (12 + 40 * k) * s;
          var g2 = ctx.createRadialGradient(px, py, 0, px, py, r); g2.addColorStop(0, 'rgba(140,185,90,' + (0.5 * (1 - k)).toFixed(3) + ')'); g2.addColorStop(1, 'rgba(140,185,90,0)'); ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill(); }
      }
      ctx.restore();
    }
    function drawFx(ctx, L) {
      var s = L.s;
      S.fx.forEach(function (f) {
        var k = f.t / f.dur;
        if (f.kind === 'torch') { var hs = S.heroes.filter(function (h) { return h.alive; }); var p = toScreen(hs.length ? hs[0].x : S.px, -120); ctx.save(); ctx.globalCompositeOperation = 'lighter'; var r = (120 + 240 * k) * s, g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, r); g.addColorStop(0, 'rgba(255,190,100,' + (0.45 * (1 - k)).toFixed(3) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill(); ctx.restore(); }
        if (f.kind === 'open' || f.kind === 'disarm') { var q = toScreen(f.x + 40, -60); ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (var i = 0; i < 10; i++) { var a = i * 0.63 + 0.4, d = (20 + 60 * k) * s; ctx.fillStyle = 'rgba(255,215,130,' + (0.8 * (1 - k)).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d * 0.7 - 30 * k * s, (3 - 2 * k) * s + 0.5, 0, 7); ctx.fill(); } ctx.restore(); }
        if (f.kind === 'trap') trapFx(ctx, f, k, s);
      });
    }

    // a sprung trap: iron spikes punch up under the lead hero with a burst of grit, or a gas vent bursts into a choking green cloud
    function trapFx(ctx, f, k, s) {
      var hx = f.hx != null ? f.hx : f.x + 40, p = toScreen(dispX(hx), 0); ctx.save();
      if (f.look === 'spikes') {
        var up = k < 0.12 ? k / 0.12 : k < 0.55 ? 1 : Math.max(0, 1 - (k - 0.55) / 0.3);
        for (var j = -4; j <= 4; j++) { var sx = p.x + j * 13 * s, hh = (46 + (j % 2 ? 10 : 0)) * s * up; if (hh < 1) continue;
          var g = ctx.createLinearGradient(sx - 5 * s, 0, sx + 5 * s, 0); g.addColorStop(0, '#9a948c'); g.addColorStop(0.5, '#4a4642'); g.addColorStop(1, '#1a1816');
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx - 5 * s, p.y + 4 * s); ctx.lineTo(sx, p.y + 4 * s - hh); ctx.lineTo(sx + 5 * s, p.y + 4 * s); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,235,200,0.5)'; ctx.fillRect(sx - 0.6 * s, p.y + 4 * s - hh, 1.2 * s, hh * 0.5); }
        for (var q = 0; q < 14; q++) { var a = -Math.PI * (0.1 + 0.8 * noise(q, 3, 7)), d = (20 + 90 * k) * s * (0.6 + noise(q, 5, 1)); ctx.fillStyle = 'rgba(150,130,110,' + (0.8 * (1 - k)).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * d, p.y - 6 * s + Math.sin(a) * d * 0.8 + 60 * k * k * s, (2.6 - 1.6 * k) * s, 0, 7); ctx.fill(); }
      } else {
        for (var i = 0; i < 16; i++) { var kk = clamp(k * 1.3 - noise(i, 4, 4) * 0.25, 0, 1), px = p.x + (i - 7.5) * 30 * s + Math.sin(i * 1.7 + k * 4) * 16 * s, py = p.y - 30 * s - kk * (50 + 110 * noise(i, 2, 9)) * s, r = (36 + 80 * kk) * s;
          var g2 = ctx.createRadialGradient(px, py, 0, px, py, r); g2.addColorStop(0, 'rgba(150,200,90,' + (0.7 * Math.sin(Math.PI * Math.min(1, kk * 1.05))).toFixed(3) + ')'); g2.addColorStop(0.6, 'rgba(120,170,70,' + (0.3 * Math.sin(Math.PI * Math.min(1, kk * 1.05))).toFixed(3) + ')'); g2.addColorStop(1, 'rgba(110,150,70,0)');
          ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill(); }
      }
      ctx.restore();
    }
    /* ---------- world pass ---------- */
    function anchor(id) {
      if (!S || !lastL) return null; var u = null, i;
      for (i = 0; i < S.heroes.length; i++) if (S.heroes[i].id === id) u = S.heroes[i];
      if (!u && S.battle) u = S.battle.units[id];
      if (!u) return null; var s = lastL.s, p = toScreen(dispX(u.x), 0), h = u.h * s * lastL.boost, top = p.y - h - (u.hover || 0) * s;
      var RB = !u.alive && u.corpse && clamp(u.dead, 0, 1) >= 1 ? remainsBox(u, lastL) : null;
      if (RB) { h = Math.max(RB.oh + 4 * s, 40 * s); top = p.y - h; var h0 = u.h * s * lastL.boost; return { x: p.x, y: p.y - h / 2, cy: p.y - h / 2, footY: p.y, top: top, left: p.x - h0 * 0.22, w: h0 * 0.44, h: h, dead: false, side: u.side, remains: true }; }   // same width as standing (A-24 sizes its rings from it in update)
      return { x: p.x, y: p.y - h / 2 - (u.hover || 0) * s, cy: p.y - h / 2, footY: p.y, top: top, left: p.x - h * 0.22, w: h * 0.44, h: h, dead: !u.alive && !u.corpse, side: u.side };
    }
    function unitRects() { return units().filter(function (u) { return u.alive; }).map(function (u) { var a = anchor(u.id); return a ? { id: u.id, x: a.left, y: a.top, w: a.w, h: a.footY - a.top, side: u.side } : null; }).filter(Boolean); }
    function drawWorld(ctx, L) {
      if (!S) return; lastL = L; lastView = L.view; uiRects = [];
      ctx.save(); ctx.beginPath(); ctx.rect(L.view.x, L.view.y, L.view.w, L.view.h); ctx.clip();
      try {
        drawScenery(ctx, L); drawProps(ctx, L);
        var b = S.battle;
        if (b) { b.anchorFn = anchor; b.uiRectsFn = function () { return uiRects; }; b.F.rp.set({ ui: rankUi() }); b.F.rp.drawGround(ctx); }
        var list = units();
        // the fallen first (behind the living), then the living
        list.filter(function (u) { return !u.alive && (u.gone || 0) < 1; }).forEach(function (u) { if (u.side === 'b') drawFoe(ctx, u, L); else drawHero(ctx, u, L); });
        list.filter(function (u) { return u.side === 'b' && u.alive; }).forEach(function (u) { drawFoe(ctx, u, L); });
        list.filter(function (u) { return u.side === 'a' && u.alive; }).sort(function (x, y) { return y.rank - x.rank; }).forEach(function (u) { drawHero(ctx, u, L); });
        drawFx(ctx, L);
      } catch (e) { stats.drawErrors++; if (stats.drawErrors < 4 && root.console) console.error('expedition-crawl draw:', e); }
      ctx.restore();
    }
    // the built-in darkness: the torch light around the party (the HUD is never darkened: it is drawn after this)
    function drawDark(ctx, L) {
      if (!S || P.light === 'off') return; L = L || lastL; var V = L.view, l = S.light / 100;
      var c = S.battle ? toScreen(S.battle.bx, -110) : toScreen(S.px - SP * 1.4, -110), r0 = V.w * (0.12 + 0.2 * l), r1 = V.w * (0.42 + 0.5 * l), a = 0.38 + 0.5 * (1 - l);
      ctx.save(); ctx.beginPath(); ctx.rect(V.x, V.y, V.w, V.h); ctx.clip();
      var g = ctx.createRadialGradient(c.x, c.y, r0, c.x, c.y, r1); g.addColorStop(0, 'rgba(3,1,2,0)'); g.addColorStop(1, 'rgba(3,1,2,' + a.toFixed(3) + ')');
      ctx.fillStyle = g; ctx.fillRect(V.x, V.y, V.w, V.h); ctx.restore();
    }
