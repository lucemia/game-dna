// Build the brand playable ads: ONE self-contained HTML file per drop-sort skin (P-02 Sort Rush starter + P-00 ad-shell).
// node elements/drop-sort/brand-demo/src/build.mjs   -> elements/drop-sort/brand-demo/<skin>.html
// Inputs are read as they are (the starter, its skins and art, the ad-shell module): nothing is edited, only inlined.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '..'), EL = path.resolve(OUT, '..'), ROOT = path.resolve(EL, '../..');
const read = p => fs.readFileSync(p, 'utf8');
const inline = src => '<script>\n' + src.replace(/<\/script/gi, '<\\/script') + '\n</script>';
const starter = read(path.join(EL, 'starter/index.html'));
const skinsJs = read(path.join(EL, 'starter/skins.js'));
const shell = read(path.join(ROOT, 'elements/ad-shell/module/ad-shell.js'));
const wiring = read(path.join(HERE, 'brand-kit.js'));
const brands = JSON.parse(read(path.join(HERE, 'brands.json')));
const LIMIT = 5 * 1024 * 1024;
let bad = 0;
for (const skin of ['market', 'juice', 'recycle']) {
  const B = brands[skin];
  let html = starter;
  // 1. data: all skins' data, then keep only this one (the starter falls back to the first skin it has)
  const keep = `(function(){var S=window.GameDNA_DropSortSkins||{};Object.keys(S).forEach(function(k){if(k!==${JSON.stringify(skin)})delete S[k];});})();`;
  html = html.replace('<script src="skins.js"></script>', () => inline(skinsJs) + '\n' + inline(keep));
  // 2. art: this skin's pictures only (data URIs), the other two script tags dropped
  for (const s of ['market', 'juice', 'recycle']) {
    const tag = `<script src="art/${s}-art.js"></script>`;
    if (!html.includes(tag)) throw new Error('starter changed: ' + tag + ' not found');
    html = html.replace(tag, () => (s === skin ? inline(read(path.join(EL, `starter/art/${s}-art.js`))) : ''));
  }
  // 3. the ad: shell module verbatim, the mock MRAID only when no real container injected one, the wiring, in the ADDONS SLOT
  const cfg = `window.BRAND_KIT = ${JSON.stringify({ skin, cta: B.cta })};\n` +
    `(function(){var q=new URLSearchParams(location.search);if(!window.mraid&&q.get('mraid')!=='none')GameDNA_AdShell.mockMraid({readyMs:q.has('t')?0:300,viewable:q.get('viewable')!=='0'});})();`;
  const slot = '<script>\n</script>\n<!-- ============================ END ADDONS SLOT';
  if (!html.includes(slot)) throw new Error('starter changed: empty ADDONS SLOT not found');
  html = html.replace(slot, () => inline(shell) + '\n' + inline(cfg) + '\n' + inline(wiring) + '\n<!-- ============================ END ADDONS SLOT');
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${B.title}</title>`);
  if (/<script[^>]+src=|<link[^>]+href=|url\(\s*['"]?https?:/i.test(html)) { console.error(skin, 'has an external reference'); bad++; }
  const file = path.join(OUT, skin + '.html');
  fs.writeFileSync(file, html);
  const bytes = Buffer.byteLength(html);
  if (bytes >= LIMIT) bad++;
  console.log(`${path.relative(ROOT, file)} ${bytes} bytes (${(bytes / 1048576).toFixed(2)} MB)${bytes < LIMIT ? '' : ' OVER 5 MB'}`);
}
process.exit(bad ? 1 : 0);
