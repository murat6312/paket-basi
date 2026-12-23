// Locks a backup file with a password the courier chooses: PBKDF2 turns the password into a key and the phone's own
// AES-256-GCM encrypts the text, which also detects a wrong password or a damaged file. Nothing is kept anywhere:
// a forgotten password cannot be reset.

import { aesDecryptAsync, aesEncryptAsync, AESEncryptionKey, AESSealedData, getRandomBytes } from 'expo-crypto';

import PasswordKey from '../../modules/password-key';

export const MIN_PASSWORD = 6;

// Slows down guessing. Written into the file, so a later version can raise it and still open older backups.
const ITERATIONS = 600_000;

/** `text`: nonce, encrypted text and tag together, in base64. */
export type LockedText = { iterations: number; salt: number[]; text: string };

async function keyFor(password: string, salt: Uint8Array, iterations: number): Promise<AESEncryptionKey> {
  // The same letters can be encoded differently on another phone ("ğ" as one or two code points).
  const letters = new TextEncoder().encode(password.normalize('NFKC'));
  return AESEncryptionKey.import(await PasswordKey.derive(letters, salt, iterations));
}

export async function lockText(text: string, password: string): Promise<LockedText> {
  const salt = getRandomBytes(16);
  const sealed = await aesEncryptAsync(new TextEncoder().encode(text), await keyFor(password, salt, ITERATIONS));
  return { iterations: ITERATIONS, salt: Array.from(salt), text: await sealed.combined('base64') };
}

/** Throws when the password is wrong or the file was changed. */
export async function unlockText(locked: LockedText, password: string): Promise<string> {
  const key = await keyFor(password, Uint8Array.from(locked.salt), locked.iterations);
  return new TextDecoder().decode(await aesDecryptAsync(AESSealedData.fromCombined(locked.text), key));
}
