// Draws "where the lines meet" with Pele (https://pele.run) and writes it into index.html.
// Interchanges come from assets/data.js: every station that sits on two lines.
// Run: npm install && npm run diagram
import { render } from 'pele';
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const ctx = { window: {} };
vm.runInNewContext(readFileSync(new URL('assets/data.js', root), 'utf8'), ctx);
const S = ctx.window.NM_DATA.S; // [id, name, shortName, kn, knShort, x, y, lines, ...]

const style = {
  Purple: 'fill:#F6EBF4,stroke:#A952A0', Green: 'fill:#E2F3DF,stroke:#58BA4B',
  Yellow: 'fill:#FCEFB5,stroke:#D9B300', Pink: 'fill:#FFEAF3,stroke:#E0479E', Blue: 'fill:#E7F0FA,stroke:#2B74C7',
};
const short = { 'Nadaprabhu Kempegowda Station, Majestic': 'Majestic', 'Rashtreeya Vidyalaya Road': 'RV Road' };
const edges = S.filter(s => s[7].length === 2).map(s => [s[7][0], s[7][1], short[s[1]] || s[1]]);
const lines = [...new Set(edges.flat().slice(0))].filter(l => style[l]);

function mermaid(dir) {
  const out = [`flowchart ${dir}`];
  for (const [a, b, at] of edges) out.push(`  ${a}[${a}] ---|${at}| ${b}[${b}]`);
  for (const l of lines) out.push(`  style ${l} ${style[l]},stroke-width:3px`);
  return out.join('\n');
}
const svg = (dir, fontSize) => render(mermaid(dir), { fontSize, fontFamily: 'Public Sans', idPrefix: `net-${dir.toLowerCase()}-` }).svg;

const page = new URL('index.html', root);
const html = readFileSync(page, 'utf8');
const re = /(<figure class="netd">[\s\S]*?<div class="wide">)[\s\S]*?(<\/div><div class="nar">)[\s\S]*?(<\/div><figcaption>)/;
if (!re.test(html)) throw new Error('figure.netd not found in index.html');
writeFileSync(page, html.replace(re, (_, a, b, c) => a + svg('LR', 19) + b + svg('TB', 16) + c));
console.log(`Drew ${edges.length} interchanges: ${edges.map(e => e[2]).join(', ')}`);
