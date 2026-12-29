/** Kampagnen teilen: Sichtbarkeit in der Kampagne und was zwischen SL und Spielern über den Gruppenserver geht. */
import { z } from 'zod';
import { chroniclerSchema, contributionDecisionSchema, contributionSchema, entryKindField } from './contribution';
import { sharedImageSchema } from './sharedImage';
export type { SharedImage } from './sharedImage';
import { appliedKnockoutSchema, knockoutChangeSchema, sharedKnockoutSchema } from './knockout';

export const VISIBILITY = ['gm', 'players'] as const;
export type Visibility = (typeof VISIBILITY)[number];

export const visibilityField = () =>
  z.enum(VISIBILITY).default('gm').describe('Wer den Eintrag sieht: nur die Spielleitung (gm) oder auch die Spieler (players).');

export const audienceField = () =>
  z.array(z.string()).default([]).describe('UIDs der Charaktere, für die es bestimmt ist; leer = alle Spieler. Die App blendet es aus, verschlüsselt wird es nicht getrennt.');

/** Format der verschlüsselten Blobs; ein älterer Client lehnt einen neueren ab, statt Felder still zu verlieren. */
export const SHARE_FORMAT = 2;

export const shareGroupSchema = z.object({
  id: z.string(),
  name: z.string(),
  serverUrl: z.string().describe('Basis-URL des Gruppenservers ohne abschließenden Schrägstrich.'),
});
export type ShareGroup = z.infer<typeof shareGroupSchema>;

export const shareGroupsFileSchema = z.object({ groups: z.array(shareGroupSchema).default([]) });

export const SHARED_DOCUMENT_KINDS = ['campaign', 'act', 'session', 'world', 'notes'] as const;

export const sharedDocumentSchema = z.object({
  kind: z.enum(SHARED_DOCUMENT_KINDS),
  title: z.string(),
  markdown: z.string(),
});
export type SharedDocument = z.infer<typeof sharedDocumentSchema>;

export const sharedNpcSchema = z.object({
  name: z.string(),
  role: z.string(),
  status: z.string(),
  appearance: z.string(),
  facts: z.array(z.string()).default([]).describe('Was die Figur der Gruppe erzählt hat.'),
});
export type SharedNpc = z.infer<typeof sharedNpcSchema>;

export const sharedHandoutSchema = z.object({
  name: z.string(),
  text: z.string(),
  image: sharedImageSchema.optional(),
  audience: audienceField(),
});
export type SharedHandout = z.infer<typeof sharedHandoutSchema>;

export const sharedEntrySchema = z.object({
  image: sharedImageSchema.optional(),
  id: z.string().default(''),
  session: z.string(),
  at: z.string(),
  text: z.string(),
  audience: audienceField(),
  kind: entryKindField(),
  author: z.string().default(''),
});
export type SharedEntry = z.infer<typeof sharedEntrySchema>;

export const sharedSessionSchema = z.object({ name: z.string(), title: z.string() });

export const sharedJournalSchema = z.object({
  entries: z.array(sharedEntrySchema).default([]).describe('Freigegebene Chronik, älteste zuerst.'),
  places: z.array(z.object({ name: z.string(), readAloud: z.string(), audience: audienceField() })).default([]).describe('Orte aus freigegebenen Einträgen, mit dem, was vorgelesen wurde.'),
  threads: z.array(z.object({ name: z.string(), status: z.string(), deadline: z.string(), audience: audienceField() })).default([]),
  sessions: z.array(sharedSessionSchema).default([]).describe('Sessions mit freigegebenen Einträgen oder K.O.s, älteste zuerst.'),
});
export type SharedJournal = z.infer<typeof sharedJournalSchema>;

/** Das Angebot an einen Spieler, die Spielleitung zu übernehmen; das Paket kann nur er öffnen. */
export const handoverOfferSchema = z.object({
  id: z.string(),
  to: z.string().describe('memberId des Empfängers.'),
  at: z.string(),
  publicKey: z.string(),
  slots: z.array(z.string()).describe('Plätze des Pakets, in Reihenfolge.'),
});
export type HandoverOffer = z.infer<typeof handoverOfferSchema>;

/** Was die Spielleitung veröffentlicht: nur Freigegebenes, SL-Inhalte erreichen den Server nie. */
export const playerBundleSchema = z.object({
  format: z.number().int(),
  campaignName: z.string(),
  publishedAt: z.string(),
  documents: z.array(sharedDocumentSchema).default([]),
  npcs: z.array(sharedNpcSchema).default([]),
  handouts: z.array(sharedHandoutSchema).default([]),
  journal: sharedJournalSchema.default({ entries: [], places: [], threads: [], sessions: [] }),
  chroniclers: z.array(chroniclerSchema).default([]).describe('Wessen Beiträge ohne Prüfung im Journal stehen.'),
  decisions: z.array(contributionDecisionSchema).default([]),
  knockouts: z.array(sharedKnockoutSchema).default([]),
  knockoutsApplied: z.array(appliedKnockoutSchema.pick({ id: true, updatedAt: true })).default([]),
  handover: handoverOfferSchema.optional(),
});
export type PlayerBundle = z.infer<typeof playerBundleSchema>;

/** Das Haupt-Datenblatt: was man einem Charakter ansieht. */
export const characterCardSchema = z.object({
  uid: z.string(),
  name: z.string(),
  playerName: z.string(),
  species: z.string(),
  background: z.string().default(''),
  classes: z.array(z.object({ name: z.string(), subclassName: z.string(), level: z.number().int() })),
  totalLevel: z.number().int(),
  appearance: z.object({
    description: z.string(),
    age: z.string(),
    size: z.string(),
    height: z.string(),
    weight: z.string(),
    eyes: z.string(),
    hair: z.string(),
    skin: z.string(),
  }),
  portrait: sharedImageSchema.optional(),
});
export type CharacterCard = z.infer<typeof characterCardSchema>;

export const sharedCharacterSchema = z.object({
  card: characterCardSchema,
  sheet: z.record(z.string(), z.unknown()).describe('Die vollständige character.json — zeigt nur die Spielleitung an.'),
});
export type SharedCharacter = z.infer<typeof sharedCharacterSchema>;

const memberIdentity = {
  displayName: z.string().default('').describe('Selbst gewählt, für Spieler ohne Charakter.'),
  publicKey: z.string().default('').describe('Damit lässt sich diesem Spieler die Spielleitung übergeben.'),
};

/** Was ein Spieler sendet: seine Charaktere für diese Kampagne und seine Beiträge zur Chronik. */
export const memberBlobSchema = z.object({
  format: z.number().int(),
  sentAt: z.string(),
  ...memberIdentity,
  characters: z.array(sharedCharacterSchema).default([]),
  contributions: z.array(contributionSchema).default([]),
  knockouts: z.array(knockoutChangeSchema).default([]).describe('Gelten nur, wenn der Spieler Chronist ist.'),
});
export type MemberBlob = z.infer<typeof memberBlobSchema>;

/** Am geteilten Kampagnenordner der Spielleitung (`share.json`). */
export const campaignShareSchema = z.object({
  groupId: z.string(),
  campaignId: z.string(),
  publishedAt: z.string().default(''),
  fetchedAt: z.string().default(''),
  handover: z.object({
    id: z.string(),
    to: z.string().describe('Name des Empfängers.'),
    at: z.string(),
    slots: z.array(z.string()),
    done: z.boolean().default(false).describe('Übernommen; dieser Ordner ist nur noch eine Kopie.'),
  }).optional(),
});
export type CampaignShare = z.infer<typeof campaignShareSchema>;

/** Am beigetretenen Kampagnenordner eines Spielers (`joined.json`). */
export const joinedCampaignSchema = z.object({
  groupId: z.string(),
  campaignId: z.string(),
  campaignName: z.string(),
  memberId: z.string(),
  characters: z.array(z.string()).default([]).describe('UIDs der eigenen Charaktere, die in dieser Kampagne mitspielen.'),
  displayName: z.string().default(''),
  leading: z.boolean().default(false).describe('Leitet die Kampagne inzwischen selbst.'),
  sentAt: z.string().default(''),
  fetchedAt: z.string().default(''),
});
export type JoinedCampaign = z.infer<typeof joinedCampaignSchema>;

/** Lokale Kopie der Mitspieler eines beigetretenen Spielers (`party.json`). */
export const partyCardsSchema = z.object({
  members: z.array(z.object({ memberId: z.string(), ...memberIdentity, cards: z.array(characterCardSchema) })).default([]),
});
export type PartyMember = z.infer<typeof partyCardsSchema>['members'][number];
export type PartyCards = z.infer<typeof partyCardsSchema>;
