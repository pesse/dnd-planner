/**
 * Gruppenserver für geteilte Kampagnen: ein Briefkasten für verschlüsselte Blobs. Er kennt
 * weder Spielleitung noch Spieler, nur das Gruppen-Token, Ablage-IDs und Schreibrechte je Platz.
 */

export interface StoredBlob {
  text(): Promise<string>;
  uploaded: Date;
  customMetadata?: Record<string, string>;
}

/** Die Teilmenge von R2, die der Server braucht — im Test und in `dev:vault` ein Speicher-Map. */
export interface BlobStore {
  get(key: string): Promise<StoredBlob | null>;
  head(key: string): Promise<{ customMetadata?: Record<string, string> } | null>;
  put(key: string, value: string, opts: { customMetadata: Record<string, string> }): Promise<unknown>;
  delete(key: string): Promise<void>;
  list(opts: { prefix: string }): Promise<{ objects: { key: string; uploaded: Date; size: number }[] }>;
}

export interface ShareEnv {
  BLOBS: BlobStore;
  /** Mehrere Tokens kommagetrennt, damit sich eines austauschen lässt, ohne alle auszusperren. */
  GROUP_TOKEN: string;
  MAX_BYTES?: string;
}

/** Steigt, wenn die App etwas vom Server braucht, das ältere Fassungen nicht können. */
export const SERVER_VERSION = 1;

const DEFAULT_MAX_BYTES = 20 * 1024 * 1024;
const ID = /^[a-f0-9]{32}$/;
const SLOT = /^(gm|m-[a-f0-9]{32})$/;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Writer',
};

function reply(status: number, body: unknown): Response {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return new Response(text, {
    status,
    headers: { ...CORS, 'Content-Type': typeof body === 'string' ? 'text/plain' : 'application/json' },
  });
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function authorized(req: Request, env: ShareEnv): boolean {
  const given = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  return !!given && env.GROUP_TOKEN.split(',').map((t) => t.trim()).filter(Boolean).includes(given);
}

/** Der erste Schreiber eines Platzes besitzt ihn; danach schreibt und löscht nur, wer dasselbe Geheimnis kennt. */
async function ownsSlot(env: ShareEnv, key: string, writer: string): Promise<boolean> {
  const head = await env.BLOBS.head(key);
  if (!head) return true;
  return head.customMetadata?.writer === (await sha256(writer));
}

/** Die beiden Handgriffe, die beim Einrichten im Dashboard am ehesten fehlen. */
function setupGap(env: Partial<ShareEnv>): string | null {
  if (!env.BLOBS) return 'R2-Bindung mit dem Namen BLOBS fehlt';
  if (!env.GROUP_TOKEN?.trim()) return 'Secret GROUP_TOKEN fehlt';
  return null;
}

export async function handle(req: Request, env: ShareEnv): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const missing = setupGap(env);
  if (missing) return reply(500, `Einrichtung unvollständig: ${missing}`);
  const parts = new URL(req.url).pathname.split('/').filter(Boolean);
  if (parts[0] !== 'v1') return reply(404, 'Unbekannter Pfad');
  if (!authorized(req, env)) return reply(401, 'Gruppen-Token fehlt oder ist falsch');

  if (parts.length === 2 && parts[1] === 'ping' && req.method === 'GET') return reply(200, { ok: true, version: SERVER_VERSION });

  const [, c, campaignId, slot] = parts;
  if (c !== 'c' || !ID.test(campaignId ?? '')) return reply(404, 'Unbekannter Pfad');
  const prefix = `${campaignId}/`;

  if (parts.length === 3 && req.method === 'GET') {
    const listed = await env.BLOBS.list({ prefix });
    return reply(200, {
      slots: listed.objects.map((o) => ({ slot: o.key.slice(prefix.length), updated: o.uploaded.toISOString(), size: o.size })),
    });
  }

  if (parts.length !== 4 || !SLOT.test(slot)) return reply(404, 'Unbekannter Pfad');
  const key = prefix + slot;

  if (req.method === 'GET') {
    const blob = await env.BLOBS.get(key);
    return blob ? reply(200, await blob.text()) : reply(404, 'Noch nichts veröffentlicht');
  }

  const writer = req.headers.get('X-Writer') ?? '';
  if (writer.length < 16) return reply(400, 'Schreibgeheimnis fehlt');
  if (!(await ownsSlot(env, key, writer))) return reply(403, 'Dieser Platz gehört jemand anderem');

  if (req.method === 'PUT') {
    const body = await req.text();
    const max = Number(env.MAX_BYTES) || DEFAULT_MAX_BYTES;
    if (body.length > max) return reply(413, `Zu groß (höchstens ${Math.round(max / 1024 / 1024)} MB)`);
    await env.BLOBS.put(key, body, { customMetadata: { writer: await sha256(writer) } });
    return reply(200, { ok: true, version: SERVER_VERSION });
  }
  if (req.method === 'DELETE') {
    await env.BLOBS.delete(key);
    return reply(200, { ok: true, version: SERVER_VERSION });
  }
  return reply(405, 'Methode nicht erlaubt');
}
