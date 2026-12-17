/**
 * Der Überblick des Wizards listet ein wiederholbares Talent zweimal — die Ids müssen trotzdem
 * eindeutig sein, sonst bricht das keyed `{#each}` in `FeatureList` (each_key_duplicate).
 *
 *   npm run test -- wizardReviewFeatures
 */
import { describe, expect, it } from 'vitest';
import { loadRulesContext } from '../../src/lib/libraries/loadRulesContext';
import { buildFeaturePrep } from '../../src/lib/services/wizard/featurePrep';
import { reviewFeatures } from '../../src/lib/services/wizard/reviewFeatures';

const MAGIC_INITIATE = 'srd-2024_magic-initiate';
const LABELS = { class: 'Barde', subclass: 'Unterklasse', species: 'Mensch', feat: 'Talent', background: 'Akolyth' };

describe('Merkmalsliste im Wizard-Überblick', () => {
  it('gibt Eingeweihter der Magie ×2 (Akolyth + Vielseitig) zwei verschiedene Ids', async () => {
    const prep = buildFeaturePrep({
      species: { sourceKey: 'srd-2024_human', name: 'Mensch' },
      klass: { sourceKey: 'srd-2024_bard', name: 'Barde' },
      background: { sourceKey: 'srd-2024_acolyte', name: 'Akolyth' },
      traitFeats: [{ key: MAGIC_INITIATE, grantedBy: 'srd-2024_human_versatile' }],
    }, await loadRulesContext());

    expect(prep.declared.filter((f) => f.key === MAGIC_INITIATE)).toHaveLength(2);
    const ids = reviewFeatures(prep.declared, LABELS).map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
