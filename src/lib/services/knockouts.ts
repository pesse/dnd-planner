/** Die K.O.s einer Kampagne lesen und fortschreiben. `campaignDir` wie in `chronicle.ts`. */
import { invoke } from '@tauri-apps/api/core';
import { knockoutsFileSchema, type Knockout, type SharedKnockout } from '../schemas/knockout';
import { newUid } from '../utils/uid';

const knockoutsPath = (campaignDir: string): string => `${campaignDir}/knockouts.json`;

/** Wirft bei einer beschädigten Datei, damit ein neuer Eintrag die alten nicht überschreibt. */
async function load(campaignDir: string): Promise<Knockout[]> {
  const raw = await invoke<string>('read_file_content', { path: knockoutsPath(campaignDir) }).catch(() => null);
  return raw === null ? [] : knockoutsFileSchema.parse(JSON.parse(raw)).knockouts;
}

export const readKnockouts = (campaignDir: string): Promise<Knockout[]> => load(campaignDir).catch(() => []);

const listeners = new Set<() => void>();

async function change(campaignDir: string, fn: (list: Knockout[]) => Knockout[]): Promise<void> {
  const knockouts = fn(await load(campaignDir));
  await invoke('write_file_content', { path: knockoutsPath(campaignDir), content: `${JSON.stringify({ knockouts }, null, 2)}\n` });
  for (const notify of listeners) notify();
}

export type NewKnockout = Omit<Knockout, 'id' | 'causeHidden'>;

/** `count` > 1 trägt mehrere gleiche nach. */
export const addKnockouts = (campaignDir: string, entry: NewKnockout, count = 1): Promise<void> =>
  change(campaignDir, (list) => [
    ...list,
    ...Array.from({ length: count }, () => ({ ...entry, cause: entry.cause.trim(), id: newUid(), causeHidden: false })),
  ]);

export const updateKnockout = (campaignDir: string, id: string, patch: Partial<Omit<Knockout, 'id'>>): Promise<void> =>
  change(campaignDir, (list) => list.map((k) => (k.id === id ? { ...k, ...patch } : k)));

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

export const playerKnockouts = (list: readonly Knockout[]): SharedKnockout[] =>
  list.map(({ causeHidden, ...k }) => ({ ...k, cause: causeHidden ? '' : k.cause }));
