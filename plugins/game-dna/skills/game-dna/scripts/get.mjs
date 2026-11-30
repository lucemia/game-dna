#!/usr/bin/env node
// Game DNA: fetch one or more elements (module files + one combined prompt) into a folder of your game.
// The same combine step as the Basket on https://game-dna.pages.dev (compatibility check included).
// Node 18+; no dependencies; reads only the public site. MIT.
//
//   node get.mjs damage-pop                       -> ./game-dna/COMBO.md + damage-pop.js + damage-pop.README.md
//   node get.mjs damage-pop hit-stop-shake --out vendor/game-dna
//   node get.mjs kart-racer-3d --starter          -> a system element's starter game, to extend
//   node get.mjs damage-pop --param duration=1400 --param damage-pop.palette=warm
//   node get.mjs --list                           -> every element: id, kind, category, one line
//   node get.mjs --check damage-pop damage-numbers  -> compatibility report only, writes nothing
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const args = process.argv.slice(2);
const opt = { ids: [], params: [], starter: false, force: false, out: 'game-dna', list: false, check: false,
  base: process.env.GAME_DNA_BASE || 'https://game-dna.pages.dev' };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--starter') opt.starter = true;
  else if (a === '--force') opt.force = true;
  else if (a === '--list') opt.list = true;
  else if (a === '--check') opt.check = true;
  else if (a === '--out') opt.out = args[++i];
  else if (a === '--param') opt.params.push(args[++i]);
  else if (a === '--base') opt.base = args[++i];
  else if (a === '-h' || a === '--help') { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\nimport ')[0]); process.exit(0); }
  else if (a.startsWith('-')) { console.error(`unknown option ${a}`); process.exit(2); }
  else opt.ids.push(a);
}
const base = opt.base.replace(/\/+$/, '');

async function get(p, binary) {
  const r = await fetch(`${base}/${p}`, { redirect: 'follow' });
  if (!r.ok) throw new Error(`${base}/${p}: HTTP ${r.status}`);
  return binary ? Buffer.from(await r.arrayBuffer()) : r.text();
}

const ctx = { window: {}, console };
ctx.window.window = ctx.window; ctx.self = ctx.window;
vm.createContext(ctx);
for (const f of ['combine-core.js', 'basket-data.js']) vm.runInContext(await get(`site/assets/${f}`), ctx);
const Core = ctx.window.GameDNACombine, D = ctx.window.DNA_BASKET_DATA;
if (!Core || !D) { console.error('could not load the combine step from the site'); process.exit(1); }

if (opt.list || !opt.ids.length) {
  for (const [id, e] of Object.entries(D.elements).sort()) {
    const j = e.json || {};
    console.log(`${id} | ${j.kind === 'system' ? 'system (starter game)' : 'add-on'} | ${j.family || ''} | ${(j.oneLiner || j.name || '').split(/(?<=[.:;])\s/)[0]}`);
  }
  if (!opt.ids.length && !opt.list) console.error('\nusage: node get.mjs <element-id> [more ids] [--starter] [--out DIR] [--param key=value]');
  process.exit(0);
}

const unknown = opt.ids.filter((id) => !D.elements[id]);
if (unknown.length) {
  const all = Object.keys(D.elements);
  for (const u of unknown) {
    const w = u.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    const near = all.filter((id) => w.some((x) => id.includes(x))).slice(0, 8);
    console.error(`unknown element "${u}"${near.length ? `; close: ${near.join(', ')}` : ''} (node get.mjs --list)`);
  }
  process.exit(2);
}

const r = Core.run(D, { ids: opt.ids, params: opt.params, starter: opt.starter, force: opt.force });
for (const x of r.report || []) if (x.level !== 'OK') console.log(`${x.level}: ${x.msg}`);
console.log(`compatibility: ${r.errors || 0} error(s), ${r.warnings || 0} warning(s), ${r.notes || 0} note(s)`);
if (r.errors) { console.error('not written: fix the errors above (pick one of two clashing elements, or add --starter for a system element)'); process.exit(1); }
if (opt.check) process.exit(0);

fs.mkdirSync(opt.out, { recursive: true });
const written = [];
for (const f of r.files || []) {
  const dst = path.join(opt.out, f.name);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, await get(f.path, true));
  written.push(f.name);
}
// a starter on its own: its README is the guide (no addon prompt to merge)
const startOnly = r.mode === 'starter' || (opt.starter && opt.ids.length === 1);
const guide = startOnly ? 'START.md' : 'COMBO.md';
const md = startOnly
  ? `# Start from the ${opt.ids[0]} starter game\n\nThis folder is a complete game. Open \`index.html\` through a local web server, read \`${written.find((n) => /README\.md$/i.test(n)) || 'README.md'}\` for its extension points, and build your game by adding code only through them (never edit the starter's own systems or modules).\n\nElement page with a live demo: ${base}/site/preview/dna/${opt.ids[0]}/\n`
  : r.md;
fs.writeFileSync(path.join(opt.out, guide), md);
console.log(`\nwrote ${opt.out}/${guide} and ${written.length} file(s): ${written.join(', ')}`);
console.log(`next: follow ${opt.out}/${guide} step by step; demos: ${opt.ids.map((id) => `${base}/site/preview/dna/${id}/`).join(' ')}`);
