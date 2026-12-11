#!/usr/bin/env node
/* quest2-sample.mjs: the lantern-road home page (G182): one side-scrolling pixel level as a fixed full-screen stage;
 * scrolling walks the traveller and moves the camera past one stop per element family.
 *
 *   buildLantern(cfg)                 called by tools/site-preview.mjs: writes the showcase home pages
 *                                     site/preview/index.html and site/preview/zh-tw/index.html, assets in site/preview/assets/q2/
 *   node tools/quest2-sample.mjs      the stand-alone sample (same page, noindex): site/quest2/, plus site/quest2/demo-01/
 *
 * It reads the element list pages that site-preview.mjs wrote just before (site/preview/elements/, .../zh-tw/elements/)
 * for the family names and the element cards, so catalog strings and translations are not duplicated here. New strings: STR.
 *   road:   tools/showcase/quest2/stops/    (_road.json + one file per stop; made by build/layout.py)
 *   art:    tools/showcase/quest2/art/      (art.py, from the generated images in art-gen/)
 *   stills: tools/showcase/quest2/stills/   (shots.py --stills: frames of the live stage, for the static page)
 *   fonts:  tools/showcase/quest2/fonts/    (fonts.py: subsets, including the zh glyphs listed in fonts/zh-chars.txt)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'tools/showcase/quest2');
let OUT = path.join(ROOT, 'site/quest2'), ASSETS = path.join(OUT, 'assets');
let CFG = { sample: true, head: {}, title: {}, desc: {} };
const META = JSON.parse(fs.readFileSync(path.join(SRC, 'art/art.json'), 'utf8'));

// the road: stops/_road.json (world, skies, title, end, props) and one stops/<family>.json per stop, in road order
const ROAD = JSON.parse(fs.readFileSync(path.join(SRC, 'stops/_road.json'), 'utf8'));
const STOPS = ['A', 'B', 'C', 'E', 'F', 'G', 'H', 'I', 'J', 'L', 'N', 'P'];      // the stops that are built, in road order
ROAD.stops = STOPS.map(f => JSON.parse(fs.readFileSync(path.join(SRC, 'stops', f + '.json'), 'utf8')));
const STATION = STOPS[0];
// scroll track in screen heights (stage.js walks the traveller by it, q2.js shows the text layers by it):
// walks[k] = the walk to stop k (the last one: to the end screen); each stop holds the page for 1.05 screens
const TRACK = (() => {
  const r = v => Math.round(v * 100) / 100, walks = [], range = { hero: [-1, 0.4] }, go = { hero: 0 }; let p = 0.12;
  STOPS.forEach((f, k) => { const w = [r(p), r(p + 1.4)]; walks.push(w); range['next' + (k + 1)] = [r(w[0] + 0.4), r(w[1] - 0.25)]; range['stop' + k] = [r(w[1] - 0.05), r(w[1] + 1.19)]; go['stop' + k] = r(w[1] + 0.5); p = w[1] + 1.05; });
  const w = [r(p), r(p + 1.7)]; walks.push(w); /* the last walk is longer: noon has to turn into evening */ range['next' + (STOPS.length + 1)] = [r(w[0] + 0.24), r(w[1] - 0.2)]; range.end = [r(w[1] - 0.08), 99]; go.end = r(w[1] + 0.5);
  return { walks, end: go.end, range, go };
})();
const LANGS = {
  en: { code: 'en', src: 'site/preview/elements/index.html', out: 'index.html' },
  zh: { code: 'zh-Hant-TW', src: 'site/preview/zh-tw/elements/index.html', out: 'zh-tw/index.html' },
};
const STR = {
  en: {
    title: 'Game DNA – the lantern road (design sample)',
    nav: { elements: 'Elements', styles: 'Styles', start: 'Start', pack: 'Pack', lang: 'Language', main: 'Main' },
    eyebrow: '{total} playable elements', eyebrow2: '{n} stations',
    h1a: 'Drop game feel into', h1b: 'your own game.',
    hint: 'Scroll down to set off',
    live: 'This stage is running live: sky, lights, glow, camera, weather and the turning globe are eight elements from the catalog.',
    next: 'Next', station: 'Stop', elements: '{n} elements',
    endKicker: 'The lantern road', endTitle: 'The end of the road',
    endBody: '{n} stops, {total} elements. Walk back to any stop, search, or open the full list.', endBack: 'Back to a stop', peek: '{n} elements at this stop', endLink: 'Open the full element list',
    foot: { all: 'All elements', styles: 'Art styles', start: 'Start in 5 minutes', tests: 'How we test', about: 'About & credits' },
    seen: '{n} / {total} seen', search: 'Search', list: 'List view', stage: 'Stage view', ruler: 'Stations',
    sPlaceholder: 'Search all {total} elements', sHint: 'Enter opens the element · Esc closes', sNone: 'No element matches.', sHere: 'on this road', sLabel: 'Search elements',
    skip: 'Skip to the element list', pager: 'Page {a} of {b}', prev: 'Previous elements', more: 'More elements',
    stillAlt: { title: 'A traveller with a lantern at a camp under an old tree hung with iron lanterns, by a stone arch, in the afternoon.', end: 'A round stone beacon tower at the end of the road, its great lantern lit against an evening sky.' },
  },
  zh: {
    title: 'Game DNA – 提燈的路（設計樣張）',
    nav: { elements: '元素', styles: '畫風', start: '開始', pack: '背包', lang: '語言', main: '主選單' },
    eyebrow: '{total} 個可以玩的元素', eyebrow2: '{n} 站',
    h1a: '把遊戲手感放進', h1b: '你自己的遊戲',
    hint: '往下捲，上路',
    live: '這個舞台是即時跑的：天空、光源、光暈、鏡頭、天氣和那顆轉動的地球儀，是目錄裡的八個元素。',
    next: '下一站', station: '第', elements: '{n} 個元素',
    endKicker: '提燈的路', endTitle: '路的盡頭',
    endBody: '{n} 站、{total} 個元素。可以回到任何一站、直接搜尋，或打開完整清單。', endBack: '回到某一站', peek: '這一站有 {n} 個元素', endLink: '打開完整的元素清單',
    foot: { all: '全部元素', styles: '畫風', start: '5 分鐘開始', tests: '怎麼測試', about: '關於與致謝' },
    seen: '看過 {n} / {total}', search: '搜尋', list: '列表檢視', stage: '舞台檢視', ruler: '各站',
    sPlaceholder: '搜尋全部 {total} 個元素', sHint: 'Enter 打開元素 · Esc 關閉', sNone: '找不到符合的元素。', sHere: '在這條路上', sLabel: '搜尋元素',
    skip: '跳到元素清單', pager: '第 {a} / {b} 頁', prev: '前一批元素', more: '更多元素',
    stillAlt: { title: '下午的營地：提燈的旅人站在掛著鐵燈籠的老樹下，旁邊是一座石拱門。', end: '路的盡頭是一座圓形石燈塔，傍晚的天色裡，塔頂的大燈籠亮著。' },
  },
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const T = (s, v) => Object.keys(v || {}).reduce((o, k) => o.split('{' + k + '}').join(String(v[k])), s);
const pad2 = n => String(n).padStart(2, '0');
const rel = (fromFile, to) => { let r = path.relative(path.dirname(fromFile), to).split(path.sep).join('/'); return r === '' ? '.' : r.startsWith('.') ? r : './' + r; };   /* same folder: '.', so rel() + '/' is './' and not './/' */

function parseSource(lang) {
  const file = path.join(ROOT, LANGS[lang].src), h = fs.readFileSync(file, 'utf8');
  const fams = {}; let m;
  const chipRe = /<button type="button" class="sc-chip" data-filter="([A-Z])"[^>]*><i><\/i>([^<]*)<\/button>/g;
  while ((m = chipRe.exec(h))) fams[m[1]] = { id: m[1], name: unesc(m[2]), els: [] };
  const grid = h.slice(h.indexOf('id="sc-grid"'));
  const cardRe = /<(a) class="sc-card rv"[\s\S]*?\n<\/a>|<(div) class="sc-card sc-card-alts rv"[\s\S]*?<\/a><\/div>/g, all = [];
  while ((m = cardRe.exec(grid))) {
    const html = m[0], fam = (html.match(/data-fam="([A-Z])"/) || [])[1];
    const id = (html.match(/href="[^"]*\/dna\/([a-z0-9-]+)\/"/) || [])[1];
    const name = unesc((html.match(/<span class="sc-card-name">([\s\S]*?)<\/span>/) || [])[1] || '');
    const line = unesc((html.match(/<span class="sc-card-line">([\s\S]*?)<\/span>/) || [])[1] || '');
    const th = html.match(/data-strip="([^"]*)" data-poster="([^"]*)" data-n="(\d+)" data-w="(\d+)" data-h="(\d+)"/);
    if (!fam || !id || !fams[fam] || !th) throw new Error('quest2-sample: card not understood: ' + html.slice(0, 120));
    const abs = u => path.resolve(path.dirname(file), u);
    const e = { id, name, line, fam, strip: abs(th[1]), poster: abs(th[2]), n: +th[3], w: +th[4], h: +th[5] };
    fams[fam].els.push(e); all.push(e);
    const alt = html.match(/<a class="sc-card-alt" href="[^"]*\/dna\/([a-z0-9-]+)\/">([^<]*)<\/a>/);
    if (alt && !all.some(x => x.id === alt[1])) all.push({ id: alt[1], name: unesc(alt[2]).replace(/^[^:：]*[:：]\s*/, ''), line: '', fam, alt: true });
  }
  const seen = new Set(), uniq = all.filter(e => !seen.has(e.id) && seen.add(e.id));
  if (uniq.length < 100) throw new Error('quest2-sample: only ' + uniq.length + ' elements parsed from ' + LANGS[lang].src);
  return { file, fams, all: uniq };
}

function page(lang, DEMO) {
  const L = LANGS[lang], S = STR[lang], P = parseSource(lang), outFile = path.join(OUT, L.out);
  const A = rel(outFile, ASSETS) + '/';
  const PV = rel(outFile, path.join(ROOT, 'site/preview')) + '/', PVL = PV + (lang === 'zh' ? 'zh-tw/' : '');
  const EL = rel(outFile, path.join(ROOT, 'elements')) + '/';
  const self = { en: lang === 'en' ? './' : '../', zh: lang === 'en' ? './zh-tw/' : './' };
  const order = Object.keys(P.fams), total = P.all.length, n = order.length, si = order.indexOf(STATION), NX = P.fams[order[order.indexOf(STOPS[STOPS.length - 1]) + 1]] || null;
  const num = i => pad2(i + 1);
  const still = (name, alt) => `<img class="q2-still" src="${A}stills/${name}.webp" width="1440" height="810" alt="${esc(alt || S.stillAlt[name])}" loading="lazy" decoding="async">`;

  const stopHtml = (f, k) => {
    const F = P.fams[DEMO && k === 0 ? DEMO : f], i = order.indexOf(DEMO && k === 0 ? DEMO : f), C = ROAD.stops[k].copy[lang];
    const thumbs = F.els.map(e => `<li><a href="${PVL}dna/${e.id}/" data-id="${e.id}"><span class="q2-th" data-strip="${rel(outFile, e.strip)}" data-n="${e.n}"><img src="${rel(outFile, e.poster)}" width="${e.w}" height="${e.h}" alt="" loading="lazy" decoding="async"></span><b>${esc(e.name)}</b><i>${esc(e.line)}</i></a></li>`).join('\n');
    const kicker = lang === 'zh'
      ? `<span>第</span><b>${num(i)} / ${n}</b><span>站</span><i></i><span>${esc(T(S.elements, { n: F.els.length }))}</span>`
      : `<span>${esc(S.station)}</span><b>${num(i)} / ${n}</b><i></i><span>${esc(T(S.elements, { n: F.els.length }))}</span>`;
    return `<p class="q2-sec q2-next" data-sec="next${k + 1}" aria-hidden="true"><span>${esc(S.next)}</span><b>${num(i)}</b><em>${esc(F.name)}</em><span class="q2-peek"><i>${esc(T(S.peek, { n: F.els.length }))}</i>${F.els.slice(0, 4).map(e => `<img src="${rel(outFile, e.poster)}" width="${e.w}" height="${e.h}" alt="" loading="lazy" decoding="async">`).join('')}</span></p>
<section class="q2-sec q2-station${F.els.length > 9 ? ' q2-many' : F.els.length <= 6 ? ' q2-few' : ''}" data-n="${F.els.length}" id="stop-${f}" data-sec="stop${k}" aria-labelledby="stop-${f}-h">
${still('stop' + k, C.alt)}
<div class="q2-copy">
<p class="q2-kicker">${kicker}</p>
<h2 id="stop-${f}-h"><span class="q2-num">${num(i)}</span> ${esc(F.name)}</h2>
<p class="q2-say">${esc(C.say)}</p>
<p class="q2-pin"><i></i><span>${esc(C.note)}</span></p>
<ul class="q2-thumbs">
${thumbs}
</ul>
<p class="q2-desc" aria-hidden="true"></p>
<p class="q2-pager" hidden><button type="button" data-page="-1" aria-label="${esc(S.prev)}">←</button><span></span><button type="button" data-page="1" aria-label="${esc(S.more)}">→</button></p>
</div>
<p class="q2-note" data-point="${ROAD.stops[k].point}" aria-hidden="true"><i></i></p>
</section>`;
  };
  const ruler = order.map((f, i) => `<li${STOPS.includes(f) ? ' class="is-here"' : ''}><a href="${STOPS.includes(f) ? '#stop-' + f : PVL + '#gallery'}"${STOPS.includes(f) ? ` data-go="stop${STOPS.indexOf(f)}"` : ''} title="${esc(P.fams[f].name)}"><i></i><span>${num(i)}</span><em>${esc(P.fams[f].name)}</em></a></li>`).join('');
  const data = {
    lang, total, art: A + 'art/', mods: EL, stage: A + 'stage.js', meta: META, road: ROAD, page: PVL + 'dna/', here: STOPS, track: TRACK, stops: STOPS,
    els: P.all.map(e => [e.id, e.name, e.line, e.fam]), fams: Object.fromEntries(order.map((f, i) => [f, [num(i), P.fams[f].name]])),
    at: { station: si, count: n, idx: STOPS.map(f => order.indexOf(f)) },
    str: { seen: S.seen, list: S.list, stage: S.stage, sNone: S.sNone, sHere: S.sHere, pager: S.pager },
  };
  const gh = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>';

  return `<!doctype html>
<html lang="${L.code}" class="q2">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(CFG.title[lang] || S.title)}</title>
${CFG.sample ? '<meta name="robots" content="noindex, nofollow">\n' : `<meta name="description" content="${esc(CFG.desc[lang] || '')}">\n${CFG.head[lang] || ''}<script>(function(l){var h=l.hash;if(/[?&](filter|kit|q)=/.test(l.search)||(h&&!/^#(stop-[A-Z]|ahead|main)$/.test(h)))l.replace('elements/'+l.search+h)})(location)</script>\n`}<meta name="theme-color" content="#05060f">
<link rel="icon" href="data:,">
<link rel="preload" href="${A}fonts/fraunces.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${PV}assets/fonts.css">
<link rel="stylesheet" href="${A}q2.css">
<script>(function(d){var v='';try{v=localStorage.getItem('gamedna.quest2.view')||''}catch(e){}if(v==='list')d.setAttribute('data-q2-view','list');else if(!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)&&location.search.indexOf('static=1')<0)d.classList.add('q2-live')})(document.documentElement)</script>
</head>
<body>
<a class="q2-skip" href="#stop-${STATION}" data-go="stop0">${esc(S.skip)}</a>
<div class="q2-stage" id="q2-stage" aria-hidden="true" style="background-image:url('${A}stills/title.webp')"><canvas id="q2-canvas"></canvas></div>
<header class="q2-top">
<a class="q2-brand" href="${self[lang]}">Game DNA</a><span class="q2-rule" aria-hidden="true"></span>
<nav class="q2-nav" aria-label="${esc(S.nav.main)}"><a href="${PVL}elements/#gallery">${esc(S.nav.elements)}</a><a href="${PVL}styles/">${esc(S.nav.styles)}</a><a href="${PVL}start/">${esc(S.nav.start)}</a><a href="${PVL}basket/">${esc(S.nav.pack)}</a><a class="q2-gh" href="https://github.com/lucemia/game-dna" rel="noopener" aria-label="GitHub">${gh}<span>GitHub</span></a></nav>
<div class="q2-lang" role="group" aria-label="${esc(S.nav.lang)}"><a href="${self.en}" hreflang="en" lang="en"${lang === 'en' ? ' aria-current="true"' : ''}>EN</a><a href="${self.zh}" hreflang="zh-Hant-TW" lang="zh-Hant-TW"${lang === 'zh' ? ' aria-current="true"' : ''}>繁中</a></div>
</header>
<main id="main" class="q2-main">
<section class="q2-sec q2-hero" data-sec="hero">
${still('title')}
<div class="q2-copy">
<p class="q2-kicker"><b>${esc(T(S.eyebrow, { total }))}</b><i></i><span>${esc(T(S.eyebrow2, { n }))}</span></p>
<h1>${esc(S.h1a)} <em>${esc(S.h1b)}</em></h1>
<p class="q2-lede">${lang === 'zh' ? 'Game DNA 是一套可以玩的遊戲元素：打擊特效、戰鬥系統、光影、選單、3D 場景。挑一個玩玩看，複製它的 prompt，你的 coding agent 就會把它加進你的網頁遊戲。' : 'Game DNA is a library of playable game elements: hit effects, battle systems, lights, menus, 3D scenes. Play one, copy its prompt, and your coding agent adds it to your browser game.'}</p>
<p class="q2-live-note">${esc(S.live)}</p>
</div>
<p class="q2-hint" aria-hidden="true"><i></i>${esc(S.hint)}</p>
</section>
${STOPS.map(stopHtml).join('\n')}
<p class="q2-sec q2-next" data-sec="next${STOPS.length + 1}" aria-hidden="true"><span>${esc(S.next)}</span>${NX ? `<b>${num(order.indexOf(NX.id))}</b><em>${esc(NX.name)}</em>` : `<em>${esc(S.endTitle)}</em>`}</p>
<section class="q2-sec q2-end" id="ahead" data-sec="end" aria-labelledby="ahead-h">
${still('end')}
<div class="q2-copy">
<p class="q2-kicker"><b>${esc(S.endKicker)}</b><i></i><span>${esc(T(S.eyebrow2, { n }))}</span></p>
<h2 id="ahead-h">${esc(S.endTitle)}</h2>
<p class="q2-say">${esc(T(S.endBody, { total, n }))}</p>
<p class="q2-tally"><span data-seen>${esc(T(S.seen, { n: 0, total }))}</span></p>
<h3 class="q2-backh">${esc(S.endBack)}</h3>
<ol class="q2-back">
${STOPS.map((f, k) => `<li><a href="#stop-${f}" data-go="stop${k}"><b>${num(order.indexOf(f))}</b><span>${esc(P.fams[f].name)}</span></a></li>`).join('\n')}
</ol>
<p class="q2-more"><button type="button" data-search>${esc(T(S.sPlaceholder, { total }))}</button><a href="${PVL}elements/#gallery">${esc(S.endLink)} <span aria-hidden="true">→</span></a></p>
<nav class="q2-foot" aria-label="More"><a href="${PVL}styles/">${esc(S.foot.styles)}</a><a href="${PVL}start/">${esc(S.foot.start)}</a><a href="${PVL}tests/">${esc(S.foot.tests)}</a><a href="${PVL}about/">${esc(S.foot.about)}</a></nav>
</div>
</section>
</main>
<nav class="q2-ruler" aria-label="${esc(S.ruler)}">
<ol>${ruler}</ol>
<span class="q2-mark" aria-hidden="true"></span>
<div class="q2-tools"><span class="q2-seen" data-seen>${esc(T(S.seen, { n: 0, total }))}</span><button type="button" data-search><kbd>/</kbd>${esc(S.search)}</button><button type="button" data-view>${esc(S.list)}</button></div>
</nav>
<div class="q2-search" role="dialog" aria-modal="true" aria-label="${esc(S.sLabel)}" hidden>
<div class="q2-search-in"><input type="text" inputmode="search" placeholder="${esc(T(S.sPlaceholder, { total }))}" aria-label="${esc(S.sLabel)}" autocomplete="off" spellcheck="false"><ul role="listbox"></ul><p>${esc(S.sHint)}</p></div>
</div>
<script type="application/json" id="q2-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
<script src="${A}q2.js" defer></script>
</body>
</html>
`;
}

/** Write the lantern-road pages. Without cfg: the stand-alone sample in site/quest2/. With cfg ({ out, assets, title: {en, zh},
 *  desc: {en, zh}, head: {en, zh} }): the real home pages in cfg.out, with cfg.head (canonical, alternates, share cards,
 *  JSON-LD, analytics: made by site-preview.mjs) in the <head> and old home-page anchors forwarded to elements/. */
export function buildLantern(cfg) {
  if (cfg) { OUT = cfg.out; ASSETS = cfg.assets; CFG = { sample: false, head: cfg.head || {}, title: cfg.title || {}, desc: cfg.desc || {} }; }
  fs.mkdirSync(path.join(ASSETS, 'art'), { recursive: true });
  fs.mkdirSync(path.join(ASSETS, 'stills'), { recursive: true });
  fs.mkdirSync(path.join(ASSETS, 'fonts'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'zh-tw'), { recursive: true });
  let zh = '';
  for (const lang of Object.keys(LANGS)) {
    const html = page(lang); if (lang === 'zh') zh = html;
    fs.writeFileSync(path.join(OUT, LANGS[lang].out), html);
    console.log('wrote', path.relative(ROOT, path.join(OUT, LANGS[lang].out)), (html.length / 1024).toFixed(1) + ' KB');
  }
  if (CFG.sample) { fs.mkdirSync(path.join(OUT, 'demo-01'), { recursive: true }); fs.writeFileSync(path.join(OUT, 'demo-01/index.html'), page('zh', 'A')); }
  // the non-ASCII characters of the zh page's titles: fonts.py subsets the zh serif to these
  fs.mkdirSync(path.join(SRC, 'fonts'), { recursive: true });
  const zhHead = (zh.match(/<h[12][\s\S]*?<\/h[12]>|<em>[\s\S]*?<\/em>|<p class="q2-more">[\s\S]*?<\/p>/g) || []).join('');   // only titles use the zh serif
  fs.writeFileSync(path.join(SRC, 'fonts/zh-chars.txt'), [...new Set(zhHead.replace(/[\x00-\x7f]/g, ''))].sort().join(''));
  for (const f of ['q2.css', 'q2.js', 'stage.js']) fs.copyFileSync(path.join(SRC, f), path.join(ASSETS, f));
  for (const [dir, re] of [['art', /\.png$/], ['stills', /\.webp$/], ['fonts', /\.(woff2|txt)$/]]) {
    const d = path.join(SRC, dir); if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d)) if (re.test(f) && f !== 'zh-chars.txt') fs.copyFileSync(path.join(d, f), path.join(ASSETS, dir, f));
  }
  const used = ['ground', 'pines', 'ridge', 'hero', ROAD.title.sprite, ...(ROAD.end.sprite ? [ROAD.end.sprite] : []), ...ROAD.props.map(p => p[0]), ...ROAD.stops.flatMap(t => [t.sprite, t.glass].filter(Boolean))];
  for (const f of fs.readdirSync(path.join(ASSETS, 'art'))) if (!used.includes(f.replace(/\.png$/, ''))) fs.unlinkSync(path.join(ASSETS, 'art', f));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) buildLantern();
