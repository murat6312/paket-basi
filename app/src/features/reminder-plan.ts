// When the reminders come and what they say. No server: a few dated notifications are set each time the app is opened.

import { addDays, type Day, toDay } from '@/lib/dates';

export const REMINDER_OFF = 'kapali';
export const REMINDER_TIMES = ['20:00', '21:00', '22:00', '23:00', '00:30', '10:30'];
export const reminderLabel = (time: string) => (time === '10:30' ? 'Ertesi sabah 10:30' : time);

export type Reminder = { at: Date; title: string; body: string };

/** After this many without the app being opened it stays silent until the next opening. */
const AT_MOST = 3;

const FIRST = {
  aksam: [
    ['Günü kaydet', 'Bugünün kazanç ekran görüntüsünü seç; neti hemen gör.'],
    ['Bugün cebine ne kaldı?', 'Tek görüntü yeter, rakamları uygulama okur.'],
    ['Gün bitmeden', 'Bugünün kazancını ve fişlerini ekle, yarına kalmasın.'],
    ['Bugünün hesabı', 'Kazancını ekle; yakıt ve aylık ödemeler düşülmüş halini gör.'],
  ],
  sabah: [
    ['Dünün kazancını ekledin mi?', 'Tek ekran görüntüsü yeter; neti hemen görürsün.'],
    ['Dün cebine ne kaldı?', 'Görüntüyü seç, rakamları uygulama okur.'],
    ['Dünün hesabı', 'Yola çıkmadan dünün kazancını ve fişlerini ekle.'],
    ['Dünü kaydet', 'Kazancını ekle; yakıt ve aylık ödemeler düşülmüş halini gör.'],
  ],
} as const;
const SECOND = ['İki günün kaydı yok', 'Çalıştıysan ikisini birden seç; hepsi tek seferde okunur.'] as const;
const LAST = ['Hatırlatmaya ara veriyorum', 'Üç gündür kayıt yok. Uygulamayı açınca hatırlatma yeniden başlar.'] as const;

/**
 * The next reminders at the chosen time: one a day, none for a day that already has an earning, three at most.
 * One in the evening is about that day; one after midnight or in the morning is about the day before.
 */
export function planReminders(time: string, recorded: Set<Day>, now: Date): Reminder[] {
  if (time === REMINDER_OFF) return [];
  const [hour, minute] = time.split(':').map(Number);
  const plan: Reminder[] = [];
  for (let i = 0; plan.length < AT_MOST; i++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, hour, minute);
    const about = hour < 12 ? addDays(toDay(at), -1) : toDay(at);
    if (at <= now || recorded.has(about)) continue;
    const first = FIRST[hour > 4 && hour < 12 ? 'sabah' : 'aksam'];
    // By the day, so that someone reminded every evening does not read the same words twice in a row.
    const [title, body] = [first[at.getDate() % first.length], SECOND, LAST][plan.length];
    plan.push({ at, title, body });
  }
  return plan;
}
