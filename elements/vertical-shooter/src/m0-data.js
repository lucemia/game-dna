/* vertical-shooter.js - Game DNA A-19 Vertical scrolling shooter (module v1.0.0)
 *
 * One plain script, no import/export. Defines one global: GameDNA_VerticalShooter.
 * A vertical scrolling shooter in a fixed 360 x 640 field: the player's ship moves freely and fires
 * while a key is held, three power levels from pick-ups, a bomb that turns every enemy bullet on
 * screen into score coins pulled to the ship, enemy waves entering in formations (line, fan, swoop,
 * column, single), a boss after the last wave, scrolling ground and two cloud layers, a HUD.
 * Enemy bullets come from the A-08 bullet-patterns module (GameDNA_Bullets, loaded first): this
 * module only decides when and where each enemy fires a pattern, the bullets are A-08's.
 * Enemies, waves and the boss are plain data (ENEMIES, WAVES, STAGE below); checkContent() checks
 * them and simulate() runs the built-in autoplayer headless (checks/content.mjs uses both).
 *
 * Deterministic: everything advances in update(dtMs) from a seed; no Math.random, no wall clock.
 * The host keeps its own scenes: the module reports hits (onHit), events (onEvent) and the end (onEnd).
 * Source is ASCII only.
 */
(function (root) {
  'use strict';
  var VERSION = '1.0.0';
  var FW = 360, FH = 640, TAU = Math.PI * 2, D2R = Math.PI / 180, STEP = 1000 / 60;

  /* ------------------------------------------------------------------ helpers */
  function num(v, d) { return v == null || v === '' || !isFinite(+v) ? d : +v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOut(t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t) * (1 - t); }
  function easeInOut(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function hash1(n) { n = (n | 0) * 374761393 + 668265263; n = (n ^ (n >>> 13)) * 1274126177; n = n ^ (n >>> 16); return ((n >>> 0) % 100000) / 100000; }
  function hash2(a, b) { return hash1((a | 0) * 7919 + (b | 0) * 104729 + 17); }
  function mulberry(seed) { var s = (seed >>> 0) || 1; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function copy(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function bez(p0, p1, p2, p3, t) { var u = 1 - t; return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3; }
  function fmtScore(n) { n = Math.max(0, Math.round(n)); var s = String(n); return s.replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  /* ================================================================== CONTENT (plain data, one place)
     Enemy: {name, look ('dart' | 'hornet' | 'gunship' | 'pod' | 'boss', or your own with draw), tint {body, trim, glow} (optional
     colours over the look), hp, r (hit radius, field px), score, coins (coins dropped), drop ('power' | 'bomb' | null),
     fire: [{pattern (A-08 pattern data or preset name), every (ms), first (ms after spawn), jitter (ms), color, muzzle}] (cycled),
     fireWhen ('hold': only while holding position | 'always'), size (draw height px)}.
     Boss: the same plus boss: true and phases [{from (HP fraction it starts at), fire: [...], every, sway (px), period (ms)}].
     Wave: {id, name, groups: [{at (ms after the wave starts), enemy, formation ('line' | 'fan' | 'swoop' | 'column' | 'single'),
     n, x (centre), y (hold row), side ('left' | 'right', swoop), spacing (px), hold (ms), drop (item when the whole group dies)}]}.
     Stage: {name, waves: [wave ids in order], boss: enemy id}. */
  var ENEMIES = {
    dart: { name: 'Dart', look: 'dart', hp: 4, r: 12, score: 100, coins: 1, size: 30, fireWhen: 'hold',
      fire: [{ pattern: { shape: 'aimed', count: 1, speed: 150, kind: 'shard', size: 4.5, bursts: 1 }, every: 1300, first: 600, jitter: 500, color: 'ember' }] },
    hornet: { name: 'Hornet', look: 'hornet', hp: 3, r: 12, score: 150, coins: 1, size: 30, fireWhen: 'always',
      fire: [{ pattern: { shape: 'aimed', count: 3, spread: 22, speed: 130, kind: 'rice', size: 4, bursts: 1 }, every: 99999, first: 1100, jitter: 250, color: 'rose' }] },
    gunship: { name: 'Gunship', look: 'gunship', hp: 150, r: 24, score: 1200, coins: 6, size: 60, fireWhen: 'hold',
      fire: [{ pattern: { shape: 'fan', count: 9, spread: 84, speed: 108, aim: true, bursts: 2, interval: 320, kind: 'rice', size: 4.5 }, every: 2300, first: 900, jitter: 300, color: 'violet', muzzle: 18 },
        { pattern: { shape: 'ring', count: 16, speed: 82, bursts: 2, interval: 450, rotate: 11, kind: 'orb', size: 5 }, every: 2300, first: 0, jitter: 300, color: 'magenta', muzzle: 18 }] },
    pod: { name: 'Supply Pod', look: 'pod', hp: 8, r: 13, score: 300, coins: 3, size: 30, drop: 'power', fireWhen: 'hold', fire: [] },
    stormkeel: { name: 'Stormkeel', look: 'boss', boss: true, hp: 2600, r: 54, score: 20000, coins: 40, size: 150,
      phases: [
        { from: 1, every: 1900, sway: 70, period: 5200, fire: [
          { pattern: { shape: 'fan', count: 13, spread: 110, speed: 115, aim: true, bursts: 3, interval: 260, kind: 'rice', size: 4.5 }, color: 'rose', muzzle: 30 },
          { pattern: { shape: 'ring', count: 22, speed: 86, bursts: 3, interval: 420, rotate: 8, kind: 'orb', size: 5 }, color: 'ember', muzzle: 30 }] },
        { from: 0.66, every: 2400, sway: 90, period: 4400, fire: [
          { pattern: { shape: 'spiral', count: 4, speed: 100, bursts: 30, interval: 95, spin: 13, kind: 'orb', size: 4.5, colorBy: 'arm' }, color: 'violet', muzzle: 26 },
          { pattern: { shape: 'aimed', count: 5, spread: 34, speed: 165, aim: true, bursts: 3, interval: 200, kind: 'shard', size: 5 }, color: 'rose', muzzle: 26 }] },
        { from: 0.33, every: 2100, sway: 110, period: 3800, fire: [
          { pattern: { shape: 'flower', count: 42, petals: 6, depth: 0.6, speed: 112, bursts: 1, kind: 'orb', size: 4.5, colorBy: 'petal' }, color: 'cyan', muzzle: 26 },
          { pattern: { shape: 'wave', count: 9, spread: 100, speed: 90, aim: true, bursts: 3, interval: 360, amp: 14, freq: 1.4, kind: 'rice', size: 4.5 }, color: 'magenta', muzzle: 26 },
          { pattern: { shape: 'ring', count: 18, speed: 78, turn: 45, turnCurve: [[0, 1], [900, 0.2], [2000, 0]], bursts: 2, interval: 500, rotate: 10, kind: 'shard', size: 4.5 }, color: 'rose', muzzle: 26 }] }
      ] }
  };
  var WAVES = {
    w1: { id: 'w1', name: 'Wave 1', groups: [
      { at: 0, enemy: 'dart', formation: 'line', n: 5, y: 120, spacing: 54, hold: 3200 },
      { at: 3000, enemy: 'hornet', formation: 'swoop', n: 6, side: 'left', drop: 'power' },
      { at: 5200, enemy: 'hornet', formation: 'swoop', n: 6, side: 'right' },
      { at: 7600, enemy: 'pod', formation: 'single', x: 110, y: 150, hold: 2600 },
      { at: 8200, enemy: 'dart', formation: 'fan', n: 7, hold: 3000 }] },
    w2: { id: 'w2', name: 'Wave 2', groups: [
      { at: 0, enemy: 'gunship', formation: 'single', x: 180, y: 130, hold: 6500 },
      { at: 1800, enemy: 'hornet', formation: 'swoop', n: 5, side: 'right' },
      { at: 4400, enemy: 'hornet', formation: 'swoop', n: 5, side: 'left' },
      { at: 7200, enemy: 'dart', formation: 'column', n: 6, x: 90, hold: 0 },
      { at: 7800, enemy: 'dart', formation: 'column', n: 6, x: 270, hold: 0, drop: 'bomb' },
      { at: 10400, enemy: 'pod', formation: 'single', x: 250, y: 140, hold: 2600 }] },
    w3: { id: 'w3', name: 'Wave 3', groups: [
      { at: 0, enemy: 'dart', formation: 'fan', n: 9, hold: 3000 },
      { at: 2600, enemy: 'gunship', formation: 'line', n: 2, y: 140, spacing: 170, hold: 6500 },
      { at: 5200, enemy: 'hornet', formation: 'swoop', n: 6, side: 'left' },
      { at: 6600, enemy: 'hornet', formation: 'swoop', n: 6, side: 'right', drop: 'power' },
      { at: 9600, enemy: 'dart', formation: 'line', n: 6, y: 100, spacing: 50, hold: 2600 }] }
  };
  var STAGE = { name: 'Stage 1', waves: ['w1', 'w2', 'w3'], boss: 'stormkeel' };
  var FORMATIONS = ['line', 'fan', 'swoop', 'column', 'single'];
  var LOOKS = ['dart', 'hornet', 'gunship', 'pod', 'boss'];
  /* player weapon by power level: [angle deg, x offset, damage, width] per bolt, fired every `every` ms */
  var POWER = [null,
    { every: 90, bolts: [[0, -6, 1, 1], [0, 6, 1, 1]] },
    { every: 85, bolts: [[0, -7, 1, 1], [0, 7, 1, 1], [-7, -12, 1, 1], [7, 12, 1, 1]] },
    { every: 80, bolts: [[0, -4, 1.4, 1.5], [0, 4, 1.4, 1.5], [-6, -11, 1, 1], [6, 11, 1, 1], [-15, -15, 1, 1], [15, 15, 1, 1]] }];
  var DEFAULTS = { lives: 3, bombs: 2, power: 1, scroll: 26, bulletSpeed: 1, density: 1, shipSpeed: 210, focusSpeed: 105,
    bombDamage: 24, invuln: 2400, magnet: 64, clouds: 'on', reduced: 'off', bossTimeout: 110000, scale: 1.2, autoPath: 'path' };
