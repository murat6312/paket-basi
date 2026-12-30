import * as ImagePicker from 'expo-image-picker';

export const takePhoto = (): Promise<ImagePicker.ImagePickerResult> => ImagePicker.launchCameraAsync({ mediaTypes: ['images'], cameraType: ImagePicker.CameraType.back });

let opened: Promise<ImagePicker.ImagePickerResult> | undefined;

/**
 * Safari opens the picker only in the tap itself, and the photo screen comes after it, when the ledger has been read.
 * So the button that leads there opens the picker, and the screen takes over what is chosen.
 */
export function openInTap(from: 'galeri' | 'kamera'): void {
  opened = from === 'kamera' ? takePhoto() : ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true });
}

export function openedInTap(): Promise<ImagePicker.ImagePickerResult> | undefined {
  const result = opened;
  opened = undefined;
  return result;
}

/** The page stays open behind the camera. */
export const photoLeftBehind = (): string | null | undefined => undefined;
