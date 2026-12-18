/** Die eine Stelle, die entscheidet, was aus einer Kampagne an die Spieler geht. */
import type { Npc } from '../../schemas/npc';
import type { Handout } from '../../schemas/handout';
import type { Chronicle } from '../../schemas/chronicle';
import type { Place } from '../../schemas/place';
import { THREAD_STATUS_LABEL, type Thread } from '../../schemas/thread';
import {
  SHARE_FORMAT, type PlayerBundle, type SharedDocument, type SharedImage, type SharedJournal,
} from '../../schemas/sharing';
import { playerMarkdown } from './visibleMarkdown';

export interface CampaignSource {
  campaignName: string;
  documents: { kind: SharedDocument['kind']; title: string; markdown: string }[];
  npcs: Npc[];
  handouts: { handout: Handout; image?: SharedImage }[];
  chronicle: Chronicle;
  /** `ref` relativ zur Kampagne, wie die Chronik verknüpft. */
  places: { ref: string; place: Place }[];
  threads: Thread[];
}

/** Freigegebene Einträge, die Orte, auf die sie verweisen, und die Fäden, die die Gruppe kennt. */
export function buildJournal(src: Pick<CampaignSource, 'chronicle' | 'places' | 'threads'>): SharedJournal {
  const shared = src.chronicle.entries.filter((e) => e.shared).sort((a, b) => a.at.localeCompare(b.at));
  const visited = new Set(shared.flatMap((e) => e.links));
  return {
    entries: shared.map(({ session, at, text }) => ({ session, at, text })),
    places: src.places.filter((p) => visited.has(p.ref)).map(({ place }) => ({ name: place.name, readAloud: place.readAloud })),
    threads: src.threads
      .filter((t) => t.visibility === 'players')
      .map((t) => ({ name: t.name, status: THREAD_STATUS_LABEL[t.status], deadline: t.deadline })),
  };
}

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
    .map(({ handout, image }) => ({ name: handout.name, text: handout.text, ...(image ? { image } : {}) }));
  return { format: SHARE_FORMAT, campaignName: src.campaignName, publishedAt, documents, npcs, handouts, journal: buildJournal(src) };
}
