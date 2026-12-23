#!/usr/bin/env node
// Builds the Play listing images from the phone screenshots in docs/ekran (1080 × 2400), with headless Chrome:
//   node scripts/make-store-images.js [name ...]
// Writes docs/magaza/gorseller/{telefon-1..7,one-cikan,simge}.png. How to retake the screenshots: docs/magaza/play-sayfasi.md

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const chrome = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const app = path.join(__dirname, '..');
const screens = path.join(app, '..', 'docs', 'ekran');
const out = path.join(app, '..', 'docs', 'magaza', 'gorseller');

const base64 = (file) => fs.readFileSync(file).toString('base64');
const screen = (name) => `data:image/png;base64,${base64(path.join(screens, `${name}.png`))}`;
const font = (file, weight) =>
  `@font-face{font-family:Manrope;font-weight:${weight};src:url(data:font/ttf;base64,${base64(
    path.join(app, 'node_modules/@expo-google-fonts/manrope', file),
  )})}`;
const STYLE = `<style>
  ${font('600SemiBold/Manrope_600SemiBold.ttf', 600)}
  ${font('800ExtraBold/Manrope_800ExtraBold.ttf', 800)}
  *{box-sizing:border-box;margin:0}
  body{position:relative;overflow:hidden;font-family:Manrope;-webkit-font-smoothing:antialiased}
  .phone{position:absolute;background:#1b1a18;overflow:hidden;box-shadow:0 40px 90px rgba(60,20,0,.32)}
  .phone img{display:block;width:100%}
</style>`;

// Every second page is orange, so neighbouring images stand apart in the store's row.
const ORANGE = { bg: '#D9480F', title: '#FFFFFF', text: '#FFE4D6' };
const PAPER = { bg: '#F6E9E1', title: '#1B1A18', text: '#6B4A3A' };

const PHONES = [
  ['bugun', 'Bugün cebine kalan', 'Yakıt, yemek ve Bağ-Kur payı düşülmüş hali', ORANGE],
  ['tara', 'Yazma, görüntüyü seç', 'Kazanç ekranını ve fişleri uygulama okur', PAPER],
  ['ozet', 'Hafta, ay, yıl', 'Net kazanç, saat başı ve paket başı net', ORANGE],
  ['karsilastir', 'Hangi gün, hangi ilçe?', 'Saat başı en çok bırakanı gör', PAPER],
  ['masraf', 'Para nereye gitti?', 'Yakıttan muhasebeciye her masrafın payı', ORANGE],
  ['vergi', 'Vergi tahmini', '2026 dilimleriyle, yalnız fikir vermek için', PAPER],
  ['paylas', 'Haftanı paylaş', 'İstersen tutarları gizle', ORANGE],
];

function phonePage([name, title, text, c]) {
  return `${STYLE}<body style="width:1080px;height:1920px;background:${c.bg}">
    <div style="padding:104px 60px 0;text-align:center">
      <div style="font-weight:800;font-size:84px;line-height:1.08;letter-spacing:-2px;color:${c.title};white-space:nowrap">${title}</div>
      <div style="font-weight:600;font-size:40px;line-height:1.3;margin-top:22px;color:${c.text};white-space:nowrap">${text}</div>
    </div>
    <div class="phone" style="left:140px;top:402px;width:800px;padding:18px;border-radius:84px">
      <img src="${screen(name)}" style="border-radius:66px">
    </div></body>`;
}

const icon = `data:image/png;base64,${base64(path.join(app, 'assets/images/icon.png'))}`;

const FEATURE = () => `${STYLE}<body style="width:1024px;height:500px;background:linear-gradient(115deg,#D9480F 0%,#C73E0A 100%)">
    <div style="position:absolute;left:64px;top:118px;width:520px">
      <div style="font-weight:800;font-size:68px;line-height:1.05;letter-spacing:-2px;color:#fff">Kurye Defteri</div>
      <div style="font-weight:600;font-size:34px;line-height:1.35;margin-top:22px;color:#FFE4D6">Brüt değil, masraflardan sonra<br>cebine kalan.</div>
    </div>
    <div class="phone" style="left:628px;top:54px;width:316px;padding:8px;border-radius:40px;transform:rotate(5deg)">
      <img src="${screen('bugun')}" style="border-radius:32px">
    </div></body>`;

const ICON = () => `<body style="margin:0"><img src="${icon}" style="display:block;width:512px;height:512px"></body>`;

const jobs = {
  ...Object.fromEntries(PHONES.map((p, i) => [`telefon-${i + 1}`, [() => phonePage(p), 1080, 1920]])),
  'one-cikan': [FEATURE, 1024, 500],
  simge: [ICON, 512, 512],
};

fs.mkdirSync(out, { recursive: true });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'magaza-'));
const wanted = process.argv.slice(2);
for (const [name, [page, width, height]] of Object.entries(jobs)) {
  if (wanted.length > 0 && !wanted.includes(name)) continue;
  const html = path.join(dir, `${name}.html`);
  fs.writeFileSync(html, `<!doctype html><meta charset="utf-8">${page()}`);
  execFileSync(
    chrome,
    [
      '--headless=new',
      '--mute-audio',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      `--window-size=${width},${height}`,
      `--screenshot=${path.join(out, `${name}.png`)}`,
      pathToFileURL(html).href,
    ],
    { stdio: 'ignore' },
  );
  console.log(`${name}.png ${width} × ${height}`);
}
fs.rmSync(dir, { recursive: true });
