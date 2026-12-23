#!/usr/bin/env node
// Writes a backup file with 80 days of made-up records, for store screenshots and manual checks:
//   node scripts/demo-backup.js demo.json [last day, default today]
//   adb push demo.json /sdcard/Download/   then Ayarlar › Yedek › Yedek dosyası seç
const fs = require('node:fs');

const [file, last] = process.argv.slice(2);
if (!file) throw new Error('usage: demo-backup.js <file.json> [YYYY-MM-DD]');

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

const platforms = [
  { id: 1, name: 'Trendyol Go', color: '#F27A1A', active: true, perHour: 292 },
  { id: 2, name: 'Yemeksepeti', color: '#EA004B', active: true, perHour: 318 },
  { id: 3, name: 'Getir', color: '#5D3EBC', active: true, perHour: 268 },
  { id: 4, name: 'Migros Hemen', color: '#FF7F00', active: false },
  { id: 5, name: 'Diğer', color: '#868E96', active: false },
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
fs.writeFileSync(file, JSON.stringify({ app: 'kurye-defteri', version: 1, exportedAt: end.toISOString(), data }));
const sum = (list, key) => list.reduce((s, x) => s + x[key], 0) / TL;
console.log(`${entries.length} kazanç (${sum(entries, 'gross')} TL), ${expenses.length} masraf (${sum(expenses, 'amount')} TL) → ${file}`);
