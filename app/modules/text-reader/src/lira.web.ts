// The browser's text reader does not know the ₺ sign and misses the plus of a bank statement: it reads "₺570,00" as
// "1570,00" and "+570,00" as "4*570,00". So both are looked for in the picture itself, by comparing the first and last
// shape of a word with them and with what they are taken for.

type Box = { x0: number; y0: number; x1: number; y1: number };
export type Sign = Box & { letter: string };

const W = 12;
const H = 16;
type Shape = { cells: number[]; ratio: number };

/** Ink (1) and paper (0) of a part of the picture; the colour there is less of is the ink. */
function inkOf(ctx: CanvasRenderingContext2D, b: Box): { w: number; h: number; ink: Uint8Array } {
  const w = b.x1 - b.x0;
  const h = b.y1 - b.y0;
  const { data } = ctx.getImageData(b.x0, b.y0, w, h);
  const grey = new Uint8Array(w * h);
  let low = 255;
  let high = 0;
  for (let i = 0; i < grey.length; i++) {
    grey[i] = (data[i * 4] * 3 + data[i * 4 + 1] * 6 + data[i * 4 + 2]) / 10;
    low = Math.min(low, grey[i]);
    high = Math.max(high, grey[i]);
  }
  const middle = (low + high) / 2;
  const dark = grey.reduce((n, g) => n + (g < middle ? 1 : 0), 0);
  const inkIsDark = dark * 2 < grey.length;
  return { w, h, ink: grey.map((g) => (g < middle === inkIsDark ? 1 : 0)) };
}

/** The separate shapes from left to right, as boxes inside the picture. */
function shapes(ctx: CanvasRenderingContext2D, word: Box): Box[] {
  const { w, h, ink } = inkOf(ctx, word);
  const out: Box[] = [];
  let start = -1;
  for (let x = 0; x <= w; x++) {
    let any = false;
    for (let y = 0; x < w && y < h && !any; y++) any = ink[y * w + x] === 1;
    if (any && start < 0) start = x;
    if (any || start < 0) continue;
    let top = h;
    let bottom = 0;
    for (let y = 0; y < h; y++)
      for (let i = start; i < x; i++)
        if (ink[y * w + i]) {
          top = Math.min(top, y);
          bottom = Math.max(bottom, y + 1);
        }
    out.push({ x0: word.x0 + start, x1: word.x0 + x, y0: word.y0 + top, y1: word.y0 + bottom });
    start = -1;
  }
  return out;
}

/** The shape stretched to the same small grid, whatever its size. */
function shapeOf(ctx: CanvasRenderingContext2D, b: Box): Shape {
  const { w, h, ink } = inkOf(ctx, b);
  const cells: number[] = [];
  for (let r = 0; r < H; r++)
    for (let c = 0; c < W; c++) {
      const x0 = Math.floor((c * w) / W);
      const x1 = Math.max(x0 + 1, Math.floor(((c + 1) * w) / W));
      const y0 = Math.floor((r * h) / H);
      const y1 = Math.max(y0 + 1, Math.floor(((r + 1) * h) / H));
      let sum = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) sum += ink[y * w + x];
      cells.push(sum / ((x1 - x0) * (y1 - y0)));
    }
  return { cells, ratio: w / h };
}

const FONTS = ['system-ui', 'Manrope', 'Arial', 'Roboto', 'Helvetica Neue', 'sans-serif'];
const SIGNS = '₺+';
const OTHERS = '0123456789HTLtbEFKPR*-%€£$';
let known: { letter: string; shape: Shape }[] | null = null;

function knownShapes() {
  if (known) return known;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  known = [];
  for (const font of FONTS)
    for (const weight of [400, 600, 800])
      for (const letter of SIGNS + OTHERS) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, 96, 96);
        ctx.fillStyle = '#000';
        ctx.font = `${weight} 56px ${font.includes(' ') ? `"${font}"` : font}`;
        ctx.fillText(letter, 20, 70);
        const parts = shapes(ctx, { x0: 0, y0: 0, x1: 96, y1: 96 });
        if (parts.length === 1) known.push({ letter, shape: shapeOf(ctx, parts[0]) });
      }
  return known;
}

/** The sign this shape is, if it is one. */
function signOf(ctx: CanvasRenderingContext2D, b: Box, wordHeight: number): string | null {
  const h = b.y1 - b.y0;
  if (h < 8 || h < wordHeight * 0.3 || (b.x1 - b.x0) / h > 1.5) return null;
  const s = shapeOf(ctx, b);
  let best = { letter: '', off: Infinity };
  for (const k of knownShapes()) {
    let off = Math.abs(s.ratio - k.shape.ratio) * 40;
    for (let i = 0; i < s.cells.length && off < best.off; i++) off += Math.abs(s.cells[i] - k.shape.cells[i]);
    if (off < best.off) best = { letter: k.letter, off };
  }
  return SIGNS.includes(best.letter) ? best.letter : null;
}

/** The signs at the start or end of the words, painted over in the picture so that they are not read as something else. */
export function paintOverSigns(ctx: CanvasRenderingContext2D, words: Box[]): Sign[] {
  const { width, height } = ctx.canvas;
  const found: Sign[] = [];
  for (const word of words) {
    const b = { x0: Math.max(0, word.x0 - 2), y0: Math.max(0, word.y0 - 2), x1: Math.min(width, word.x1 + 2), y1: Math.min(height, word.y1 + 2) };
    const parts = shapes(ctx, b);
    for (const part of new Set([parts[0], parts[parts.length - 1]])) {
      const letter = part && signOf(ctx, part, b.y1 - b.y0);
      if (letter) found.push({ ...part, letter });
    }
  }
  for (const s of found) {
    // The paper's colour, from just above the sign.
    const [r, g, bl] = ctx.getImageData(s.x0, Math.max(0, s.y0 - 3), 1, 1).data;
    ctx.fillStyle = `rgb(${r} ${g} ${bl})`;
    ctx.fillRect(s.x0 - 1, s.y0 - 1, s.x1 - s.x0 + 2, s.y1 - s.y0 + 2);
  }
  return found;
}
