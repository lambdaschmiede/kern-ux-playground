#!/usr/bin/env node
// Measures raw / gzip(9) / brotli(11) sizes of CSS and example pages.
// Usage: node scripts/measure.mjs [distDir]  -> <distDir>/results.json
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const dist = path.resolve(process.argv[2] || 'dist');
const size = (file) => {
  const b = fs.readFileSync(file);
  return {
    raw: b.length,
    gzip: zlib.gzipSync(b, { level: 9 }).length,
    brotli: zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
  };
};
const html = (s) => fs.readFileSync(s, 'utf8');
const classChars = (s) => (s.match(/ class="[^"]*"/g) || []).join('').length;
const dataChars = (s) => (s.match(/ data-[a-z-]+(="[^"]*")?/g) || []).join('').length;
const res = {
  generated: new Date().toISOString(),
  css: {
    bem: size(path.join(dist, 'kern-bem.min.css')),
    bemSubset: size(path.join(dist, 'kern-bem-subset.min.css')),
    classless: size(path.join(dist, 'kern-classless.min.css')),
    lean: size(path.join(dist, 'kern-lean.min.css')),
  },
  pages: {},
};
for (const n of ['short', 'medium', 'long']) {
  res.pages[n] = {};
  for (const v of ['bem', 'classless', 'lean']) {
    const f = path.join(dist, 'pages', v, `${n}.html`);
    res.pages[n][v] = { ...size(f), classAttrChars: classChars(html(f)), dataAttrChars: dataChars(html(f)) };
  }
}
fs.writeFileSync(path.join(dist, 'results.json'), JSON.stringify(res, null, 2));
const row = (l, a, b) => console.log(l.padEnd(22), ...['raw', 'gzip', 'brotli'].map((k) => `${k} ${String(a[k]).padStart(7)} → ${String(b[k]).padStart(7)} (${(((b[k] - a[k]) / a[k]) * 100).toFixed(1).padStart(6)}%)`));
row('CSS full→class-less', res.css.bem, res.css.classless);
row('CSS subset→class-less', res.css.bemSubset, res.css.classless);
row('CSS subset→lean', res.css.bemSubset, res.css.lean);
for (const n of ['short', 'medium', 'long']) row(`HTML ${n} class-less`, res.pages[n].bem, res.pages[n].classless);
for (const n of ['short', 'medium', 'long']) row(`HTML ${n} lean`, res.pages[n].bem, res.pages[n].lean);
for (const n of ['short', 'medium', 'long']) console.log(n, 'class attr chars (bem):', res.pages[n].bem.classAttrChars, ' data-* chars (classless / lean):', res.pages[n].classless.dataAttrChars, '/', res.pages[n].lean.dataAttrChars);
