// Shrinks assets/basemap.svg and proves the map looks the same.
// Path coordinates keep two decimals, so the map's closest zoom (about 9 screen pixels per unit) shows no change.
// Renders the old and new file at 1x and at 9x on the city centre, and refuses to write if any pixel differs visibly.
// Run after regenerating the basemap: npm run basemap
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { optimize } from 'svgo';
import { Resvg } from '@resvg/resvg-js';

const file = fileURLToPath(new URL('../assets/basemap.svg', import.meta.url));
const before = readFileSync(file, 'utf8');
const after = optimize(before, {
  multipass: true,
  plugins: [{ name: 'preset-default', params: { overrides: {
    removeViewBox: false, mergePaths: false, convertShapeToPath: false,
    convertPathData: { floatPrecision: 2, transformPrecision: 3 },
    cleanupNumericValues: { floatPrecision: 1 },
  } } }],
}).data;

const views = {
  'whole map at 1x': s => s,
  'city centre at 9x': s => s.replace(/<svg[^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="450 350 300 250" width="2700" height="2250">'),
};
let bad = false;
for (const [name, view] of Object.entries(views)) {
  const a = new Resvg(view(before)).render().pixels, b = new Resvg(view(after)).render().pixels;
  let visible = 0;
  for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 32) visible++;
  console.log(`${name}: ${visible} pixels differ visibly`);
  if (visible) bad = true;
}
if (bad) { console.log('Not written: the smaller file would look different.'); process.exit(1); }
writeFileSync(file, after);
console.log(`basemap.svg: ${before.length} to ${after.length} bytes`);
