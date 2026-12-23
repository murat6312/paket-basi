import { Alert } from 'react-native';

/** A message with one button. Without a button of its own, the system's dialog says "OK" on a Turkish phone too. */
export const notify = (title: string, message: string) => Alert.alert(title, message, [{ text: 'Tamam' }]);
