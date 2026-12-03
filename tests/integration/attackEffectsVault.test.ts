/**
 * Angriffswirkungen aus dem ECHTEN Vault: Kampfstil über den Talent-Link, Armreifen über den
 * Inventar-Ladepfad, `magic_bonus` benannter Waffen aus dem Regeltext, Pakt der Klinge über
 * die Pool-Wahl.
 *
 *   npm run test -- attackEffectsVault
 */
import { describe, expect, it } from 'vitest';
import { attackCountOf, attackFootnotes, characterAttackEffects } from '../../src/lib/domain/derived/attackEffects';
import { ownedGrantFeatures } from '../../src/lib/domain/derived/hitPoints';
import { buildAttackFromWeapon, computeAttackBonus, computeAttackDamage } from '../../src/lib/services/attackCalc';
import { getAllItemsByDir } from '../../src/lib/libraries/itemLibrary';
import { buildItemIndex, matchItem } from '../../src/lib/domain/items';
import { characterSchema, type CharacterInventoryEntry } from '../../src/lib/schemas/characterSchema';
import type { WeaponProficiencies } from '../../src/lib/services/weaponProficiency';
import { loadRulesContext } from '../../src/lib/libraries/loadRulesContext';

const worn = (sourceKey: string, attuned = true): CharacterInventoryEntry =>
  ({ name: '', sourceKey, count: '1', weight: '', equipped: true, attuned });

const MARTIAL: WeaponProficiencies = { simpleWeapons: true, martialWeapons: true };

async function weapon(key: string) {
  const hit = matchItem(buildItemIndex(await getAllItemsByDir()), { sourceKey: key, name: '' });
  if (!hit) throw new Error(`${key} fehlt im Vault`);
  return hit;
}

const mods = (str: number, dex: number) => ({ str, dex, con: 0, int: 0, wis: 0, cha: 0 });

describe('Angriffswirkungen aus dem Vault', () => {
  it('Bogenschießen und Armreifen der Bogenschützen auf dem Langbogen', async () => {
    const c = characterSchema.parse({
      name: 'Prüfling',
      features: [{ sourceKey: 'srd-2024_archery', name: 'Bogenschießen' }],
      inventory: [worn('srd-2024_bracers-of-archery'), worn('srd-2024_longbow')],
    });
    const ctx = { mods: mods(0, 3), proficiencyBonus: 2, declared: characterAttackEffects(c, await loadRulesContext()) };
    const a = buildAttackFromWeapon(await weapon('srd-2024_longbow'), { ...ctx, proficiencies: MARTIAL });
    expect(computeAttackBonus(a, ctx)).toBe('+7');
    expect(computeAttackDamage(a, ctx)).toBe('1W8+5');
  });

  it('nicht eingestimmte Armreifen wirken nicht', async () => {
    const c = characterSchema.parse({ name: 'Prüfling', inventory: [worn('srd-2024_bracers-of-archery', false)] });
    const ctx = { mods: mods(0, 3), proficiencyBonus: 2, declared: characterAttackEffects(c, await loadRulesContext()) };
    const a = buildAttackFromWeapon(await weapon('srd-2024_longbow'), { ...ctx, proficiencies: MARTIAL });
    expect(computeAttackDamage(a, ctx)).toBe('1W8+3');
  });

  it('die Berserker-Streitaxt bringt ihren +1 aus dem Regeltext mit', async () => {
    const axe = await weapon('srd-2024_berserker-battleaxe');
    expect(axe.magic_bonus).toBe(1);
    const a = buildAttackFromWeapon(axe, { mods: mods(3, 0), proficiencyBonus: 2, proficiencies: MARTIAL });
    expect(a.bonus).toBe('+6');
  });

  it('Pakt der Klinge und Dürstende Klinge aus den Anrufungen wirken auf die Paktwaffe', async () => {
    const pick = (value: string) => ({ sourceKey: 'srd-2024_warlock_eldritch-invocations', value, valueDe: '' });
    const c = characterSchema.parse({
      name: 'Prüfling',
      classes: [{ sourceKey: 'srd-2024_warlock', name: 'Hexenmeister', level: 5 }],
      optionPicks: [pick('Pact of the Blade'), pick('Thirsting Blade'), pick('Eldritch Smite')],
    });
    const ctx = { mods: { ...mods(1, 2), cha: 4 }, proficiencyBonus: 3, declared: characterAttackEffects(c, await loadRulesContext()) };
    const a = { ...buildAttackFromWeapon(await weapon('srd-2024_longsword'), { ...ctx, proficiencies: {} }), pactWeapon: true };
    expect(a.proficient).toBe(false);
    expect(computeAttackBonus(a, ctx)).toBe('+7');
    expect(computeAttackDamage(a, ctx)).toBe('1W8+4');
    expect(computeAttackBonus({ ...a, pactWeapon: false }, ctx)).toBe('+1');
    expect(attackCountOf(a, ctx.declared)).toEqual({ count: 2, labelDe: 'Dürstende Klinge' });
    expect(attackCountOf({ ...a, pactWeapon: false }, ctx.declared)).toBeUndefined();
    const notes = attackFootnotes(ownedGrantFeatures(c, await loadRulesContext()));
    expect(notes).toEqual(expect.arrayContaining([
      expect.stringMatching(/^Schauerliches Niederstrecken \+4W8 Energieschaden: einmal pro Zug/),
    ]));
    expect(notes.join()).not.toContain('Angriffe je Angriffsaktion');
  });

  it('Zusätzlicher Angriff des Kämpfers: das Merkmal der höchsten Stufe zählt', async () => {
    const c = characterSchema.parse({ name: 'Prüfling', classes: [{ sourceKey: 'srd-2024_fighter', name: 'Kämpfer', level: 11 }] });
    const ctx = { mods: mods(3, 0), proficiencyBonus: 4, declared: characterAttackEffects(c, await loadRulesContext()) };
    const a = buildAttackFromWeapon(await weapon('srd-2024_longsword'), { ...ctx, proficiencies: MARTIAL });
    expect(attackCountOf(a, ctx.declared)?.count).toBe(3);
  });
});

