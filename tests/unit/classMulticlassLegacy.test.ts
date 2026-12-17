import { describe, expect, it } from 'vitest';
import { classProgressionSchema, migrateClassLegacy } from '../../src/lib/schemas/classProgression';

describe('Altfeld skillGrantMulticlass', () => {
  it('landet in proficiencyGrantMulticlass.skills', () => {
    const skills = { fixed: [], choose: 1, from: ['Stealth'] };
    const parsed = classProgressionSchema.parse(migrateClassLegacy({ key: 'x', name: 'X', skillGrantMulticlass: skills }));
    expect(parsed.proficiencyGrantMulticlass.skills).toEqual(skills);
    expect(parsed.proficiencyGrantMulticlass.armor).toEqual([]);
    expect('skillGrantMulticlass' in parsed).toBe(false);
  });

  it('überschreibt kein neues Feld', () => {
    const neu = { armor: ['Light'] };
    const raw = migrateClassLegacy({ key: 'x', name: 'X', skillGrantMulticlass: { fixed: [], choose: 1, from: [] }, proficiencyGrantMulticlass: neu });
    expect(raw.proficiencyGrantMulticlass).toBe(neu);
  });
});
