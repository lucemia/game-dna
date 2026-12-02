/* GameDNA_MiniGolf (G-12 mini golf with par holes), v1.0.0. One global, no dependencies, no import/export, ASCII only.
   Top-down mini golf: drag back from the ball to aim and set the power (a dotted preview shows the first part of the
   path), the ball rebounds off walls, slopes push it, sand slows it, water costs a stroke, a turning windmill blocks the
   gap it guards, bumpers kick it back. A round of holes with par and a score card. Holes are plain JSON data; obstacle
   types are a small registry (windmill and bumper built in, more through types). Physics is circle vs. segments and
   circles in fixed 60 Hz frames with speed-based substeps, written here, deterministic (no Math.random, no wall clock):
   the same shot at the same hole frame always ends in the same place, which is what the shot search (solve) relies on
   to prove a hole can be holed within par. Everything is drawn in code. See README.md. */
(function (root) {
  'use strict';
  var VERSION = '1.0.0';
  var STEP = 1000 / 60, FPS = 60, TAU = Math.PI * 2;
  var BALL_R = 4.5, CUP_R = 7.5, WALL_T = 3.5, MAX_FRAMES = 900, WATER_DELAY = 54, WATER_IN = 10;   // the ball splashes 10 units past a pond's edge (the rim is 3.2 wide)
  // Parameters (README "Parameters"). Physics in world units (a hole is up to about 360 x 220 units) and seconds.
  var DEFAULTS = {
    greenSpeed: 1,     // x: higher = faster green (less rolling friction)
    bounce: 0.78,      // wall restitution
    sandDrag: 1,       // x sand friction
    slopeForce: 1,     // x every slope's push
    millSpeed: 1,      // x windmill turn rate
    maxPower: 430,     // ball speed at full power, units / s
    cupSpeed: 200,     // faster than this the ball skips over the cup
    preview: 1,        // dotted preview length: 0 off, 1 normal, 2 long
    maxStrokes: 7,     // strokes before the hole is picked up (scored as this many)
    intro: 72,         // frames of the hole banner before the first shot
    gap: 54,           // frames between the ball resting and the next shot (settle + aim)
    holes: 0,          // play the first N holes of the course (0 = all)
    ui: 1              // UI scale
  };
  function num(v, d) { return v == null || v === '' || isNaN(+v) ? d : +v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hashStr(s) { s = String(s); var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mkRng(seed) { var s = (seed >>> 0) || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function h2(x, y, k) { var h = Math.imul((x | 0) * 374761393 + (y | 0) * 668265263 + (k | 0) * 2147483647, 1274126177) >>> 0; h ^= h >>> 13; h = Math.imul(h, 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function easeOut(t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t) * (1 - t); }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  var TRUNC = { n: 0, list: [] };
