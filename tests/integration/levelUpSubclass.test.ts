/**
 * Die Unterklassenwahl des Aufstiegs hängt an `grantsSubclass` im ECHTEN Vault, nicht am Namen.
 *
 *   npm run test -- levelUpSubclass
 */
import { loadRulesContext } from '../../src/lib/libraries/loadRulesContext';
import { describe, expect, it } from 'vitest';
import { characterSchema } from '../../src/lib/schemas/characterSchema';
import { computeLevelUpDelta, isFlowOwnedChoiceFeature } from '../../src/lib/services/levelUp';

const fighterAt = (level: number) =>
  characterSchema.parse({ name: 'Testfigur', classes: [{ sourceKey: 'srd-2024_fighter', name: 'Kämpfer', level }] });

describe('Unterklassenwahl im Aufstieg', () => {
  // Ab Stufe 2 löst schon die Ausgangsstufe aus — nur der Sprung ab 1 braucht das Merkmal.
  it('stellt die Wahl beim Sprung von 1 auf 3', async () => {
    const delta = computeLevelUpDelta(fighterAt(1), 0, await loadRulesContext(), 3);
    const marker = delta.featuresGained.find((f) => f.grantsSubclass);
    expect(marker?.key).toBe('srd-2024_fighter_fighter-subclass');
    expect(delta.triggersSubclassChoice).toBe(true);
    // Die Wahl führt der Subklassen-Schritt — die Merkmals-Analyse darf sie nicht ein zweites Mal stellen.
    expect(isFlowOwnedChoiceFeature(marker!)).toBe(true);
  });

  it('stellt sie auch beim Barden, dessen Merkmal in Open5e fehlt', async () => {
    const bard = characterSchema.parse({ name: 'Testfigur', classes: [{ sourceKey: 'srd-2024_bard', name: 'Barde', level: 1 }] });
    expect(computeLevelUpDelta(bard, 0, await loadRulesContext(), 3).triggersSubclassChoice).toBe(true);
  });

  it('stellt sie vor Stufe 3 nicht', async () => {
    expect(computeLevelUpDelta(fighterAt(1), 0, await loadRulesContext(), 2).triggersSubclassChoice).toBe(false);
  });

  it('nennt eine unlesbare Subklasse der Klasse, statt sie still wegzulassen', async () => {
    const rules = await loadRulesContext();
    const broken = { key: 'homebrew-sam_brokenpath', name: 'Kaputter Pfad', path: './vault/classes/kaputt.json', reason: 'levels: Required' };
    const elsewhere = { ...broken, key: 'homebrew-sam_other', subclassOf: 'srd-2024_wizard' };
    const delta = computeLevelUpDelta(fighterAt(2), 0, { ...rules, rejectedClasses: [{ ...broken, subclassOf: 'srd-2024_fighter' }, elsewhere] }, 3);
    expect(delta.unreadableSubclasses).toEqual([{ name: 'Kaputter Pfad', path: './vault/classes/kaputt.json', reason: 'levels: Required' }]);
    expect(delta.subclassOptions.map((o) => o.key)).not.toContain('homebrew-sam_brokenpath');
  });

  it('meldet im Repo-Vault keine unlesbare Klassendatei', async () => {
    expect((await loadRulesContext()).rejectedClasses).toEqual([]);
  });
});
