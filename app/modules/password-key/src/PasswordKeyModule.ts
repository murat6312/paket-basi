import { NativeModule, requireNativeModule } from 'expo';

declare class PasswordKeyModule extends NativeModule {
  /** PBKDF2-HMAC-SHA256, 32 bytes. Native because the same work takes JavaScript many seconds on a phone. */
  derive(password: Uint8Array, salt: Uint8Array, iterations: number): Promise<Uint8Array>;
}

export default requireNativeModule<PasswordKeyModule>('PasswordKey');
