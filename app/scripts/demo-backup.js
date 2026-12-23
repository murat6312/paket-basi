#!/usr/bin/env node
// Writes a backup file with 80 days of made-up records, for store screenshots and manual checks:
//   node scripts/demo-backup.js demo.json [last day, default today] [password]
//   adb push demo.json /sdcard/Download/   then Ayarlar › Yedek › Yedek dosyası seç
const crypto = require('node:crypto');
const fs = require('node:fs');

const [file, last, password] = process.argv.slice(2);
if (!file) throw new Error('usage: demo-backup.js <file.json> [YYYY-MM-DD] [password]');

// A fixed seed: the same days give the same figures, so screenshots can be retaken.
let seed = 20261223;
const random = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const between = (a, b) => a + random() * (b - a);
const pick = (list) => list[Math.floor(random() * list.length)];
const pad = (n) => String(n).padStart(2, '0');
const toDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const end = last ? new Date(`${last}T12:00:00`) : new Date();
const TL = 100;

// Made-up names: other companies' brands do not belong in store screenshots.
const platforms = [
  { id: 1, name: 'A Platformu', color: '#1971C2', active: true, perHour: 292 },
  { id: 2, name: 'B Platformu', color: '#0B7285', active: true, perHour: 318 },
  { id: 3, name: 'C Platformu', color: '#5F3DC4', active: true, perHour: 268 },
];
const byWeekday = [1.06, 1.15, 0.9, 0.94, 0.96, 1.18, 1.22]; // Sunday first; Monday is a good day
const areas = [
  ['Kadıköy', 1.08],
  ['Ataşehir', 0.99],
  ['Üsküdar', 0.93],
];

const entries = [];
const expenses = [];
let id = 0;
let xid = 0;
for (let back = 79; back >= 0; back--) {
  const date = new Date(end);
  date.setDate(date.getDate() - back);
  const day = toDay(date);
  const wd = date.getDay();
  // Wednesday is mostly the day off, never in the last week so the home screen shows a full one.
  if (back > 6 && random() < (wd === 3 ? 0.75 : 0.06)) continue;

  const evening = random() < 0.62;
  const [area, areaRate] = pick(areas);
  const p = platforms[random() < 0.5 ? 1 : random() < 0.6 ? 0 : 2];
  const minutes = Math.round(between(7, 10) * 4) * 15;
  const rate = p.perHour * byWeekday[wd] * areaRate * (evening ? 1.07 : 0.93) * between(0.94, 1.06);
  const gross = Math.round((rate * minutes) / 60) * TL;
  entries.push({
    id: ++id,
    day,
    platformId: p.id,
    minutes,
    packages: Math.round(((minutes / 60) * rate) / 92),
    gross,
    tips: random() < 0.45 ? pick([30, 40, 50, 60, 85, 100]) * TL : 0,
    km: Math.round(between(70, 120)),
    area,
    startMinute: evening ? pick([900, 930, 960, 990]) : pick([600, 630, 660]),
    note: null,
    source: 'foto',
  });
  const spend = (type, amount, liters = null) => expenses.push({ id: ++xid, day, type, amount, liters, note: null, source: 'foto' });
  if (back % 2 === 0) {
    const liters = Math.round(between(5.2, 7.1) * 10) / 10;
    spend('yakit', Math.round(liters * 54.2) * TL, liters);
  }
  if (random() < 0.3) spend('yemek', pick([120, 140, 160, 180]) * TL);
  if (back === 47 || back === 11) spend('bakim', (back === 47 ? 1450 : 980) * TL);
  if (back === 33) spend('lastik', 2100 * TL);
}

const startMonth = toDay(new Date(end.getFullYear(), end.getMonth() - 3, 1)).slice(0, 7);
const recurring = [
  ['bagkur', 9800],
  ['muhasebeci', 1500],
  ['sigorta', 900],
  ['telefon', 450],
].map(([type, tl], i) => ({ id: i + 1, type, amount: tl * TL, startMonth, endMonth: null }));

const data = {
  platforms: platforms.map(({ perHour, ...p }) => p),
  entries,
  expenses,
  recurring,
  settings: { tanitim: '1', vergi_usul: 'gercek', hatirlatma: 'kapali' },
};
const plain = JSON.stringify({ app: 'kurye-defteri', version: 1, exportedAt: end.toISOString(), data });
// Locked with Node's own PBKDF2 and AES, so opening it in the app also checks the format (src/features/backup-lock.ts).
function lock(text) {
  const [salt, nonce, iterations] = [crypto.randomBytes(16), crypto.randomBytes(12), 600_000];
  const cipher = crypto.createCipheriv('aes-256-gcm', crypto.pbkdf2Sync(password, salt, iterations, 32, 'sha256'), nonce);
  const sealed = Buffer.concat([nonce, cipher.update(text, 'utf8'), cipher.final(), cipher.getAuthTag()]);
  return { app: 'kurye-defteri', version: 2, locked: { iterations, salt: [...salt], text: sealed.toString('base64') } };
}
fs.writeFileSync(file, password ? JSON.stringify(lock(plain)) : plain);
const sum = (list, key) => list.reduce((s, x) => s + x[key], 0) / TL;
console.log(`${entries.length} kazanç (${sum(entries, 'gross')} TL), ${expenses.length} masraf (${sum(expenses, 'amount')} TL) → ${file}`);
