/**
 * Eine weitere Klasse gewährt laut SRD 5.2 nur ihre Mehrklassen-Zeile, nicht die Kerntabelle —
 * im Editor über `collectGrants`, im Aufstieg über das synthetische Merkmal.
 */
import { describe, expect, it } from 'vitest';
import { loadRulesContext } from '../../src/lib/libraries/loadRulesContext';
import { collectGrants } from '../../src/lib/domain/core/proficiencyGrants';
import { characterSchema } from '../../src/lib/schemas/characterSchema';
import { computeLevelUpDelta } from '../../src/lib/services/levelUp';
import { declaredGrantRiders } from '../../src/lib/domain/declaration/grants';
import { skillProficiencyChoices } from '../../src/lib/domain/declaration/skillProficiency';

const wizard = (level: number) =>
  characterSchema.parse({ name: 'Testfigur', classes: [{ sourceKey: 'srd-2024_wizard', name: 'Magier', level }] });

describe('Übungen bei Klassenkombination', () => {
  it('sammelt für die zweite Klasse nur die Mehrklassen-Zeile', async () => {
    const g = collectGrants({ classes: [{ sourceKey: 'srd-2024_wizard' }, { sourceKey: 'srd-2024_fighter' }] }, await loadRulesContext());
    const fromFighter = <T>(list: { value: T; source: { sourceKey?: string } }[]) =>
      list.filter((x) => x.source.sourceKey === 'srd-2024_fighter').map((x) => x.value);
    expect(fromFighter(g.armor)).toEqual(['Light', 'Medium', 'Shields']);
    expect(fromFighter(g.weapons)).toEqual(['Martial']);
    expect(fromFighter(g.savingThrows)).toEqual([]);
    expect(fromFighter(g.skills)).toEqual([]);
  });

  it('gewährt im Aufstieg die feste Zeile einer neuen Klasse als Merkmal', async () => {
    const delta = computeLevelUpDelta(wizard(3), 1, await loadRulesContext(), 1, { sourceKey: 'srd-2024_fighter', name: 'Kämpfer' });
    const f = delta.multiclassFeature!;
    expect(f.nameDe).toBe('Klassenkombination: Kämpfer');
    const [rider] = declaredGrantRiders([f]);
    expect(rider.proficiencies.armor).toEqual(['Light', 'Medium', 'Shields']);
    expect(rider.proficiencies.weapons).toEqual(['Martial']);
    expect(rider.proficiencies.savingThrows).toEqual([]);
  });

  it('fragt die Fertigkeit des Schurken aus seiner Liste ab und gibt das Diebeswerkzeug', async () => {
    const delta = computeLevelUpDelta(wizard(3), 1, await loadRulesContext(), 1, { sourceKey: 'srd-2024_rogue', name: 'Schurke' });
    const f = delta.multiclassFeature!;
    expect(declaredGrantRiders([f])[0].proficiencies.tools).toEqual(['Diebeswerkzeug']);
    const [choice] = skillProficiencyChoices([f], ['Stealth']);
    expect(choice.options).toContain('Acrobatics');
    expect(choice.options).not.toContain('Stealth');
    expect(choice.options).not.toContain('Arcana');
  });

  it('gibt beim Aufstieg einer vorhandenen Klasse nichts', async () => {
    expect(computeLevelUpDelta(wizard(3), 0, await loadRulesContext()).multiclassFeature).toBeNull();
  });

  it('gibt bei einer Klasse ohne Mehrklassen-Übungen kein Merkmal', async () => {
    const fighter = characterSchema.parse({ name: 'T', classes: [{ sourceKey: 'srd-2024_fighter', name: 'Kämpfer', level: 2 }] });
    const delta = computeLevelUpDelta(fighter, 1, await loadRulesContext(), 1, { sourceKey: 'srd-2024_wizard', name: 'Magier' });
    expect(delta.multiclassFeature).toBeNull();
  });
});
