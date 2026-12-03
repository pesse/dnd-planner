/**
 * Die aufgelösten Zauberquellen zum aktuellen FORMULARSTAND. Sie hängen an Klassen, Merkmalen
 * und Attributen, also darf der Zauberblock sie nicht aus dem Draft lesen — der hinkt hinter
 * jeder Eingabe her.
 */
import type { Character, CharacterFeatureEntry, CharacterSpells } from '../schemas/characterSchema';
import { type LoadedSpellcasting } from '../domain/spellcasting/project';
import { loadSpellcasting } from './loadSpellcasting';
import { cloneSpellcasting } from '../domain/spellcasting/write';
import { abilityMods, type CharacterFormFields } from './characterFormFields';
import type { WornAbilityEffect } from './effectiveAbilities';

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
  /** null, solange die Bibliothek lädt — oder wenn sie nicht geladen werden konnte. */
  readonly current: LoadedSpellcasting | null;
  /** Der Grund des Fehlschlags; ohne ihn bleibt der Ladehinweis für immer stehen. */
  readonly error: string;
}

export function createFormCasting(input: () => Character | null): FormCasting {
  let current = $state<LoadedSpellcasting | null>(null);
  let error = $state('');
  $effect(() => {
    const c = input();
    if (!c) {
      current = null;
      error = '';
      return;
    }
    let cancelled = false;
    void loadSpellcasting(c)
      .then((loaded) => { if (!cancelled) { current = loaded; error = ''; } })
      .catch((e) => { if (!cancelled) { current = null; error = `${e}`; } });
    return () => { cancelled = true; };
  });
  return {
    get current() { return current; },
    get error() { return error; },
  };
}
