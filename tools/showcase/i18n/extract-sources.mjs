// Write the English source text that each element's zh-TW fields replace, for translators (nothing is translated here).
//   node tools/showcase/i18n/extract-sources.mjs [OUT.json]   (default: tools/showcase/i18n/sources.json, not committed)
// Rebuilds the showcase (node tools/build-site.mjs --preview, same output) with GAME_DNA_I18N_SOURCES=OUT; site-preview.mjs
// records, per public element in category order: name, category, subtitle ('' = new, no English source), oneLiner (the
// lede / card line the zh oneLiner replaces), does ("What it does"), fits[] ("Made for" chips), notFor[], captions[] (by
// moment index), status (the English "Tested" line; the zh status is shown as an extra line under it).
// The build reads elements/<id>/i18n/zh-TW.json with this shape (every field optional; an empty or missing field shows
// English + 尚未翻譯; arrays replace the whole list, captions by moment index):
//   { "subtitle": "…", "oneLiner": "…", "does": "…", "fits": ["…"], "notFor": ["…"], "captions": ["…"], "status": "…" }
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const out = path.resolve(process.argv[2] || path.join(ROOT, 'tools', 'showcase', 'i18n', 'sources.json'));
execFileSync(process.execPath, [path.join(ROOT, 'tools', 'build-site.mjs'), '--preview'], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, GAME_DNA_I18N_SOURCES: out } });
