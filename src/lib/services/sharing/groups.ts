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

export function parseGroupInvitation(text: string): { name: string; serverUrl: string; token: string } | null {
  const t = text.trim();
  if (!t.startsWith(INVITE_PREFIX)) return null;
  try {
    const o = JSON.parse(new TextDecoder().decode(fromBase64(t.slice(INVITE_PREFIX.length)))) as Record<string, unknown>;
    if (typeof o.s !== 'string' || typeof o.t !== 'string') return null;
    return { name: typeof o.n === 'string' ? o.n : '', serverUrl: o.s, token: o.t };
  } catch {
    return null;
  }
}
