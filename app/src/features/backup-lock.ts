// Locks a backup file with a password the courier chooses: scrypt turns the password into a key and the phone's own
// AES-256-GCM encrypts the text, which also detects a wrong password or a damaged file. Nothing is kept anywhere:
// a forgotten password cannot be reset.

import { scryptAsync } from '@noble/hashes/scrypt.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { aesDecryptAsync, aesEncryptAsync, AESEncryptionKey, AESSealedData, getRandomBytes } from 'expo-crypto';

export const MIN_PASSWORD = 6;

// Written into the file, so a later version can raise the cost and still open older backups.
const COST = { n: 2 ** 13, r: 8, p: 1 };

/** `text`: nonce, encrypted text and tag together, in base64. */
export type LockedText = { n: number; r: number; p: number; salt: string; text: string };

async function keyFor(password: string, salt: string, { n, r, p }: typeof COST): Promise<AESEncryptionKey> {
  // The same letters can be encoded differently on another phone ("ğ" as one or two code points).
  const bytes = await scryptAsync(utf8ToBytes(password.normalize('NFKC')), hexToBytes(salt), { N: n, r, p, dkLen: 32 });
  return AESEncryptionKey.import(bytes);
}

export async function lockText(text: string, password: string): Promise<LockedText> {
  const salt = bytesToHex(getRandomBytes(16));
  const sealed = await aesEncryptAsync(utf8ToBytes(text), await keyFor(password, salt, COST));
  return { ...COST, salt, text: await sealed.combined('base64') };
}

/** Throws when the password is wrong or the file was changed. */
export async function unlockText(locked: LockedText, password: string): Promise<string> {
  const key = await keyFor(password, locked.salt, locked);
  return new TextDecoder().decode(await aesDecryptAsync(AESSealedData.fromCombined(locked.text), key));
}
