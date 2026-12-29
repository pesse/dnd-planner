/** Ein Paket, das nur ein bestimmter Spieler öffnen kann — den Kampagnencode kennen alle. */
import { loadSecret, saveSecret } from '../../platform/secrets';
import { fromBase64, toBase64 } from './shareCrypto';

const CURVE = { name: 'ECDH', namedCurve: 'P-256' };
const enc = new TextEncoder();

async function newKeyPair(): Promise<{ publicKey: string; privateKey: CryptoKey }> {
  const pair = await crypto.subtle.generateKey(CURVE, true, ['deriveBits']);
  return { publicKey: toBase64(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))), privateKey: pair.privateKey };
}

const keySecret = (campaignId: string) => `share-key-${campaignId}`;
interface StoredKey { publicKey: string; privateKey: JsonWebKey }

/** Der öffentliche Schlüssel dieser Installation; der private bleibt im Schlüsselbund. */
export async function memberPublicKey(campaignId: string): Promise<string> {
  const known = await loadSecret(keySecret(campaignId));
  if (known) return (JSON.parse(known) as StoredKey).publicKey;
  const { publicKey, privateKey } = await newKeyPair();
  await saveSecret(keySecret(campaignId), JSON.stringify({ publicKey, privateKey: await crypto.subtle.exportKey('jwk', privateKey) }));
  return publicKey;
}

async function memberPrivateKey(campaignId: string): Promise<CryptoKey> {
  const known = await loadSecret(keySecret(campaignId));
  if (!known) throw new Error('Der Schlüssel für die Übergabe liegt nicht auf diesem Rechner.');
  return crypto.subtle.importKey('jwk', (JSON.parse(known) as StoredKey).privateKey, CURVE, false, ['deriveBits']);
}

async function packageKey(privateKey: CryptoKey, publicKey: string, handoverId: string): Promise<CryptoKey> {
  const peer = await crypto.subtle.importKey('raw', fromBase64(publicKey) as BufferSource, CURVE, false, []);
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: peer }, privateKey, 256);
  const base = await crypto.subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: enc.encode(handoverId), info: enc.encode('dndp-handover:v1') },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

/** Klein genug, dass ein Teil auch doppelt Base64-kodiert unter dem Limit des Gruppenservers bleibt. */
const PART_BYTES = 8 * 1024 * 1024;

const partLabel = (handoverId: string, index: number, count: number) => enc.encode(`${handoverId}/${index}/${count}`);

export async function sealFor(publicKey: string, handoverId: string, value: unknown): Promise<{ publicKey: string; parts: string[] }> {
  const own = await newKeyPair();
  const key = await packageKey(own.privateKey, publicKey, handoverId);
  const bytes = enc.encode(JSON.stringify(value));
  const count = Math.ceil(bytes.length / PART_BYTES);
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: partLabel(handoverId, i, count) }, key, bytes.subarray(i * PART_BYTES, (i + 1) * PART_BYTES),
    );
    parts.push(toBase64(iv) + '.' + toBase64(new Uint8Array(cipher)));
  }
  return { publicKey: own.publicKey, parts };
}

export async function openFor(campaignId: string, publicKey: string, handoverId: string, parts: string[]): Promise<unknown> {
  const key = await packageKey(await memberPrivateKey(campaignId), publicKey, handoverId);
  const plain: Uint8Array[] = [];
  try {
    for (const [i, part] of parts.entries()) {
      const [iv, data] = part.split('.').map((b64) => fromBase64(b64) as BufferSource);
      plain.push(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: partLabel(handoverId, i, parts.length) }, key, data)));
    }
  } catch {
    throw new Error('Das Übergabe-Paket lässt sich auf diesem Rechner nicht öffnen.');
  }
  return JSON.parse(await new Blob(plain as BlobPart[]).text());
}
