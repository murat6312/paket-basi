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

test('the privacy policy says what an e-mail to us is used for and when it is deleted', () => {
  const section = legalText('gizlilik').bolumler.find((b) => b.baslik === 'Sorun bildirme');
  expect(section?.metin?.join(' ')).toMatch(/yalnız sana cevap vermek.*en geç bir yıl içinde sileriz/);
});
