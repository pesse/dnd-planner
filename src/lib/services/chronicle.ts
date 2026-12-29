/**
 * Die Chronik einer Kampagne lesen und fortschreiben. `campaignDir` ist der Kampagnenordner samt
 * Vault-Pfad (`./vault/campaigns/<kampagne>`).
 */
import { invoke } from '@tauri-apps/api/core';
import { chronicleSchema, type Chronicle, type ChronicleEntry } from '../schemas/chronicle';
import type { EntryKind } from '../schemas/contribution';
import { newUid } from '../utils/uid';
import { placeTitle } from '../schemas/place';
import { sameSession } from '../utils/session';
import { listPlaces, placeRef } from './places';
import { ensureSession } from './sessions';
import { dropUnusedImages } from './chronicleImages';

export const CHRONICLE_FILE = 'chronicle.json';

export const chroniclePath = (campaignDir: string): string => `${campaignDir}/${CHRONICLE_FILE}`;

export async function readChronicle(campaignDir: string): Promise<Chronicle> {
  try {
    return chronicleSchema.parse(JSON.parse(await invoke<string>('read_file_content', { path: chroniclePath(campaignDir) })));
  } catch {
    return { entries: [] };
  }
}

export async function writeChronicle(campaignDir: string, chronicle: Chronicle): Promise<void> {
  await invoke('write_file_content', { path: chroniclePath(campaignDir), content: `${JSON.stringify(chronicle, null, 2)}\n` });
}

export function newEntry(text: string, session: string, links: string[] = [], now = new Date(), kind: EntryKind = 'event'): ChronicleEntry {
  return { id: newUid(), session, at: now.toISOString(), text: text.trim(), links: [...new Set(links)], shared: false, audience: [], kind, author: '', editedBy: '', image: '' };
}

/** Liest frisch, damit zwei offene Ansichten sich nicht gegenseitig Einträge überschreiben. */
export async function addEntry(campaignDir: string, entry: ChronicleEntry): Promise<Chronicle> {
  const session = await ensureSession(campaignDir, entry.session);
  const chronicle = await readChronicle(campaignDir);
  chronicle.entries.push({ ...entry, session });
  await writeChronicle(campaignDir, chronicle);
  notifyChronicle();
  return chronicle;
}

export async function updateEntry(campaignDir: string, id: string, patch: Partial<Omit<ChronicleEntry, 'id'>>): Promise<Chronicle> {
  if (patch.session) patch = { ...patch, session: await ensureSession(campaignDir, patch.session) };
  const chronicle = await readChronicle(campaignDir);
  const before = chronicle.entries;
  chronicle.entries = before.map((e) => (e.id === id ? { ...e, ...patch } : e));
  await writeChronicle(campaignDir, chronicle);
  await dropUnusedImages(campaignDir, before, chronicle.entries);
  notifyChronicle();
  return chronicle;
}

export async function removeEntry(campaignDir: string, id: string): Promise<Chronicle> {
  const chronicle = await readChronicle(campaignDir);
  const before = chronicle.entries;
  chronicle.entries = before.filter((e) => e.id !== id);
  await writeChronicle(campaignDir, chronicle);
  await dropUnusedImages(campaignDir, before, chronicle.entries);
  notifyChronicle();
  return chronicle;
}

export const entriesAbout = (chronicle: Chronicle, ref: string): ChronicleEntry[] => chronicle.entries.filter((e) => e.links.includes(ref));

export const entriesOfSession = (chronicle: Chronicle, session: string): ChronicleEntry[] =>
  chronicle.entries.filter((e) => sameSession(e.session, session));

const listeners = new Set<() => void>();

/** Offene Ansichten laden neu, wenn irgendwo ein Eintrag dazukommt. */
export function onChronicleChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notifyChronicle(): void {
  for (const fn of listeners) fn();
}

export interface LinkTarget {
  /** Relativ zur Kampagne, wie ein Eintrag ihn speichert. */
  ref: string;
  label: string;
  kind: 'place' | 'npc';
}

/** Was ein Eintrag verknüpfen kann: Orte und NSCs der Kampagne. */
export async function listLinkTargets(campaignDir: string): Promise<LinkTarget[]> {
  const [places, npcFiles] = await Promise.all([
    listPlaces(campaignDir),
    invoke<string[]>('list_json_files', { path: `${campaignDir}/npcs` }).catch(() => [] as string[]),
  ]);
  const npcs = await Promise.all(
    npcFiles.map(async (file): Promise<LinkTarget> => {
      const ref = `npcs/${file}`;
      try {
        const name = (JSON.parse(await invoke<string>('read_file_content', { path: `${campaignDir}/${ref}` })) as { name?: unknown }).name;
        return { ref, label: typeof name === 'string' && name ? name : file.replace(/\.json$/, ''), kind: 'npc' };
      } catch {
        return { ref, label: file.replace(/\.json$/, ''), kind: 'npc' };
      }
    }),
  );
  return [
    ...places.map((p): LinkTarget => ({ ref: placeRef(campaignDir, p.path), label: placeTitle(p.place), kind: 'place' })),
    ...npcs.sort((a, b) => a.label.localeCompare(b.label, 'de')),
  ];
}

/** Liest die Chronik und liest sie nach jeder Änderung neu; gibt die Abmeldung zurück, passend für `$effect`. */
export function watchChronicle(campaignDir: string, set: (chronicle: Chronicle) => void): () => void {
  let live = true;
  const load = () => void readChronicle(campaignDir).then((c) => { if (live) set(c); });
  load();
  const off = onChronicleChange(load);
  return () => {
    live = false;
    off();
  };
}
