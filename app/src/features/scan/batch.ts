// The photo entry screen's list: the photos picked and the cards read from them. A photo may give one card, several
// (a bank statement, a payments list), hours for other cards (a shift history) or only a message.

import { type LedgerData } from '../ledger/db';
import { addDailyCards, type DraftForm, fillHours, toForm } from './draft';
import type { HoursDraft } from './rider';
import type { ScanResult } from './statement';

export type Photo = {
  uri: string;
  status: 'okunuyor' | 'hazir' | 'hata';
  notes: string[];
  /** Nothing to save came out of it, and that is fine. */
  info?: boolean;
  hours: HoursDraft[];
};

export type CardItem = {
  key: string;
  uri: string;
  form: DraftForm;
  status: 'hazir' | 'kaydedildi' | 'atlandi';
  /** Whether its fields are shown. */
  open: boolean;
};

export type Batch = { photos: Photo[]; cards: CardItem[] };

export const EMPTY_BATCH: Batch = { photos: [], cards: [] };

export const addPhotos = (b: Batch, uris: string[]): Batch => ({
  ...b,
  photos: [...b.photos, ...uris.map((uri): Photo => ({ uri, status: 'okunuyor', notes: [], hours: [] }))],
});

/** Every hour read so far; a shift history may come before or after the payments it belongs to. */
export const allHours = (b: Batch): HoursDraft[] => b.photos.flatMap((p) => p.hours);

function notesFor(scan: ScanResult, known: number): string[] {
  const notes: string[] = [];
  if (scan.kind === 'ekstre') {
    notes.push(`Hesap hareketinden ${scan.drafts.length} kayıt${scan.skipped ? `, ${scan.skipped} ilgisiz satır atlandı` : ''}.`);
  }
  if (known > 0) notes.push(`${known} gün zaten defterinde; yeniden eklenmedi.`);
  if (scan.message) notes.push(scan.message);
  return notes;
}

/** Puts what was read from a photo on the list. */
export function addScan(b: Batch, uri: string, scan: ScanResult, data: LedgerData, defaultPlatformId: number | null, defaultArea: string | null): Batch {
  const card = (form: DraftForm, n: number): CardItem => ({ key: `${uri}#${n}`, uri, form, status: 'hazir', open: form.unsure });
  const toCard = (d: ScanResult['drafts'][number]) => toForm(d, data, defaultPlatformId, defaultArea);

  let cards = b.cards;
  let known = 0;
  let added: DraftForm[];
  if (scan.kind === 'odemeler') {
    const ready = b.cards.filter((x) => x.status === 'hazir');
    const merged = addDailyCards(ready.map((x) => x.form), scan.drafts, data, toCard);
    cards = b.cards.map((x) => (x.status === 'hazir' ? { ...x, form: merged.cards[ready.indexOf(x)] } : x));
    added = merged.added;
    known = merged.known;
  } else {
    added = scan.drafts.map(toCard);
  }

  const photos = b.photos.map((p): Photo =>
    p.uri === uri ? { ...p, status: 'hazir', notes: notesFor(scan, known), info: scan.kind === 'bilgi', hours: scan.hours ?? [] } : p,
  );
  const next = { photos, cards: [...cards, ...added.map(card)] };
  const hours = allHours(next);
  return { ...next, cards: next.cards.map((x) => (x.status === 'hazir' ? { ...x, form: fillHours(x.form, hours, data) } : x)) };
}
