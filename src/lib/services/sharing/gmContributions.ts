/** Beiträge der Spieler auf der Seite der Spielleitung. `campaignDir` ist der Kampagnenordner samt Vault-Pfad. */
import { invoke } from '@tauri-apps/api/core';
import {
  contributionStateSchema, type Chronicler, type Contribution, type ContributionState, type MemberContributions,
} from '../../schemas/contribution';
import { notifyChronicle, readChronicle, writeChronicle } from '../chronicle';
import { linkSessions } from '../sessions';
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

export async function receiveContributions(campaignDir: string, members: MemberContributions): Promise<{ adopted: number; waiting: number }> {
  const chronicle = await readChronicle(campaignDir);
  const { state, entries, adopted } = triage(await readContributions(campaignDir), chronicle.entries, members);
  if (adopted) await writeChronicle(campaignDir, { ...chronicle, entries: await linkSessions(campaignDir, chronicle.entries, entries) });
  await writeContributions(campaignDir, state);
  notifyChronicle();
  return { adopted, waiting: state.inbox.length };
}

/** `final` trägt, was die SL vor dem Übernehmen geändert hat; entschieden wird über den eingereichten Stand. */
export async function acceptContribution(campaignDir: string, submitted: Contribution, final: Pick<Contribution, 'text' | 'session'>): Promise<void> {
  const chronicle = await readChronicle(campaignDir);
  const entries = applyContribution(chronicle.entries, { ...submitted, ...final });
  await writeChronicle(campaignDir, { ...chronicle, entries: await linkSessions(campaignDir, chronicle.entries, entries) });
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
