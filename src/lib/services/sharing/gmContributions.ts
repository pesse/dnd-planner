/** Beiträge der Spieler auf der Seite der Spielleitung. `campaignDir` ist der Kampagnenordner samt Vault-Pfad. */
import { invoke } from '@tauri-apps/api/core';
import {
  contributionStateSchema, type Chronicler, type Contribution, type ContributionState, type MemberContributions,
} from '../../schemas/contribution';
import type { Chronicle, ChronicleEntry } from '../../schemas/chronicle';
import { notifyChronicle, readChronicle, writeChronicle } from '../chronicle';
import { linkSessions } from '../sessions';
import { chronicleImageName, dropUnusedImages, storeChronicleImage } from '../chronicleImages';
import { applyContribution, recordDecision, triage } from './contributions';

const statePath = (campaignDir: string) => `${campaignDir}/contributions.json`;

export async function readContributions(campaignDir: string): Promise<ContributionState> {
  try {
    return contributionStateSchema.parse(JSON.parse(await invoke<string>('read_file_content', { path: statePath(campaignDir) })));
  } catch {
    return contributionStateSchema.parse({});
  }
}

async function writeContributions(campaignDir: string, state: ContributionState): Promise<void> {
  await invoke('write_file_content', { path: statePath(campaignDir), content: `${JSON.stringify(state, null, 2)}\n` });
}

/** Schreibt die Bilder vor den Einträgen, die auf sie verweisen. */
async function saveEntries(campaignDir: string, before: Chronicle, next: ChronicleEntry[], from: Contribution[]): Promise<void> {
  const known = new Set(before.entries.map((e) => e.image));
  const added = new Set(next.map((e) => e.image).filter((name) => name && !known.has(name)));
  for (const { image } of from) {
    if (added.delete(chronicleImageName(image))) await storeChronicleImage(campaignDir, image);
  }
  await writeChronicle(campaignDir, { ...before, entries: await linkSessions(campaignDir, before.entries, next) });
  await dropUnusedImages(campaignDir, before.entries, next);
}

export async function receiveContributions(campaignDir: string, members: MemberContributions): Promise<{ adopted: number; waiting: number }> {
  const chronicle = await readChronicle(campaignDir);
  const { state, entries, adopted } = triage(await readContributions(campaignDir), chronicle.entries, members);
  if (adopted) await saveEntries(campaignDir, chronicle, entries, members.flatMap((m) => m.contributions));
  await writeContributions(campaignDir, state);
  notifyChronicle();
  return { adopted, waiting: state.inbox.length };
}

/** `final` trägt, was die SL vor dem Übernehmen geändert hat; entschieden wird über den eingereichten Stand. */
export async function acceptContribution(campaignDir: string, submitted: Contribution, final: Pick<Contribution, 'text' | 'session' | 'image'>): Promise<void> {
  const chronicle = await readChronicle(campaignDir);
  const accepted = { ...submitted, ...final };
  await saveEntries(campaignDir, chronicle, applyContribution(chronicle.entries, accepted), [accepted]);
  await writeContributions(campaignDir, recordDecision(await readContributions(campaignDir), submitted, 'accepted'));
  notifyChronicle();
}

export async function rejectContribution(campaignDir: string, contribution: Contribution): Promise<void> {
  await writeContributions(campaignDir, recordDecision(await readContributions(campaignDir), contribution, 'rejected'));
  notifyChronicle();
}

export async function setChroniclers(campaignDir: string, chroniclers: Chronicler[]): Promise<ContributionState> {
  const state = { ...(await readContributions(campaignDir)), chroniclers };
  await writeContributions(campaignDir, state);
  return state;
}
