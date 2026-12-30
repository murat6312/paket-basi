#!/usr/bin/env node
// Puts the files the browser version loads by itself into public/: the text reader and the typeface, with licences.
//   node scripts/web-files.js      (`npm run web` and `npm run web:export` run it first)
// They come from installed packages, so they are not kept in git.

const fs = require('node:fs');
const path = require('node:path');

const app = path.join(__dirname, '..');
const from = path.join(app, 'node_modules');
const FILES = {
  ocr: [
    ['tesseract.js/dist/worker.min.js'],
    ['tesseract.js-core/tesseract-core-lstm.wasm.js'],
    ['tesseract.js-core/tesseract-core-simd-lstm.wasm.js'],
    ['tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js'],
    ['@tesseract.js-data/tur/4.0.0_best_int/tur.traineddata.gz'],
  ],
  // The packages that only the browser version has; the others are listed in the app (scripts/make-licenses.js).
  licences: [
    ['tesseract.js/LICENSE.md', 'tesseract.js.txt'],
    ['tesseract.js-core/LICENSE', 'tesseract.js-core.txt'],
    ['html2canvas-pro/LICENSE', 'html2canvas-pro.txt'],
    ['react-native-web/LICENSE', 'react-native-web.txt'],
  ],
  fonts: [
    ['@expo-google-fonts/material-symbols/400Regular/MaterialSymbols_400Regular.ttf', 'MaterialSymbols.ttf'],
    ['@expo-google-fonts/manrope/500Medium/Manrope_500Medium.ttf', 'Manrope-500.ttf'],
    ['@expo-google-fonts/manrope/600SemiBold/Manrope_600SemiBold.ttf', 'Manrope-600.ttf'],
    ['@expo-google-fonts/manrope/700Bold/Manrope_700Bold.ttf', 'Manrope-700.ttf'],
    ['@expo-google-fonts/manrope/800ExtraBold/Manrope_800ExtraBold.ttf', 'Manrope-800.ttf'],
  ],
};

for (const [folder, files] of Object.entries(FILES)) {
  const to = path.join(app, 'public', folder);
  fs.mkdirSync(to, { recursive: true });
  for (const [file, name = path.basename(file)] of files) fs.copyFileSync(path.join(from, file), path.join(to, name));
}
