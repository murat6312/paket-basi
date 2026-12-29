import * as ImagePicker from 'expo-image-picker';

export const takePhoto = (): Promise<ImagePicker.ImagePickerResult> => ImagePicker.launchCameraAsync({ mediaTypes: ['images'], cameraType: ImagePicker.CameraType.back });

/** The page stays open behind the camera. */
export const photoLeftBehind = (): string | null | undefined => undefined;
