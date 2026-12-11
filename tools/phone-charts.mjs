// Draws the phone versions of the two charts that are too wide to shrink: the longest ride in the hero,
// and the growth of the longest ride. Both are drawn at the size a phone shows them, so 13px in the
// drawing is 13px on screen. The figures come from the desktop drawings already in index.html, so the
// two versions can't disagree.
// Run: node tools/phone-charts.mjs   (rewrites index.html in place)
import fs from 'node:fs';

const file = new URL('../index.html', import.meta.url);
let html = fs.readFileSync(file, 'utf8');
const num = (s) => +s;
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const svgAt = (start) => { const i = html.indexOf(start); if (i < 0) throw new Error('missing ' + start); return [i, html.indexOf('</svg>', i) + 6]; };
const f1 = (n) => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '');
const FONT = "font-family:var(--f-display)";

// ---------- the longest ride ----------
{
  const [i, j] = svgAt('<svg viewBox="0 0 1400 326"');
  const wide = html.slice(i, j);
  // the desktop drawing puts 0 km at x=34 and labels every 5 km; read its scale from those labels
  const ticks = [...wide.matchAll(/<text x="([\d.]+)"[^>]*>(\d+) km<\/text>/g)].map((m) => [num(m[1]), num(m[2])]);
  const [x0, k0] = ticks[0], [x1, k1] = ticks[ticks.length - 1];
  const kmAt = (x) => k0 + ((x - x0) * (k1 - k0)) / (x1 - x0);
  const circles = [...wide.matchAll(/<circle([^>]*)\/>/g)].map((m) => attrs(m[1])).filter((c) => !c.class);
  const stops = circles.map((c) => ({ km: kmAt(num(c.cx)), big: num(c.r) >= 8 }));
  const ug = wide.match(/<path d="M([\d.]+) \d+ v6 H([\d.]+) v-6"/);
  const ugA = kmAt(num(ug[1])), ugB = kmAt(num(ug[2]));
  const label = wide.match(/aria-label="([^"]*)"/)[1];
  const segs = [...wide.matchAll(/<path class="lit" style="([^"]*)" d="M([\d.]+) \d+ H([\d.]+)"[^>]*stroke="(#[0-9A-F]{6})"/g)].map((m) => ({ style: m[1], a: kmAt(num(m[2])), b: kmAt(num(m[3])), c: m[4] }));
  const total = stops[stops.length - 1].km;

  const W = 360, L = 18, R = 342, Y = 92;
  const X = (km) => L + ((R - L) * km) / total;
  const big = stops.filter((s) => s.big);
  const names = ['Whitefield', 'Majestic', 'RV Road', 'Bommasandra'];
  const lineNames = ['Purple', 'Green', 'Yellow'];
  const onDark = { '#A952A0': '#E0B3DA', '#58BA4B': '#9BDB90', '#F8D730': '#F8D730' };
  let s = `<svg viewBox="0 0 ${W} 210" role="img" aria-label="${label}" style="${FONT}">`;
  s += `<defs><filter id="glow-n" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  for (const g of segs) s += `<line x1="${f1(X(g.a))}" y1="${Y}" x2="${f1(X(g.b))}" y2="${Y}" stroke="${g.c}" stroke-opacity=".28" stroke-width="8" stroke-linecap="round"/>`;
  for (const g of segs) {
    const len = X(g.b) - X(g.a);
    s += `<path class="lit" style="${g.style.replace(/--len:[\d.]+/, '--len:' + f1(len))}" d="M${f1(X(g.a))} ${Y} H${f1(X(g.b))}" fill="none" stroke="${g.c}" stroke-width="8" stroke-linecap="round"/>`;
  }
  // every stop as a short white tick across the line, which stays readable where stops are 3px apart
  for (const st of stops) if (!st.big) s += `<line x1="${f1(X(st.km))}" y1="${Y - 3}" x2="${f1(X(st.km))}" y2="${Y + 3}" stroke="#FFFFFF" stroke-width="1.6"/>`;
  // underground stretch, under the line
  s += `<path d="M${f1(X(ugA))} ${Y + 14} v5 H${f1(X(ugB))} v-5" fill="none" stroke="#9F9D96" stroke-width="1.3"/>`;
  s += `<text x="${f1((X(ugA) + X(ugB)) / 2)}" y="${Y + 34}" text-anchor="middle" font-size="13" fill="#B7B5AC">underground</text>`;
  // ends and changes as rings, names above. RV Road sits close to Majestic, so it gets a second row and a leader line.
  big.forEach((st, k) => {
    const x = X(st.km);
    s += `<circle cx="${f1(x)}" cy="${Y}" r="7" fill="#FFFFFF" stroke="#100F0F" stroke-width="3"/>`;
    const anchor = k === 0 ? 'start' : k === big.length - 1 ? 'end' : 'middle';
    const tx = k === 0 ? x - 7 : k === big.length - 1 ? x + 7 : x;
    const ty = k === 2 ? 30 : 58;
    if (k === 2) s += `<line x1="${f1(x)}" y1="${ty + 6}" x2="${f1(x)}" y2="${Y - 10}" stroke="#6F6E69" stroke-width="1.2"/>`;
    if (k === 1) s += `<line x1="${f1(x)}" y1="${ty + 6}" x2="${f1(x)}" y2="${Y - 10}" stroke="#6F6E69" stroke-width="1.2"/>`;
    s += `<text x="${f1(tx)}" y="${ty}" text-anchor="${anchor}" font-size="15" font-weight="650" fill="#FFFFFF">${names[k]}</text>`;
  });
  s += `<circle class="train" style="--run:${f1(R - L)}px" cx="${L}" cy="${Y}" r="5.5" fill="#FFFFFF" filter="url(#glow-n)"/>`;
  // key: three columns, each line's name over its share of the ride
  const colW = (R - L) / 3;
  segs.forEach((g, k) => {
    const kx = L + k * colW;
    s += `<rect x="${f1(kx)}" y="${Y + 52}" width="14" height="6" rx="3" fill="${g.c}"/>`;
    s += `<text x="${f1(kx + 20)}" y="${Y + 59}" font-size="13" font-weight="600" fill="${onDark[g.c]}">${lineNames[k]}</text>`;
    s += `<text x="${f1(kx)}" y="${Y + 80}" font-size="17" font-weight="700" fill="#FFFFFF">${f1(g.b - g.a)} km</text>`;
  });
  s += `<text x="${L}" y="${Y + 108}" font-size="13" fill="#B7B5AC">0 km</text><text x="${R}" y="${Y + 108}" text-anchor="end" font-size="13" fill="#B7B5AC">${f1(total)} km</text>`;
  s += `<line x1="${L + 36}" y1="${Y + 104}" x2="${R - 46}" y2="${Y + 104}" stroke="#403E3C" stroke-width="1"/>`;
  s += '</svg>';
  const n = html.indexOf('<div class="nar">', j);
  const e = html.indexOf('</div>', n);
  html = html.slice(0, n) + '<div class="nar">' + s + html.slice(e);
}

// ---------- how the longest ride grew ----------
{
  const start = '<svg viewBox="0 0 1200 380"';
  const [i, j] = svgAt(start);
  const wide = html.slice(i, j);
  const label = wide.match(/aria-label="([^"]*)"/)[1];
  // read the record after each opening from the milestone list under the chart
  const steps = [...html.matchAll(/<li class="(up)?"><time datetime="(\d{4})-(\d\d)-(\d\d)">[^<]*<\/time>.*?<span class="rec"><b>([\d.]+) km<\/b>/g)]
    .map((m) => ({ up: !!m[1], t: +m[2] + (+m[3] - 1 + (+m[4] - 1) / 31) / 12, km: +m[5] }));
  const W = 360, H = 264, L = 40, R = 344, T = 34, B = 226;
  const t0 = 2011, t1 = 2027, kmMax = 55;
  const X = (t) => L + ((R - L) * (t - t0)) / (t1 - t0);
  const Y = (km) => B - ((B - T) * km) / kmMax;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}" style="${FONT}">`;
  for (const km of [0, 20, 40]) s += `<line x1="${L}" y1="${f1(Y(km))}" x2="${R}" y2="${f1(Y(km))}" stroke="#E6E4D9"/><text x="${L - 6}" y="${f1(Y(km) + 4.5)}" text-anchor="end" font-size="13" fill="#5E5C57">${km}${km ? '' : ' km'}</text>`;
  for (const yr of [2012, 2016, 2020, 2024]) s += `<text x="${f1(X(yr))}" y="${B + 22}" text-anchor="middle" font-size="13" fill="#5E5C57">${yr}</text><line x1="${f1(X(yr))}" y1="${B}" x2="${f1(X(yr))}" y2="${B + 5}" stroke="#B7B5AC"/>`;
  const now = 2026 + 11.3 / 12;
  let d = `M${f1(X(steps[0].t))} ${f1(Y(steps[0].km))}`;
  for (let k = 1; k < steps.length; k++) d += ` H${f1(X(steps[k].t))} V${f1(Y(steps[k].km))}`;
  d += ` H${f1(X(now))}`;
  s += `<path d="${d}" fill="none" stroke="#100F0F" stroke-width="2.5" stroke-linejoin="round"/>`;
  for (const st of steps) s += st.up ? `<circle cx="${f1(X(st.t))}" cy="${f1(Y(st.km))}" r="4.5" fill="#100F0F"/>` : '';
  // name four records only, the ones the text above talks about
  const notes = [[6.0, 'First line, 6 km', 'start', 6, 17], [24.1, '24.1 km, 2017', 'end', -9, 4], [43.4, '43.4 km, Oct 2023', 'end', -9, 4], [51.0, '51 km, Aug 2025', 'end', -9, 4]];
  for (const [km, txt, a, dx, dy] of notes) {
    const st = steps.find((x) => x.up && Math.abs(x.km - km) < 0.05); if (!st) throw new Error('no record of ' + km);
    s += `<text x="${f1(X(st.t) + dx)}" y="${f1(Y(st.km) + dy)}" text-anchor="${a}" font-size="13" font-weight="650" fill="#100F0F">${txt}</text>`;
  }
  s += '</svg>';
  // wrap the desktop chart once, then put the phone chart beside it
  const fig = html.lastIndexOf('<figure', i);
  const figEnd = html.indexOf('</figure>', i);
  const inner = html.slice(html.indexOf('>', fig) + 1, figEnd);
  const desk = inner.includes('<div class="wide">') ? inner.slice(inner.indexOf(start) - '<div class="wide">'.length, inner.indexOf('</svg>') + 6 + 6) : '<div class="wide">' + wide + '</div>';
  const openTag = html.slice(fig, html.indexOf('>', fig) + 1).replace(/ aria-label="[^"]*"/, ' aria-label="Growth chart"');
  html = html.slice(0, fig) + openTag + desk + '<div class="nar">' + s + '</div>' + html.slice(figEnd);
}

fs.writeFileSync(file, html);
console.log('phone charts written');
