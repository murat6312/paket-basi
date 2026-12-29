import type { Line, Page, Word, Worker } from 'tesseract.js';

import type { OcrResult } from '@/features/scan/parse';

import { paintOverSigns } from './lira.web';

/** A phone's screenshot fits; a camera's photo is made smaller, which reads as well and much faster. */
const LONGEST = 2600;

let worker: Promise<Worker> | null = null;

/** Loaded with the first photo: about 5 MB, from this site, which the browser then keeps. */
function reader(): Promise<Worker> {
  worker ??= import('tesseract.js')
    .then(({ createWorker, OEM }) =>
      createWorker('tur', OEM.LSTM_ONLY, { workerPath: '/ocr/worker.min.js', corePath: '/ocr', langPath: '/ocr', workerBlobURL: false }),
    )
    .catch((e) => {
      // Tried again with the next photo.
      worker = null;
      throw e;
    });
  return worker;
}

const linesOf = (page: Page): Line[] => (page.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines));

/** A label and the amount far to its right are two lines for the phone's readers, and so for the rules that follow. */
function pieces(words: Word[]): Word[][] {
  const out: Word[][] = [];
  let last: Word | null = null;
  for (const word of words) {
    const height = word.bbox.y1 - word.bbox.y0;
    if (last && word.bbox.x0 - last.bbox.x1 < Math.max(height, last.bbox.y1 - last.bbox.y0) * 2) out[out.length - 1].push(word);
    else out.push([word]);
    last = word;
  }
  return out;
}

/** Photos are read on the device here too: nothing is uploaded. */
async function recognize(uri: string): Promise<OcrResult> {
  // Upright, as the phone's readers do it.
  const photo = await createImageBitmap(await (await fetch(uri)).blob(), { imageOrientation: 'from-image' });
  const scale = Math.min(1, LONGEST / Math.max(photo.width, photo.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(photo.width * scale);
  canvas.height = Math.round(photo.height * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);

  const w = await reader();
  const read = async () => linesOf((await w.recognize(canvas, {}, { blocks: true, text: false })).data);
  let lines = await read();
  const signs = paintOverSigns(
    ctx,
    lines.flatMap((l) => l.words.filter((x) => /\d/.test(x.text) || x.text.length <= 2).map((x) => x.bbox)),
  );
  if (signs.length > 0) lines = await read();

  /** The word with the sign that stands right before or after it in the picture. */
  const withSign = ({ text, bbox }: Word) => {
    const beside = (gap: number) => gap >= -4 && gap < (bbox.y1 - bbox.y0) * 0.9;
    const onLine = signs.filter((s) => s.y0 < bbox.y1 && s.y1 > bbox.y0);
    const before = onLine.find((s) => beside(bbox.x0 - s.x1));
    const after = onLine.find((s) => beside(s.x0 - bbox.x1));
    return before ? before.letter + text : after ? `${text} ${after.letter}` : text;
  };

  const size = { width: photo.width, height: photo.height };
  photo.close();
  return {
    ...size,
    lines: lines.flatMap((l) => {
      const { x0, y0, x1, y1 } = l.baseline;
      const angle = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
      return pieces(l.words).map((words) => {
        const left = Math.min(...words.map((x) => x.bbox.x0));
        const top = Math.min(...words.map((x) => x.bbox.y0));
        return {
          text: words.map(withSign).join(' '),
          x: Math.round(left / scale),
          y: Math.round(top / scale),
          w: Math.round((Math.max(...words.map((x) => x.bbox.x1)) - left) / scale),
          h: Math.round((Math.max(...words.map((x) => x.bbox.y1)) - top) / scale),
          angle,
        };
      });
    }),
  };
}

export default { recognize };
