#!/usr/bin/env node
// Lists the open source packages inside the app for the "Açık kaynak lisansları" screen:
//   node scripts/make-licenses.js [source map of a release bundle]
// The source map tells which packages really are in the app; the native ones are listed by hand below.
// Writes src/legal/lisanslar.json. Run it again after a package is added or updated.

const fs = require('node:fs');
const path = require('node:path');

const app = path.join(__dirname, '..');
const map = process.argv[2] ?? path.join(app, 'android/app/build/generated/sourcemaps/react/release/index.android.bundle.map');
const { sources } = JSON.parse(fs.readFileSync(map, 'utf8'));

const folders = new Set();
for (const source of sources) {
  const at = source.replaceAll('\\', '/').lastIndexOf('node_modules/');
  if (at < 0) continue;
  const inside = source.replaceAll('\\', '/').slice(0, at) + 'node_modules/';
  const [first, second] = source.replaceAll('\\', '/').slice(at + 'node_modules/'.length).split('/');
  const folder = path.join(app, inside.slice(inside.indexOf('node_modules/')), first.startsWith('@') ? `${first}/${second}` : first);
  if (fs.existsSync(path.join(folder, 'package.json'))) folders.add(folder);
}

const texts = [];
const textOf = (text) => {
  const clean = text.replace(/\r\n/g, '\n').trim();
  const at = texts.indexOf(clean);
  return at >= 0 ? at : texts.push(clean) - 1;
};

const packages = new Map();
for (const folder of folders) {
  const { name, version, license, author } = JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8'));
  const file = fs.readdirSync(folder).find((f) => /^(licen[cs]e|copying)(\.|$)/i.test(f));
  const by = typeof author === 'string' ? author : author?.name;
  const licence = typeof license === 'string' ? license : 'MIT';
  packages.set(name, { ad: name, surum: version, lisans: licence, metin: textOf(file ? fs.readFileSync(path.join(folder, file), 'utf8') : `${licence}${by ? `\nCopyright (c) ${by.replace(/ <.*/, '')}` : ''}`) });
}

const apache = textOf('Apache License 2.0\nhttps://www.apache.org/licenses/LICENSE-2.0');
const NATIVE = [
  ['Android Jetpack (AndroidX)', 'Apache-2.0', apache],
  ['Kotlin', 'Apache-2.0', apache],
  ['Material Symbols', 'Apache-2.0', apache],
  ['Fresco', 'MIT', textOf('MIT\nCopyright (c) Facebook, Inc. and its affiliates.')],
  ['Glide', 'BSD-3-Clause, MIT, Apache-2.0', textOf('Glide\nCopyright 2014 Google, Inc. All rights reserved.\nhttps://github.com/bumptech/glide/blob/master/LICENSE')],
  ['Hermes', 'MIT', textOf('MIT\nCopyright (c) Facebook, Inc. and its affiliates.')],
  ['Manrope', 'OFL-1.1', textOf('SIL Open Font License 1.1\nCopyright 2018 The Manrope Project Authors (https://github.com/sharanda/manrope)\nhttps://openfontlicense.org')],
  ['ML Kit Text Recognition', 'Google APIs Terms of Service', textOf('ML Kit\nhttps://developers.google.com/ml-kit/terms')],
  ['OkHttp', 'Apache-2.0', apache],
  ['SQLite', 'Public Domain', textOf('SQLite is in the public domain.\nhttps://www.sqlite.org/copyright.html')],
];
for (const [ad, lisans, metin] of NATIVE) packages.set(ad, { ad, surum: '', lisans, metin });

const paketler = [...packages.values()].sort((a, b) => a.ad.localeCompare(b.ad, 'en'));
fs.writeFileSync(path.join(app, 'src/legal/lisanslar.json'), JSON.stringify({ paketler, metinler: texts }, null, 1) + '\n');
console.log(`${paketler.length} paket, ${texts.length} metin`);
