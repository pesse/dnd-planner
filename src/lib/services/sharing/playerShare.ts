/** Die Seite der Spieler: mit Kampagnencode beitreten, Charaktere senden, Stand holen. Offline bleibt der letzte Stand lesbar. */
import { invoke } from '@tauri-apps/api/core';
import {
  joinedCampaignSchema, memberBlobSchema, partyCardsSchema, playerBundleSchema, SHARE_FORMAT,
  type JoinedCampaign, type MemberBlob, type PartyCards, type PlayerBundle, type SharedCharacter, type SharedImage,
} from '../../schemas/sharing';
import type { Character } from '../../schemas/characterSchema';
import { normalizeCharacter } from '../../schemas/schemaValidation';
import { CHARACTERS_PATH } from '../characterDirectory';
import { CampaignMailbox, GM_SLOT, memberSlot } from './shareClient';
import { campaignIdOf, isValidCode, normalizeCode, randomId } from './shareCrypto';
import { loadCampaignCode, saveCampaignCode, writerSecret } from './writerSecret';
import { portraitArtNames } from '../art/originArt';
import { characterCard } from './characterCard';
import { readSharedImage } from './sharedImages';
import { defangHtml } from './defang';
import { memberContributionsSchema, type Contribution, type MemberContributions } from '../../schemas/contribution';
import type { KnockoutChange, MemberKnockouts } from '../../schemas/knockout';

export const JOINED_PATH = './vault/joined';
export const joinedDir = (campaignId: string) => `${JOINED_PATH}/${campaignId}`;
export const joinedFilePath = (campaignId: string) => `${joinedDir(campaignId)}/joined.json`;

interface EntryInfo { name: string; is_dir: boolean }

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await invoke<string>('read_file_content', { path }));
}
async function writeJson(path: string, value: unknown): Promise<void> {
  await invoke('write_file_content', { path, content: JSON.stringify(value, null, 2) + '\n' });
}

export async function listJoined(): Promise<JoinedCampaign[]> {
  const entries = await invoke<EntryInfo[]>('list_entries', { path: JOINED_PATH }).catch(() => [] as EntryInfo[]);
  const out: JoinedCampaign[] = [];
  for (const e of entries.filter((x) => x.is_dir)) {
    const parsed = joinedCampaignSchema.safeParse(await readJson(joinedFilePath(e.name)).catch(() => null));
    if (parsed.success) out.push(parsed.data);
  }
  return out.sort((a, b) => a.campaignName.localeCompare(b.campaignName, 'de'));
}

export async function loadJoined(campaignId: string): Promise<JoinedCampaign> {
  return joinedCampaignSchema.parse(await readJson(joinedFilePath(campaignId)));
}

export async function loadJoinedBundle(campaignId: string): Promise<PlayerBundle | null> {
  const parsed = playerBundleSchema.safeParse(await readJson(`${joinedDir(campaignId)}/bundle.json`).catch(() => null));
  return parsed.success ? parsed.data : null;
}

export async function loadJoinedParty(campaignId: string): Promise<PartyCards> {
  const parsed = partyCardsSchema.safeParse(await readJson(`${joinedDir(campaignId)}/party.json`).catch(() => null));
  return parsed.success ? parsed.data : { members: [] };
}

async function loadChroniclerFile(campaignId: string) {
  const parsed = memberContributionsSchema.safeParse(await readJson(`${joinedDir(campaignId)}/chroniclers.json`).catch(() => null));
  return parsed.success ? parsed.data : { members: [], knockouts: [] };
}

export const loadChroniclerContributions = async (campaignId: string): Promise<MemberContributions> => (await loadChroniclerFile(campaignId)).members;
export const loadChroniclerKnockouts = async (campaignId: string): Promise<MemberKnockouts> => (await loadChroniclerFile(campaignId)).knockouts;

async function mailboxOf(joined: JoinedCampaign): Promise<CampaignMailbox> {
  const code = await loadCampaignCode(joined.campaignId);
  if (!code) throw new Error('Der Kampagnencode ist auf diesem Rechner nicht gespeichert — bitte neu beitreten.');
  return CampaignMailbox.open(joined.groupId, code);
}

function checkFormat(format: number): void {
  if (format > SHARE_FORMAT) throw new Error('Die Spielleitung nutzt eine neuere App-Version — bitte die App aktualisieren.');
}

/** Prüft den Code am veröffentlichten Stand, bevor irgendetwas gespeichert wird. */
export async function joinCampaign(groupId: string, rawCode: string, characterUids: string[]): Promise<JoinedCampaign> {
  const code = normalizeCode(rawCode);
  if (!isValidCode(code)) throw new Error('Ein Kampagnencode hat bis zu 8 Buchstaben und Ziffern.');
  const box = await CampaignMailbox.open(groupId, code);
  const raw = await box.read(GM_SLOT);
  if (raw === null) throw new Error('Unter diesem Code hat die Spielleitung in dieser Gruppe noch nichts veröffentlicht.');
  const bundle = playerBundleSchema.parse(raw);
  checkFormat(bundle.format);

  const campaignId = await campaignIdOf(code);
  await saveCampaignCode(campaignId, code);
  const known = await loadJoined(campaignId).catch(() => null);
  const joined = joinedCampaignSchema.parse({
    groupId, campaignId, campaignName: bundle.campaignName,
    memberId: known?.memberId ?? randomId(),
    characters: characterUids,
    fetchedAt: new Date().toISOString(),
  });
  await writeJson(`${joinedDir(campaignId)}/bundle.json`, bundle);
  await writeJson(joinedFilePath(campaignId), joined);
  if (characterUids.length) return sendCharacters(joined);
  await fetchPartyCards(box, campaignId);
  return joined;
}

export async function setJoinedCharacters(joined: JoinedCampaign, characterUids: string[]): Promise<JoinedCampaign> {
  const next = { ...joined, characters: characterUids };
  await writeJson(joinedFilePath(joined.campaignId), next);
  return next;
}

/** Das Stimmungsbild reist mit, weil Mitspieler das Bild-Pack nicht haben müssen. */
async function sharedPortrait(character: Character, dir: string): Promise<SharedImage | undefined> {
  if (character.portraitFile) return readSharedImage(`${dir}/${character.portraitFile}`);
  for (const name of portraitArtNames(character)) {
    const image = await readSharedImage(`./vault/art/${name}.avif`);
    if (image) return image;
  }
  return undefined;
}

async function sharedCharacter(uid: string): Promise<SharedCharacter | null> {
  const dir = `${CHARACTERS_PATH}/${uid}`;
  let sheet: Record<string, unknown>;
  try {
    sheet = (await readJson(`${dir}/character.json`)) as Record<string, unknown>;
  } catch {
    return null;
  }
  const character = normalizeCharacter(sheet);
  return { card: characterCard({ ...character, uid }, await sharedPortrait(character, dir)), sheet: { ...sheet, uid } };
}

async function readOwnBlob(box: CampaignMailbox, slot: string): Promise<MemberBlob | null> {
  const raw = await box.read(slot);
  return raw === null ? null : memberBlobSchema.parse(raw);
}

/** Ändert den eigenen Platz; was `change` nicht anfasst, etwa die zuletzt gesendeten Bögen, bleibt, wie es ist. */
async function updateOwnBlob(joined: JoinedCampaign, change: (known: MemberBlob) => MemberBlob): Promise<void> {
  const box = await mailboxOf(joined);
  const slot = memberSlot(joined.memberId);
  const known = (await readOwnBlob(box, slot)) ?? { format: SHARE_FORMAT, sentAt: '', characters: [], contributions: [], knockouts: [] };
  await box.write(slot, await writerSecret(joined.campaignId, slot), change(known));
  await fetchPartyCards(box, joined.campaignId);
}

export const updateSentContributions = (joined: JoinedCampaign, change: (sent: Contribution[]) => Contribution[]): Promise<void> =>
  updateOwnBlob(joined, (known) => ({ ...known, contributions: change(known.contributions) }));

export const updateSentKnockouts = (joined: JoinedCampaign, change: (sent: KnockoutChange[]) => KnockoutChange[]): Promise<void> =>
  updateOwnBlob(joined, (known) => ({ ...known, knockouts: change(known.knockouts) }));

/** Schickt den aktuellen Stand der gewählten Charaktere — nur auf ausdrücklichen Wunsch. */
export async function sendCharacters(joined: JoinedCampaign): Promise<JoinedCampaign> {
  const box = await mailboxOf(joined);
  const characters = (await Promise.all(joined.characters.map(sharedCharacter))).filter((c): c is SharedCharacter => !!c);
  const sentAt = new Date().toISOString();
  const slot = memberSlot(joined.memberId);
  const { contributions = [], knockouts = [] } = (await readOwnBlob(box, slot)) ?? {};
  await box.write(slot, await writerSecret(joined.campaignId, slot), { format: SHARE_FORMAT, sentAt, characters, contributions, knockouts });
  const next = { ...joined, sentAt };
  await writeJson(joinedFilePath(joined.campaignId), next);
  await fetchPartyCards(box, joined.campaignId);
  return next;
}

/** Holt Veröffentlichung und Mitspieler. */
export async function refreshJoined(joined: JoinedCampaign): Promise<JoinedCampaign> {
  const box = await mailboxOf(joined);
  const raw = await box.read(GM_SLOT);
  let campaignName = joined.campaignName;
  if (raw !== null) {
    const bundle = playerBundleSchema.parse(raw);
    checkFormat(bundle.format);
    campaignName = bundle.campaignName;
    await writeJson(`${joinedDir(joined.campaignId)}/bundle.json`, bundle);
  }
  await fetchPartyCards(box, joined.campaignId);
  const next = { ...joined, fetchedAt: new Date().toISOString(), campaignName };
  await writeJson(joinedFilePath(joined.campaignId), next);
  return next;
}

/** Von den Mitspielern bleibt lokal nur das Haupt-Datenblatt, dazu die Beiträge der ernannten Chronisten. */
async function fetchPartyCards(box: CampaignMailbox, campaignId: string): Promise<void> {
  const party: PartyCards = { members: [] };
  const chroniclers = (await loadJoinedBundle(campaignId))?.chroniclers ?? [];
  const contributions: MemberContributions = [];
  const knockouts: MemberKnockouts = [];
  for (const { slot } of (await box.list()).filter((s) => s.slot.startsWith('m-'))) {
    const parsed = memberBlobSchema.safeParse(defangHtml(await box.read(slot)));
    if (!parsed.success) continue;
    const memberId = slot.slice(2);
    party.members.push({ memberId, cards: parsed.data.characters.map((c) => c.card) });
    if (!chroniclers.some((c) => c.memberId === memberId)) continue;
    contributions.push({ memberId, contributions: parsed.data.contributions });
    knockouts.push({ memberId, changes: parsed.data.knockouts });
  }
  await writeJson(`${joinedDir(campaignId)}/party.json`, party);
  await writeJson(`${joinedDir(campaignId)}/chroniclers.json`, { members: contributions, knockouts });
}

export async function leaveCampaign(joined: JoinedCampaign): Promise<void> {
  await invoke('delete_path', { path: joinedDir(joined.campaignId) });
}
