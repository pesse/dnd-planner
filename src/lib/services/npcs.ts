/** NSCs einer Kampagne für Ortsblatt und Spiel-Tab: `<kampagne>/npcs/<slug>.json`. */
import { invoke } from '@tauri-apps/api/core';
import { npcSchema, type Npc } from '../schemas/npc';
import { normalizeNpc } from '../schemas/schemaValidation';
import { freeName, slugKeepUmlauts } from '../utils/text';
import { addEntry, newEntry } from './chronicle';
import { listSessions } from './sessions';

export const NPCS_SUBDIR = 'npcs';

export interface NpcEntry {
  path: string;
  /** Relativ zur Kampagne, wie Chronik und Fäden verknüpfen. */
  ref: string;
  npc: Npc;
}

export const npcRef = (file: string): string => `${NPCS_SUBDIR}/${file}`;

export async function readNpc(path: string): Promise<Npc> {
  return normalizeNpc(JSON.parse(await invoke<string>('read_file_content', { path })));
}

export async function writeNpc(path: string, npc: Npc): Promise<void> {
  await invoke('write_file_content', { path, content: `${JSON.stringify(npc, null, 2)}\n` });
}

export async function listNpcs(campaignDir: string): Promise<NpcEntry[]> {
  const dir = `${campaignDir}/${NPCS_SUBDIR}`;
  const files = await invoke<string[]>('list_json_files', { path: dir }).catch(() => [] as string[]);
  const entries = await Promise.all(
    files.map((f) => readNpc(`${dir}/${f}`).then((npc) => ({ path: `${dir}/${f}`, ref: npcRef(f), npc }), () => null)),
  );
  return entries.filter((e): e is NpcEntry => !!e).sort((a, b) => a.npc.name.localeCompare(b.npc.name, 'de'));
}

export const npcsAt = (npcs: NpcEntry[], placeRef: string): NpcEntry[] => npcs.filter((n) => n.npc.places.includes(placeRef));

/** Eine Figur in Sekunden: Name, ein Satz, auf Wunsch gleich an einem Ort. */
export async function createQuickNpc(campaignDir: string, name: string, sentence = '', place = ''): Promise<NpcEntry> {
  const dir = `${campaignDir}/${NPCS_SUBDIR}`;
  const taken = new Set((await invoke<string[]>('list_json_files', { path: dir }).catch(() => [] as string[])).map((f) => f.replace(/\.json$/, '')));
  const file = `${freeName(slugKeepUmlauts(name) || 'figur', taken)}.json`;
  const npc = npcSchema.parse({ name: name.trim(), role: sentence.trim(), places: place ? [place] : [] });
  await writeNpc(`${dir}/${file}`, npc);
  return { path: `${dir}/${file}`, ref: npcRef(file), npc };
}

/** Wer etwas erzählt, landet mit dem Gesagten in der Chronik der laufenden Session. */
export async function recordTold(campaignDir: string, ref: string, npc: Pick<Npc, 'name'>, text: string): Promise<void> {
  const session = (await listSessions(campaignDir)).at(-1) ?? '';
  await addEntry(campaignDir, newEntry(`${npc.name} hat der Gruppe erzählt: ${text.trim()}`, session, [ref]));
}
