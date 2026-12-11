// Draws assets/og.png, the 1200 x 630 image shown when someone shares the site.
// It reuses the ride strip from the top of index.html, so the image always matches the page.
// Run: npm run og (needs python3 with fonttools, brotli and uharfbuzz for og-fonts.py)
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const root = fileURLToPath(new URL('../', import.meta.url));
const fontDir = fileURLToPath(new URL('./.og-fonts/', import.meta.url));
const html = readFileSync(root + 'index.html', 'utf8');

// the wide ride strip, as drawn in the hero
const fig = html.slice(html.indexOf('<figure class="strip"'));
const strip = fig.slice(fig.indexOf('<svg'), fig.indexOf('</svg>') + 6)
  .replace(/<circle class="train"[^>]*\/>/, '')              // the moving train is for the page, not a still
  .replace(/ style="[^"]*"/g, '')
  .replace(/ class="lit"/g, '')
  .replace(/<svg [^>]*>/, '<svg x="28" y="330" width="1144" height="266" viewBox="0 0 1400 326" font-family="OG Anek">');

const kn = (html.match(/<p class="kn-line" lang="kn">([^<]*)<\/p>/) || [])[1];
if (!kn || !strip.includes('Bommasandra')) throw new Error('index.html no longer has the hero this image is built from');

const ink = { bg: '#100F0F', fg: '#FFFFFF', soft: '#CECDC3', mute: '#B7B5AC' };
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="${ink.bg}"/>
<rect width="300" height="8" fill="#A952A0"/><rect x="300" width="300" height="8" fill="#58BA4B"/><rect x="600" width="300" height="8" fill="#F8D730"/><rect x="900" width="300" height="8" fill="#E0479E"/>
<path transform="translate(56 92)" fill="${ink.mute}" d="${readFileSync(fontDir + 'kn-line.path', 'utf8')}"/>
<g font-family="OG Anek Display" font-weight="800" font-size="92" fill="${ink.fg}">
<text x="54" y="190">The longest ride on Namma</text>
<text x="54" y="274">Metro is 51 km.</text>
</g>
<g font-family="OG Public Sans" font-size="21" text-anchor="end">
<text x="1144" y="86" font-weight="600" fill="${ink.fg}">45 stations</text>
<text x="1144" y="118" font-weight="400" fill="${ink.soft}">2 changes</text>
<text x="1144" y="150" font-weight="400" fill="${ink.soft}"><tspan font-family="OG Anek Kannada" font-weight="400">₹</tspan>90 token</text>
</g>
${strip}
</svg>`;

const fontFiles = readdirSync(fontDir).filter(f => f.endsWith('.ttf')).map(f => fontDir + f);
const png = new Resvg(svg, { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'OG Anek' } }).render().asPng();
writeFileSync(root + 'assets/og.png', png);
console.log('og.png', png.length, 'bytes');
