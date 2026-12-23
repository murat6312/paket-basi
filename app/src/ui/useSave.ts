import { useRef, useState } from 'react';

import { notifyNotSaved } from './notify';

/**
 * Runs the task of a form's button once. A second tap is ignored, also after it is done: the form is closing then.
 * A task that fails says so and lets the courier try again.
 */
export function useSave() {
  const started = useRef(false);
  const [saving, setSaving] = useState(false);
  const save = async (task: () => Promise<unknown>) => {
    if (started.current) return;
    started.current = true;
    setSaving(true);
    try {
      await task();
    } catch (e) {
      started.current = false;
      setSaving(false);
      notifyNotSaved(e);
    }
  };
  return { saving, save };
}
