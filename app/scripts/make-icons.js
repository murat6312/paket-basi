#!/usr/bin/env node
// Renders the app icons from one SVG with headless Chrome (set CHROME to override the Windows path).
//   node scripts/make-icons.js [name ...]
// Writes assets/images/{icon,icon-dark,icon-tinted,android-icon-foreground,android-icon-background,android-icon-monochrome,notification-icon,splash-icon}.png

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const chrome = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const out = path.join(__dirname, '..', 'assets', 'images');
const ORANGE = '#D9480F';

// A receipt with a torn bottom edge and a lira sign. The sign and the line are cut out of the paper,
// so the same shape works in colour and as Android's single-colour (alpha) icon.
const RECEIPT =
  'M300 230 h424 a24 24 0 0 1 24 24 v500 l-53 -36 -53 36 -53 -36 -53 36 -53 -36 -53 36 -53 -36 -53 36 v-500 a24 24 0 0 1 24 -24z';
const CUTS = `
  <text x="512" y="560" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="300">₺</text>
  <rect x="370" y="620" width="284" height="22" rx="11"/>`;

function svg({ bg, paper, scale = 1 }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
    <defs><mask id="m"><rect width="1024" height="1024" fill="#fff"/><g fill="#000">${CUTS}</g></mask></defs>
    ${bg ? `<rect width="1024" height="1024" fill="${bg}"/>` : ''}
    <g transform="translate(512 512) scale(${scale}) translate(-512 -480)">
      <path d="${RECEIPT}" fill="${paper}" mask="url(#m)"/>
    </g></svg>`;
}

const wanted = process.argv.slice(2);

/** Chrome opens windows at least 500px wide, so every icon is rendered at 512px or more. */
function render(name, markup, size) {
  if (wanted.length > 0 && !wanted.includes(name)) return;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'icon-'));
  const html = path.join(dir, 'i.html');
  fs.writeFileSync(
    html,
    `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${markup}`,
  );
  execFileSync(chrome, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--default-background-color=00000000',
    `--window-size=${size},${size}`,
    `--screenshot=${path.join(out, `${name}.png`)}`,
    `file:///${html.replace(/\\/g, '/')}`,
  ]);
  console.log(`${name}.png ${size}px`);
}

render('icon', svg({ bg: ORANGE, paper: '#FFFFFF', scale: 1.3 }), 1024);
// The iPhone's dark and tinted home screens: it draws its own background behind the first and colours the second.
render('icon-dark', svg({ paper: '#FF8A4C', scale: 1.3 }), 1024);
render('icon-tinted', svg({ bg: '#000000', paper: '#FFFFFF', scale: 1.3 }), 1024);
// Adaptive icon: launchers mask to a circle or squircle, so the receipt stays inside the central safe zone.
render('android-icon-foreground', svg({ paper: '#FFFFFF', scale: 0.85 }), 512);
render('android-icon-background', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${ORANGE}"/></svg>`, 512);
render('android-icon-monochrome', svg({ paper: '#000000', scale: 0.85 }), 512);
// Android draws only the shape of a notification icon, at the size of the clock.
render('notification-icon', svg({ paper: '#FFFFFF', scale: 1.7 }), 512);
render('splash-icon', svg({ paper: '#FFFFFF', scale: 0.9 }), 512);
// The browser version's icon on a home screen.
render('../../public/icon-512', svg({ bg: ORANGE, paper: '#FFFFFF', scale: 1.3 }), 512);
