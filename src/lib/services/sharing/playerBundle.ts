/** Die eine Stelle, die entscheidet, was aus einer Kampagne an die Spieler geht. */
import type { Npc } from '../../schemas/npc';
import type { Handout } from '../../schemas/handout';
import {
  SHARE_FORMAT, type PlayerBundle, type SharedDocument, type SharedImage,
} from '../../schemas/sharing';
import { playerMarkdown } from './visibleMarkdown';

export interface CampaignSource {
  campaignName: string;
  documents: { kind: SharedDocument['kind']; title: string; markdown: string }[];
  npcs: Npc[];
  handouts: { handout: Handout; image?: SharedImage }[];
}

export function buildPlayerBundle(src: CampaignSource, publishedAt: string): PlayerBundle {
  const documents = src.documents.flatMap((d) => {
    const markdown = playerMarkdown(d.markdown);
    return markdown ? [{ kind: d.kind, title: d.title, markdown }] : [];
  });
  const npcs = src.npcs
    .filter((n) => n.visibility === 'players')
    .map((n) => ({ name: n.name, role: n.role, status: n.status, appearance: n.appearance }));
  const handouts = src.handouts
    .filter(({ handout }) => handout.visibility === 'players')
    .map(({ handout, image }) => ({ name: handout.name, text: handout.text, ...(image ? { image } : {}) }));
  return { format: SHARE_FORMAT, campaignName: src.campaignName, publishedAt, documents, npcs, handouts };
}
