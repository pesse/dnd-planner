/** Die K.O.s einer Kampagne lesen und fortschreiben. `campaignDir` wie in `chronicle.ts`. */
import { invoke } from '@tauri-apps/api/core';
import { knockoutsFileSchema, type Knockout, type KnockoutsFile, type SharedKnockout } from '../schemas/knockout';
import { newUid } from '../utils/uid';
import { ensureSession } from './sessions';

const knockoutsPath = (campaignDir: string): string => `${campaignDir}/knockouts.json`;

/** Wirft bei einer beschädigten Datei, damit ein neuer Eintrag die alten nicht überschreibt. */
async function load(campaignDir: string): Promise<KnockoutsFile> {
  const raw = await invoke<string>('read_file_content', { path: knockoutsPath(campaignDir) }).catch(() => null);
  return knockoutsFileSchema.parse(raw === null ? {} : JSON.parse(raw));
}

export const readKnockoutsFile = (campaignDir: string): Promise<KnockoutsFile> => load(campaignDir).catch(() => ({ knockouts: [], applied: [] }));
export const readKnockouts = async (campaignDir: string): Promise<Knockout[]> => (await readKnockoutsFile(campaignDir)).knockouts;

const listeners = new Set<() => void>();

export async function changeKnockouts(campaignDir: string, fn: (file: KnockoutsFile) => KnockoutsFile | Promise<KnockoutsFile>): Promise<void> {
  const file = await fn(await load(campaignDir));
  await invoke('write_file_content', { path: knockoutsPath(campaignDir), content: `${JSON.stringify(file, null, 2)}\n` });
  for (const notify of listeners) notify();
}

const change = (campaignDir: string, fn: (list: Knockout[]) => Knockout[]): Promise<void> =>
  changeKnockouts(campaignDir, (file) => ({ ...file, knockouts: fn(file.knockouts) }));

export type NewKnockout = Omit<Knockout, 'id' | 'causeHidden'>;

/** `count` > 1 trägt mehrere gleiche nach. */
export const addKnockouts = async (campaignDir: string, entry: NewKnockout, count = 1): Promise<void> => {
  const session = await ensureSession(campaignDir, entry.session);
  await change(campaignDir, (list) => [
    ...list,
    ...Array.from({ length: count }, () => ({ ...entry, session, cause: entry.cause.trim(), id: newUid(), causeHidden: false })),
  ]);
};

export const updateKnockout = async (campaignDir: string, id: string, patch: Partial<Omit<Knockout, 'id'>>): Promise<void> => {
  if (patch.session) patch = { ...patch, session: await ensureSession(campaignDir, patch.session) };
  await change(campaignDir, (list) => list.map((k) => (k.id === id ? { ...k, ...patch } : k)));
};

export const removeKnockout = (campaignDir: string, id: string): Promise<void> =>
  change(campaignDir, (list) => list.filter((k) => k.id !== id));

/** Liest die K.O.s und liest sie nach jeder Änderung neu; gibt die Abmeldung zurück, passend für `$effect`. */
export function watchKnockouts(campaignDir: string, set: (list: Knockout[]) => void): () => void {
  let live = true;
  const refresh = () => void readKnockouts(campaignDir).then((list) => { if (live) set(list); });
  refresh();
  listeners.add(refresh);
  return () => {
    live = false;
    listeners.delete(refresh);
  };
}

export interface KnockoutTally<K> { character: string; name: string; knockouts: K[] }

/** Je Charakter seine K.O.s; wer am häufigsten lag, steht oben. */
export function tallyKnockouts<K extends SharedKnockout>(list: readonly K[]): KnockoutTally<K>[] {
  const byCharacter = new Map<string, KnockoutTally<K>>();
  for (const k of list) {
    const tally = byCharacter.get(k.character) ?? { character: k.character, name: k.name, knockouts: [] };
    tally.name = k.name || tally.name;
    tally.knockouts.push(k);
    byCharacter.set(k.character, tally);
  }
  return [...byCharacter.values()].sort((a, b) => b.knockouts.length - a.knockouts.length || a.name.localeCompare(b.name, 'de'));
}

/** Die bekannten Gründe, der häufigste zuerst. */
export function causesOf(list: readonly SharedKnockout[]): { cause: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const { cause } of list) if (cause) counts.set(cause, (counts.get(cause) ?? 0) + 1);
  return [...counts].map(([cause, count]) => ({ cause, count })).sort((a, b) => b.count - a.count);
}

export const playerKnockouts = (list: readonly Knockout[]): SharedKnockout[] =>
  list.map(({ causeHidden, ...k }) => ({ ...k, cause: causeHidden ? '' : k.cause }));
