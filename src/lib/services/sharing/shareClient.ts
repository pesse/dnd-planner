/** Ein Kampagnen-Briefkasten auf einem Gruppenserver: Plätze lesen und schreiben, verschlüsselt. */
import { shareRequest, ShareHttpError } from '../../platform/shareHttp';
import { findGroup, groupToken } from './groups';
import { campaignIdOf, campaignKeyOf, openJson, sealJson } from './shareCrypto';

export const GM_SLOT = 'gm';
export const memberSlot = (memberId: string) => `m-${memberId}`;

export interface SlotInfo { slot: string; updated: string; size: number }

export class CampaignMailbox {
  private constructor(
    private readonly baseUrl: string,
    private readonly token: string,
    readonly campaignId: string,
    private readonly key: CryptoKey,
  ) {}

  static async open(groupId: string, code: string): Promise<CampaignMailbox> {
    const group = await findGroup(groupId);
    const [token, campaignId, key] = await Promise.all([groupToken(groupId), campaignIdOf(code), campaignKeyOf(code)]);
    return new CampaignMailbox(group.serverUrl, token, campaignId, key);
  }

  private url(slot?: string): string {
    return `${this.baseUrl}/v1/c/${this.campaignId}${slot ? `/${slot}` : ''}`;
  }

  private headers(writer?: string): Record<string, string> {
    return { Authorization: `Bearer ${this.token}`, ...(writer ? { 'X-Writer': writer } : {}) };
  }

  async list(): Promise<SlotInfo[]> {
    const text = await shareRequest({ url: this.url(), method: 'GET', headers: this.headers() }).catch(explain);
    return (JSON.parse(text) as { slots: SlotInfo[] }).slots;
  }

  /** `null`, wenn auf dem Platz noch nichts liegt. */
  async read(slot: string): Promise<unknown | null> {
    try {
      const sealed = await shareRequest({ url: this.url(slot), method: 'GET', headers: this.headers() });
      return await openJson(this.key, `${this.campaignId}/${slot}`, sealed);
    } catch (e) {
      if (e instanceof ShareHttpError && e.status === 404) return null;
      return explain(e);
    }
  }

  async write(slot: string, writer: string, value: unknown): Promise<void> {
    const body = await sealJson(this.key, `${this.campaignId}/${slot}`, value);
    await shareRequest({ url: this.url(slot), method: 'PUT', headers: { ...this.headers(writer), 'Content-Type': 'text/plain' }, body }).catch(explain);
  }

  async remove(slot: string, writer: string): Promise<void> {
    await shareRequest({ url: this.url(slot), method: 'DELETE', headers: this.headers(writer) }).catch(explain);
  }
}

/** Die Fassung von `share-server`, die diese App mindestens braucht. */
const MIN_SERVER_VERSION = 1;

export async function pingGroup(serverUrl: string, token: string): Promise<void> {
  const text = await shareRequest({ url: `${serverUrl}/v1/ping`, method: 'GET', headers: { Authorization: `Bearer ${token}` } }).catch(explain);
  let version = 0;
  try {
    version = Number((JSON.parse(text) as { version?: unknown }).version) || 0;
  } catch {
    throw new Error('Unter dieser Adresse antwortet kein DnD-Planner-Gruppenserver.');
  }
  if (version < MIN_SERVER_VERSION) {
    throw new Error('Der Gruppenserver ist veraltet. Wer ihn betreibt, fügt den aktuellen Server-Code neu ein (Anleitung im Spielgruppen-Dialog).');
  }
}

function explain(e: unknown): never {
  if (!(e instanceof ShareHttpError)) throw e;
  const reason =
    e.status === 0 ? 'Der Gruppenserver ist nicht erreichbar.'
    : e.status === 401 ? 'Der Gruppenserver kennt dieses Gruppen-Token nicht.'
    : e.status === 403 ? 'Dieser Platz gehört jemand anderem.'
    : e.status === 413 ? 'Zu groß für den Gruppenserver.'
    : `Der Gruppenserver antwortet mit Fehler ${e.status}.`;
  throw new Error(`${reason}${e.message && e.status !== 0 ? ` (${e.message.slice(0, 200)})` : ''}`);
}
