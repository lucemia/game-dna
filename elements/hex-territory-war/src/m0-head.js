/* GameDNA_HexTerritoryWar v1.0.0 - B-17 Hex territory war (Game DNA library, system element).
 * One plain script, no dependencies, no import / export. One global: GameDNA_HexTerritoryWar. Source is ASCII only.
 *
 * A turn-based territory war on a pointy-top hex map. A seeded generator grows a fictional archipelago (2-4 islands:
 * deep sea, shallows, beach, plains, grassland, forest, hills, mountains, lakes, rivers), splits the land into regions
 * (seeded flood fill), joins the islands with sea links and hands the regions to 3-6 factions. Each turn a faction gets
 * reinforcements on its frontline, then attacks adjacent enemy regions; a battle is fought in rounds with a seeded RNG and
 * a defender edge that grows with the region's terrain; the attacker moves in on capture, leaving one behind. Computer
 * factions act in a fixed order with a capped number of attacks, best odds first. The rules resolve at once into an event
 * stream (turnStart, reinforce, attack, round, capture, hold, turnEnd, eliminated, end); the screen plays the stream back
 * (attack arcs, troop counts ticking down, +N pills, capture flash, turn banner), and a playback hook lets an add-on set
 * the duration of every event. Same seed + same inputs = same game.
 *
 *   var war = GameDNA_HexTerritoryWar.create({view, seed, params, factions, terrains, onEvent, onShow, onHit, onEnd});
 *   war.start({seed})        a new map and a new war
 *   war.update(stepMs)       every fixed step (0 while frozen): playback, camera, computer turns
 *   war.drawScene(ctx)       sea, hexes, faction tint, borders, sea links, arcs, troop pills, names
 *   war.drawUI(ctx)          turn banner, faction panel, region card, buttons, help line
 *   war.key(k) / war.pointer(type, x, y, id) / war.wheel(dy, x, y)   input in the host's logical px
 *   API in module/README.md.
 *
 * Some code below is adapted from MIT-licensed projects (the hex grid and pixel picking, region adjacency over hex
 * neighbours, sea routes joining island groups, battle rounds with a defender edge, frontline reinforcement, the computer's
 * best-odds attack order and the playback speeds):
 *
 *   Copyright (c) 2026 Andrej Karpathy (usaciv)
 *   Copyright (c) 2026 EarthCiv contributors (EarthCiv, https://github.com/earthciv/earthciv)
 *   Copyright (c) 2026 taiwanciv contributors (Taiwan edition and Traditional Chinese interface)
 *
 *   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
 *   documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
 *   rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
 *   persons to whom the Software is furnished to do so, subject to the following conditions:
 *
 *   The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
 *   Software.
 *
 *   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
 *   WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
 *   COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
 *   OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
(function (root) {
  'use strict';
  var VERSION = '1.0.0';
  var STEP = 1000 / 60;
  var TAU = Math.PI * 2, SQRT3 = Math.sqrt(3);

  /* ---------- small helpers ---------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function num(v, d) { return v == null || v === '' || isNaN(+v) ? d : +v; }
  function ease(u) { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }
  function easeOut(u) { u = clamp(u, 0, 1); return 1 - (1 - u) * (1 - u) * (1 - u); }
  function backOut(u) { u = clamp(u, 0, 1); var c = 1.7; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); }
  function copy(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function rng(seed) {   // mulberry32; state() / set() let the rules save and restore the stream
    var a = seed >>> 0 || 1;
    var f = function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.state = function () { return a; }; f.set = function (s) { a = s >>> 0; };
    return f;
  }
  // cheap deterministic per-cell value in [0, 1)
  function hash01(i, salt) {
    var h = (Math.imul(i | 0, 374761393) + Math.imul((salt | 0) + 1, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  // smooth value noise on a lattice, then fractal sum
  function vnoise(x, y, salt) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var h = function (a, b) { return hash01(Math.imul(a, 7919) ^ Math.imul(b, 104729), salt); };
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
  }
  function fbm(x, y, salt) { var s = 0, a = 0.5, f = 1, n = 0; for (var o = 0; o < 4; o++) { s += a * vnoise(x * f, y * f, salt + o * 31); n += a; a *= 0.5; f *= 2.03; } return s / n; }
  var RGBC = {};
  function rgb(h) {
    var v = RGBC[h]; if (v) return v;
    if (h.charAt(0) === '#') { var s = h.slice(1); if (s.length === 3) s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2); var n = parseInt(s, 16); v = [n >> 16, (n >> 8) & 255, n & 255]; }
    else { var m = h.match(/[\d.]+/g) || [0, 0, 0]; v = [+m[0], +m[1], +m[2]]; }
    return (RGBC[h] = v);
  }
  function mix(a, b, t) { var x = rgb(a), y = rgb(b); return 'rgb(' + Math.round(lerp(x[0], y[0], t)) + ',' + Math.round(lerp(x[1], y[1], t)) + ',' + Math.round(lerp(x[2], y[2], t)) + ')'; }
  function rgba(h, a) { var x = rgb(h); return 'rgba(' + x[0] + ',' + x[1] + ',' + x[2] + ',' + a + ')'; }
  function shade(h, k) { return k >= 0 ? mix(h, '#ffffff', k) : mix(h, '#000000', -k); }
  var warned = {};
  function warn(label, e) { var k = label + ':' + (e && e.message); if (warned[k]) return; warned[k] = 1; if (typeof console !== 'undefined') console.warn('GameDNA_HexTerritoryWar ' + label + ': ' + (e && e.message)); }
  function safe(fn, args, label) { if (typeof fn !== 'function') return undefined; try { return fn.apply(null, args); } catch (e) { warn(label || 'callback', e); return undefined; } }
