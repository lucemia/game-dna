
    /* ================================================================== drawing (all in code; sprites cached at device px)
       drawWorld(ctx): field px 0..360 x 0..640 (the host translates to the field and clips); bullets are A-08's draw.
       drawFieldUI(ctx): banners, boss bar, pop-up texts (field px). drawHUD(ctx, layout): panels around the field (host px). */
    function attachDraw(inst) {
      var hasDoc = typeof document !== 'undefined' && !!document.createElement;
      function canvas(w, h) { if (!hasDoc) return null; var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
      var FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif', NUMF = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
      try { var SK = root.GameDNA_Skin && o.skin != null && o.skin !== false ? root.GameDNA_Skin.resolve(o.skin) : null; if (SK && SK.fonts && SK.fonts.ui && !SK.pixel) FONT = SK.fonts.ui; } catch (e) { }
      var cache = {}, cacheN = 0, devNow = 1, lastLayout = null, uiR = [], hudR = [];
      function devOf(ctx) { var m = ctx.getTransform ? ctx.getTransform() : null; return m ? Math.max(0.5, Math.round(Math.sqrt(m.a * m.a + m.b * m.b) * 4) / 4) : 1; }
      /* a cached sprite: painter(g) draws around (0, 0) in logical px; blitted 1:1 on device px */
      function spr(key, w, h, painter) {
        var k = key + '@' + devNow, c = cache[k];
        if (c === undefined) {
          if (cacheN > 900) { cache = {}; cacheN = 0; }
          var cv = canvas(w * devNow + 4, h * devNow + 4);
          if (cv) { var g = cv.getContext('2d'); g.translate(cv.width / 2, cv.height / 2); g.scale(devNow, devNow); try { painter(g); } catch (e) { } }
          c = cache[k] = cv ? { c: cv, w: cv.width / devNow, h: cv.height / devNow } : null; cacheN++;
        }
        return c;
      }
      function blit(ctx, s, x, y, alpha) {
        if (!s) return;
        var m = ctx.getTransform(), dx = m.a * x + m.c * y + m.e, dy = m.b * x + m.d * y + m.f;
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); if (alpha != null) ctx.globalAlpha *= alpha;
        ctx.drawImage(s.c, Math.round(dx - s.c.width / 2), Math.round(dy - s.c.height / 2)); ctx.restore();
      }
      /* white silhouette of a sprite (hit flash: drawn OVER the opaque sprite, never instead of it) */
      function whiteOf(key, s) {
        return spr(key + '#w', s.w - 4 / devNow, s.h - 4 / devNow, function (g) {
          g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(s.c, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, s.c.width, s.c.height);
        });
      }
      /* screen-space light: top-left bright, bottom-right dark, applied after the geometry is rotated (so the light never turns) */
      function light(g, w, h, k) {
        k = k == null ? 1 : k;
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop';
        var W2 = g.canvas.width, H2 = g.canvas.height, lg = g.createLinearGradient(0, 0, W2, H2);
        lg.addColorStop(0, 'rgba(255,255,240,' + 0.34 * k + ')'); lg.addColorStop(0.45, 'rgba(255,255,255,0)'); lg.addColorStop(0.62, 'rgba(0,0,20,0)'); lg.addColorStop(1, 'rgba(10,6,30,' + 0.42 * k + ')');
        g.fillStyle = lg; g.fillRect(0, 0, W2, H2); g.restore();
      }
      function poly(g, pts, close) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); if (close !== false) g.closePath(); }
      function mirrorPts(half) { var out = half.slice(), i; for (i = half.length - 2; i >= 0; i -= 2) out.push(-half[i], half[i + 1]); return out; }
      function outlineFill(g, pts, fill, line, lw) { poly(g, pts); g.lineJoin = 'round'; g.strokeStyle = line; g.lineWidth = lw || 2; g.stroke(); g.fillStyle = fill; g.fill(); }
      function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
      function grad(g, x0, y0, x1, y1, stops) { var lg = g.createLinearGradient(x0, y0, x1, y1); for (var i = 0; i < stops.length; i += 2) lg.addColorStop(stops[i], stops[i + 1]); return lg; }
      function rgrad(g, x, y, r0, r1, stops) { var rg = g.createRadialGradient(x, y, r0, x, y, r1); for (var i = 0; i < stops.length; i += 2) rg.addColorStop(stops[i], stops[i + 1]); return rg; }

      /* ---------------------------------------------------------------- the player's ship (nose up), bank -1..1 */
      function paintShip(g, bank) {
        var bl = 1 - 0.55 * Math.max(0, -bank), br = 1 - 0.55 * Math.max(0, bank), sh = bank * 2.4;
        var INK = '#101a33';
        /* wings (each side scaled by its bank) */
        [[-1, bl], [1, br]].forEach(function (sd) {
          var s = sd[0], k = sd[1];
          g.save(); g.translate(sh * 0.4, 0); g.scale(k, 1);
          var wing = [s * 3, -3, s * 17, 8, s * 17.5, 12.5, s * 12, 13, s * 4, 10];
          outlineFill(g, wing, grad(g, 0, -3, 0, 13, [0, '#f4f8fb', 1, '#b9c8d6']), INK, 2.2);
          poly(g, [s * 9, 5, s * 16.6, 10, s * 16.8, 12.2, s * 11.5, 12.4]); g.fillStyle = '#21c6c0'; g.fill();
          g.strokeStyle = 'rgba(16,26,51,0.35)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(s * 6, 2); g.lineTo(s * 12, 11.5); g.stroke();
          poly(g, [s * 3, -12, s * 7.5, -7, s * 3.5, -6]); g.fillStyle = '#d6e1ea'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
          poly(g, [s * 4, 11, s * 7.5, 18.5, s * 5.5, 19, s * 3, 14]); g.fillStyle = '#2a3c5e'; g.fill(); g.stroke();
          g.restore();
        });
        g.save(); g.translate(sh * 0.6, 0);
        /* fuselage */
        var body = [0, -20, 3.2, -14, 4.6, -4, 5, 9, 3.6, 16, -3.6, 16, -5, 9, -4.6, -4, -3.2, -14];
        outlineFill(g, body, grad(g, -5, 0, 5, 0, [0, '#ffffff', 0.55, '#e2eaf1', 1, '#9fb1c4']), INK, 2.2);
        poly(g, [-1.2, -18, 1.2, -18, 1.4, 6, -1.4, 6]); g.fillStyle = '#1fbfb8'; g.fill();
        /* nozzles */
        g.fillStyle = '#26324a'; g.fillRect(-3.8, 14.5, 3, 3.5); g.fillRect(0.8, 14.5, 3, 3.5);
        g.fillStyle = '#ffcf6a'; g.fillRect(-3.3, 17, 2, 1.2); g.fillRect(1.3, 17, 2, 1.2);
        /* cockpit */
        g.beginPath(); g.ellipse(0, -8.5, 2.6, 5.6, 0, 0, TAU); g.fillStyle = grad(g, 0, -14, 0, -3, [0, '#9ff6ff', 0.4, '#2a7ea8', 1, '#0c2140']); g.fill();
        g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
        g.beginPath(); g.ellipse(-0.9, -10.5, 0.8, 2.2, 0, 0, TAU); g.fillStyle = 'rgba(255,255,255,0.85)'; g.fill();
        g.restore();
      }
      function shipSprite(bank) { var q = Math.round(clamp(bank, -1, 1) * 2) / 2; return spr('ship' + q, 44, 46, function (g) { paintShip(g, q); light(g, 44, 46, 0.7); }); }

      /* ---------------------------------------------------------------- enemies (geometry nose UP, rotated to the heading) */
      function tintOf(def, key, dflt) { return def && def.tint && def.tint[key] ? def.tint[key] : dflt; }
      var LOOK = {
        dart: function (g, def) {
          var INK = '#1d0f14', body = tintOf(def, 'body', '#c4342c'), trim = tintOf(def, 'trim', '#f2b33c');
          outlineFill(g, [0, -13, 3, -6, 13, 3, 12, 6, 4, 4, 3, 11, -3, 11, -4, 4, -12, 6, -13, 3, -3, -6], grad(g, -13, 0, 13, 0, [0, body, 0.5, '#e86a4a', 1, body]), INK, 2);
          poly(g, [3, -6, 12.6, 3, 12, 5, 4, 2]); g.fillStyle = trim; g.fill();
          poly(g, [-3, -6, -12.6, 3, -12, 5, -4, 2]); g.fill();
          g.fillStyle = '#3a1d24'; poly(g, [-3, 4, 3, 4, 2.5, 10, -2.5, 10]); g.fill();
          g.beginPath(); g.ellipse(0, -4, 1.8, 3.6, 0, 0, TAU); g.fillStyle = grad(g, 0, -8, 0, 0, [0, '#ffe9a0', 1, '#b86a10']); g.fill(); g.strokeStyle = INK; g.lineWidth = 0.8; g.stroke();
        },
        hornet: function (g, def) {
          var INK = '#1b1408', body = tintOf(def, 'body', '#e0a526'), trim = tintOf(def, 'trim', '#2a2016');
          /* wings: pale membranes with veins (opaque) */
          [-1, 1].forEach(function (s) {
            g.beginPath(); g.ellipse(s * 8, -1, 8, 4.2, s * 0.5, 0, TAU); g.fillStyle = grad(g, s * 2, -4, s * 14, 3, [0, '#f1e9ff', 1, '#b6a6d8']); g.fill(); g.strokeStyle = '#2e2448'; g.lineWidth = 1.4; g.stroke();
            g.strokeStyle = 'rgba(75,63,107,0.55)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(s * 2, -1); g.lineTo(s * 14, -3); g.moveTo(s * 4, 0); g.lineTo(s * 12, 2); g.stroke();
          });
          /* thorax and striped abdomen */
          g.beginPath(); g.ellipse(0, 5, 4.6, 7.5, 0, 0, TAU); g.fillStyle = body; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke();
          g.save(); g.clip(); g.fillStyle = trim; g.fillRect(-6, 3, 12, 2); g.fillRect(-6, 7.5, 12, 2); g.restore();
          g.beginPath(); g.moveTo(-1, 12); g.lineTo(0, 15.5); g.lineTo(1, 12); g.fillStyle = INK; g.fill();
          g.beginPath(); g.ellipse(0, -4, 4, 4.6, 0, 0, TAU); g.fillStyle = grad(g, 0, -9, 0, 0, [0, '#ffd772', 1, '#b97a14']); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke();
          g.beginPath(); g.ellipse(0, -9, 3.2, 2.6, 0, 0, TAU); g.fillStyle = '#2a2016'; g.fill(); g.stroke();
          g.fillStyle = '#ff5a3a'; g.beginPath(); g.arc(-1.5, -9.6, 0.9, 0, TAU); g.arc(1.5, -9.6, 0.9, 0, TAU); g.fill();
          g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(-1.2, -11.2); g.lineTo(-3, -14); g.moveTo(1.2, -11.2); g.lineTo(3, -14); g.stroke();
        },
        gunship: function (g, def) {
          var INK = '#121218', body = tintOf(def, 'body', '#4a4f5e'), trim = tintOf(def, 'trim', '#c13a30');
          outlineFill(g, mirrorPts([0, -26, 8, -22, 10, -10, 33, -2, 35, 6, 30, 9, 11, 9, 9, 22, 4, 28]), grad(g, 0, -26, 0, 28, [0, '#6b7284', 1, body]), INK, 2.4);
          [-1, 1].forEach(function (s) {
            [16, 26].forEach(function (x) {
              rr(g, s * x - 3.5, -9, 7, 17, 3); g.fillStyle = grad(g, s * x - 3, 0, s * x + 3, 0, [0, '#5c6273', 1, '#2b2e38']); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke();
              g.fillStyle = '#2b1a18'; g.fillRect(s * x - 2.5, 7, 5, 2.5);
            });
            poly(g, [s * 10, -8, s * 33, 0, s * 33, 3, s * 10, -2]); g.fillStyle = trim; g.fill();
          });
          rr(g, -7, -20, 14, 34, 5); g.fillStyle = grad(g, -7, 0, 7, 0, [0, '#80889a', 1, '#3b404d']); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke();
          g.strokeStyle = 'rgba(10,10,20,0.45)'; g.lineWidth = 0.7; for (var i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-6, -12 + i * 7); g.lineTo(6, -12 + i * 7); g.stroke(); }
          g.beginPath(); g.arc(0, -20, 3.2, 0, TAU); g.fillStyle = '#ffb347'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
        },
        pod: function (g, def) {
          var INK = '#1a1408', body = tintOf(def, 'body', '#d9a640'), glow = tintOf(def, 'glow', '#7dffb0');
          [-1, 1].forEach(function (s) { g.beginPath(); g.ellipse(s * 12, -5, 6.5, 2.2, 0, 0, TAU); g.fillStyle = 'rgba(40,40,50,0.55)'; g.fill(); rr(g, s * 12 - 1.5, -6, 3, 5, 1); g.fillStyle = '#3b3b48'; g.fill(); });
          rr(g, -9, -12, 18, 26, 8); g.fillStyle = grad(g, -9, 0, 9, 0, [0, '#ffe39a', 0.5, body, 1, '#7a5418']); g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
          g.fillStyle = '#5a3c12'; g.fillRect(-9, -3, 18, 2); g.fillRect(-9, 6, 18, 2);
          g.beginPath(); g.arc(0, 1.5, 4, 0, TAU); g.fillStyle = glow; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
          g.beginPath(); g.arc(-1.2, 0.3, 1.3, 0, TAU); g.fillStyle = '#ffffff'; g.fill();
        }
      };
      function paintBoss(g, phase) {
        var INK = '#0d0d14', hull = '#3d4456', plate = '#9e2a2a', plate2 = '#c6463a';
        /* wings and nacelles */
        outlineFill(g, mirrorPts([0, -62, 26, -56, 40, -30, 92, -20, 100, -4, 96, 6, 40, 14, 34, 46, 18, 64]), grad(g, 0, -60, 0, 64, [0, '#59617a', 1, '#2b3040']), INK, 3);
        [-1, 1].forEach(function (s) {
          [[62, 1], [86, 0.8]].forEach(function (n) {
            var x = s * n[0], w = 13 * n[1];
            rr(g, x - w / 2, -24, w, 38, 5); g.fillStyle = grad(g, x - w / 2, 0, x + w / 2, 0, [0, '#6a7288', 1, '#262a36']); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke();
            g.fillStyle = '#20141a'; g.fillRect(x - w / 2 + 2, 12, w - 4, 4);
          });
          if (phase < 2) { poly(g, [s * 40, -28, s * 92, -18, s * 96, -8, s * 40, -14]); g.fillStyle = plate; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); }
          else { g.strokeStyle = '#ff8a3a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(s * 44, -22); g.lineTo(s * 60, -18); g.lineTo(s * 72, -22); g.lineTo(s * 88, -14); g.stroke(); }
        });
        /* central hull */
        outlineFill(g, mirrorPts([0, -70, 16, -62, 26, -30, 28, 20, 20, 54, 8, 70]), grad(g, -28, 0, 28, 0, [0, '#7d86a0', 0.5, hull, 1, '#232733']), INK, 3);
        if (phase < 1) {
          [[-20, -50, 40, 26], [-24, -14, 48, 22], [-20, 16, 40, 22]].forEach(function (r) { rr(g, r[0], r[1], r[2], r[3], 5); g.fillStyle = grad(g, 0, r[1], 0, r[1] + r[3], [0, plate2, 1, plate]); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke(); });
        } else {
          rr(g, -16, -40, 32, 70, 8); g.fillStyle = '#1a1018'; g.fill();
          g.strokeStyle = 'rgba(255,140,60,0.9)'; g.lineWidth = 1.2; for (var i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-12, -30 + i * 13); g.lineTo(12, -26 + i * 13); g.stroke(); }
          if (phase < 2) { rr(g, -20, 16, 40, 22, 5); g.fillStyle = grad(g, 0, 16, 0, 38, [0, plate2, 1, plate]); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke(); }
        }
        g.strokeStyle = 'rgba(8,8,16,0.5)'; g.lineWidth = 0.8;
        [[-26, -58, -40, -30], [26, -58, 40, -30], [-40, 10, -96, 4], [40, 10, 96, 4]].forEach(function (l) { g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); });
        /* bridge */
        g.beginPath(); g.ellipse(0, 50, 9, 6, 0, 0, TAU); g.fillStyle = grad(g, 0, 44, 0, 56, [0, '#ffd27a', 1, '#8a3a10']); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke();
      }
      function enemySprite(e) {
        var d = e.def, look = d.look, sz = e.size || 26;
        if (e.boss) return spr('boss' + e.phase, 224, 156, function (g) { paintBoss(g, e.phase); light(g, 224, 156, 0.8); });
        var hb = Math.round(((e.heading + Math.PI / 2) / TAU) * 32);
        hb = ((hb % 32) + 32) % 32;
        var key = 'en|' + e.kind + '|' + hb, k = sz / (look === 'gunship' ? 60 : look === 'pod' ? 30 : 26);
        return spr(key, sz * 1.5 + 8, sz * 1.5 + 8, function (g) {
          g.rotate(hb / 32 * TAU); g.scale(k, k);
          if (typeof d.draw === 'function') { try { d.draw(g, { size: sz }); } catch (x) { } }
          else (LOOK[look] || LOOK.dart)(g, d);
          light(g, sz, sz, 0.85);
        });
      }

      /* ---------------------------------------------------------------- small sprites */
      function boltSprite(lv) {
        return spr('bolt' + lv, 14, 30, function (g) {
          var w = lv === 3 ? 3.4 : 2.6, h = lv === 3 ? 13 : 11, c = lv === 1 ? ['#e6fdff', '#4fe3ff', '#0a5a8a'] : lv === 2 ? ['#f0fff4', '#5dffc8', '#0a6a5a'] : ['#ffffff', '#a8f4ff', '#1d4f9a'];
          rr(g, -w - 1.5, -h - 1.5, (w + 1.5) * 2, (h + 1.5) * 2, w + 1.5); g.fillStyle = c[2]; g.globalAlpha = 0.55; g.fill(); g.globalAlpha = 1;
          rr(g, -w, -h, w * 2, h * 2, w); g.fillStyle = c[1]; g.fill();
          rr(g, -w * 0.45, -h + 1.5, w * 0.9, h * 2 - 4, w * 0.45); g.fillStyle = c[0]; g.fill();
        });
      }
      function coinSprite(f) {
        return spr('coin' + f, 14, 14, function (g) {
          var sx = Math.abs(Math.cos(f / 8 * Math.PI)) * 0.85 + 0.15;
          g.scale(sx, 1);
          g.beginPath(); g.arc(0, 0, 5.2, 0, TAU); g.fillStyle = '#6b3a06'; g.fill();
          g.beginPath(); g.arc(0, 0, 4.4, 0, TAU); g.fillStyle = grad(g, -4, -4, 4, 4, [0, '#fff4b0', 0.45, '#ffc83a', 1, '#c97a10']); g.fill();
          g.beginPath(); g.arc(0, 0, 2.6, 0, TAU); g.strokeStyle = 'rgba(120,60,0,0.6)'; g.lineWidth = 0.8; g.stroke();
          g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(-2.6, -3, 1.3, 2.2);
        });
      }
      function itemSprite(kind) {
        return spr('item' + kind, 30, 26, function (g) {
          var c = kind === 'power' ? ['#ff8a3a', '#c8341c', '#ffe0a0', 'P'] : kind === 'bomb' ? ['#4aa8ff', '#1a4ea8', '#d8f0ff', 'B'] : ['#5ee87a', '#1d8a3a', '#e0ffe8', '1'];
          rr(g, -11, -8, 22, 16, 8); g.fillStyle = '#1a1020'; g.fill();
          rr(g, -10, -7, 20, 14, 7); g.fillStyle = grad(g, 0, -7, 0, 7, [0, c[2], 0.35, c[0], 1, c[1]]); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.55)'; rr(g, -7, -5.5, 14, 3, 1.5); g.fill();
          g.font = '900 11px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 2.6; g.strokeStyle = c[1]; g.strokeText(c[3], 0, 1); g.fillStyle = '#ffffff'; g.fillText(c[3], 0, 1);
        });
      }

      /* ---------------------------------------------------------------- ground: strips of 160 px, painted once per strip */
      var STRIP = 160;
      function biomeAt(v) { return { farm: clamp(1 - (v - 900) / 450, 0, 1), sea: clamp((v - 1900) / 400, 0, 1) }; }
      function riverX(v) { return 180 + 105 * Math.sin(v / 520 + 0.7) + 36 * Math.sin(v / 205 + 1.3); }
      function riverW(v) { return v > 2300 ? 0 : 26 + 8 * Math.sin(v / 300); }
      function coastX(v) { return v < 1650 ? 999 : FW + 30 - (v - 1650) * 0.62 + 26 * Math.sin(v / 90); }
      var FIELDS = ['#8fb05a', '#a9b866', '#c9b766', '#6f9a4a', '#b3a254', '#7ca452', '#9cbf6a'];
      function paintStrip(g, k) {
        var v0 = k * STRIP, i, j, x, v, y;
        function Y(vv) { return STRIP - (vv - v0); }
        var b = biomeAt(v0 + STRIP / 2);
        g.fillStyle = b.farm > 0.5 ? '#78a24f' : '#4f7f3c'; g.fillRect(0, 0, FW, STRIP);
        /* farmland fields: rows of 64 px, split by hashed columns, crop stripes, hedgerows */
        var r0 = Math.floor(v0 / 64) - 1, r1 = Math.floor((v0 + STRIP) / 64) + 1;
        for (var r = r0; r <= r1; r++) {
          var vr = r * 64, splits = [0], xx = 0;
          while (xx < FW) { xx += 70 + Math.floor(hash2(r, xx | 0) * 90); splits.push(Math.min(FW, xx)); }
          for (i = 0; i < splits.length - 1; i++) {
            var fx0 = splits[i], fx1 = splits[i + 1], hh = hash2(r * 13 + i, 5), farm = biomeAt(vr).farm;
            if (hh > farm * 1.05) continue;
            var col = FIELDS[Math.floor(hash2(i, r) * FIELDS.length)];
            g.fillStyle = col; g.fillRect(fx0 + 1.5, Y(vr + 64) + 1.5, fx1 - fx0 - 3, 61);
            g.save(); g.beginPath(); g.rect(fx0 + 1.5, Y(vr + 64) + 1.5, fx1 - fx0 - 3, 61); g.clip();
            g.strokeStyle = 'rgba(60,70,20,0.16)'; g.lineWidth = 1.2;
            var ang = hash2(r, i * 7) > 0.5 ? 1 : 0;
            for (j = -80; j < 200; j += 5) { g.beginPath(); if (ang) { g.moveTo(fx0 + j, Y(vr + 64)); g.lineTo(fx0 + j + 40, Y(vr)); } else { g.moveTo(fx0, Y(vr + 64) + j * 0.5 + 2); g.lineTo(fx1, Y(vr + 64) + j * 0.5 + 2); } g.stroke(); }
            g.restore();
          }
          g.fillStyle = 'rgba(52,86,40,0.55)'; g.fillRect(0, Y(vr) - 1.5, FW, 3);
        }
        /* river with sandy banks */
        var pts = [];
        for (v = v0 - 8; v <= v0 + STRIP + 8; v += 4) pts.push([riverX(v), Y(v), riverW(v)]);
        if (pts.some(function (p) { return p[2] > 0; })) {
          [[11, '#d3c28a'], [4, '#6f9a58'], [0, '#2f6f96']].forEach(function (L, li) {
            g.beginPath();
            pts.forEach(function (p, q) { var xx2 = p[0] - p[2] / 2 - L[0]; if (q) g.lineTo(xx2, p[1]); else g.moveTo(xx2, p[1]); });
            for (var q = pts.length - 1; q >= 0; q--) g.lineTo(pts[q][0] + pts[q][2] / 2 + L[0], pts[q][1]);
            g.closePath(); g.fillStyle = li === 2 ? grad(g, 0, 0, FW, 0, [0, '#2a6a92', 0.5, '#3f8db6', 1, '#2a6a92']) : L[1]; g.fill();
          });
          g.strokeStyle = 'rgba(200,240,255,0.35)'; g.lineWidth = 1;
          for (v = Math.ceil(v0 / 22) * 22; v < v0 + STRIP; v += 22) { var w2 = riverW(v); if (w2 <= 0) continue; var rx = riverX(v) + (hash1(v) - 0.5) * w2 * 0.5; g.beginPath(); g.moveTo(rx - 5, Y(v)); g.lineTo(rx + 5, Y(v) - 1); g.stroke(); }
        }
        /* sea from the coast line on */
        if (v0 + STRIP > 1650) {
          g.beginPath(); g.moveTo(FW + 40, Y(v0 - 8));
          for (v = v0 - 8; v <= v0 + STRIP + 8; v += 4) g.lineTo(Math.min(FW + 40, coastX(v)), Y(v));
          g.lineTo(FW + 40, Y(v0 + STRIP + 8)); g.closePath();
          g.save(); g.fillStyle = '#e2d39a'; g.fill(); g.translate(10, 0); g.fillStyle = '#2c6f9c'; g.fill(); g.restore();
          g.save(); g.beginPath(); g.moveTo(FW + 40, Y(v0 - 8)); for (v = v0 - 8; v <= v0 + STRIP + 8; v += 4) g.lineTo(Math.min(FW + 40, coastX(v)) + 10, Y(v)); g.lineTo(FW + 40, Y(v0 + STRIP + 8)); g.closePath(); g.clip();
          g.fillStyle = grad(g, 0, 0, FW, 0, [0, '#3a8ab4', 1, '#1f5a86']); g.fillRect(0, 0, FW, STRIP);
          g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.4; g.beginPath(); for (v = v0 - 8; v <= v0 + STRIP + 8; v += 4) { var cxp = coastX(v) + 13 + 2 * Math.sin(v / 7); if (v === v0 - 8) g.moveTo(cxp, Y(v)); else g.lineTo(cxp, Y(v)); } g.stroke();
          g.strokeStyle = 'rgba(220,245,255,0.28)'; g.lineWidth = 1;
          for (i = 0; i < 26; i++) { var wx = hash2(k, i) * FW, wv = v0 + hash2(i, k) * STRIP; if (wx < coastX(wv) + 26) continue; g.beginPath(); g.moveTo(wx - 6, Y(wv)); g.quadraticCurveTo(wx, Y(wv) - 2, wx + 6, Y(wv)); g.stroke(); }
          g.restore();
        }
        /* trees: hedgerow lines in farmland, dense canopy in the forest; never in water */
        var cell = 13, c0 = Math.floor((v0 - 20) / cell), c1 = Math.floor((v0 + STRIP + 20) / cell), trees = [];
        for (var cv = c0; cv <= c1; cv++) for (var cx2 = 0; cx2 < FW / cell + 1; cx2++) {
          var hv = hash2(cx2 * 31 + 7, cv), tv = cv * cell + hash2(cv, cx2) * cell, tx = cx2 * cell + hash2(cx2, cv + 99) * cell;
          var bb = biomeAt(tv), dens = 0.06 + (1 - bb.farm) * 0.62 * (0.6 + 0.4 * Math.sin(tx / 47 + tv / 61));
          var nearHedge = Math.abs(((tv % 64) + 64) % 64) < 4 && bb.farm > 0.3;
          if (hv > dens && !(nearHedge && hv < 0.5)) continue;
          var rw = riverW(tv); if (rw > 0 && Math.abs(tx - riverX(tv)) < rw / 2 + 14) continue;
          if (tx > coastX(tv) - 4) continue;
          trees.push([tx, Y(tv), 5 + hash2(cx2, cv * 3) * 4.5, hash2(cv, cx2 * 5)]);
        }
        trees.forEach(function (t) { g.beginPath(); g.ellipse(t[0] + 3, t[1] + 3.5, t[2], t[2] * 0.8, 0, 0, TAU); g.fillStyle = 'rgba(20,40,20,0.35)'; g.fill(); });
        trees.forEach(function (t) {
          var c = t[3] > 0.6 ? ['#2f6a2e', '#4c8c3a', '#86bb58'] : t[3] > 0.3 ? ['#2a5c34', '#3f7e44', '#74ad62'] : ['#3d6a26', '#5c8f30', '#9cc65a'];
          g.beginPath(); g.arc(t[0], t[1], t[2], 0, TAU); g.fillStyle = c[0]; g.fill();
          g.beginPath(); g.arc(t[0] - t[2] * 0.15, t[1] - t[2] * 0.15, t[2] * 0.78, 0, TAU); g.fillStyle = c[1]; g.fill();
          g.beginPath(); g.arc(t[0] - t[2] * 0.35, t[1] - t[2] * 0.38, t[2] * 0.38, 0, TAU); g.fillStyle = c[2]; g.fill();
        });
        /* a few farmhouses with roofs and shadows */
        for (var hr = Math.floor(v0 / 64) - 1; hr <= Math.floor((v0 + STRIP) / 64) + 1; hr++) {
          var hvv = hr * 64 + 30;
          if (hash2(hr, 4242) > 0.42 || biomeAt(hvv).farm < 0.6) continue;
          var hx2 = 30 + hash2(hr, 77) * (FW - 60), hy2 = Y(hvv);
          if (Math.abs(hx2 - riverX(hvv)) < riverW(hvv) / 2 + 26) continue;
          for (var hn = 0; hn < 2 + Math.floor(hash2(hr, 8) * 2); hn++) {
            var px2 = hx2 + hn * 17 - 10, py2 = hy2 + (hn % 2) * 9, w3 = 12, h3 = 9;
            g.fillStyle = 'rgba(30,40,20,0.35)'; g.fillRect(px2 + 2.5, py2 + 2.5, w3, h3);
            g.fillStyle = hn % 2 ? '#a84f36' : '#8c5a44'; g.fillRect(px2, py2, w3, h3);
            g.fillStyle = 'rgba(255,230,200,0.35)'; g.fillRect(px2, py2, w3, h3 / 2);
            g.strokeStyle = 'rgba(40,20,10,0.6)'; g.lineWidth = 0.8; g.strokeRect(px2, py2, w3, h3); g.beginPath(); g.moveTo(px2, py2 + h3 / 2); g.lineTo(px2 + w3, py2 + h3 / 2); g.stroke();
          }
        }
      }
      var strips = {}, stripKeys = [];
      function stripCanvas(k) {
        var key = k + '@' + devNow, s = strips[key];
        if (s) return s;
        var cv = canvas(FW * devNow, STRIP * devNow + 1); if (!cv) return null;
        var g = cv.getContext('2d'); g.scale(devNow, devNow); paintStrip(g, k);
        strips[key] = cv; stripKeys.push(key);
        while (stripKeys.length > 12) delete strips[stripKeys.shift()];
        return cv;
      }
      function drawGround(ctx) {
        var sc = G.scroll, kTop = Math.floor((sc + FH) / STRIP), kBot = Math.floor(sc / STRIP);
        var m = ctx.getTransform();
        for (var k = kBot; k <= kTop; k++) {
          var cv = stripCanvas(k); if (!cv) continue;
          var y0 = FH - ((k + 1) * STRIP - sc), dy0 = Math.round(m.f + m.d * y0), dy1 = Math.round(m.f + m.d * (y0 + STRIP));
          ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(cv, 0, 0, cv.width, Math.round(STRIP * devNow), Math.round(m.e), dy0, Math.round(FW * m.a), dy1 - dy0); ctx.restore();
        }
        /* sea glints (live) */
        var sea = biomeAt(sc + FH / 2).sea;
        if (sea > 0) { ctx.fillStyle = 'rgba(255,255,255,0.55)'; for (var i = 0; i < 16; i++) { var gx = hash1(i * 7 + 1) * FW, gy = (hash1(i * 13 + 5) * FH + G.t * 0.02) % FH; if (gx < coastX(sc + FH - gy) + 20) continue; var a = 0.5 + 0.5 * Math.sin(G.t / 300 + i); ctx.globalAlpha = a * sea; ctx.fillRect(gx, gy, 3, 1); } ctx.globalAlpha = 1; }
      }

      /* ---------------------------------------------------------------- clouds: soft puffs, two layers */
      /* blobs of cloud n: centre and radius, clamped so every blob plus its 6 px shade stays 4 px inside the sprite canvas */
      var CLOUD_W = 240, CLOUD_H = 150;
      function cloudBlobs(n) {
        var out = [];
        for (var i = 0; i < 11; i++) {
          var r = 16 + hash2(n * 3, i) * 20, x = (hash2(n, i) - 0.5) * 120, y = (hash2(i, n) - 0.5) * 34 + Math.abs(hash2(n, i) - 0.5) * 20;
          x = clamp(x, -CLOUD_W / 2 + r + 10, CLOUD_W / 2 - r - 10); y = clamp(y, -CLOUD_H / 2 + r + 6, CLOUD_H / 2 - r - 12);
          out.push([x, y, r]);
        }
        return out;
      }
      function cloudSprite(n) {
        return spr('cloud' + n, CLOUD_W, CLOUD_H, function (g) {
          var blobs = cloudBlobs(n), i;
          blobs.forEach(function (b) { g.beginPath(); g.arc(b[0] + 4, b[1] + 6, b[2], 0, TAU); g.fillStyle = '#9fb2c8'; g.fill(); });
          blobs.forEach(function (b) { g.beginPath(); g.arc(b[0], b[1], b[2], 0, TAU); g.fillStyle = grad(g, b[0] - b[2], b[1] - b[2], b[0] + b[2], b[1] + b[2], [0, '#ffffff', 0.6, '#eef3fa', 1, '#c9d6e6']); g.fill(); });
          blobs.forEach(function (b) { g.beginPath(); g.arc(b[0] - b[2] * 0.3, b[1] - b[2] * 0.35, b[2] * 0.45, 0, TAU); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fill(); });
        });
      }
      function cloudShadowSprite(n) {
        return spr('cshadow' + n, CLOUD_W, CLOUD_H, function (g) {
          cloudBlobs(n).forEach(function (b) { g.beginPath(); g.arc(b[0], b[1], b[2], 0, TAU); g.fillStyle = 'rgba(10,30,40,0.16)'; g.fill(); });
        });
      }
      /* cloud n of a layer: position from the scroll (deterministic), spacing in px of that layer's own travel */
      function clouds(layer) {
        var sp = layer === 'high' ? 3.2 : 1.7, gap = layer === 'high' ? 420 : 230, travel = G.scroll * sp + G.t * (layer === 'high' ? 0.004 : 0.002), out = [];
        var n0 = Math.floor((travel - 120) / gap), n1 = Math.floor((travel + FH + 120) / gap);
        for (var n = n0; n <= n1; n++) {
          var h = hash2(n, layer === 'high' ? 5 : 9);
          if (layer === 'high' && h < 0.35) continue;
          var x = (hash2(n, 31) * 1.3 - 0.15) * FW, y = FH - (n * gap + hash2(n, 3) * gap * 0.4 - travel);
          out.push({ x: x, y: y, v: Math.floor(hash2(n, 12) * 4), s: layer === 'high' ? 1.25 + h * 0.4 : 0.6 + h * 0.35 });
        }
        return out;
      }
      function drawClouds(ctx, layer) {
        if (P.clouds === 'off') return;
        var L = clouds(layer);
        for (var i = 0; i < L.length; i++) {
          var c = L[i], s = cloudSprite(c.v);
          ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.s, c.s); ctx.globalAlpha = layer === 'high' ? 0.72 : 0.5;
          ctx.drawImage(s.c, -s.w / 2, -s.h / 2, s.w, s.h); ctx.restore();
        }
      }
      function drawCloudShadows(ctx) {
        if (P.clouds === 'off') return;
        var L = clouds('high');
        for (var i = 0; i < L.length; i++) { var c = L[i], s = cloudShadowSprite(c.v); ctx.save(); ctx.translate(c.x + 40, c.y + 70); ctx.scale(c.s, c.s * 0.9); ctx.drawImage(s.c, -s.w / 2, -s.h / 2, s.w, s.h); ctx.restore(); }
      }

      /* ---------------------------------------------------------------- the world */
      function drawShadow(ctx, s, x, y, k, a) {
        if (!s) return;
        var key = 'sh' + (s.c.width) + 'x' + s.c.height + ':' + (s.c.__id || (s.c.__id = ++cacheN)), sh = cache[key];
        if (!sh) { var cv = canvas(s.c.width, s.c.height); if (!cv) return; var g = cv.getContext('2d'); g.drawImage(s.c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgb(16,30,22)'; g.fillRect(0, 0, cv.width, cv.height); sh = cache[key] = cv; }
        ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(k, k); ctx.drawImage(sh, -s.w / 2, -s.h / 2, s.w, s.h); ctx.restore();
      }
      function drawEngine(ctx, x, y, len, w, t, col) {
        var fl = 0.8 + 0.2 * Math.sin(t / 35 + x) + 0.1 * hash1((G.frame + (x | 0)) | 0);
        ctx.save(); ctx.translate(x, y);
        var lg = ctx.createLinearGradient(0, 0, 0, len * fl);
        lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.25, col[0]); lg.addColorStop(0.7, col[1]); lg.addColorStop(1, 'rgba(255,80,0,0)');
        ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(-w, 0); ctx.quadraticCurveTo(0, len * fl * 1.2, w, 0); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      function drawWorld(ctx) {
        if (!ctx) return;
        S.draws++;
        try {
          devNow = devOf(ctx);
          ctx.save();
          if (G.shake > 0 && P.reduced !== 'on') ctx.translate((hash1(G.frame * 3) - 0.5) * G.shake, (hash1(G.frame * 7 + 1) - 0.5) * G.shake);
          drawGround(ctx);
          drawCloudShadows(ctx);
          var i, e, s;
          /* shadows of everything flying (on the ground, under the low clouds) */
          for (i = 0; i < enemies.length; i++) { e = enemies[i]; if (!e.alive || !e.active) continue; s = enemySprite(e); drawShadow(ctx, s, e.x + (e.boss ? 26 : 12), e.y + (e.boss ? 44 : 22), e.boss ? 0.9 : 0.75, 0.3); }
          if (ship.alive) drawShadow(ctx, shipSprite(ship.bank), ship.x + 14, ship.y + 30, 0.72, 0.3);
          drawClouds(ctx, 'low');
          drawClouds(ctx, 'high');   /* every cloud is under the craft: the ship and the enemies are never hidden by a cloud */
          /* items, coins */
          for (i = 0; i < items.length; i++) {
            var it = items[i], pulse = 0.5 + 0.5 * Math.sin(it.age / 140);
            ctx.save(); ctx.globalAlpha = 0.35 + 0.3 * pulse; ctx.strokeStyle = it.kind === 'bomb' ? '#9fe0ff' : '#ffd27a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(it.x, it.y, 14 + pulse * 3, 0, TAU); ctx.stroke(); ctx.restore();
            blit(ctx, itemSprite(it.kind), it.x, it.y + Math.sin(it.age / 220) * 1.5);
          }
          /* enemies */
          for (i = 0; i < enemies.length; i++) {
            e = enemies[i]; if (!e.alive || !e.active) continue;
            s = enemySprite(e);
            if (e.boss) drawBossEngines(ctx, e); else if (e.def.look !== 'pod' && e.def.look !== 'hornet') {
              var ca = Math.cos(e.heading), sa = Math.sin(e.heading), bk = e.size * (e.def.look === 'gunship' ? 0.16 : 0.42);
              if (e.def.look === 'gunship') { [-26, -16, 16, 26].forEach(function (ox) { drawEngine(ctx, e.x + ox, e.y - 9, 10, 2.6, G.t, ['#ffd27a', '#ff6a2a']); }); }
              else drawEngine(ctx, e.x - ca * bk, e.y - sa * bk, 9, 2.2, G.t, ['#ffd27a', '#ff6a2a']);
            }
            blit(ctx, s, e.x, e.y);
            if (e.boss) drawBossDetail(ctx, e);
            if (e.flash > 0) blit(ctx, whiteOf(e.boss ? 'boss' + e.phase : 'en|' + e.kind + '|' + (((Math.round(((e.heading + Math.PI / 2) / TAU) * 32)) % 32) + 32) % 32, s), e.x, e.y, e.boss ? 0.16 : 0.65);
            if (e.def.look === 'pod') { var rp = G.t / 30; ctx.save(); ctx.strokeStyle = 'rgba(30,30,40,0.6)'; ctx.lineWidth = 1.2; [-1, 1].forEach(function (sd) { ctx.beginPath(); ctx.moveTo(e.x + sd * 12 - Math.cos(rp) * 8, e.y - 9); ctx.lineTo(e.x + sd * 12 + Math.cos(rp) * 8, e.y - 9); ctx.stroke(); }); ctx.restore(); }
          }
          /* player shots */
          for (i = 0; i < shots.length; i++) blit(ctx, boltSprite(shots[i].lv), shots[i].x, shots[i].y);
          /* the ship */
          if (ship.alive) {
            var blink = ship.inv > 0 && ship.entering <= 0, shield = ship.inv > 0 || ship.entering > 0;
            drawEngine(ctx, ship.x - 2.1 + ship.bank, ship.y + 18, 12 + (ship.vy < -10 ? 5 : 0), 2.1, G.t, ['#bff8ff', '#2fb8ff']);
            drawEngine(ctx, ship.x + 2.5 + ship.bank, ship.y + 18, 12 + (ship.vy < -10 ? 5 : 0), 2.1, G.t + 40, ['#bff8ff', '#2fb8ff']);
            var ss = shipSprite(ship.bank);
            blit(ctx, ss, ship.x, ship.y);
            if (blink) {
              var ph = Math.floor(G.t / 70) % 2;
              if (ph) blit(ctx, whiteOf('ship' + Math.round(clamp(ship.bank, -1, 1) * 2) / 2, ss), ship.x, ship.y, 0.45);
            }
            if (shield) {
              ctx.save(); var pa = 0.65 + 0.35 * Math.sin(G.t / 90);
              ctx.fillStyle = rgrad(ctx, ship.x, ship.y, 8, 26, [0, 'rgba(120,230,255,0)', 0.75, 'rgba(120,230,255,' + 0.22 * pa + ')', 1, 'rgba(190,250,255,' + 0.75 * pa + ')']);
              ctx.beginPath(); ctx.arc(ship.x, ship.y, 26, 0, TAU); ctx.fill();
              ctx.strokeStyle = 'rgba(230,255,255,' + 0.8 * pa + ')'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(ship.x, ship.y, 25.5, -1.2 + G.t / 400, 0.6 + G.t / 400); ctx.stroke();
              ctx.restore();
            }
            if (input.focus && !G.auto) { ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#ff2a6a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(ship.x, ship.y + 1, 3, 0, TAU); ctx.fill(); ctx.stroke(); }
            if (ship.firing) { var mf = 0.6 + 0.4 * hash1(G.frame); ctx.fillStyle = rgrad(ctx, ship.x, ship.y - 20, 0, 7 * mf, [0, 'rgba(255,255,255,0.9)', 1, 'rgba(120,240,255,0)']); ctx.beginPath(); ctx.arc(ship.x, ship.y - 20, 7 * mf, 0, TAU); ctx.fill(); }
          }
          /* coins (over the craft: they fly to the ship) */
          for (i = 0; i < coins.length; i++) { var c = coins[i]; if (c.age < 0) continue; blit(ctx, coinSprite(Math.floor(((G.t / 40) + c.ph * 3) % 8)), c.x, c.y); }
          /* explosions and sparks */
          drawFx(ctx);
          /* bomb wave */
          if (G.bombT >= 0) {
            var u = G.bombT / 900, R = easeOut(u) * 720, R2 = easeOut(Math.max(0, u - 0.12) / 0.88) * 560;
            ctx.save();
            ctx.fillStyle = 'rgba(120,200,255,' + 0.22 * (1 - u) + ')'; ctx.fillRect(-20, -20, FW + 40, FH + 40);
            ctx.fillStyle = rgrad(ctx, G.bombX, G.bombY, Math.max(0, R - 90), R, [0, 'rgba(160,230,255,0)', 0.6, 'rgba(160,230,255,' + 0.35 * (1 - u) + ')', 1, 'rgba(255,255,255,' + 0.9 * (1 - u) + ')']);
            ctx.beginPath(); ctx.arc(G.bombX, G.bombY, R, 0, TAU); ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,' + (1 - u) + ')'; ctx.lineWidth = 10 * (1 - u) + 2; ctx.beginPath(); ctx.arc(G.bombX, G.bombY, R, 0, TAU); ctx.stroke();
            ctx.strokeStyle = 'rgba(120,210,255,' + 0.9 * (1 - u) + ')'; ctx.lineWidth = 5 * (1 - u) + 1; ctx.beginPath(); ctx.arc(G.bombX, G.bombY, R2, 0, TAU); ctx.stroke();
            if (u < 0.35) { var cg = 1 - u / 0.35; ctx.fillStyle = rgrad(ctx, G.bombX, G.bombY, 0, 70, [0, 'rgba(255,255,255,' + cg + ')', 1, 'rgba(140,220,255,0)']); ctx.beginPath(); ctx.arc(G.bombX, G.bombY, 70, 0, TAU); ctx.fill(); }
            ctx.restore();
          }
          /* enemy bullets: the A-08 module draws them, over everything in the world */
          if (bullets) bullets.draw(ctx, 0, 0);
          if (G.flash > 0 && P.reduced !== 'on') { ctx.fillStyle = 'rgba(255,255,255,' + 0.35 * G.flash + ')'; ctx.fillRect(-20, -20, FW + 40, FH + 40); }
          ctx.restore();
        } catch (err) { S.drawErrors = (S.drawErrors || 0) + 1; try { ctx.restore(); } catch (x) { } }
      }
      function drawBossEngines(ctx, e) { [-86, -62, 62, 86].forEach(function (ox) { drawEngine(ctx, e.x + ox, e.y - 24, 16, 4, G.t, ['#ffd27a', '#ff6a2a']); }); }
      function drawBossDetail(ctx, e) {
        /* the core glows; turrets track the ship; damage smoke */
        var pulse = 0.5 + 0.5 * Math.sin(G.t / 160);
        ctx.save(); ctx.fillStyle = rgrad(ctx, e.x, e.y + 18, 0, 14, [0, 'rgba(255,255,220,0.95)', 0.4, 'rgba(255,150,60,' + (0.6 + 0.3 * pulse) + ')', 1, 'rgba(255,60,20,0)']); ctx.beginPath(); ctx.arc(e.x, e.y + 18, 14, 0, TAU); ctx.fill(); ctx.restore();
        [[-40, 22], [40, 22], [0, -36]].forEach(function (tp, ti) {
          var tx = e.x + tp[0], ty = e.y + tp[1], a = Math.atan2(ship.y - ty, ship.x - tx);
          var hb = ((Math.round((a + Math.PI / 2) / TAU * 32) % 32) + 32) % 32;
          blit(ctx, spr('turret' + hb, 36, 36, function (g) { g.rotate(hb / 32 * TAU); rr(g, -2, -14, 4, 10, 1.5); g.fillStyle = '#2a2d38'; g.fill(); g.strokeStyle = '#0d0d14'; g.lineWidth = 1; g.stroke(); g.beginPath(); g.arc(0, 0, 6.5, 0, TAU); g.fillStyle = grad(g, -6, -6, 6, 6, [0, '#8a93ab', 1, '#2f3442']); g.fill(); g.strokeStyle = '#0d0d14'; g.lineWidth = 1.4; g.stroke(); light(g, 26, 26, 0.7); }), tx, ty);
        });
        if (e.phase >= 1 || e.dying >= 0) for (var i = 0; i < (e.phase + (e.dying >= 0 ? 2 : 0)) * 2; i++) {
          var k = (G.t / 900 + i * 0.37) % 1, sx = e.x + [-60, 50, -20, 30, 70, -80][i % 6], sy = e.y + [-6, 8, -30, 20, -14, 0][i % 6] - k * 40;
          ctx.fillStyle = 'rgba(50,50,58,' + 0.45 * (1 - k) + ')'; ctx.beginPath(); ctx.arc(sx + k * 10, sy, 5 + k * 12, 0, TAU); ctx.fill();
        }
      }
      function drawFx(ctx) {
        for (var i = 0; i < fx.length; i++) {
          var f = fx[i]; if (f.age < 0) continue;
          var u = f.age / f.life, a;
          if (f.k === 'smoke') { a = 0.4 * (1 - u); ctx.fillStyle = 'rgba(70,66,70,' + a + ')'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.7 + u * 0.8), 0, TAU); ctx.fill(); }
        }
        for (i = 0; i < fx.length; i++) {
          f = fx[i]; if (f.age < 0) continue; u = f.age / f.life;
          if (f.k === 'puff') {
            var rr2 = f.r * (0.6 + 0.9 * easeOut(u)), c1 = u < 0.35 ? '255,246,200' : u < 0.6 ? '255,170,60' : '120,80,70', c2 = u < 0.45 ? '255,120,30' : '90,70,70';
            ctx.fillStyle = rgrad(ctx, f.x, f.y, 0, rr2, [0, 'rgba(' + c1 + ',' + (1 - u * 0.7) + ')', 0.6, 'rgba(' + c2 + ',' + (0.9 - u * 0.8) + ')', 1, 'rgba(' + c2 + ',0)']);
            ctx.beginPath(); ctx.arc(f.x, f.y, rr2, 0, TAU); ctx.fill();
          } else if (f.k === 'flash') { ctx.fillStyle = rgrad(ctx, f.x, f.y, 0, f.r * (0.5 + u), [0, 'rgba(255,255,255,' + (1 - u) + ')', 0.4, 'rgba(255,230,150,' + 0.8 * (1 - u) + ')', 1, 'rgba(255,160,60,0)']); ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.5 + u), 0, TAU); ctx.fill(); }
          else if (f.k === 'ring') { ctx.strokeStyle = 'rgba(255,236,190,' + 0.8 * (1 - u) + ')'; ctx.lineWidth = 2.5 * (1 - u) + 0.5; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * easeOut(u), 0, TAU); ctx.stroke(); }
          else if (f.k === 'spark') { var L2 = 0.022; ctx.strokeStyle = 'rgba(255,' + Math.round(220 - 120 * u) + ',120,' + (1 - u) + ')'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x - f.vx * L2, f.y - f.vy * L2); ctx.stroke(); }
          else if (f.k === 'hit') { ctx.fillStyle = 'rgba(200,250,255,' + (1 - u) + ')'; ctx.beginPath(); ctx.arc(f.x, f.y, 2 + 4 * u, 0, TAU); ctx.fill(); }
          else if (f.k === 'ding') { ctx.strokeStyle = 'rgba(255,255,255,' + (1 - u) + ')'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(f.x - 5, f.y); ctx.lineTo(f.x + 5, f.y); ctx.moveTo(f.x, f.y - 5); ctx.lineTo(f.x, f.y + 5); ctx.stroke(); }
          else if (f.k === 'glint') { ctx.fillStyle = 'rgba(255,240,160,' + (1 - u) + ')'; ctx.beginPath(); ctx.arc(f.x, f.y, 2 + 5 * u, 0, TAU); ctx.fill(); }
          else if (f.k === 'debris') { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.age / 70 + f.s * 6); ctx.globalAlpha = Math.min(1, (1 - u) * 2); ctx.fillStyle = '#2a2a34'; ctx.fillRect(-f.r, -f.r * 0.5, f.r * 2, f.r); ctx.fillStyle = 'rgba(255,150,60,0.9)'; ctx.fillRect(-f.r, -f.r * 0.5, f.r * 0.7, f.r); ctx.restore(); }
          else if (f.k === 'plate') { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.age / 90 + f.s * 6); ctx.fillStyle = '#a83a30'; ctx.strokeStyle = '#1a0d10'; ctx.lineWidth = 1; ctx.fillRect(-f.r, -f.r * 0.6, f.r * 2, f.r * 1.2); ctx.strokeRect(-f.r, -f.r * 0.6, f.r * 2, f.r * 1.2); ctx.restore(); }
        }
      }

      /* ---------------------------------------------------------------- field UI: banners, boss bar, pop-ups */
      function text(ctx, s, x, y, size, color, align, weight, outline, spacing) {
        ctx.font = (weight || 800) + ' ' + size + 'px ' + FONT; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
        if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
        ctx.lineJoin = 'round'; ctx.strokeStyle = outline || 'rgba(6,8,20,0.9)'; ctx.lineWidth = Math.max(2.5, size * 0.22); ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y);
        if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = '0px';
      }
      function fitSize(ctx, s, size, maxW, weight) { ctx.font = (weight || 800) + ' ' + size + 'px ' + FONT; var w = ctx.measureText(s).width; return w > maxW ? Math.max(size * 0.7, size * maxW / w) : size; }
      function drawFieldUI(ctx) {
        if (!ctx) return;
        uiR = [];
        try {
          devNow = devOf(ctx);
          var i;
          for (i = 0; i < fx.length; i++) { var f = fx[i]; if (f.k !== 'text' || f.age < 0) continue; var u = f.age / f.life; ctx.globalAlpha = u < 0.75 ? 1 : (1 - u) * 4; text(ctx, f.text, f.x, f.y, 12, f.color, 'center', 900); ctx.globalAlpha = 1; }
          var b = bossOf();
          if (b && b.alive && b.age > 400 && !b.flee) {
            var k = Math.min(1, (b.age - 400) / 600), bw = 290, bx = (FW - bw) / 2, by = 12;
            ctx.save(); ctx.globalAlpha = k;
            rr(ctx, bx - 6, by - 6, bw + 12, 28, 6); ctx.fillStyle = 'rgba(12,10,24,0.72)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,190,120,0.55)'; ctx.lineWidth = 1; ctx.stroke();
            text(ctx, (b.def.name || 'BOSS').toUpperCase(), bx, by + 2, 10, '#ffd9a8', 'left', 800, null, 1.5);
            var fr = b.hp / b.maxHp, trail = b.shown == null ? fr : b.shown;
            ctx.fillStyle = '#2a1018'; ctx.fillRect(bx, by + 10, bw, 7);
            ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(bx, by + 10, bw * trail, 7);
            ctx.fillStyle = grad(ctx, bx, 0, bx + bw, 0, [0, '#ff3a2a', 0.6, '#ff7a2a', 1, '#ffc23a']); ctx.fillRect(bx, by + 10, bw * fr, 7);
            ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(bx, by + 10, bw * fr, 2);
            (b.def.phases || []).forEach(function (p, pi) { if (!pi) return; var tx = bx + bw * num(p.from, 0); ctx.fillStyle = '#0c0a16'; ctx.fillRect(tx - 1, by + 8, 2, 11); ctx.fillStyle = '#ffe9c8'; ctx.fillRect(tx - 0.5, by + 8, 1, 2); });
            text(ctx, 'PHASE ' + (b.phase + 1) + '/' + (b.def.phases || [1]).length, bx + bw, by + 2, 10, '#ffb47a', 'right', 800);
            ctx.restore();
            uiR.push({ name: 'bossBar', x: bx - 6, y: by - 6, w: bw + 12, h: 28 });
          }
          for (i = 0; i < banners.length; i++) drawBanner(ctx, banners[i]);
        } catch (err) { S.drawErrors = (S.drawErrors || 0) + 1; }
      }
      function drawBanner(ctx, B) {
        if (B.done) return;
        var a = B.age, life = B.life, inT = 320, outT = 380, k = a < inT ? easeOut(a / inT) : life < 99999 && a > life - outT ? 1 - easeInOut((a - (life - outT)) / outT) : 1;
        if (k <= 0) return;
        var y = B.life >= 99999 ? 228 : 330, slide = (1 - k) * (a < inT ? -40 : 40);
        ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, k));
        var warn = B.kind === 'warning', big = B.kind === 'stage' || warn || B.life >= 99999, h = big ? 74 : 50;
        var band = grad(ctx, 0, y - h / 2, 0, y + h / 2, [0, 'rgba(8,10,26,0)', 0.2, warn ? 'rgba(60,4,10,0.78)' : 'rgba(8,12,30,0.72)', 0.8, warn ? 'rgba(60,4,10,0.78)' : 'rgba(8,12,30,0.72)', 1, 'rgba(8,10,26,0)']);
        ctx.fillStyle = band; ctx.fillRect(0, y - h / 2, FW, h);
        if (warn) {
          ctx.save(); ctx.beginPath(); ctx.rect(0, y - h / 2 + 4, FW, 7); ctx.rect(0, y + h / 2 - 11, FW, 7); ctx.clip();
          ctx.fillStyle = '#ffcf2a'; ctx.fillRect(0, 0, FW, FH); ctx.fillStyle = '#1a0a0a';
          for (var x = -40 + (a / 12) % 20; x < FW + 40; x += 20) { ctx.beginPath(); ctx.moveTo(x, y - h / 2); ctx.lineTo(x + 10, y - h / 2); ctx.lineTo(x + 30, y + h / 2); ctx.lineTo(x + 20, y + h / 2); ctx.closePath(); ctx.fill(); }
          ctx.restore();
        } else {
          ctx.fillStyle = B.kind === 'over' ? '#ff6a5a' : '#ffd27a'; ctx.fillRect(FW / 2 - 110 * k, y - h / 2 + 6, 220 * k, 1.5); ctx.fillRect(FW / 2 - 110 * k, y + h / 2 - 7.5, 220 * k, 1.5);
        }
        var col = warn ? (Math.floor(a / 260) % 2 ? '#ff5a4a' : '#ffe0d0') : B.kind === 'over' ? '#ff8a7a' : B.kind === 'stage' || B.kind.indexOf('clear') === 0 ? '#ffe7a8' : '#ffffff';
        var sz = big ? 30 : 22; sz = fitSize(ctx, B.text, sz, FW - 40, 900);
        text(ctx, B.text, FW / 2 + slide, y - (B.sub ? 7 : 0), sz, col, 'center', 900, null, big ? 3 : 2);
        if (B.sub) text(ctx, B.sub, FW / 2 + slide * 0.6, y + (big ? 20 : 15), 11, '#cfe4ff', 'center', 800, null, 2);
        ctx.restore();
        uiR.push({ name: 'banner', x: 0, y: y - h / 2, w: FW, h: h });
      }

      /* ---------------------------------------------------------------- HUD around the field (host px) */
      function panelBg(ctx, x, y, w, h) {
        ctx.save();
        ctx.fillStyle = grad(ctx, x, y, x, y + h, [0, '#1b2340', 1, '#0c1024']); ctx.fillRect(x, y, w, h);
        ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
        ctx.strokeStyle = 'rgba(120,150,220,0.05)'; ctx.lineWidth = 1;
        for (var i = -h; i < w; i += 9) { ctx.beginPath(); ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + h, y); ctx.stroke(); }
        ctx.restore();
      }
      function card(ctx, x, y, w, h, title) {
        rr(ctx, x, y, w, h, 8); ctx.fillStyle = grad(ctx, 0, y, 0, y + h, [0, 'rgba(36,46,84,0.92)', 1, 'rgba(18,22,44,0.92)']); ctx.fill();
        ctx.strokeStyle = 'rgba(140,170,255,0.35)'; ctx.lineWidth = 1; ctx.stroke();
        rr(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 7); ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.stroke();
        if (title) { text(ctx, title, x + 12, y + 13, 10, '#8fb4ff', 'left', 800, 'rgba(0,0,0,0.5)', 2); ctx.fillStyle = 'rgba(140,170,255,0.25)'; ctx.fillRect(x + 12, y + 22, w - 24, 1); }
      }
      function miniShip(ctx, x, y, k) { var s = shipSprite(0); ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.drawImage(s.c, -s.w / 2, -s.h / 2, s.w, s.h); ctx.restore(); }
      function bombIcon(ctx, x, y, r, on) {
        ctx.save(); ctx.globalAlpha = on ? 1 : 0.28;
        ctx.beginPath(); ctx.arc(x, y + 1, r, 0, TAU); ctx.fillStyle = grad(ctx, x - r, y - r, x + r, y + r, [0, '#bfe8ff', 0.5, '#3d8bff', 1, '#14306e']); ctx.fill(); ctx.strokeStyle = '#08102a'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = '#ffe07a'; ctx.beginPath(); ctx.arc(x + r * 0.55, y - r * 0.75, r * 0.3, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.2, r * 0.28, 0, TAU); ctx.fill();
        ctx.restore();
      }
      function powerPips(ctx, x, y, w, lv) {
        var pw = (w - 8) / 3;
        for (var i = 0; i < 3; i++) {
          var px = x + i * (pw + 4), on = i < lv;
          rr(ctx, px, y, pw, 10, 3); ctx.fillStyle = on ? grad(ctx, 0, y, 0, y + 10, [0, '#fff0b0', 0.5, '#ffb03a', 1, '#d0601a']) : 'rgba(255,255,255,0.08)'; ctx.fill();
          ctx.strokeStyle = on ? 'rgba(255,220,140,0.9)' : 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1; ctx.stroke();
        }
      }
      function keycap(ctx, x, y, label) { ctx.font = '800 10px ' + FONT; var w = Math.max(18, ctx.measureText(label).width + 10); rr(ctx, x, y - 9, w, 18, 4); ctx.fillStyle = grad(ctx, 0, y - 9, 0, y + 9, [0, '#3a4672', 1, '#232b4c']); ctx.fill(); ctx.strokeStyle = 'rgba(180,200,255,0.4)'; ctx.lineWidth = 1; ctx.stroke(); text(ctx, label, x + w / 2, y, 10, '#e8efff', 'center', 800, 'rgba(0,0,0,0.3)'); return w; }
      function waveTrack(ctx, x, y, w) {
        var W = lib.stage.waves, n = W.length + (lib.stage.boss ? 1 : 0), cur = G.flow === 'boss' || G.flow === 'warning' || G.flow === 'clear' ? W.length : Math.max(0, G.waveIdx);
        var step = n > 1 ? (w - 20) / (n - 1) : 0;
        ctx.strokeStyle = 'rgba(140,170,255,0.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 10, y); ctx.lineTo(x + w - 10, y); ctx.stroke();
        for (var i = 0; i < n; i++) {
          var cx = x + 10 + i * step, done = i < cur || (G.flow === 'gap' && i === cur) || G.flow === 'clear', now = i === cur && !done, boss = lib.stage.boss && i === W.length;
          ctx.beginPath(); ctx.arc(cx, y, boss ? 7 : 5.5, 0, TAU); ctx.fillStyle = done ? '#ffc94a' : now ? '#ffffff' : '#2a3358'; ctx.fill(); ctx.strokeStyle = now ? '#ffc94a' : 'rgba(180,200,255,0.5)'; ctx.lineWidth = now ? 2 : 1; ctx.stroke();
          if (boss) { ctx.fillStyle = done ? '#5a1a10' : now ? '#c8341c' : '#9aa6d0'; ctx.font = '900 8px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('B', cx, y + 0.5); }
        }
        return cur;
      }
      function waveLabel() { return G.flow === 'idle' ? 'READY' : G.flow === 'boss' || G.flow === 'warning' ? 'BOSS' : G.flow === 'clear' ? 'CLEAR' : G.flow === 'intro' ? 'READY' : 'WAVE ' + (G.waveIdx + 1) + '/' + lib.stage.waves.length; }
      /* layout: {W, H, field: {x, y, w, h}, mode: 'side' | 'strips' | 'overlay', hi, touch} */
      function drawHUD(ctx, L) {
        if (!ctx || !L) return;
        hudR = []; lastLayout = L;
        try {
          devNow = devOf(ctx);
          var F = L.field, hi = Math.max(num(L.hi, 0), G.score);
          if (L.mode === 'side') {
            var lw = F.x, rx = F.x + F.w, rw = L.W - rx;
            panelBg(ctx, 0, 0, lw, L.H); panelBg(ctx, rx, 0, rw, L.H);
            /* bezel */
            ctx.fillStyle = '#05070f'; ctx.fillRect(F.x - 6, 0, 6, L.H); ctx.fillRect(rx, 0, 6, L.H);
            ctx.fillStyle = grad(ctx, F.x - 6, 0, F.x, 0, [0, '#3a4a80', 1, '#0b0f20']); ctx.fillRect(F.x - 5, 0, 4, L.H);
            ctx.fillStyle = grad(ctx, rx, 0, rx + 6, 0, [0, '#0b0f20', 1, '#3a4a80']); ctx.fillRect(rx + 1, 0, 4, L.H);
            var cw = Math.min(230, lw - 36), cx = lw - 18 - cw;
            if (L.title && cw >= 120) {
              card(ctx, cx, 24, cw, 92, 'HIGH SCORE');
              text(ctx, fmtScore(hi), cx + cw - 12, 58, fitSize(ctx, fmtScore(hi), 26, cw - 24, 900), '#ffd27a', 'right', 900);
              text(ctx, 'Beat it in one stage', cx + cw - 12, 92, 11, '#c8d4f4', 'right', 700);
              var lines = ['Fly and hold fire to', 'shoot down each wave.', 'P capsules raise your', 'power (3 levels).', 'A bomb turns enemy', 'bullets into coins.'], hh2 = 40 + lines.length * 17 + 6;
              card(ctx, cx, 132, cw, hh2, 'HOW TO PLAY');
              lines.forEach(function (ln, li) { text(ctx, ln, cx + 12, 132 + 40 + li * 17, 11, '#c8d4f4', 'left', 700); });
              hudR.push({ name: 'hiscore', x: cx, y: 24, w: cw, h: 92 }, { name: 'howto', x: cx, y: 132, w: cw, h: hh2 });
            } else if (cw >= 120) {
              card(ctx, cx, 24, cw, 92, 'SCORE');
              text(ctx, fmtScore(G.score), cx + cw - 12, 56, fitSize(ctx, fmtScore(G.score), 28, cw - 24, 900), '#ffffff', 'right', 900);
              text(ctx, 'HI  ' + fmtScore(hi), cx + cw - 12, 92, 11, '#ffd27a', 'right', 800);
              hudR.push({ name: 'score', x: cx, y: 24, w: cw, h: 92 });
              card(ctx, cx, 132, cw, 58, 'SHIPS');
              for (var i = 0; i < Math.min(ship.lives, 6); i++) miniShip(ctx, cx + 24 + i * 26, 166, 0.62);
              card(ctx, cx, 202, cw, 58, 'BOMBS');
              for (i = 0; i < 5; i++) bombIcon(ctx, cx + 22 + i * 26, 235, 8, i < ship.bombs);
              card(ctx, cx, 272, cw, 66, 'POWER');
              powerPips(ctx, cx + 12, 303, cw - 24, ship.power);
              text(ctx, ship.power >= 3 ? 'MAX' : 'LV ' + ship.power, cx + cw - 12, 13 + 272, 10, '#ffd27a', 'right', 800);
              text(ctx, ['', 'Twin bolts', 'Spread bolts', 'Full spread'][ship.power], cx + 12, 325, 10, '#c8d4f4', 'left', 700);
              hudR.push({ name: 'ships', x: cx, y: 132, w: cw, h: 58 }, { name: 'bombs', x: cx, y: 202, w: cw, h: 58 }, { name: 'power', x: cx, y: 272, w: cw, h: 66 });
              card(ctx, cx, 350, cw, 96, 'THIS RUN');
              [['Foes downed', String(G.kills)], ['Coins', String(G.coins)], ['Grazes', String(G.grazes)]].forEach(function (r2, ri) { text(ctx, r2[0], cx + 12, 390 + ri * 20, 11, '#c8d4f4', 'left', 700); text(ctx, r2[1], cx + cw - 12, 390 + ri * 20, 12, '#ffffff', 'right', 900); });
              hudR.push({ name: 'run', x: cx, y: 350, w: cw, h: 96 });
            }
            var cw2 = Math.min(230, rw - 36), cx2 = rx + 18;
            if (cw2 >= 120) {
              if (!L.title) {
              card(ctx, cx2, 24, cw2, 92, lib.stage.name.toUpperCase());
              text(ctx, waveLabel(), cx2 + 12, 56, 17, '#ffffff', 'left', 900);
              waveTrack(ctx, cx2 + 8, 92, cw2 - 16);
              hudR.push({ name: 'wave', x: cx2, y: 24, w: cw2, h: 92 });
              var b = bossOf();
              if (b && b.alive && !b.flee) {
                card(ctx, cx2, 128, cw2, 58, 'BOSS');
                var fr = b.hp / b.maxHp; ctx.fillStyle = '#2a1018'; rr(ctx, cx2 + 12, 160, cw2 - 24, 10, 3); ctx.fill();
                ctx.fillStyle = grad(ctx, cx2, 0, cx2 + cw2, 0, [0, '#ff3a2a', 1, '#ffc23a']); rr(ctx, cx2 + 12, 160, Math.max(4, (cw2 - 24) * fr), 10, 3); ctx.fill();
                text(ctx, Math.round(fr * 100) + '%', cx2 + cw2 - 12, 141, 10, '#ffb47a', 'right', 800);
                hudR.push({ name: 'bossCard', x: cx2, y: 128, w: cw2, h: 58 });
              }
              }
              var ry = b && b.alive && !b.flee ? 198 : 128;
              var hy = L.title ? Math.max(200, L.H - 196) : ry;
              if (L.H - hy >= 180) {
                card(ctx, cx2, hy, cw2, 170, 'CONTROLS');
                var rows = [['Arrows', 'Move'], ['Z', 'Fire (hold)'], ['X', 'Bomb'], ['Shift', 'Focus (slow)'], ['P', 'Autoplay']];
                rows.forEach(function (r2, ri) { var yy = hy + 40 + ri * 26; keycap(ctx, cx2 + 12, yy, r2[0]); text(ctx, r2[1], cx2 + cw2 - 12, yy, 11, '#c8d4f4', 'right', 700); });
                hudR.push({ name: 'controls', x: cx2, y: hy, w: cw2, h: 170 });
              }
            }
          } else {
            var top = L.mode === 'strips' ? F.y : 0, bot = L.mode === 'strips' ? L.H - (F.y + F.h) : 0;
            if (L.mode === 'strips') { panelBg(ctx, 0, 0, L.W, top); panelBg(ctx, 0, F.y + F.h, L.W, bot); ctx.fillStyle = '#05070f'; ctx.fillRect(0, top - 2, L.W, 2); ctx.fillRect(0, F.y + F.h, L.W, 2); }
            if (L.mode === 'overlay' && F.x > 0) { panelBg(ctx, 0, 0, F.x, L.H); panelBg(ctx, F.x + F.w, 0, L.W - F.x - F.w, L.H); }
            if (L.title) { if (L.mode === 'strips') { text(ctx, 'HI ' + fmtScore(hi), L.W / 2, top / 2, 13, '#ffd27a', 'center', 900); hudR.push({ name: 'hiscore', x: L.W / 2 - 80, y: top / 2 - 10, w: 160, h: 20 }); if (bot >= 50) { var by4 = F.y + F.h + bot / 2; text(ctx, 'Shoot down 3 waves and the boss', L.W / 2, by4 - 9, 11, '#c8d4f4', 'center', 700); text(ctx, 'P capsules: power   Bombs: bullets to coins', L.W / 2, by4 + 9, 11, '#c8d4f4', 'center', 700); hudR.push({ name: 'titleHelp', x: 20, y: by4 - 20, w: L.W - 40, h: 40 }); } } return; }
            var strip = L.mode === 'strips', ty = strip ? top / 2 + 1 : 16, two = strip && top >= 44;
            text(ctx, fmtScore(G.score), 12, ty - (two ? 7 : 0), 17, '#ffffff', 'left', 900);
            if (two) text(ctx, 'HI ' + fmtScore(hi), 12, ty + 12, 10, '#ffd27a', 'left', 800);
            text(ctx, waveLabel(), L.W - 12, ty - (two ? 7 : 0), 12, '#ffe7a8', 'right', 900);
            hudR.push({ name: 'score', x: 0, y: ty - 16, w: 150, h: 32 }, { name: 'wave', x: L.W - 110, y: ty - 16, w: 110, h: 24 });
            /* ships and bombs: bottom strip (two rows) or under the score (overlay) */
            var sy = strip ? F.y + F.h + bot / 2 - 10 : ty + 24, sy2 = sy + (strip ? 20 : 18);
            for (var j = 0; j < Math.min(ship.lives, 5); j++) miniShip(ctx, 18 + j * 26, sy, 0.62);
            for (j = 0; j < 5; j++) bombIcon(ctx, 17 + j * 21, sy2 + 2, 7.5, j < ship.bombs);
            var px3 = strip ? L.W / 2 - 44 : L.W - 100, py3 = strip ? sy + 4 : ty + 18;
            if (strip) text(ctx, 'POWER', px3 + 44, sy - 6, 11, '#8fb4ff', 'center', 800, null, 2);
            powerPips(ctx, px3, py3, 88, ship.power);
            hudR.push({ name: 'status', x: 0, y: sy - 14, w: 132, h: sy2 - sy + 26 }, { name: 'power', x: px3 - 4, y: py3 - (strip ? 18 : 4), w: 96, h: strip ? 34 : 18 });
            var by2 = strip ? F.y + F.h + bot / 2 : F.y + F.h - 40;
            if (L.touch) {
              var br = 22, bxx = L.W - 34, byy = by2, canBomb = ship.alive && ship.entering <= 0 && ship.bombs > 0 && G.bombCd <= 0;
              ctx.save(); ctx.globalAlpha = canBomb ? 1 : 0.4;
              ctx.beginPath(); ctx.arc(bxx, byy, br, 0, TAU); ctx.fillStyle = grad(ctx, bxx, byy - br, bxx, byy + br, [0, 'rgba(70,130,255,0.9)', 1, 'rgba(20,40,110,0.9)']); ctx.fill(); ctx.strokeStyle = 'rgba(200,225,255,0.8)'; ctx.lineWidth = 1.5; ctx.stroke();
              bombIcon(ctx, bxx - 6, byy - 2, 7, true); text(ctx, String(ship.bombs), bxx + 9, byy + 5, 12, '#ffffff', 'center', 900); ctx.restore();
              hudR.push({ name: 'bombButton', x: bxx - br, y: byy - br, w: br * 2, h: br * 2 });
            }
          }
        } catch (err) { S.drawErrors = (S.drawErrors || 0) + 1; }
      }
      /* the HUD for 'strips': ships and bombs share the bottom-left; draw ships above bombs */
      function hudHit(x, y) { for (var i = 0; i < hudR.length; i++) { var r = hudR[i]; if (r.name === 'bombButton' && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return 'bomb'; } return null; }
      /* a sheet of every craft alone, for the asset preview (tools and critics) */
      function drawSheet(ctx, x, y, scale) {
        devNow = devOf(ctx) * (scale || 1);
        var list = [['ship', shipSprite(0)], ['ship bank L', shipSprite(-1)], ['ship bank R', shipSprite(1)]], k;
        for (k in lib.enemies) { var d = lib.enemies[k]; list.push([k, enemySprite({ def: d, kind: k, size: d.size || 26, heading: Math.PI / 2, boss: !!d.boss, phase: 0 })]); }
        list.push(['stormkeel p2', enemySprite({ def: lib.enemies.stormkeel || ENEMIES.stormkeel, kind: 'stormkeel', size: 150, heading: Math.PI / 2, boss: true, phase: 1 })]);
        list.push(['stormkeel p3', enemySprite({ def: lib.enemies.stormkeel || ENEMIES.stormkeel, kind: 'stormkeel', size: 150, heading: Math.PI / 2, boss: true, phase: 2 })]);
        list.push(['cloud 0', cloudSprite(0)], ['cloud 1', cloudSprite(1)], ['cloud 2', cloudSprite(2)], ['cloud 3', cloudSprite(3)]);
        list.push(['boss turret', spr('turret8', 36, 36, function (g) { g.rotate(8 / 32 * TAU); rr(g, -2, -14, 4, 10, 1.5); g.fillStyle = '#2a2d38'; g.fill(); g.strokeStyle = '#0d0d14'; g.lineWidth = 1; g.stroke(); g.beginPath(); g.arc(0, 0, 6.5, 0, TAU); g.fillStyle = grad(g, -6, -6, 6, 6, [0, '#8a93ab', 1, '#2f3442']); g.fill(); g.strokeStyle = '#0d0d14'; g.lineWidth = 1.4; g.stroke(); light(g, 26, 26, 0.7); })]);
        list.push(['power', itemSprite('power')], ['bomb', itemSprite('bomb')], ['coin', coinSprite(0)], ['bolt 1', boltSprite(1)], ['bolt 3', boltSprite(3)]);
        return list;
      }
      inst.drawWorld = drawWorld; inst.drawFieldUI = drawFieldUI; inst.drawHUD = drawHUD; inst.hudHit = hudHit; inst._sheet = drawSheet;
      inst.uiRects = function () { return uiR.concat(hudR); }; inst.fieldUIRects = function () { return uiR.slice(); }; inst.hudRects = function () { return hudR.slice(); };
      inst.layout = function () { return lastLayout; };
      inst._paint = { ship: paintShip, looks: LOOK, boss: paintBoss, strip: paintStrip, enemySprite: enemySprite, shipSprite: shipSprite, light: light, setDev: function (d) { devNow = d; } };
    }
