/** K.O.s, die ein Chronist einträgt oder ändert: auf der Seite der SL übernehmen, bei den Spielern sofort zeigen. */
import type { Chronicler } from '../../schemas/contribution';
import type { AppliedKnockout, Knockout, KnockoutChange, MemberKnockouts, SharedKnockout } from '../../schemas/knockout';
import type { JoinedCampaign } from '../../schemas/sharing';
import { newUid } from '../../utils/uid';
import { changeKnockouts, type NewKnockout } from '../knockouts';
import { linkSessions } from '../sessions';
import { mayChronicle, sameText } from './contributions';
import { updateSentKnockouts } from './playerShare';

const isDone = (applied: Pick<AppliedKnockout, 'id' | 'updatedAt'>[], c: KnockoutChange): boolean =>
  applied.some((a) => a.id === c.id && a.updatedAt >= c.updatedAt);

const sharedPart = ({ id, character, name, session, at, cause }: KnockoutChange): SharedKnockout => ({ id, character, name, session, at, cause });

/** Was die SL seither selbst geändert oder gelöscht hat, bleibt, wie sie es wollte. */
export function applyKnockoutChanges(
  knockouts: Knockout[], applied: AppliedKnockout[], chroniclers: Chronicler[], members: MemberKnockouts,
): { knockouts: Knockout[]; applied: AppliedKnockout[]; adopted: number } {
  let adopted = 0;
  for (const { memberId, changes } of members) {
    for (const c of changes) {
      const known = knockouts.find((k) => k.id === c.id);
      if (isDone(applied, c) || !mayChronicle(chroniclers, memberId, c.session, known?.session)) continue;
      const last = applied.find((a) => a.id === c.id);
      if (known) {
        const untouched = (c.base !== null && sameText(known.cause, c.base)) || (!!last && sameText(known.cause, last.cause));
        if (untouched) {
          knockouts = c.removed ? knockouts.filter((k) => k !== known) : knockouts.map((k) => (k === known ? { ...k, cause: c.cause } : k));
          adopted++;
        }
      } else if (c.base === null && !last && !c.removed) {
        knockouts = [...knockouts, { ...sharedPart(c), causeHidden: false }];
        adopted++;
      }
      applied = [...applied.filter((a) => a.id !== c.id), { id: c.id, updatedAt: c.updatedAt, cause: c.cause }];
    }
  }
  return { knockouts, applied, adopted };
}

export async function receiveKnockouts(campaignDir: string, chroniclers: Chronicler[], members: MemberKnockouts): Promise<number> {
  if (!members.some((m) => m.changes.length)) return 0;
  let adopted = 0;
  await changeKnockouts(campaignDir, async (file) => {
    const result = applyKnockoutChanges(file.knockouts, file.applied, chroniclers, members);
    adopted = result.adopted;
    return { knockouts: await linkSessions(campaignDir, file.knockouts, result.knockouts), applied: result.applied };
  });
  return adopted;
}

/** Die veröffentlichte Tafel samt dem, was Chronisten seither eingetragen haben. */
export function knockoutsWithChroniclers(
  published: SharedKnockout[], grants: { chroniclers: Chronicler[]; applied: Pick<AppliedKnockout, 'id' | 'updatedAt'>[] }, members: MemberKnockouts,
): SharedKnockout[] {
  let list = published;
  for (const { memberId, changes } of members) {
    for (const c of changes) {
      const known = list.find((k) => k.id === c.id);
      if (isDone(grants.applied, c) || !mayChronicle(grants.chroniclers, memberId, c.session, known?.session)) continue;
      if (known && c.base !== null && sameText(known.cause, c.base)) {
        list = c.removed ? list.filter((k) => k !== known) : list.map((k) => (k === known ? { ...k, cause: c.cause } : k));
      } else if (!known && c.base === null && !c.removed && !grants.applied.some((a) => a.id === c.id)) {
        list = [...list, sharedPart(c)];
      }
    }
  }
  return list;
}

export const sendNewKnockouts = (joined: JoinedCampaign, entry: NewKnockout, count: number, now = new Date()): Promise<void> =>
  updateSentKnockouts(joined, (sent) => [
    ...sent,
    ...Array.from({ length: count }, () => ({ ...entry, cause: entry.cause.trim(), id: newUid(), updatedAt: now.toISOString(), base: null, removed: false })),
  ]);

/** An Ort und Stelle, sonst spränge die geänderte Zeile in der Tafel ans Ende. */
export const withChange = (sent: KnockoutChange[], change: KnockoutChange): KnockoutChange[] =>
  sent.some((c) => c.id === change.id) ? sent.map((c) => (c.id === change.id ? change : c)) : [...sent, change];

/** `published` ist die Fassung der SL ohne die Änderungen der Chronisten; fehlt sie, ist das K.O. noch nicht abgeholt. */
export const sendKnockoutChange = (
  joined: JoinedCampaign, knockout: SharedKnockout, published: SharedKnockout | undefined, patch: { cause?: string; removed?: boolean }, now = new Date(),
): Promise<void> =>
  updateSentKnockouts(joined, (sent) =>
    withChange(sent, { ...knockout, removed: false, ...patch, updatedAt: now.toISOString(), base: published?.cause ?? null }));
