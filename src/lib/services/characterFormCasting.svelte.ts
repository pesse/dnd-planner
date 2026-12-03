/**
 * Die aufgelösten Zauberquellen zum aktuellen FORMULARSTAND. Sie hängen an Klassen, Merkmalen
 * und Attributen, also darf der Zauberblock sie nicht aus dem Draft lesen — der hinkt hinter
 * jeder Eingabe her.
 */
import type { Character, CharacterFeatureEntry, CharacterSpells } from '../schemas/characterSchema';
import { spellcastingOf, type LoadedSpellcasting } from '../domain/spellcasting/project';
import type { RulesContext } from '../domain/rulesContext';
import { cloneSpellcasting } from '../domain/spellcasting/write';
import { abilityMods, type CharacterFormFields } from './characterFormFields';
import type { WornAbilityEffect } from '../domain/derived/effectiveAbilities';

export function castingInput(
  form: CharacterFormFields,
  features: CharacterFeatureEntry[],
  spells: CharacterSpells | undefined,
  effects: readonly WornAbilityEffect[],
): Character {
  return {
    classes: form.classes.map((c) => ({ ...c })),
    species: { ...form.species },
    backgroundRef: { ...form.backgroundRef },
    features: features.map((f) => ({ ...f })),
    optionPicks: form.optionPicks.map((p) => ({ ...p })),
    proficiencyBonus: form.proficiencyBonus ?? undefined,
    combatAdjustments: $state.snapshot(form.combatAdjustments),
    abilities: { ...form.abilities },
    mods: abilityMods(form, effects),
    spellcasting: cloneSpellcasting(form.spellcasting),
    resourceAdjustments: $state.snapshot(form.resourceAdjustments),
    ...(spells ? { spells } : {}),
  } as Character;
}

export interface FormCasting {
  /** null, solange der Regelstand lädt — oder wenn die Projektion scheitert. */
  readonly current: LoadedSpellcasting | null;
  /** Der Grund des Fehlschlags; ohne ihn bleibt der Ladehinweis für immer stehen. */
  readonly error: string;
}

export function createFormCasting(input: () => Character | null, rules: () => RulesContext | null): FormCasting {
  const result = $derived.by(() => {
    const c = input();
    const ctx = rules();
    if (!c || !ctx) return { current: null, error: '' };
    try {
      return { current: spellcastingOf(c, ctx), error: '' };
    } catch (e) {
      return { current: null, error: `${e}` };
    }
  });
  return {
    get current() { return result.current; },
    get error() { return result.error; },
  };
}
