import { APP_NAME } from '@/config';

import gizlilik from './gizlilik.json';
import kosullar from './kosullar.json';
import yayinci from './yayinci.json';

type Section = { baslik?: string; metin?: string[]; liste?: string[] };
export type LegalText = { baslik: string; bolumler: Section[] };

const TEXTS: Record<'gizlilik' | 'kosullar', LegalText> = { gizlilik, kosullar };

/**
 * The same files make the web pages (scripts/make-legal-pages.js). While the publisher and the address in yayinci.json
 * are empty, the sentences that name them are left out.
 */
export function legalText(name: keyof typeof TEXTS): LegalText {
  const fill = (lines?: string[]) =>
    lines
      ?.filter((l) => (yayinci.ad || !l.includes('{yayinci}')) && (yayinci.eposta || !l.includes('{eposta}')))
      .map((l) => l.replaceAll('{ad}', APP_NAME).replaceAll('{yayinci}', yayinci.ad).replaceAll('{eposta}', yayinci.eposta));
  const { baslik, bolumler } = TEXTS[name];
  return { baslik, bolumler: bolumler.map((b) => ({ ...b, metin: fill(b.metin), liste: fill(b.liste) })).filter((b) => b.metin?.length || b.liste?.length) };
}
