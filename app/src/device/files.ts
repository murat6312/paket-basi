import { File, Paths } from 'expo-file-system';
import type { ImagePickerAsset } from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** What is needed of a picked photo. */
export type PickedPhoto = Pick<ImagePickerAsset, 'uri' | 'fileName' | 'exif'>;

/** Writes a file and opens the share menu, where the courier chooses its place. */
export async function shareText(name: string, text: string, dialogTitle: string): Promise<void> {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle });
}

/** The text of a file the courier picks, or null when the picker is closed. */
export async function pickText(): Promise<string | null> {
  const picked = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/plain', '*/*'] });
  return picked.canceled ? null : picked.result.text();
}

/** Shares a part of the screen as a picture. */
export async function shareView(view: RefObject<ComponentRef<typeof View> | null>, name: string, dialogTitle: string): Promise<void> {
  const image = new File(await captureRef(view, { format: 'png', quality: 1 }));
  // The iPhone shows the file's name, which is a random code at first.
  const named = new File(Paths.cache, name);
  if (named.exists) named.delete();
  await image.move(named);
  await Sharing.shareAsync(named.uri, { mimeType: 'image/png', dialogTitle });
}

/** Photos sent from another app's share menu. */
export async function sharedPhotos(): Promise<PickedPhoto[]> {
  const shared = await Sharing.getResolvedSharedPayloadsAsync();
  return shared.flatMap((p) => (p.contentType === 'image' && p.contentUri ? [{ uri: p.contentUri.replace(/^file:\/(?!\/)/, 'file:///'), fileName: p.originalName }] : []));
}

/** The phone hands over copies of photos; these are no longer needed. */
export function dropCopies(uris: string[]): void {
  for (const uri of uris) {
    if (!uri.startsWith(Paths.cache.uri)) continue;
    try {
      new File(uri).delete();
    } catch {
      // Gone already.
    }
  }
  Sharing.clearSharedPayloads();
}
