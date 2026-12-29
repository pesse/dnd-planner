/** Die eine Stelle, die entscheidet, was aus einer Kampagne an die Spieler geht. */
import type { Npc } from '../../schemas/npc';
import type { Handout } from '../../schemas/handout';
import type { Chronicle } from '../../schemas/chronicle';
import type { ContributionState } from '../../schemas/contribution';
import type { AppliedKnockout, Knockout } from '../../schemas/knockout';
import type { Place } from '../../schemas/place';
import { THREAD_STATUS_LABEL, type Thread } from '../../schemas/thread';
import {
  SHARE_FORMAT, type PlayerBundle, type SharedDocument, type SharedImage, type SharedJournal,
} from '../../schemas/sharing';
import { sameSession, type SessionRef } from '../../utils/session';
import { playerKnockouts } from '../knockouts';
import { playerMarkdown } from './visibleMarkdown';

export interface CampaignSource {
  campaignName: string;
  documents: { kind: SharedDocument['kind']; title: string; markdown: string }[];
  npcs: Npc[];
  handouts: { handout: Handout; image?: SharedImage }[];
  chronicle: Chronicle;
  /** Bilder der freigegebenen Einträge nach Dateiname. */
  images?: Record<string, SharedImage>;
  /** `ref` relativ zur Kampagne, wie die Chronik verknüpft. */
  places: { ref: string; place: Place }[];
  threads: Thread[];
  /** Älteste zuerst. */
  sessions: SessionRef[];
  contributions: Pick<ContributionState, 'chroniclers' | 'decisions'>;
  knockouts: Knockout[];
  knockoutsApplied: AppliedKnockout[];
}

/** Freigegebene Einträge, die Orte, auf die sie verweisen, und die Fäden, die die Gruppe kennt. */
export function buildJournal(src: Pick<CampaignSource, 'chronicle' | 'places' | 'threads' | 'sessions' | 'knockouts' | 'images'>): SharedJournal {
  const shared = src.chronicle.entries.filter((e) => e.shared).sort((a, b) => a.at.localeCompare(b.at));
  const places = src.places.flatMap(({ ref, place }) => {
    const audiences = shared.filter((e) => e.links.includes(ref)).map((e) => e.audience);
    if (!audiences.length) return [];
    const audience = audiences.some((a) => !a.length) ? [] : [...new Set(audiences.flat())];
    return [{ name: place.name, readAloud: place.readAloud, audience }];
  });
  return {
    entries: shared.map(({ id, session, at, text, audience, kind, author, image }) => {
      const picture = src.images?.[image];
      return { id, session, at, text, audience, kind, author, ...(picture ? { image: picture } : {}) };
    }),
    places,
    threads: src.threads
      .filter((t) => t.visibility === 'players')
      .map((t) => ({ name: t.name, status: THREAD_STATUS_LABEL[t.status], deadline: t.deadline, audience: t.audience })),
    sessions: src.sessions
      .filter((s) => [...shared, ...src.knockouts].some((x) => sameSession(x.session, s.name)))
      .map(({ name, title }) => ({ name, title })),
  };
}

/** Leere Zielgruppe heißt: alle Spieler. */
export const isForCharacters = (audience: string[], characters: string[]): boolean =>
  !audience.length || audience.some((uid) => characters.includes(uid));

export function buildPlayerBundle(src: CampaignSource, publishedAt: string): PlayerBundle {
  const documents = src.documents.flatMap((d) => {
    const markdown = playerMarkdown(d.markdown);
    return markdown ? [{ kind: d.kind, title: d.title, markdown }] : [];
  });
  const npcs = src.npcs
    .filter((n) => n.visibility === 'players')
    .map((n) => ({ name: n.name, role: n.role, status: n.status, appearance: n.appearance, facts: n.knowledge.filter((k) => k.told).map((k) => k.text) }));
  const handouts = src.handouts
    .filter(({ handout }) => handout.visibility === 'players')
    .map(({ handout, image }) => ({ name: handout.name, text: handout.text, audience: handout.audience, ...(image ? { image } : {}) }));
  return {
    format: SHARE_FORMAT, campaignName: src.campaignName, publishedAt, documents, npcs, handouts, journal: buildJournal(src),
    chroniclers: src.contributions.chroniclers,
    decisions: src.contributions.decisions.map(({ id, updatedAt, state }) => ({ id, updatedAt, state })),
    knockouts: playerKnockouts(src.knockouts),
    knockoutsApplied: src.knockoutsApplied.map(({ id, updatedAt }) => ({ id, updatedAt })),
  };
}
