import { describe, expect, it } from 'vitest';
import { buildPlayerHtml, gmFolderMarkdown, mapsWithoutPlayerImage, playerPages } from '$lib/print/session/folder';
import type { FolderData } from '$lib/services/sessionPlan';
import { placeSchema } from '$lib/schemas/place';
import { npcSchema } from '$lib/schemas/npc';
import { threadSchema } from '$lib/schemas/thread';
import { battleMapSchema } from '$lib/schemas/battleMap';
import { handoutSchema } from '$lib/schemas/handout';

const data = (over: Partial<FolderData> = {}): FolderData => ({
  title: 'Session 3',
  notes: '',
  places: [],
  npcs: [],
  encounters: [],
  threads: [],
  handouts: [],
  maps: [],
  ...over,
});

describe('Spielmappe', () => {
  it('lässt leere Teile weg und setzt Vorlesetext als Zitat', () => {
    const md = gmFolderMarkdown(data({ places: [placeSchema.parse({ name: 'Eingangshalle', key: 'R1', readAloud: 'Moos.\nWasser tropft.' })] }));
    expect(md).toContain('## Orte');
    expect(md).toContain('### R1 · Eingangshalle');
    expect(md).toContain('> Moos.\n> Wasser tropft.');
    expect(md).not.toContain('## Figuren');
    expect(md).not.toContain('Kreaturen');
  });

  it('zeigt Uhr und Wissen mit Stand', () => {
    const md = gmFolderMarkdown(data({
      threads: [threadSchema.parse({ name: 'Ritual', clock: { segments: 4, filled: 1 } })],
      npcs: [npcSchema.parse({ name: 'Kael', knowledge: [{ id: 'a', text: 'Drei Nächte', told: true }] })],
    }));
    expect(md).toContain('Uhr ■□□□ 1/4');
    expect(md).toContain('- ☑ Drei Nächte');
  });

  it('druckt für Spieler nur Handouts und Spielerfassungen', () => {
    const withPlayer = battleMapSchema.parse({ name: 'Turm', image: 'turm.jpg', playerImage: 'turm-spieler.jpg', levels: [{ id: 'g', name: 'Gruft', elevation: -1, image: 'g.jpg' }] });
    const without = battleMapSchema.parse({ name: 'Keller', image: 'keller.jpg' });
    const d = data({
      maps: [{ map: withPlayer, path: 'v/maps/turm.json' }, { map: without, path: 'v/maps/keller.json' }],
      handouts: [{ handout: handoutSchema.parse({ name: 'Brief', text: 'Komm allein.' }), imagePath: '' }],
    });
    expect(playerPages(d).map((p) => [p.title, p.imagePath])).toEqual([['Brief', ''], ['Turm', 'v/maps/turm-spieler.jpg']]);
    expect(mapsWithoutPlayerImage(d)).toEqual(['Keller']);
    const html = buildPlayerHtml('S3', playerPages(d), (p) => `asset://${p}`);
    expect(html).toContain('src="asset://v/maps/turm-spieler.jpg"');
  });
});
