// Checks the page the way a visitor uses it, without a browser.
// Loads index.html with its scripts in jsdom, uses the planner, runs axe, checks links, icons and text contrast.
// Run: npm install && npm run check. Exits 1 on any failure.
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const fails = [];
const ok = (cond, msg) => { console.log((cond ? 'ok   ' : 'FAIL ') + msg); if (!cond) fails.push(msg); };

const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', e => errors.push(String(e.message || e).slice(0, 200)));
vc.on('error', e => errors.push(String(e).slice(0, 200)));
const dom = await JSDOM.fromFile(root + 'index.html', {
  runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(w) {
    w.matchMedia = q => ({ matches: false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    w.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 40, height: 12 });
    w.SVGElement.prototype.getComputedTextLength = () => 40;
    w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
    w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
    w.scrollTo = () => {};
    // jsdom has no layout; give the map a phone-sized box so pans and zooms have room to move
    const rect = w.Element.prototype.getBoundingClientRect;
    w.Element.prototype.getBoundingClientRect = function () { return this.id === 'mapbox' ? { left: 0, top: 0, right: 390, bottom: 560, width: 390, height: 560, x: 0, y: 0 } : rect.call(this); };
  },
});
await new Promise(r => dom.window.addEventListener('load', r));
await new Promise(r => setTimeout(r, 400));
const w = dom.window, d = w.document, n = s => d.querySelectorAll(s).length;

// planner
ok(n('#sel-from option') === 88, `88 stations in the From list (${n('#sel-from option')})`);
ok(n('#g-stations circle') === 88, `88 stations on the map (${n('#g-stations circle')})`);
ok(d.getElementById('o-km').textContent === '51.0', `default ride is 51.0 km (${d.getElementById('o-km').textContent})`);
ok(d.getElementById('o-fare').textContent.includes('90'), `default fare is ₹90 (${d.getElementById('o-fare').textContent})`);
// what platform signs say: board and change notes name the line's end you're heading for
ok(/Board the Purple Line towards Challaghatta/.test(d.getElementById('strip').textContent) && /Change to the Yellow Line towards Bommasandra/.test(d.getElementById('strip').textContent),
  'the ride list says which way to board and change (towards Challaghatta, towards Bommasandra)');
ok(/Leave Whitefield by 10:31 pm Monday to Saturday/.test((d.getElementById('o-last') || {}).textContent || ''), `the default ride shows its last train (${((d.getElementById('o-last') || {}).textContent || '').slice(0, 70)})`);
{
  const pick = (a, b) => { const f = d.getElementById('sel-from'), t = d.getElementById('sel-to'); f.value = a; f.dispatchEvent(new w.Event('change', { bubbles: true })); t.value = b; t.dispatchEvent(new w.Event('change', { bubbles: true })); };
  pick('majestic', 'whitefield'); await new Promise(r => setTimeout(r, 50));
  const fl = w.NM_DATA.FL.majestic.weekday.find(r => r[0] === 'Purple' && r[1] === 'whitefield')[3];
  const want = `${(Math.floor(fl / 60) % 12) || 12}:${String(fl % 60).padStart(2, '0')} pm Tuesday to Saturday`;
  ok(((d.getElementById('o-last') || {}).textContent || '').includes(want), `a one-line ride's last train matches the timetable (${want})`);
  const c = [...d.querySelectorAll('#g-stations circle')].find(x => x.getAttribute('data-id') === 'majestic');
  c.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await new Promise(r => setTimeout(r, 50));
  const ct = d.getElementById('card').textContent;
  ok(/Kempegowda Bus Station, about 300 m/.test(ct) && /KSR Bengaluru railway station, about 500 m/.test(ct), 'the Majestic card lists the bus station and KSR railway station nearby');
  d.querySelector('#card [data-act="close"]').click();
  pick('whitefield', 'bommasandra'); await new Promise(r => setTimeout(r, 50));
}
ok(/timetable data of 5 December 2026/.test((d.getElementById('o-last') || {}).textContent || ''), 'the last train line says which timetable it comes from');
ok(/1800 425 12345/.test((d.getElementById('o-help') || {}).textContent || '') && (d.querySelector('#o-help a[href="tel:180042512345"]') !== null), 'the ride panel gives BMRCL\'s free helpline as a link that dials');
// colour is not the only cue: Purple and Pink look alike to riders with protanopia, so each line visible on the map carries its name
{
  const tags = [...d.querySelectorAll('#g-labels .ltag')].map(g => g.textContent);
  ok(['Purple', 'Green', 'Yellow', 'Pink'].every(l => tags.includes(l)), `each line is named on the map (${tags.join(', ') || 'none'})`);
}
d.getElementById('l-kn').click();
const from = d.getElementById('sel-from');
from.value = from.options[5].value; from.dispatchEvent(new w.Event('change', { bubbles: true }));
await new Promise(r => setTimeout(r, 150));
ok(/[ಀ-೿]/.test(from.options[0].textContent), `Kannada names after switching (${from.options[0].textContent})`);
ok(d.getElementById('o-km').textContent !== '51.0', `changing From updates the ride (${d.getElementById('o-km').textContent} km)`);
d.querySelector('#g-stations circle').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
await new Promise(r => setTimeout(r, 150));
ok(!d.getElementById('card').hidden, 'tapping a station opens its card');
// Kannada carries its language, so screen readers switch voice and the Kannada line height applies
ok(d.querySelector('#strip .nm [lang="kn"]') && from.lang === 'kn' && d.querySelector('#card .card-n [lang="kn"]'),
  'Kannada names are marked lang="kn" in the ride list, the station lists and the card');
d.querySelector('#card [data-act="close"]').click();

// map gestures: on a phone one finger scrolls the page, two fingers move the map, a mouse drags it
const box = d.getElementById('mapbox'), layer = d.getElementById('maplayer');
const ptr = (type, id, kind, x, y) => box.dispatchEvent(new w.PointerEvent(type, { bubbles: true, pointerId: id, pointerType: kind, clientX: x, clientY: y, button: 0 }));
let t0 = layer.style.transform;
ptr('pointerdown', 1, 'touch', 100, 100); ptr('pointermove', 1, 'touch', 100, 170); ptr('pointerup', 1, 'touch', 100, 170);
ok(layer.style.transform === t0 && /two fingers/.test(d.getElementById('hint').textContent), 'one finger on the map leaves it still and says to use two fingers');
ptr('pointerdown', 2, 'touch', 100, 100); ptr('pointerdown', 3, 'touch', 200, 100);
ptr('pointermove', 2, 'touch', 100, 160); ptr('pointermove', 3, 'touch', 200, 160);
ok(layer.style.transform !== t0, 'two fingers move the map');
ptr('pointerup', 2, 'touch', 100, 160); ptr('pointerup', 3, 'touch', 200, 160);
t0 = layer.style.transform;
ptr('pointerdown', 4, 'mouse', 300, 300); ptr('pointermove', 4, 'mouse', 360, 300); ptr('pointerup', 4, 'mouse', 360, 300);
ok(layer.style.transform !== t0, 'a mouse drag moves the map');

// structure
const missing = [...d.querySelectorAll('use')].map(u => u.getAttribute('href')).filter(h => h.startsWith('#') && !d.querySelector(h));
ok(missing.length === 0, `every icon exists in the sprite (${missing.join(' ') || 'none missing'})`);
const anchors = [...d.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href')).filter(h => h.length > 1 && !d.getElementById(h.slice(1)));
ok(anchors.length === 0, `every in-page link has a target (${anchors.join(' ') || 'all found'})`);
const ids = [...d.querySelectorAll('[id]')].map(e => e.id);
const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
ok(dup.length === 0, `ids are unique (${[...new Set(dup)].join(' ') || 'no duplicates'})`);
ok(n('h1') === 1, 'one h1');
ok(errors.length === 0, `no script errors (${errors.slice(0, 3).join(' | ') || 'none'})`);

// axe (contrast is checked below, jsdom cannot lay out)
const require = createRequire(import.meta.url);
w.eval(readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'));
const res = await w.axe.run(d, { rules: { 'color-contrast': { enabled: false } } });
ok(res.violations.length === 0, `axe finds no problems (${res.violations.map(v => v.id).join(', ') || 'none'})`);

// contrast of the text colour pairs in the stylesheet
const css = readFileSync(root + 'assets/style.css', 'utf8');
const tok = Object.fromEntries([...css.matchAll(/--([a-z0-9-]+):(#[0-9A-Fa-f]{6})/g)].map(m => [m[1], m[2]]));
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = [['ink', 'bg'], ['ink-2', 'bg'], ['mute', 'bg'], ['mute', 'surface'], ['mute', 'surface-2'], ['ink-2', 'nt-50'], ['nt-200', 'nt-950'], ['nt-300', 'nt-950'],
  ['p-ink', 'surface'], ['g-ink', 'surface'], ['y-ink', 'surface'], ['k-ink', 'surface'], ['b-ink', 'surface'], ['lake-ink', 'surface'],
  ['ok', 'ok-50'], ['warn', 'warn-50'], ['info', 'info-50'], ['ink', 'y']];
for (const [f, b] of pairs) { const r = ratio(tok[f], tok[b]); ok(r >= 4.5, `contrast ${f} on ${b}: ${r.toFixed(2)}`); }

// every character a font file is asked for is in that file (the rupee sign once fell through to the system font)
const fontkit = require('fontkit');
const strip = t => t.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const used = new Set([...strip(readFileSync(root + 'index.html', 'utf8') + readFileSync(root + 'assets/data.js', 'utf8') + readFileSync(root + 'assets/app.js', 'utf8'))].filter(c => c.codePointAt(0) > 127));
const faces = [...css.matchAll(/@font-face\{[^}]*src:url\(([^)]+)\)[^}]*unicode-range:([^;}]+)/g)].map(m => ({
  file: m[1], font: fontkit.openSync(root + 'assets/' + m[1]),
  ranges: m[2].split(',').map(r => r.trim().slice(2).split('-').map(h => parseInt(h, 16))).map(([a, b]) => [a, b ?? a]),
}));
const missingGlyphs = [];
for (const f of faces) for (const c of used) {
  const cp = c.codePointAt(0);
  if (f.ranges.some(([a, b]) => cp >= a && cp <= b) && !f.font.hasGlyphForCodePoint(cp)) missingGlyphs.push(`${f.file} lacks ${c} U+${cp.toString(16).toUpperCase()}`);
}
ok(missingGlyphs.length === 0, `each font has every character its unicode-range claims (${missingGlyphs.slice(0, 4).join('; ') || used.size + ' characters checked'})`);
const kn = [...used].filter(c => /[\u0C80-\u0CFF]/.test(c));
ok(kn.every(c => faces.some(f => f.font.hasGlyphForCodePoint(c.codePointAt(0)))), `every Kannada letter used has a font (${kn.length} letters)`);

// Kannada words must shape: a cut-down font once lost the length mark and its joining rules, so ಮೆಟ್ರೋ fell apart
const knFace = faces.find(f => f.ranges.some(([a, b]) => a <= 0x0C95 && 0x0C95 <= b));
const knWords = [...new Set((readFileSync(root + 'index.html', 'utf8') + readFileSync(root + 'assets/data.js', 'utf8') + readFileSync(root + 'assets/app.js', 'utf8')).match(/[ಀ-೿‌‍]+/g) || [])];
const broken = knWords.filter(t => knFace.font.layout(t).glyphs.some(g => g.id === 0));
ok(knWords.length > 100 && broken.length === 0, `every Kannada word shapes with no missing glyph (${broken.slice(0, 4).join(', ') || knWords.length + ' words'})`);
ok(['blws', 'psts', 'abvs', 'akhn', 'rphf'].every(t => knFace.font.GSUB.featureList.some(x => x.tag === t)), 'the Kannada font keeps its joining rules');

// phones: nothing but the zoom buttons laid over the map, charts drawn at phone size, tables keep their meaning as cards
const page = new JSDOM(readFileSync(root + 'index.html', 'utf8')).window.document;
ok(['card', 'legend', 'layers', 'tmap'].every(id => !page.getElementById('mapbox').contains(page.getElementById(id))), 'station card, legend, layer switches and travel-time key sit outside the map, so a phone can show them under it');
ok(page.querySelectorAll('header .nar svg, #crowds .nar svg, #growth .nar svg').length === 3, 'the hero, busy-hours and growth charts each have a phone drawing');
ok(/\.chart\{margin:28px 0 0/.test(css), 'charts lose the browser\'s default 40px side margins on figures');
ok([...page.querySelectorAll('table.rt')].every(t => t.getAttribute('role') === 'table' && t.querySelectorAll('td[role="cell"]').length === t.querySelectorAll('td').length), 'tables keep table roles when a phone shows each row as a card');

dom.window.close();
console.log(fails.length ? `\n${fails.length} failed` : '\nall checks passed');
process.exit(fails.length ? 1 : 0);
