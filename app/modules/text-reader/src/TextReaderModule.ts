import { NativeModule, requireNativeModule } from 'expo';

import type { OcrResult } from '@/features/scan/parse';

declare class TextReaderModule extends NativeModule {
  /** Reads printed text in a local image (file:// or content://) on the device. Line boxes are in image pixels. */
  recognize(uri: string): Promise<OcrResult>;
}

export default requireNativeModule<TextReaderModule>('TextReader');
