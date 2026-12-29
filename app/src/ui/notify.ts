
import { Alert } from '@/device/alert';
import { noteError } from '@/features/problems';
import { explain, Problem } from '@/lib/problem';

/** A message with one button. Without a button of its own, the system's dialog says "OK" on a Turkish phone too. */
export const notify = (title: string, message: string) => Alert.alert(title, message, [{ text: 'Tamam' }]);

/** The phone could not write: nearly always because its storage is full. */
export function notifyNotSaved(e: unknown) {
  noteError(e);
  notify('Kaydedilemedi', 'Telefonun hafızası dolu olabilir. Yer açıp yeniden dene.');
}

/** A task that failed. A problem we know is told in its own words; anything else is noted for a report. */
export function notifyFailed(title: string, e: unknown) {
  if (!(e instanceof Problem)) noteError(e);
  notify(title, explain(e, 'Beklenmeyen bir sorun çıktı. Yeniden dene; olmazsa Ayarlar’daki “Sorun bildir” ile yaz.'));
}
