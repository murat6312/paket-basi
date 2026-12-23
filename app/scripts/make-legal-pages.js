#!/usr/bin/env node
// Writes the web pages of the privacy policy and the terms of use from the texts the app shows (src/legal/*.json):
//   node scripts/make-legal-pages.js
// Writes docs/web/{gizlilik,kosullar}.html. Fill in src/legal/yayinci.json first: publisher, address, date.

const fs = require('node:fs');
const path = require('node:path');

const app = path.join(__dirname, '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(app, 'src', 'legal', `${name}.json`), 'utf8'));
const { name: appName } = JSON.parse(fs.readFileSync(path.join(app, 'app.json'), 'utf8')).expo;
const publisher = read('yayinci');
const missing = Object.entries(publisher).filter(([, v]) => !v);
if (missing.length > 0) {
  console.error(`src/legal/yayinci.json: ${missing.map(([k]) => k).join(', ')} boş`);
  process.exit(1);
}

const escape = (s) => s.replace(/[&<>]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[x]);
const fill = (s) => escape(s.replaceAll('{ad}', appName).replaceAll('{yayinci}', publisher.ad).replaceAll('{eposta}', publisher.eposta));
const out = path.join(app, '..', 'docs', 'web');
fs.mkdirSync(out, { recursive: true });
for (const page of ['gizlilik', 'kosullar']) {
  const { baslik, bolumler } = read(page);
  const body = bolumler.map((b) =>
    [
      b.baslik ? `<h2>${fill(b.baslik)}</h2>` : '',
      ...(b.metin ?? []).map((p) => `<p>${fill(p)}</p>`),
      b.liste ? `<ul>${b.liste.map((p) => `<li>${fill(p)}</li>`).join('')}</ul>` : '',
    ].join('\n'),
  );
  const html = `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(appName)}: ${escape(baslik)}</title>
<style>:root{color-scheme:light dark}body{font:17px/1.6 system-ui,sans-serif;max-width:680px;margin:0 auto;padding:32px 20px 64px}h1{line-height:1.2}h2{margin-top:32px;font-size:20px}small{opacity:.7}</style>
</head><body><h1>${escape(appName)}: ${escape(baslik)}</h1><small>Son güncelleme: ${escape(publisher.guncelleme)}</small>
${body.join('\n')}
</body></html>
`;
  fs.writeFileSync(path.join(out, `${page}.html`), html);
  console.log(`docs/web/${page}.html`);
}
