/**
 * Die Attributswerterhöhung ist im ECHTEN Vault eine deklarierte Talentwahl, kein Name.
 *
 *   npm run test -- levelUpAsi
 */
import { loadRulesContext } from '../../src/lib/libraries/loadRulesContext';
import { describe, expect, it } from 'vitest';
import { characterSchema } from '../../src/lib/schemas/characterSchema';
import { computeLevelUpDelta } from '../../src/lib/services/levelUp';
import { countFeatsToPick } from '../../src/lib/services/levelUp/questions';

const at = (sourceKey: string, level: number) =>
  characterSchema.parse({ name: 'Testfigur', classes: [{ sourceKey, name: sourceKey, level }] });
const picks = async (sourceKey: string, from: number, to: number) =>
  countFeatsToPick(computeLevelUpDelta(at(sourceKey, from), 0, await loadRulesContext(), to));

describe('Attributswerterhöhung im Aufstieg', () => {
  it('stellt auf Stufe 4 eine Talentwahl', async () => {
    expect(await picks('srd-2024_wizard', 3, 4)).toBe(1);
  });

  it('zählt beim Kämpfer auch Stufe 6, beim Schurken Stufe 10', async () => {
    expect(await picks('srd-2024_fighter', 5, 6)).toBe(1);
    expect(await picks('srd-2024_rogue', 9, 10)).toBe(1);
  });

  // „Evasion" enthält „asi" — die frühere Namenssuche stellte hier eine Erhöhung.
  it('stellt bei Entrinnen keine', async () => {
    expect(await picks('srd-2024_monk', 6, 7)).toBe(0);
    expect(await picks('srd-2024_rogue', 6, 7)).toBe(0);
  });
});
