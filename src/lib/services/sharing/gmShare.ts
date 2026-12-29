/** Die Seite der Spielleitung: Kampagne freigeben, veröffentlichen und die Bögen der Spieler holen. */
import { invoke } from '@tauri-apps/api/core';
import {
  campaignShareSchema, memberBlobSchema, partyCardsSchema, SHARE_FORMAT,
  type CampaignShare, type PartyCards,
} from '../../schemas/sharing';
import { CampaignMailbox, GM_SLOT } from './shareClient';
import { campaignIdOf, generateCampaignCode } from './shareCrypto';
import { loadCampaignCode, saveCampaignCode, writerSecret } from './writerSecret';
import { buildPlayerBundle } from './playerBundle';
import { CAMPAIGNS_PATH, loadCampaignSource } from './campaignSource';
import { defangHtml } from './defang';
import { memberOf } from './members';
import { readContributions, receiveContributions } from './gmContributions';
import { receiveKnockouts } from './knockoutChanges';
import type { MemberKnockouts } from '../../schemas/knockout';
import type { MemberContributions } from '../../schemas/contribution';

const sharePath = (campaignPath: string) => `${CAMPAIGNS_PATH}/${campaignPath}/share.json`;
export const partyDir = (campaignPath: string) => `${CAMPAIGNS_PATH}/${campaignPath}/party`;
const partyIndexPath = (campaignPath: string) => `${partyDir(campaignPath)}/party.json`;

export async function loadCampaignShare(campaignPath: string): Promise<CampaignShare | null> {
  try {
    return campaignShareSchema.parse(JSON.parse(await invoke<string>('read_file_content', { path: sharePath(campaignPath) })));
  } catch {
    return null;
  }
}

export async function saveCampaignShare(campaignPath: string, share: CampaignShare): Promise<void> {
  await invoke('write_file_content', { path: sharePath(campaignPath), content: JSON.stringify(share, null, 2) + '\n' });
}

export async function enableSharing(campaignPath: string, groupId: string): Promise<CampaignShare> {
  const code = generateCampaignCode();
  const share = campaignShareSchema.parse({ groupId, campaignId: await campaignIdOf(code) });
  await saveCampaignCode(share.campaignId, code);
  await saveCampaignShare(campaignPath, share);
  return share;
}

export async function shareCode(share: CampaignShare): Promise<string> {
  const code = await loadCampaignCode(share.campaignId);
  if (!code) throw new Error('Der Kampagnencode ist auf diesem Rechner nicht gespeichert.');
  return code;
}

export async function gmMailbox(share: CampaignShare): Promise<CampaignMailbox> {
  return CampaignMailbox.open(share.groupId, await shareCode(share));
}

async function leadingMailbox(share: CampaignShare): Promise<CampaignMailbox> {
  if (share.handover) throw new Error('Diese Kampagne ist übergeben oder zur Übergabe angeboten.');
  return gmMailbox(share);
}

export async function publishCampaign(campaignPath: string, campaignName: string, share: CampaignShare): Promise<CampaignShare> {
  const box = await leadingMailbox(share);
  const publishedAt = new Date().toISOString();
  const bundle = buildPlayerBundle(await loadCampaignSource(campaignPath, campaignName), publishedAt);
  await box.write(GM_SLOT, await writerSecret(share.campaignId, GM_SLOT), bundle);
  const next = { ...share, publishedAt };
  await saveCampaignShare(campaignPath, next);
  return next;
}

export async function loadPartyCards(campaignPath: string): Promise<PartyCards> {
  try {
    return partyCardsSchema.parse(JSON.parse(await invoke<string>('read_file_content', { path: partyIndexPath(campaignPath) })));
  } catch {
    return { members: [] };
  }
}

export interface Fetched { share: CampaignShare; party: PartyCards; adopted: number; waiting: number; knockouts: number }

/** Die vollen Bögen landen als Kopie unter `party/<uid>/` und werden beim nächsten Holen ersetzt. */
export async function fetchParty(campaignPath: string, share: CampaignShare): Promise<Fetched> {
  const box = await leadingMailbox(share);
  const slots = (await box.list()).filter((s) => s.slot.startsWith('m-'));
  const party: PartyCards = { members: [] };
  const contributions: MemberContributions = [];
  const changes: MemberKnockouts = [];
  for (const { slot } of slots) {
    const parsed = memberBlobSchema.safeParse(defangHtml(await box.read(slot)));
    if (!parsed.success || parsed.data.format > SHARE_FORMAT) continue;
    for (const { card, sheet } of parsed.data.characters) {
      const dir = `${partyDir(campaignPath)}/${card.uid}`;
      await invoke('write_file_content', { path: `${dir}/character.json`, content: JSON.stringify(sheet, null, 2) + '\n' });
      const portraitFile = typeof sheet.portraitFile === 'string' ? sheet.portraitFile : '';
      if (card.portrait && portraitFile) {
        await invoke('write_file_base64', { path: `${dir}/${portraitFile}`, data: card.portrait.data });
      }
    }
    contributions.push({ memberId: slot.slice(2), contributions: parsed.data.contributions });
    changes.push({ memberId: slot.slice(2), changes: parsed.data.knockouts });
    party.members.push(memberOf(slot.slice(2), parsed.data));
  }
  await invoke('write_file_content', { path: partyIndexPath(campaignPath), content: JSON.stringify(party, null, 2) + '\n' });
  const campaignDir = `${CAMPAIGNS_PATH}/${campaignPath}`;
  const received = await receiveContributions(campaignDir, contributions);
  const knockouts = await receiveKnockouts(campaignDir, (await readContributions(campaignDir)).chroniclers, changes);
  const next = { ...share, fetchedAt: new Date().toISOString() };
  await saveCampaignShare(campaignPath, next);
  return { share: next, party, ...received, knockouts };
}
