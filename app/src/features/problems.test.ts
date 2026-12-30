/// <reference types="node" />
import { readFileSync } from 'node:fs';

import { Linking, Share } from 'react-native';

import { legalText } from '@/legal/legal';

import { reportProblem } from './problems';

jest.mock('@/device/errors', () => ({
  DEVICE: 'Deneme telefonu',
  dropErrors: jest.fn(),
  onAppError: jest.fn(),
  readErrors: () => JSON.stringify(['2026-12-30 Error: deneme & hata']),
  writeErrors: jest.fn(),
}));

const ADDRESS = 'murattekinmurattekin6316@gmail.com';
const openURL = jest.spyOn(Linking, 'openURL');
const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
beforeEach(() => jest.clearAllMocks());

test('a report opens as an e-mail to the publisher, with the phone and the last errors written in', async () => {
  openURL.mockResolvedValue(undefined);
  await reportProblem();
  const url = new URL(openURL.mock.calls[0]![0]);
  expect(url.protocol + url.pathname).toBe(`mailto:${ADDRESS}`);
  expect(url.searchParams.get('subject')).toMatch(/: sorun bildirimi$/);
  expect(url.searchParams.get('body')).toContain('Deneme telefonu');
  expect(url.searchParams.get('body')).toContain('Error: deneme & hata');
  expect(share).not.toHaveBeenCalled();
});

test('a phone without a mail app still gets the share menu', async () => {
  openURL.mockRejectedValue(new Error('No Activity found to handle Intent'));
  await reportProblem();
  expect(share).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('Deneme telefonu') }));
});

test('both legal texts name the publisher and the address, and leave no gap to fill in', () => {
  for (const name of ['gizlilik', 'kosullar'] as const) {
    const all = legalText(name).bolumler.flatMap((b) => [...(b.metin ?? []), ...(b.liste ?? [])]).join('\n');
    expect(all).toContain('Mehmet Metin Tekin');
    expect(all).toContain(ADDRESS);
    expect(all).not.toMatch(/[{}[\]]/);
  }
});

const section = (title: string) => legalText('gizlilik').bolumler.find((b) => b.baslik === title)?.metin?.join(' ') ?? '';

test('the privacy policy names the rights over those e-mails, the legal ground, and where to write', () => {
  const rights = section('Hakların');
  for (const part of [ADDRESS, 'görmek, düzelttirmek ya da sildirmek', 'KVKK m. 11', 'meşru menfaat', 'KVKK m. 5/2-f', 'Kişisel Verileri Koruma Kurulu']) expect(rights).toContain(part);
});

test('the browser version has its own section, and its reader loads nothing from another address', () => {
  const browser = section('Tarayıcı sürümü');
  for (const part of ['paket-basi.expo.app', 'tarayıcının kendi deposunda', 'Tesseract', 'IP adresi']) expect(browser).toContain(part);
  const reader = readFileSync('modules/text-reader/src/TextReaderModule.web.ts', 'utf8');
  const paths = [...reader.matchAll(/(?:worker|core|lang)Path: '([^']*)'/g)].map((m) => m[1]);
  expect(paths).toHaveLength(3);
  for (const path of paths) expect(path).toMatch(/^\/ocr/);
  expect(reader).not.toMatch(/https?:/);
});

test('the privacy policy says what an e-mail to us is used for and when it is deleted', () => {
  expect(section('Sorun bildirme')).toMatch(/yalnız sana cevap vermek.*en geç bir yıl içinde sileriz/);
});
