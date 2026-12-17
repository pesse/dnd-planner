/**
 * Die Grundlage der Würfelsummen-Rückrechnung über den ECHTEN Vault: Boni je Stufe aus Volk,
 * Klassen, Talent-Links und Herkunftstalent, die Obergrenze aus den Trefferwürfeln der Klassen.
 *
 *   npm run test -- hitPointBasis
 */
import { describe, expect, it } from 'vitest';
import { hitDicePool } from '../../src/lib/domain/derived/hitDice';
import { maxDiceTotal, ownedGrantFeatures, ownedHpPerLevel, hpBasisOf, hpDiceTotalOf, hpLibraryParts } from '../../src/lib/domain/derived/hitPoints';
import { mod } from '../../src/lib/schemas/abilities';
import { testCharacter } from '../support/testCharacter';
import { loadRulesContext } from '../../src/lib/libraries/loadRulesContext';

describe('TP-Grundlage aus der Bibliothek', () => {
  it('kennt die Zwergische Zähigkeit und den W8 des Druiden', async () => {
    const c = testCharacter('Prüfling Druide');
    expect(ownedHpPerLevel(c, await loadRulesContext())).toBe(1);
    expect(maxDiceTotal(c.classes, await loadRulesContext())).toBe(16);
  });

  it('zählt ein verlinktes Zäh dazu', async () => {
    const c = testCharacter('Prüfling Druide');
    c.features = [...c.features, { sourceKey: 'phb-2024_tough', name: 'Zäh', choice: '', choiceDe: '', choiceId: '', gainedAt: 1, desc: '' }];
    expect(ownedHpPerLevel(c, await loadRulesContext())).toBe(3);
  });

  it('zählt das Zäh des Bauern-Hintergrunds, auch wenn es zusätzlich verlinkt ist, nur einmal', async () => {
    const c = { ...testCharacter('Prüfling Druide'), backgroundRef: { sourceKey: 'phb-2024_farmer', name: 'Bauer' } };
    expect(ownedHpPerLevel(c, await loadRulesContext())).toBe(3);
    c.features = [...c.features, { sourceKey: 'phb-2024_tough', name: 'Zäh', choice: '', choiceDe: '', choiceId: '', gainedAt: 1, desc: '' }];
    expect(ownedHpPerLevel(c, await loadRulesContext())).toBe(3);
  });

  it('führt das Aufmerksam der Wache unter den Merkmalen', async () => {
    const keys = ownedGrantFeatures(testCharacter('Prüfling Druide'), await loadRulesContext()).map((f) => f.key);
    expect(keys).toContain('srd-2024_alert');
  });

  it('rechnet die Würfelsumme des Prüflings in den möglichen Bereich zurück', async () => {
    const c = testCharacter('Prüfling Druide');
    const level = 2;
    const total = hpDiceTotalOf(c, { conMod: mod(c.abilities.con), level, perLevelTotal: ownedHpPerLevel(c, await loadRulesContext()) * level });
    expect(total).not.toBeNull();
    expect(total!).toBeGreaterThanOrEqual(level);
    expect(total!).toBeLessThanOrEqual(16);
  });

  it('zählt die Drakonische Widerstandskraft nach Zaubererstufe, die Zwergische Zähigkeit nach Charakterstufe', async () => {
    const c = {
      ...testCharacter('Prüfling Druide'),
      classes: [
        { sourceKey: 'srd-2024_sorcerer', name: 'Zauberer', level: 3, subclassKey: 'srd-2024_draconic-sorcery', subclassName: 'Drakonische Zauberei' },
        { sourceKey: 'srd-2024_fighter', name: 'Kämpfer', level: 2 },
      ],
    };
    const parts = hpLibraryParts(c, await loadRulesContext());
    const levels = Object.fromEntries(parts.sources.map((s) => [s.sourceKey, s.level]));
    expect(levels['srd-2024_sorcerer_draconic-sorcery_draconic-resilience']).toBe(3);
    expect(levels['srd-2024_dwarf_dwarven-toughness']).toBe(5);
    expect(hpBasisOf(c.classes, 0, parts).perLevelTotal).toBe(3 + 5);
    expect(maxDiceTotal(c.classes, await loadRulesContext())).toBe(3 * 6 + 2 * 10);
  });

  it('fasst gleiche Trefferwürfel zusammen und führt verschiedene getrennt', async () => {
    const rules = await loadRulesContext();
    const cls = (sourceKey: string, level: number) => ({ sourceKey, name: '', level });
    expect(hitDicePool([cls('srd-2024_fighter', 1), cls('srd-2024_warlock', 2), cls('srd-2024_paladin', 4)], rules)).toBe('5W10 + 2W8');
    expect(hitDicePool([cls('srd-2024_wizard', 3), cls('srd-2024_barbarian', 1)], rules)).toBe('1W12 + 3W6');
    expect(hitDicePool([cls('srd-2024_fighter', 2), cls('', 1)], rules)).toBeUndefined();
  });

  it('kennt keine Obergrenze, solange eine Klasse unverlinkt ist', async () => {
    expect(maxDiceTotal([{ sourceKey: '', name: 'Hausregel', level: 3 }], await loadRulesContext())).toBeUndefined();
  });
});
