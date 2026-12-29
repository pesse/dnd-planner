/** Wie Mitspieler heißen: Spielername, sonst Charaktername, sonst der selbst gewählte Name, sonst ein Kürzel. */
import type { MemberBlob, PartyMember } from '../../schemas/sharing';

/** Aus der zufälligen Kennung des Beitritts, unterscheidet auch Gleichnamige. */
export const memberCode = (memberId: string): string => memberId.slice(0, 4).toUpperCase();

export const guestName = (m: { memberId: string; displayName: string }): string => m.displayName.trim() || `Gast ${memberCode(m.memberId)}`;

export function memberLabel(m: Pick<PartyMember, 'memberId' | 'displayName' | 'cards'>): string {
  return m.cards.map((c) => c.playerName.trim()).find(Boolean)
    || m.cards.map((c) => c.name.trim()).filter(Boolean).join(', ')
    || guestName(m);
}

/** Mit Kürzel, wo die Spielleitung den Richtigen treffen muss. */
export function memberLabelWithCode(m: PartyMember): string {
  const [label, code] = [memberLabel(m), memberCode(m.memberId)];
  return label.endsWith(code) ? label : `${label} (${code})`;
}

export const memberOf = (memberId: string, blob: MemberBlob): PartyMember =>
  ({ memberId, displayName: blob.displayName, publicKey: blob.publicKey, cards: blob.characters.map((c) => c.card) });
