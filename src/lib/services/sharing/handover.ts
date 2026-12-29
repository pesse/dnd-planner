/**
 * Die Spielleitung an einen Mitspieler übergeben. Der Kampagnencode bleibt; beim Übernehmen wird der
 * Platz der Spielleitung neu belegt, danach kann die bisherige nicht mehr veröffentlichen.
 */
import { invoke } from '@tauri-apps/api/core';
import {
  memberBlobSchema, playerBundleSchema,
  type CampaignShare, type HandoverOffer, type JoinedCampaign, type PartyMember,
} from '../../schemas/sharing';
import { CAMPAIGNS_PATH } from './campaignSource';
import { campaignPackageSchema, freeFolder, packCampaign, unpackCampaign } from './campaignPackage';
import { fetchParty, gmMailbox, loadCampaignShare, saveCampaignShare, shareCode } from './gmShare';
import { openFor, sealFor } from './handoverCrypto';
import { memberLabel, memberOf } from './members';
import { joinCampaign, joinedMailbox, loadJoined, refreshJoined, saveJoined } from './playerShare';
import { GM_SLOT, memberSlot, type CampaignMailbox } from './shareClient';
import { randomId } from './shareCrypto';
import { renewWriterSecret, writerSecret } from './writerSecret';

type RawBundle = Record<string, unknown> & { handover?: HandoverOffer };

const readBundle = async (box: CampaignMailbox) => (await box.read(GM_SLOT)) as RawBundle | null;

/** Was liegen bleibt, ist verschlüsselt und stört niemanden. */
const discard = (box: CampaignMailbox, slots: string[], writer: string) =>
  Promise.allSettled(slots.map((slot) => box.remove(slot, writer)));

export async function offerCampaign(campaignPath: string, share: CampaignShare, to: PartyMember): Promise<CampaignShare> {
  if (share.handover) throw new Error('Die Kampagne ist schon zur Übergabe angeboten.');
  const box = await gmMailbox(share);
  const bundle = await readBundle(box);
  if (!bundle) throw new Error('Veröffentliche die Kampagne zuerst einmal für die Spieler.');
  const member = memberOf(to.memberId, memberBlobSchema.parse(await box.read(memberSlot(to.memberId))));
  if (!member.publicKey) throw new Error('Dieser Mitspieler muss die App aktualisieren und in der Kampagne einmal „Aktualisieren" drücken.');

  const writer = await writerSecret(share.campaignId, GM_SLOT);
  const id = randomId();
  const { publicKey, parts } = await sealFor(member.publicKey, id, await packCampaign(campaignPath, writer));
  const slots = parts.map(() => memberSlot(randomId()));
  const at = new Date().toISOString();
  try {
    for (const [i, part] of parts.entries()) await box.write(slots[i], writer, { part });
    await box.write(GM_SLOT, writer, { ...bundle, handover: { id, to: to.memberId, at, publicKey, slots } satisfies HandoverOffer });
  } catch (e) {
    await discard(box, slots, writer);
    throw e;
  }
  const next = { ...share, handover: { id, to: memberLabel(member), at, slots, done: false } };
  await saveCampaignShare(campaignPath, next);
  return next;
}

/** Nur das eigene Angebot kann fehlen, weil es angenommen wurde. Ein leerer Platz heißt: gerade im Gange. */
const isAccepted = (bundle: RawBundle | null, id: string) => !!bundle && bundle.handover?.id !== id;

async function settle(campaignPath: string, share: CampaignShare): Promise<CampaignShare> {
  const next = { ...share, handover: { ...share.handover!, done: true } };
  await saveCampaignShare(campaignPath, next);
  return next;
}

/** Ob der Empfänger inzwischen übernommen hat. */
export async function checkHandover(campaignPath: string, share: CampaignShare): Promise<CampaignShare> {
  if (!share.handover || share.handover.done) return share;
  const bundle = await readBundle(await gmMailbox(share));
  return isAccepted(bundle, share.handover.id) ? settle(campaignPath, share) : share;
}

/** Kommt der Rückzug zu spät, gilt die Übergabe. */
export async function withdrawHandover(campaignPath: string, share: CampaignShare): Promise<CampaignShare> {
  const { handover, ...rest } = share;
  if (!handover || handover.done) return share;
  const box = await gmMailbox(share);
  const bundle = await readBundle(box);
  if (isAccepted(bundle, handover.id)) return settle(campaignPath, share);
  const writer = await writerSecret(share.campaignId, GM_SLOT);
  if (bundle) await box.write(GM_SLOT, writer, { ...bundle, handover: undefined });
  await discard(box, handover.slots, writer);
  await saveCampaignShare(campaignPath, rest);
  return rest;
}

/** Eine eigene, früher abgegebene Fassung weicht der neuen, bleibt aber erhalten. */
async function setOldCopiesAside(folder: string, wanted: string, campaignId: string): Promise<string> {
  const entries = await invoke<{ name: string; is_dir: boolean }[]>('list_entries', { path: CAMPAIGNS_PATH });
  for (const { name } of entries.filter((e) => e.is_dir && e.name !== folder)) {
    if ((await loadCampaignShare(name))?.campaignId !== campaignId) continue;
    await invoke('delete_path', { path: `${CAMPAIGNS_PATH}/${name}/share.json` });
    if (name !== wanted) continue;
    const move = (from: string, to: string) => invoke('rename_file', { oldPath: `${CAMPAIGNS_PATH}/${from}`, newPath: `${CAMPAIGNS_PATH}/${to}` });
    await move(name, await freeFolder(`${name}-alte-kopie`));
    await move(folder, wanted);
    folder = wanted;
  }
  return folder;
}

export interface Accepted { campaignPath: string; /** Ob die Mitspieler den Wechsel schon sehen. */ published: boolean }

export async function acceptHandover(joined: JoinedCampaign): Promise<Accepted> {
  const { campaignId, groupId } = joined;
  const box = await joinedMailbox(joined);
  const raw = await readBundle(box);
  const bundle = playerBundleSchema.parse(raw);
  const offer = bundle.handover;
  if (offer?.to !== joined.memberId) throw new Error('Das Angebot wurde inzwischen zurückgezogen.');

  const parts: string[] = [];
  for (const slot of offer.slots) {
    const value = (await box.read(slot)) as { part?: string } | null;
    if (!value?.part) throw new Error('Das Übergabe-Paket ist unvollständig. Bitte die Spielleitung, es neu anzubieten.');
    parts.push(value.part);
  }
  const pack = campaignPackageSchema.parse(await openFor(campaignId, offer.publicKey, offer.id, parts));
  let folder = await unpackCampaign(pack);

  if ((await readBundle(box))?.handover?.id !== offer.id) {
    await invoke('delete_path', { path: `${CAMPAIGNS_PATH}/${folder}` });
    throw new Error('Das Angebot wurde inzwischen zurückgezogen.');
  }
  try {
    await box.remove(GM_SLOT, pack.writer);
  } catch (e) {
    await invoke('delete_path', { path: `${CAMPAIGNS_PATH}/${folder}` });
    throw e;
  }
  const writer = await renewWriterSecret(campaignId, GM_SLOT);
  folder = await setOldCopiesAside(folder, pack.folder, campaignId);
  const share: CampaignShare = { groupId, campaignId, publishedAt: bundle.publishedAt, fetchedAt: '' };
  await saveCampaignShare(folder, share);
  await saveJoined({ ...joined, leading: true });
  const published = await box.write(GM_SLOT, writer, { ...raw, handover: undefined }).then(() => true, () => false);
  await discard(box, offer.slots, pack.writer);
  // Scheitert das, bleibt „Bögen und Beiträge holen"; die Übernahme gilt trotzdem.
  await fetchParty(folder, share).catch(() => null);
  return { campaignPath: folder, published };
}

/** Nach der Übergabe als Spieler dabeibleiben; ein früherer Beitritt lebt mit seinen Charakteren wieder auf. */
export async function followAsPlayer(share: CampaignShare): Promise<JoinedCampaign> {
  const known = await loadJoined(share.campaignId).catch(() => null);
  if (known) return refreshJoined({ ...known, leading: false });
  return joinCampaign(share.groupId, await shareCode(share), []);
}
