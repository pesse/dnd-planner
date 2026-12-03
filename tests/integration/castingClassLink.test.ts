/**
 * Die zwei Abbrüche, an denen eine Klasse aus dem Zauberwirken verschwand, ohne dass irgendwo
 * stand warum: kein Bibliotheks-Link und ein Key, den der Vault nicht führt.
 *
 *   npm run test -- castingClassLink
 */
import { loadRulesContext } from '../../src/lib/libraries/loadRulesContext';
import { describe, expect, it } from 'vitest';
import { characterSchema, type Character } from '../../src/lib/schemas/characterSchema';
import { resolveCasting } from '../../src/lib/domain/spellcasting/resolve';

const withClass = (cls: Record<string, unknown>): Character =>
  characterSchema.parse({
    name: 'Test',
    classes: [cls],
    mods: { wis: 3 },
    proficiencyBonus: 2,
  });

describe('Klassen-Link als Meldung', () => {
  it('meldet die unverknüpfte Klasse mit ihrem Namen', async () => {
    const { sources, issues } = resolveCasting(
      withClass({ sourceKey: '', name: 'Kämpferin', level: 2 }),
      await loadRulesContext(),
    );
    expect(sources).toEqual([]);
    expect(issues).toEqual([{ kind: 'unlinkedClass', featureKey: '', detail: 'Kämpferin' }]);
  });

  it('meldet einen Key, den die Bibliothek nicht führt', async () => {
    const { issues } = resolveCasting(
      withClass({ sourceKey: 'srd-2024_artificer', name: 'Artificer', level: 3 }),
      await loadRulesContext(),
    );
    expect(issues).toEqual([
      { kind: 'unknownClassKey', featureKey: '', detail: 'srd-2024_artificer' },
    ]);
  });

  it('meldet auch eine unbekannte Subklasse, ohne die Klasse zu verlieren', async () => {
    const { sources, issues } = resolveCasting(
      withClass({
        sourceKey: 'srd-2024_cleric',
        name: 'Kleriker',
        subclassKey: 'homebrew-sam_domaene-des-nichts',
        subclassName: 'Domäne des Nichts',
        level: 3,
      }),
      await loadRulesContext(),
    );
    expect(issues.map((i) => i.kind)).toEqual(['unknownClassKey']);
    expect(sources.map((s) => s.id)).toContain('srd-2024_cleric_spellcasting');
  });

  it('schweigt, wenn alles verknüpft ist', async () => {
    const { issues } = resolveCasting(
      withClass({ sourceKey: 'srd-2024_cleric', name: 'Kleriker', level: 1 }),
      await loadRulesContext(),
    );
    expect(issues).toEqual([]);
  });
});
