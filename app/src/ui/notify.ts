import { Alert } from 'react-native';

/** A message with one button. Without a button of its own, the system's dialog says "OK" on a Turkish phone too. */
export const notify = (title: string, message: string) => Alert.alert(title, message, [{ text: 'Tamam' }]);

/** The phone could not write: nearly always because its storage is full. */
export const notifyNotSaved = (e: unknown) =>
  notify('Kaydedilemedi', `Telefonun hafızası dolu olabilir. Yer açıp yeniden dene.\n\n${e instanceof Error ? e.message : String(e)}`);
