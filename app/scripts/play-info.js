#!/usr/bin/env node
// Prints title, installs, rating count and screenshot URLs of Play Store apps (research helper).
//   node scripts/play-info.js <packageId> [...]
// With --download <dir>, saves the screenshots too.

const fs = require('node:fs');
const path = require('node:path');

const args = process.argv.slice(2);
const dlIndex = args.indexOf('--download');
const dir = dlIndex >= 0 ? args.splice(dlIndex, 2)[1] : null;

async function info(id) {
  const res = await fetch(`https://play.google.com/store/apps/details?id=${id}&hl=tr&gl=TR`, {
    headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'tr-TR' },
  });
  if (!res.ok) return { id, error: res.status };
  const html = await res.text();
  const title = (/<title[^>]*>([^<]+)<\/title>/.exec(html) || [])[1]?.replace(' - Google Play\'de Uygulamalar', '');
  const installs = (/>([\d.,]+[\s\w]*\+)<\/div><div[^>]*>İndirme/.exec(html) || /"([\d.,]+\+)"/.exec(html) || [])[1];
  const reviews = (/([\d.,]+\s*[BMbn]*)\s*yorum/.exec(html) || [])[1];
  const updated = (/Güncellenme tarihi<\/div><div[^>]*>([^<]+)/.exec(html) || [])[1];
  const shots = [...new Set([...html.matchAll(/https:\/\/play-lh\.googleusercontent\.com\/[A-Za-z0-9_-]+(?==w\d+-h\d+)/g)].map((m) => m[0]))];
  return { id, title, installs, reviews, updated, shots };
}

(async () => {
  for (const id of args) {
    const i = await info(id);
    console.log(JSON.stringify({ ...i, shots: i.shots?.length }));
    if (dir && i.shots) {
      fs.mkdirSync(path.join(dir, id), { recursive: true });
      for (const [n, url] of i.shots.entries()) {
        const r = await fetch(`${url}=w1080-h2400`);
        fs.writeFileSync(path.join(dir, id, `${String(n).padStart(2, '0')}.png`), Buffer.from(await r.arrayBuffer()));
      }
    }
  }
})();
