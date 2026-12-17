/**
 * Kampagnencode → Ablage-ID und Schlüssel. Der Code ist kurz zum Abtippen; der Server sieht
 * nur den Hash, und die langsame Ableitung bremst das Durchprobieren gestohlener Blobs.
 */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
export const CODE_LENGTH = 8;
const PBKDF2_ITERATIONS = 310_000;

const enc = new TextEncoder();

export function generateCampaignCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH * 2));
  let out = '';
  // Verwerfen statt Modulo, sonst wären die ersten Zeichen des Alphabets häufiger.
  const limit = 256 - (256 % CODE_ALPHABET.length);
  for (const b of bytes) {
    if (out.length === CODE_LENGTH) break;
    if (b < limit) out += CODE_ALPHABET[b % CODE_ALPHABET.length];
  }
  return out.length === CODE_LENGTH ? out : generateCampaignCode();
}

export function normalizeCode(input: string): string {
  return input.replace(/\s+/g, '');
}

export function isValidCode(code: string): boolean {
  return /^[A-Za-z0-9]{4,8}$/.test(code);
}

function hex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function campaignIdOf(code: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(`dndp-campaign:${code}`))).slice(0, 32);
}

export async function campaignKeyOf(code: string): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('dndp-key:v1'), iterations: PBKDF2_ITERATIONS },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export function randomId(bytes = 16): string {
  return hex(crypto.getRandomValues(new Uint8Array(bytes)).buffer);
}

export function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** `slot` geht als Zusatzdaten ein: ein Blob lässt sich nicht unter einen anderen Platz schieben. */
export async function sealJson(key: CryptoKey, slot: string, value: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: enc.encode(slot) }, key, enc.encode(JSON.stringify(value)),
  );
  const out = new Uint8Array(iv.length + cipher.byteLength);
  out.set(iv);
  out.set(new Uint8Array(cipher), iv.length);
  return toBase64(out);
}

export async function openJson(key: CryptoKey, slot: string, sealed: string): Promise<unknown> {
  const bytes = fromBase64(sealed.trim());
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.subarray(0, 12), additionalData: enc.encode(slot) }, key, bytes.subarray(12),
    );
  } catch {
    throw new Error('Entschlüsseln fehlgeschlagen — stimmt der Kampagnencode?');
  }
  return JSON.parse(new TextDecoder().decode(plain));
}
