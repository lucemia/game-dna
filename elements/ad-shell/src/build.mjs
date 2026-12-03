// Build demo/ad.html: ONE self-contained file (module, game, art and config inline), the deliverable the size check reads.
// node elements/ad-shell/src/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const EL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let html = fs.readFileSync(path.join(EL, 'src/ad.html'), 'utf8');
html = html.replace(/<!--INLINE:([^>]+)-->/g, (m, f) => {
  const src = fs.readFileSync(path.join(EL, f), 'utf8').replace(/<\/script/gi, '<\\/script');
  return '<script>\n' + src + '\n</script>';
});
const cfg = JSON.parse(fs.readFileSync(path.join(EL, 'config/ad-shell.json'), 'utf8'));
html = html.replace('/*CONFIG*/', 'window.ADSHELL_CONFIG = ' + JSON.stringify(cfg) + ';');
fs.writeFileSync(path.join(EL, 'demo/ad.html'), html);
console.log('demo/ad.html', Buffer.byteLength(html), 'bytes');
