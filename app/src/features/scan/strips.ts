import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { amountBox, type Draft, type OcrResult } from './parse';
import type { ScanResult } from './statement';

/** The figure on the card first: the earning with its tip. */
const amountsOf = (d: Draft): number[] =>
  d.kind === 'gelir' ? (d.gross == null ? [] : [d.gross + (d.tips ?? 0), d.gross]) : d.amount == null ? [] : [d.amount];

/** Cuts the amount of each record out of the photo, to stand next to the number read from it. */
export async function withStrips(uri: string, ocr: OcrResult, scan: ScanResult): Promise<ScanResult> {
  const boxes = scan.drafts.map((d) => amountBox(ocr, amountsOf(d)));
  if (boxes.every((b) => b == null)) return scan;
  try {
    const photo = ImageManipulator.manipulate(uri);
    const drafts: Draft[] = [];
    for (const [i, d] of scan.drafts.entries()) {
      const b = boxes[i];
      if (!b) {
        drafts.push(d);
        continue;
      }
      const piece = await photo.reset().crop({ originX: b.x, originY: b.y, width: b.w, height: b.h }).renderAsync();
      drafts.push({ ...d, strip: (await piece.saveAsync({ format: SaveFormat.JPEG, compress: 0.9 })).uri });
    }
    return { ...scan, drafts };
  } catch {
    // Only a help for the eye: the records are complete without it.
    return scan;
  }
}
