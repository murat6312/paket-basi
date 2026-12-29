import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import type { PickedPhoto } from './files';

/** The phone's share menu where the browser has one for files, otherwise a download. */
async function hand(file: File): Promise<void> {
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      // Closed without choosing. Anything else, such as too long a wait after the tap, leaves the download.
      if (e instanceof DOMException && e.name === 'AbortError') return;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

export const shareText = (name: string, text: string): Promise<void> => hand(new File([text], name, { type: 'application/json' }));

export function pickText(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.addEventListener('change', () => (input.files?.[0] ? input.files[0].text().then(resolve, reject) : resolve(null)));
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}

export async function shareView(view: RefObject<ComponentRef<typeof View> | null>, name: string): Promise<void> {
  const box = view.current as unknown as HTMLElement;
  // The picture is drawn with ordinary figures; laid out with equal-width ones it would have gaps after them.
  box.classList.add('picture');
  const uri = await captureRef(view, { format: 'png', result: 'data-uri' }).finally(() => box.classList.remove('picture'));
  const image = await (await fetch(uri)).blob();
  await hand(new File([image], name, { type: 'image/png' }));
}

/** A web page does not take part in the share menu. */
export const sharedPhotos = async (): Promise<PickedPhoto[]> => [];

export function dropCopies(uris: string[]): void {
  uris.filter((uri) => uri.startsWith('blob:')).forEach((uri) => URL.revokeObjectURL(uri));
}
