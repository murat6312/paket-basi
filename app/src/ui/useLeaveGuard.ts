import { usePreventRemove } from 'expo-router';

import { Alert } from '@/device/alert';

/** Asks before a form with something typed in it is left. The function it returns lets the form close after saving. */
export function useLeaveGuard(typed: boolean): () => void {
  return usePreventRemove(typed, ({ repeat }) =>
    Alert.alert('Kaydetmeden çıkılsın mı?', 'Yazdıkların deftere girmedi.', [
      { text: 'Kal', style: 'cancel' },
      { text: 'Çık', style: 'destructive', onPress: repeat },
    ]),
  );
}
