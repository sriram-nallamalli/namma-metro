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
d.getElementById('l-kn').click();
const from = d.getElementById('sel-from');
from.value = from.options[5].value; from.dispatchEvent(new w.Event('change', { bubbles: true }));
await new Promise(r => setTimeout(r, 150));
ok(/[ಀ-೿]/.test(from.options[0].textContent), `Kannada names after switching (${from.options[0].textContent})`);
ok(d.getElementById('o-km').textContent !== '51.0', `changing From updates the ride (${d.getElementById('o-km').textContent} km)`);
d.querySelector('#g-stations circle').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
await new Promise(r => setTimeout(r, 150));
ok(!d.getElementById('card').hidden, 'tapping a station opens its card');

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

dom.window.close();
console.log(fails.length ? `\n${fails.length} failed` : '\nall checks passed');
process.exit(fails.length ? 1 : 0);
