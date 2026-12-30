import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

/** There while the camera is open; found at a start, it tells that Android closed the app behind the camera. */
const cameraOpen = () => new File(Paths.cache, 'kamera-acik');

export async function takePhoto(): Promise<ImagePicker.ImagePickerResult> {
  cameraOpen().create({ overwrite: true });
  try {
    return await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 });
  } finally {
    cameraOpen().delete();
  }
}

/** Only the browser version needs the picker opened in the tap itself; see camera.web.ts. */
export const openInTap = (_from: 'galeri' | 'kamera'): void => undefined;
export const openedInTap = (): Promise<ImagePicker.ImagePickerResult> | undefined => undefined;

let looked = false;

/**
 * The photo taken while the app was closed behind the camera; asked once at each start. `getPendingResultAsync` is meant
 * for this, but Android hands the photo over before the app is ready for it and it is lost. The camera's own file stays
 * in expo-image-picker's folder, though: that one is deleted only when the app lives to receive the photo.
 * `null`: the camera was left without a photo. `undefined`: it was not open.
 */
export function photoLeftBehind(): string | null | undefined {
  if (looked) return undefined;
  looked = true;
  const note = cameraOpen();
  if (!note.exists) return undefined;
  const opened = note.modificationTime ?? 0;
  note.delete();
  const folder = new Directory(Paths.cache, 'ImagePicker');
  if (!folder.exists) return null;
  // Leaving the camera without a photo leaves an empty file.
  const photo = folder.list().find((f) => f instanceof File && f.size > 0 && (f.modificationTime ?? 0) >= opened);
  return photo?.uri ?? null;
}
