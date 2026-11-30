import { hmac } from '@noble/hashes/hmac';
import { sha1 } from '@noble/hashes/sha1';
import { sha256 } from '@noble/hashes/sha256';
import { sha512 } from '@noble/hashes/sha512';

const HASHES = { SHA1: sha1, SHA256: sha256, SHA512: sha512 };

/** TOTP must also work on LAN HTTP origins, where SubtleCrypto is unavailable. */
export function signHmac(algorithm: keyof typeof HASHES, key: Uint8Array, message: Uint8Array): Uint8Array {
  return hmac(HASHES[algorithm], key, message);
}
