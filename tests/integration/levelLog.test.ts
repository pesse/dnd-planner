/**
 * Protokoll und Vorbelegung gegen den echten Vault.
 *
 *   npm run test -- tests/integration/levelLog
 */
import { describe, expect, it } from 'vitest';
import { loadRulesContext } from '../../src/lib/libraries/loadRulesContext';
import { undoLastLevelUp } from '../../src/lib/domain/levelLog/levelLog';
import { levelUpInputsSchema } from '../../src/lib/schemas/levelLog';
import { characterAfterLevelUp } from '../../src/lib/services/characterWithChanges';
import { computeLevelUpDelta } from '../../src/lib/services/levelUp';
import { baseDeltaChanges, featChanges } from '../../src/lib/services/levelUp/changes';
import { presetFeatPicks, presetOptionPicks } from '../../src/lib/services/levelUp/inputs';
import { levelUpPools } from '../../src/lib/services/levelUp/pools';
import { undoLines } from '../../src/lib/services/levelUndoText';
import { testCharacter } from '../support/testCharacter';

describe('Prüfling Magier 3 → 4', () => {
  it('ist nach dem Zurücknehmen wieder der Alte', async () => {
    const rules = await loadRulesContext();
    const before = testCharacter('Prüfling Magier');
    const delta = computeLevelUpDelta(before, 0, rules, 4);
    const feat = rules.feats.find((f) => f.sourceKey && f.category === 'General')!;
    const changes = [...baseDeltaChanges(delta), ...featChanges([{ key: feat.sourceKey!, name: feat.name, gainedAt: 4 }])];
    const changeSet = { fromLevel: 3, toLevel: 4, klasse: 'Magier', summary: '', changes };
    const after = characterAfterLevelUp(before, { changeSet, delta, inputs: levelUpInputsSchema.parse({}) }, { classIndex: 0 });

    expect(after.levelLog).toHaveLength(1);
    expect(after.classes[0].level).toBe(4);
    const lines = undoLines(after.levelLog![0], new Set(), rules);
    expect(lines[0]).toBe('Magier: Stufe 4 → 3');
    expect(lines).toContain(`Merkmals-Wahl: ${feat.nameDe ?? feat.name} entfällt`);
    expect(undoLastLevelUp(after)!.character).toEqual(before);
  });
});

describe('Vorbelegung', () => {
  it('setzt Talente nur so weit ein, wie Platz ist', async () => {
    const { feats } = await loadRulesContext();
    const [a, b] = feats.filter((f) => f.sourceKey && f.category === 'General');
    const preset = levelUpInputsSchema.parse({ feats: [{ key: a.sourceKey, name: a.name }, { key: b.sourceKey, name: b.name }, { key: 'weg', name: 'weg' }] });
    const room = { slots: [], open: 1, styles: 0, swaps: 0, gainedAt: 4 };
    expect(presetFeatPicks(preset, feats, room).chosenFeats.map((f) => [f.key, f.gainedAt])).toEqual([[a.sourceKey, 4]]);
    expect(presetFeatPicks(preset, feats, { ...room, open: 0 }).chosenFeats).toEqual([]);
  });

  it('ersetzt nur den Bestand angebotener Pools', async () => {
    const key = 'phb-2024_fighter_battle-master_combat-superiority';
    const pools = levelUpPools({ sourceKey: 'srd-2024_fighter', subclassKey: 'phb-2024_battle-master', name: 'Kämpfer' }, [], 2, 3, await loadRulesContext());
    const pick = (sourceKey: string, value: string) => ({ sourceKey, value, valueDe: '' });
    const preset = levelUpInputsSchema.parse({ optionPicks: [pick(key, 'neu'), pick('nicht-angeboten', 'x')] });
    expect(presetOptionPicks(preset, pools, [pick(key, 'alt'), pick('fremd', 'y')])).toEqual([pick('fremd', 'y'), pick(key, 'neu')]);
  });
});
