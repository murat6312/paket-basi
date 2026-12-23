import * as Haptics from 'expo-haptics';

import { useLedger } from '@/features/ledger/LedgerProvider';

import { notifyNotSaved } from './notify';
import { showToast } from './Toast';

/** Tells that a record was written, changed or deleted, with a way to take it back. */
export function useSaved() {
  const { refresh } = useLedger();
  return (text: string, undo: () => Promise<unknown>) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    showToast(text, () => {
      undo()
        .then(refresh)
        .then(() => showToast('Geri alındı'), notifyNotSaved);
    });
  };
}
