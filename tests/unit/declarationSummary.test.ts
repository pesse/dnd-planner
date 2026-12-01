/**
 * Kurzzeilen der eingeklappten Deklarations-Editoren.
 *
 *   npm run test -- declarationSummary
 */
import { describe, expect, it } from 'vitest';
import { castingGrantSchema } from '../../src/lib/schemas/casting';
import { choiceOptionSchema } from '../../src/lib/schemas/featureChoice';
import { featureGrantSchema } from '../../src/lib/schemas/grants';
import { declarationChips, optionChips, prerequisiteText } from '../../src/lib/services/declarationSummary';

const texts = (chips: { text: string }[]) => chips.map((c) => c.text);

describe('declarationChips', () => {
  it('unterscheidet undeklariert von geprüft ohne Mechanik', () => {
    expect(texts(declarationChips({}))).toEqual(['Undeklariert · KI deutet']);
    expect(texts(declarationChips({ grants: featureGrantSchema.parse({}) }))).toEqual(['Geprüft · ohne Mechanik']);
    expect(texts(declarationChips({ grantsChoice: [] }))).toEqual(['Geprüft · ohne Mechanik']);
  });

  it('zeigt Felder, für die es kein Formular gibt', () => {
    const grants = featureGrantSchema.parse({ attack: [{ kind: 'attackCount', count: 3 }], senses: [{ sense: 'darkvision', feet: 60 }] });
    expect(texts(declarationChips({ grants }))).toEqual(['Angriff 3×', 'Sinne']);
  });

  it('trennt eigene Kontingente von denen an Optionen', () => {
    const grantsCasting = castingGrantSchema.parse({
      quotas: [
        { id: 'cantrips', levels: [0], pool: { lists: ['warlock'] }, cast: [{ kind: 'at-will' }] },
        { id: 'aos', when: { pick: 'Armor of Shadows' }, pool: { names: ['Mage Armor'] }, cast: [{ kind: 'at-will' }] },
      ],
    });
    expect(texts(declarationChips({ grantsCasting }))).toEqual([
      'Zauber: Liste warlock Grad 0 · nach Belieben',
      '1 Zauber-Kontingente an Optionen',
    ]);
  });
});

describe('optionChips', () => {
  it('hängt die when.pick-Kontingente an ihre Option', () => {
    const casting = castingGrantSchema.parse({
      quotas: [{ id: 'aos', when: { pick: 'Armor of Shadows' }, pool: { names: ['Mage Armor'] }, cast: [{ kind: 'at-will' }] }],
    });
    const option = choiceOptionSchema.parse({ value: 'Armor of Shadows', labelDe: 'Schattenrüstung', grants: {} });
    expect(texts(optionChips(option, casting))).toEqual(['Zauber: Mage Armor · nach Belieben']);
  });
});

describe('prerequisiteText', () => {
  it('nennt Stufe und vorausgesetzte Optionen', () => {
    expect(prerequisiteText({ level: 12, options: ['Thirsting Blade'] })).toBe('ab Stufe 12 · Thirsting Blade');
    expect(prerequisiteText({ level: 1, options: [] })).toBe('');
    expect(prerequisiteText(undefined)).toBe('');
  });
});
