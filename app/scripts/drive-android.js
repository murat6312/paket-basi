#!/usr/bin/env node
// Drives the Android emulator for manual end-to-end checks.
//   node scripts/drive-android.js shot <file.png>
//   node scripts/drive-android.js tap "<visible text or content-desc>" [nth]
//   node scripts/drive-android.js texts            (lists visible texts)
//   node scripts/drive-android.js type "<text>"
// Uses ANDROID_SERIAL (default emulator-5560).

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const sdk = process.env.ANDROID_HOME || path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk');
const adbPath = path.join(sdk, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb');
const serial = process.env.ANDROID_SERIAL || 'emulator-5560';
const adb = (args, opts = {}) => execFileSync(adbPath, ['-s', serial, ...args], { maxBuffer: 64 * 1024 * 1024, ...opts });

function nodes() {
  adb(['shell', 'uiautomator', 'dump', '/sdcard/ui.xml']);
  const xml = adb(['shell', 'cat', '/sdcard/ui.xml']).toString('utf8');
  const out = [];
  for (const m of xml.matchAll(/<node [^>]*>/g)) {
    const tag = m[0];
    const attr = (k) => (new RegExp(`${k}="([^"]*)"`).exec(tag) || [])[1] || '';
    const b = /\[(\d+),(\d+)\]\[(\d+),(\d+)\]/.exec(attr('bounds'));
    if (!b) continue;
    const label = attr('text') || attr('content-desc');
    if (!label) continue;
    out.push({ label: label.replace(/&amp;/g, '&').replace(/&quot;/g, '"'), x: (+b[1] + +b[3]) / 2, y: (+b[2] + +b[4]) / 2 });
  }
  return out;
}

const [cmd, arg, nth] = process.argv.slice(2);
if (cmd === 'shot') {
  fs.writeFileSync(arg, adb(['exec-out', 'screencap', '-p']));
} else if (cmd === 'texts') {
  for (const n of nodes()) console.log(`${Math.round(n.x)},${Math.round(n.y)}\t${n.label}`);
} else if (cmd === 'tap') {
  const matches = nodes().filter((n) => n.label === arg);
  const loose = matches.length ? matches : nodes().filter((n) => n.label.includes(arg));
  const n = loose[Number(nth || 0)];
  if (!n) {
    console.error(`not found: ${arg}`);
    process.exit(1);
  }
  adb(['shell', 'input', 'tap', String(Math.round(n.x)), String(Math.round(n.y))]);
  console.log(`tapped ${n.label} at ${Math.round(n.x)},${Math.round(n.y)}`);
} else if (cmd === 'type') {
  adb(['shell', 'input', 'text', arg.replace(/ /g, '%s')]);
} else {
  console.error('usage: shot <file> | texts | tap <text> [nth] | type <text>');
  process.exit(1);
}
