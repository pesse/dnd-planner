/**
 * Spielmappe einer Session: für die Spielleitung alles Geplante auf Papier, für die Spieler
 * Handouts und Spielerkarten je Seite.
 */
import { buildPrintHtmlMarkdown } from '../printEncounter';
import { renderMarkdown } from '../../utils/markdown';
import { esc } from '../../utils/html';
import { PLACE_SECTIONS, placeTitle } from '../../schemas/place';
import { THREAD_STATUS_LABEL } from '../../schemas/thread';
import type { FolderData } from '../../services/sessionPlan';

const quote = (md: string): string => md.trim().split('\n').map((l) => `> ${l}`).join('\n');
const block = (parts: (string | number | false | null | undefined)[]): string => parts.filter(Boolean).join('\n\n');

export function gmFolderMarkdown(d: FolderData): string {
  const threads = d.threads.map((t) =>
    block([
      `### ${t.name}`,
      [
        THREAD_STATUS_LABEL[t.status],
        t.clock && `Uhr ${'■'.repeat(t.clock.filled)}${'□'.repeat(t.clock.segments - t.clock.filled)} ${t.clock.filled}/${t.clock.segments}`,
        t.deadline && `Frist: ${t.deadline}`,
      ].filter(Boolean).join(' · '),
      t.text,
    ]),
  );
  const places = d.places.map((p) =>
    block([
      `### ${placeTitle(p)}`,
      ...PLACE_SECTIONS.filter((s) => p[s.field].trim()).map((s) => `**${s.label}**\n\n${s.field === 'readAloud' ? quote(p[s.field]) : p[s.field]}`),
      p.hints.length && `**Hinweise aus der Vorlage**\n\n${p.hints.map((h) => `- ${h}`).join('\n')}`,
    ]),
  );
  const npcs = d.npcs.map((n) =>
    block([
      `### ${n.name}${n.role ? ` — ${n.role}` : ''}`,
      [
        n.appearance && `- **Aussehen:** ${n.appearance}`,
        n.voice && `- **Auftreten:** ${n.voice}`,
        n.motivation && `- **Will:** ${n.motivation}`,
        n.secret && `- **Geheimnis:** ${n.secret}`,
        n.status !== 'lebendig' && `- **Status:** ${n.status}`,
      ].filter(Boolean).join('\n'),
      n.knowledge.length && `**Weiß**\n\n${n.knowledge.map((k) => `- ${k.told ? '☑' : '☐'} ${k.text}`).join('\n')}`,
    ]),
  );
  const encounters = d.encounters.map((e) =>
    block([
      `### ${e.name}`,
      [e.location, e.difficulty].filter(Boolean).join(' · '),
      e.read_aloud.trim() && quote(e.read_aloud),
      e.description,
      e.monsters.length && e.monsters.map((m) => `- ${m.count}× ${m.slug}${m.notes ? ` — ${m.notes}` : ''}`).join('\n'),
      e.loot && `**Beute:** ${e.loot}`,
      e.notes,
    ]),
  );
  const handouts = d.handouts.map(({ handout }) => block([`### ${handout.name}`, handout.text]));
  const section = (title: string, items: string[]) => items.length && `## ${title}\n\n${items.join('\n\n')}`;
  return block([
    `# ${d.title}`,
    d.notes.trim(),
    section('Fäden', threads),
    section('Orte', places),
    section('Figuren', npcs),
    section('Encounter', encounters),
    section('Handouts', handouts),
  ]);
}

export const buildGmFolderHtml = (d: FolderData): string => buildPrintHtmlMarkdown(`${d.title} – Spielmappe`, renderMarkdown(gmFolderMarkdown(d)));

export interface PlayerPage {
  title: string;
  /** Vault-Pfad des Bilds. */
  imagePath: string;
  text: string;
}

/** Je Handout eine Seite, je Spielerfassung einer Kartenebene eine Seite. Karten ohne Spielerfassung fehlen. */
export function playerPages(d: FolderData): PlayerPage[] {
  const handouts = d.handouts.map(({ handout, imagePath }) => ({ title: handout.name, imagePath, text: handout.text }));
  const maps = d.maps.flatMap(({ map, path }) => {
    const dir = path.slice(0, path.lastIndexOf('/'));
    const layers = [{ name: map.name, playerImage: map.playerImage }, ...map.levels.map((l) => ({ name: `${map.name} · ${l.name}`, playerImage: l.playerImage }))];
    return layers.filter((l) => l.playerImage).map((l) => ({ title: l.name, imagePath: `${dir}/${l.playerImage}`, text: '' }));
  });
  return [...handouts, ...maps];
}

/** Karten im Plan ohne eine einzige Spielerfassung. */
export const mapsWithoutPlayerImage = (d: FolderData): string[] =>
  d.maps.filter(({ map }) => !map.playerImage && !map.levels.some((l) => l.playerImage)).map(({ map }) => map.name);

const PLAYER_CSS = `<style>
.page { display: flex; flex-direction: column; align-items: center; gap: 0.6rem; }
.page img { max-width: 100%; max-height: 22cm; object-fit: contain; }
.page h2 { align-self: stretch; }
</style>`;

export function buildPlayerHtml(title: string, pages: PlayerPage[], urlOf: (path: string) => string): string {
  const body = pages
    .map((p) => {
      const url = p.imagePath ? urlOf(p.imagePath) : '';
      return `<div class="part page"><h2>${esc(p.title)}</h2>${url ? `<img src="${esc(url)}" alt="">` : ''}${p.text ? renderMarkdown(p.text) : ''}</div>`;
    })
    .join('');
  return buildPrintHtmlMarkdown(`${title} – für die Spieler`, PLAYER_CSS + body);
}
