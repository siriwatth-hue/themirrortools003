/**
 * Security & Cryptography Utilities
 * Provides client-side hashing (SHA-256) and secure key validation
 * using standard browser Web Crypto API.
 */

export async function hashSensitiveData(plainText: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(plainText);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return hashHex;
}

export async function verifyHash(plainText: string, expectedHash: string): Promise<boolean> {
  const computedHash = await hashSensitiveData(plainText);
  return computedHash.toLowerCase() === expectedHash.toLowerCase();
}

export async function hashPinWithSalt(pin: string, salt: string): Promise<string> {
  return hashSensitiveData(`toolvault-pin:${salt}:${pin.trim()}`);
}

export async function verifySaltedPin(
  pin: string,
  salt: string,
  expectedHash: string
): Promise<boolean> {
  const computed = await hashPinWithSalt(pin, salt);
  return computed.toLowerCase() === expectedHash.toLowerCase();
}

// Default master admin verification hash for offline authorization (PIN "9988")
// SHA-256 for "9988": 17833501726aeb7f985a9bc3c267ef26027a4e69b0faee279a05f1df7ef110aa
export const DEFAULT_ADMIN_PIN_HASH = '17833501726aeb7f985a9bc3c267ef26027a4e69b0faee279a05f1df7ef110aa';
