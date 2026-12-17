/** Die eingerichteten Spielgruppen: Liste im Vault, Gruppen-Tokens im Schlüsselbund. */
import { invoke } from '@tauri-apps/api/core';
import { shareGroupsFileSchema, type ShareGroup } from '../../schemas/sharing';
import { deleteSecret, loadSecret, saveSecret } from '../../platform/secrets';
import { fromBase64, randomId, toBase64 } from './shareCrypto';

const GROUPS_PATH = './vault/sharing/groups.json';
const INVITE_PREFIX = 'dndp-gruppe:';
const tokenSecret = (groupId: string) => `share-group-${groupId}`;

export async function listGroups(): Promise<ShareGroup[]> {
  try {
    return shareGroupsFileSchema.parse(JSON.parse(await invoke<string>('read_file_content', { path: GROUPS_PATH }))).groups;
  } catch {
    return [];
  }
}

async function writeGroups(groups: ShareGroup[]): Promise<void> {
  await invoke('write_file_content', { path: GROUPS_PATH, content: JSON.stringify({ groups }, null, 2) + '\n' });
}

/** Ohne Schema eingetippte Adressen (`gruppe.workers.dev`) bekommen `https://`. */
export function normalizeServerUrl(url: string): string {
  const bare = url.trim().replace(/\/+$/, '');
  if (!bare) return '';
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(bare) ? bare : `https://${bare.replace(/^\/+/, '')}`;
}

export async function addGroup(name: string, serverUrl: string, token: string): Promise<ShareGroup> {
  const group = { id: randomId(8), name: name.trim() || 'Spielgruppe', serverUrl: normalizeServerUrl(serverUrl) };
  await saveSecret(tokenSecret(group.id), token.trim());
  await writeGroups([...(await listGroups()), group]);
  return group;
}

export async function removeGroup(groupId: string): Promise<void> {
  await writeGroups((await listGroups()).filter((g) => g.id !== groupId));
  await deleteSecret(tokenSecret(groupId));
}

export async function groupToken(groupId: string): Promise<string> {
  const token = await loadSecret(tokenSecret(groupId));
  if (!token) throw new Error('Für diese Spielgruppe ist kein Gruppen-Token gespeichert.');
  return token;
}

export async function findGroup(groupId: string): Promise<ShareGroup> {
  const group = (await listGroups()).find((g) => g.id === groupId);
  if (!group) throw new Error('Diese Spielgruppe ist nicht mehr eingerichtet.');
  return group;
}

/** Eine Zeile, die wer den Server betreibt, an die Gruppe weitergibt: Name, Adresse und Token. */
export function groupInvitation(name: string, serverUrl: string, token: string): string {
  const json = JSON.stringify({ n: name, s: normalizeServerUrl(serverUrl), t: token });
  return INVITE_PREFIX + toBase64(new TextEncoder().encode(json));
}

const DOWNLOAD_URL = 'https://github.com/pesse/dnd-planner/releases/latest';

/** Vorschlag für den Begleittext; die Einladung selbst hängt `invitationWithText` an. */
export function invitationText(groupName: string): string {
  return [
    `Einladung zur Spielgruppe „${groupName}“ im DnD-Planner`,
    '',
    'So trittst du bei:',
    `1. Den DnD-Planner installieren, falls noch nicht geschehen: ${DOWNLOAD_URL}`,
    '2. Oben in der Seitenleiste auf das Symbol mit den drei Abenteurern (Spielgruppen) klicken.',
    '3. Diese ganze Nachricht in das Feld „Einladung einfügen“ kopieren und „Prüfen und hinzufügen“ drücken.',
    '',
    'Den Kampagnencode bekommst du von deiner Spielleitung. Damit trittst du der Kampagne unter „Mitspielen“ → + bei.',
    '',
    'Bitte nicht weitergeben: Die Einladung enthält den Zugangsschlüssel der Gruppe.',
  ].join('\n');
}

export function invitationWithText(text: string, invitation: string): string {
  return text.trim() ? `${text.trim()}\n\n${invitation}` : invitation;
}

/** Findet die Einladung auch mitten in einer weitergeleiteten Nachricht. */
export function parseGroupInvitation(text: string): { name: string; serverUrl: string; token: string } | null {
  const found = text.match(new RegExp(`${INVITE_PREFIX}([A-Za-z0-9+/=]+)`));
  if (!found) return null;
  try {
    const o = JSON.parse(new TextDecoder().decode(fromBase64(found[1]))) as Record<string, unknown>;
    if (typeof o.s !== 'string' || typeof o.t !== 'string') return null;
    return { name: typeof o.n === 'string' ? o.n : '', serverUrl: o.s, token: o.t };
  } catch {
    return null;
  }
}
