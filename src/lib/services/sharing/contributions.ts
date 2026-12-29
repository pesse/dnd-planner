/** Die Regeln für Beiträge zur Chronik: was ohne Prüfung gilt, was die SL entscheidet und was Spieler sofort sehen. */
import type { ChronicleEntry } from '../../schemas/chronicle';
import type {
  Chronicler, Contribution, ContributionDecision, ContributionState, MemberContributions, OwnContribution,
} from '../../schemas/contribution';
import type { SharedKnockout } from '../../schemas/knockout';
import type { SharedEntry } from '../../schemas/sharing';
import { chronicleImageName } from '../chronicleImages';
import { orderSessions, resolveSession, sameSession, titleOfSession, type SessionRef } from '../../utils/session';
import { defangHtml } from './defang';

export const authorLabel = (c: { name: string; playerName: string }): string => c.playerName.trim() || c.name.trim();

/** Empfangene Texte sind entschärft, die Vorlage auf der anderen Seite nicht. */
export const sameText = (a: string, b: string): boolean => defangHtml(a).trim() === defangHtml(b).trim();

/** Eine Ernennung für eine Session deckt nur deren Einträge, auch nicht das Umhängen fremder dorthin. */
export function mayChronicle(chroniclers: Chronicler[], memberId: string, session: string, entrySession = session): boolean {
  return chroniclers.some((c) => c.memberId === memberId && (!c.session || (sameSession(c.session, session) && sameSession(c.session, entrySession))));
}

const isDecided = (decisions: ContributionDecision[], c: Contribution): boolean =>
  decisions.some((d) => d.id === c.id && d.updatedAt >= c.updatedAt);

export function applyContribution(entries: ChronicleEntry[], c: Contribution): ChronicleEntry[] {
  const known = entries.find((e) => e.id === c.id);
  if (!known) {
    const { id, session, at, text, kind, author } = c;
    return [...entries, { id, session, at, text, kind, author, links: [], shared: true, audience: [], editedBy: '', image: chronicleImageName(c.image) }];
  }
  const image = c.image === undefined ? known.image : chronicleImageName(c.image);
  const changed = { ...known, image, text: c.text, kind: c.kind, session: c.session || known.session, editedBy: c.author === known.author ? known.editedBy : c.author };
  return entries.map((e) => (e.id === c.id ? changed : e));
}

export function recordDecision(state: ContributionState, c: Contribution, decision: ContributionDecision['state']): ContributionState {
  return {
    ...state,
    inbox: state.inbox.filter((i) => i.contribution.id !== c.id || i.contribution.updatedAt !== c.updatedAt),
    decisions: [...state.decisions.filter((d) => d.id !== c.id), { id: c.id, updatedAt: c.updatedAt, state: decision, text: c.text }],
  };
}

/** Überschreibt nie, was die SL seither selbst geändert, zurückgezogen oder gelöscht hat. */
function appliesCleanly(c: Contribution, entry: ChronicleEntry | undefined, last: ContributionState['decisions'][number] | undefined): boolean {
  if (!entry) return c.base === null && !last;
  if (!entry.shared) return false;
  return (c.base !== null && sameText(entry.text, c.base)) || (last?.state === 'accepted' && sameText(entry.text, last.text));
}

/** Verteilt abgeholte Beiträge: Chronisten direkt in die Chronik, alles Übrige in den Eingang. */
export function triage(
  state: ContributionState, entries: ChronicleEntry[], members: MemberContributions,
): { state: ContributionState; entries: ChronicleEntry[]; adopted: number } {
  let next: ContributionState = { ...state, inbox: [] };
  let adopted = 0;
  for (const { memberId, contributions } of members) {
    for (const c of contributions) {
      if (isDecided(next.decisions, c)) continue;
      const entry = entries.find((e) => e.id === c.id);
      const last = next.decisions.find((d) => d.id === c.id);
      if (mayChronicle(next.chroniclers, memberId, c.session, entry?.session) && appliesCleanly(c, entry, last)) {
        entries = applyContribution(entries, c);
        next = recordDecision(next, c, 'accepted');
        adopted++;
      } else {
        next.inbox.push({ memberId, contribution: c });
      }
    }
  }
  return { state: next, entries, adopted };
}

/** Das Journal samt dem, was Chronisten seit der letzten Veröffentlichung geschrieben haben. */
export function journalWithChroniclers(
  journal: SharedEntry[], grants: Pick<ContributionState, 'chroniclers'> & { decisions: ContributionDecision[] }, members: MemberContributions,
): SharedEntry[] {
  let entries = journal;
  for (const { memberId, contributions } of members) {
    for (const c of contributions) {
      const entry = entries.find((e) => e.id === c.id);
      if (isDecided(grants.decisions, c) || !mayChronicle(grants.chroniclers, memberId, c.session, entry?.session)) continue;
      if (entry && c.base !== null && sameText(entry.text, c.base)) {
        entries = entries.map((e) => (e.id === c.id ? { ...e, text: c.text, kind: c.kind, session: c.session || e.session, ...(c.image === undefined ? {} : { image: c.image ?? undefined }) } : e));
      } else if (!entry && c.base === null && !grants.decisions.some((d) => d.id === c.id)) {
        const { id, session, at, text, kind, author } = c;
        entries = [...entries, { id, session, at, text, kind, author, audience: [], ...(c.image ? { image: c.image } : {}) }];
      }
    }
  }
  return entries;
}

export interface JournalGroup<T, K = SharedKnockout> { session: string; title: string; summaries: T[]; events: T[]; knockouts: K[] }

/**
 * Die Kapitel des Journals, neueste Session zuerst, innerhalb in der Reihenfolge des Geschehens.
 * `sessions` gibt Titel und Reihenfolge vor (älteste zuerst); Einträge ohne Session stehen zuletzt,
 * K.O.s ohne Session nur in der Tafel.
 */
export function groupBySession<T extends { session: string; at: string; kind: SharedEntry['kind'] }, K extends { session: string } = SharedKnockout>(
  entries: T[], knockouts: K[] = [], sessions: readonly SessionRef[] = [], withEmpty = false,
): JournalGroup<T, K>[] {
  const groups = new Map<string, JournalGroup<T, K>>();
  const groupFor = (raw: string) => {
    const known = resolveSession(raw, sessions);
    const session = [...groups.keys()].find((name) => sameSession(name, known)) ?? known;
    const group = groups.get(session) ?? { session, title: titleOfSession(session, sessions), summaries: [], events: [], knockouts: [] };
    groups.set(session, group);
    return group;
  };
  if (withEmpty) for (const s of sessions) groupFor(s.name);
  for (const e of [...entries].sort((a, b) => a.at.localeCompare(b.at))) groupFor(e.session)[e.kind === 'summary' ? 'summaries' : 'events'].push(e);
  for (const k of knockouts) if (k.session) groupFor(k.session).knockouts.push(k);
  const order = orderSessions([...groups.keys()].filter(Boolean), sessions.map((s) => s.name)).reverse();
  return [...order, ''].flatMap((name) => groups.get(name) ?? []);
}

export type ContributionStatus = 'draft' | 'pending' | 'live' | 'accepted' | 'rejected';

/** `journal` ist das, was die Spieler gerade sehen; bei einem Konflikt fehlt der Beitrag darin. */
export function statusOf(c: OwnContribution, decisions: ContributionDecision[], journal: SharedEntry[]): ContributionStatus {
  if (c.sentVersion !== c.updatedAt) return 'draft';
  const decision = decisions.find((d) => d.id === c.id && d.updatedAt >= c.updatedAt);
  return decision?.state ?? (journal.some((e) => e.id === c.id && sameText(e.text, c.text) && (c.image === undefined || e.image?.data === c.image?.data)) ? 'live' : 'pending');
}
