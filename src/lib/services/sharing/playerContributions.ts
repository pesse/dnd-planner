/** Eigene Beiträge eines Spielers: Entwürfe bleiben lokal, bis er sie sendet. */
import { invoke } from '@tauri-apps/api/core';
import { contributionSchema, ownContributionsSchema, type Contribution, type OwnContributions } from '../../schemas/contribution';
import type { JoinedCampaign } from '../../schemas/sharing';
import { joinedDir, loadJoinedBundle, updateSentContributions } from './playerShare';

const ownPath = (campaignId: string) => `${joinedDir(campaignId)}/own-contributions.json`;

export async function loadOwnContributions(campaignId: string): Promise<OwnContributions> {
  try {
    return ownContributionsSchema.parse(JSON.parse(await invoke<string>('read_file_content', { path: ownPath(campaignId) })));
  } catch {
    return { author: '', items: [] };
  }
}

async function save(campaignId: string, own: OwnContributions): Promise<OwnContributions> {
  await invoke('write_file_content', { path: ownPath(campaignId), content: `${JSON.stringify(own, null, 2)}\n` });
  return own;
}

export async function saveDraft(campaignId: string, draft: Omit<Contribution, 'updatedAt'>, now = new Date()): Promise<OwnContributions> {
  const { items } = await loadOwnContributions(campaignId);
  const sentVersion = items.find((i) => i.id === draft.id)?.sentVersion ?? '';
  const item = { ...draft, text: draft.text.trim(), session: draft.session.trim(), updatedAt: now.toISOString(), sentVersion };
  return save(campaignId, { author: draft.author, items: [...items.filter((i) => i.id !== draft.id), item] });
}

export async function sendContributions(joined: JoinedCampaign): Promise<OwnContributions> {
  const own = await loadOwnContributions(joined.campaignId);
  const decisions = (await loadJoinedBundle(joined.campaignId))?.decisions ?? [];
  // Über Entschiedenes entscheidet niemand mehr, sein Bild würde das Paket nur vergrößern.
  const settled = (c: Contribution) => decisions.some((d) => d.id === c.id && d.updatedAt >= c.updatedAt);
  await updateSentContributions(joined, () => own.items.map((i) => contributionSchema.parse(settled(i) ? { ...i, image: undefined } : i)));
  return save(joined.campaignId, { ...own, items: own.items.map((i) => ({ ...i, sentVersion: i.updatedAt })) });
}

/** Erst vom Server, dann lokal: scheitert die Verbindung, bleibt der Beitrag sichtbar und löschbar. */
export async function withdrawContribution(joined: JoinedCampaign, id: string): Promise<OwnContributions> {
  const own = await loadOwnContributions(joined.campaignId);
  if (own.items.find((i) => i.id === id)?.sentVersion) {
    await updateSentContributions(joined, (sent) => sent.filter((c) => c.id !== id));
  }
  return save(joined.campaignId, { ...own, items: own.items.filter((i) => i.id !== id) });
}
