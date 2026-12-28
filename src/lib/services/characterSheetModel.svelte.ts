/** Alles, was der Bogen aus einem Charakter herleitet: einmal gerechnet für Bogenseite, Karten-Popup und Tisch-Block. */
import { buildItemIndex, matchItem } from '../domain/items';
import { buildSpellIndex } from '../domain/spells';
import type { RulesContext } from '../domain/rulesContext';
import { coversWeapon, weaponNameSet } from './weaponProficiency';
import { createFormCasting } from './characterFormCasting.svelte';
import { createCharacterAbilities } from './characterAbilities.svelte';
import { createHpBasis } from './hitPointBasis.svelte';
import { hpMaxTotal } from '../domain/derived/hitPoints';
import { combatFallbacks, withCombatFallbacks } from '../domain/derived/combatFallbacks';
import { effectiveProficiencyBonus } from '../domain/core/classProgression';
import { createArmorClassTip } from './armorClassTip.svelte';
import { createSavingThrows } from './savingThrows.svelte';
import { createOwnedGrantFeatures } from './ownedGrantFeatures.svelte';
import { createClassSheetExtras } from './classSheetExtras.svelte';
import { attackFootnoteLines, declaredAttackEffects } from '../domain/derived/attackEffects';
import { spellAttackSourceOf, spellRiderSources } from './spellAttacks';
import { totalLevel } from '../schemas/classLevelText';
import { checkSources } from '../domain/derived/abilityChecks';
import { characterDefenses } from '../domain/derived/defenses';
import { wornItemsIn } from '../domain/core/wornItems';
import { characterMovement } from './movement';
import { declaredSpeed } from '../domain/core/characterProperties';
import type { AttackCalcContext } from './attackContext';
import { mod, abilityRecordOf } from '../schemas/abilities';
import { hpDerivation } from '../domain/derived/hitPointDerivation';
import { combatTips, hpTip, NO_COMBAT_TIPS } from './characterSheetTips';
import type { Character } from '../schemas/characterSchema';
import type { WeaponMastery } from '../schemas/vocabulary';

const NO_ITEMS = buildItemIndex({});

/** `rules` ist der Regelstand der Ansicht: jeder Wert des Bogens rechnet gegen ihn. */
export function createCharacterSheetModel(read: () => Character | null, rules: () => RulesContext | null) {
  const itemIndex = $derived(rules()?.items ?? NO_ITEMS);
  const spellIndex = $derived(buildSpellIndex(rules()?.spells ?? []));

  /**
   * Der Schnappschuss ist die Abhängigkeit: das Formular schreibt mit `Object.assign` IN den
   * Draft, ein Lesen der bloßen Referenz bliebe damit auf dem Ladestand stehen — Karte und
   * Druck zeigten die alte Zauberwahl bis zum Neuladen.
   */
  const casting = createFormCasting(() => {
    const c = read();
    return c ? ($state.snapshot(c) as Character) : null;
  }, rules);
  const spellcasting = $derived(casting.current);

  const abilities = createCharacterAbilities(() => read(), rules);
  const hpBasis = createHpBasis(
    () => read() ?? { species: { sourceKey: '', name: '' }, classes: [], features: [], backgroundRef: { sourceKey: '', name: '' } },
    () => abilities.resolved.con,
    rules,
  );
  const hpTipHtml = $derived.by(() => {
    const c = read();
    return c && hpBasis.current ? hpTip(hpDerivation(c, hpBasis.current, abilities.resolved.con, hpBasis.sources)) : '';
  });

  const owned = createOwnedGrantFeatures(() => read(), rules);
  const acTip = createArmorClassTip(() => read(), rules, () => abilities.resolved, () => owned.current);
  const fallbacks = $derived.by(() => {
    const c = read();
    return c && combatFallbacks({
      ...c,
      acTotal: acTip.total,
      hpTotal: hpBasis.current && hpMaxTotal(c, hpBasis.current),
      hitDice: hpBasis.hitDice,
      features: owned.current,
      mods: abilityRecordOf((k) => mod(abilities.resolved[k].score)),
    });
  });
  const shown = $derived.by(() => {
    const c = read();
    return c && fallbacks ? withCombatFallbacks(c, fallbacks) : null;
  });
  const tips = $derived.by(() => {
    const c = read();
    return c && fallbacks ? combatTips(c, fallbacks) : NO_COMBAT_TIPS;
  });
  const defenses = $derived.by(() => {
    const c = read();
    return owned.current && c
      ? characterDefenses(owned.current, effectiveProficiencyBonus(c), wornItemsIn(itemIndex, c.inventory ?? []), c.manualDefenses)
      : [];
  });
  const spellRiders = $derived(spellcasting ? spellRiderSources(spellcasting.state, spellIndex, read()?.attackRiderSpells ?? []) : []);
  const attackNotes = $derived(attackFootnoteLines(wornItemsIn(itemIndex, read()?.inventory ?? []), owned.current ?? [], spellRiders));
  const checks = $derived(checkSources(owned.current ?? []));
  const classExtras = createClassSheetExtras(() => read(), rules);
  const movement = $derived(owned.current ? characterMovement(owned.current, declaredSpeed(owned.current)?.feet ?? null) : []);
  const saving = createSavingThrows(() => read(), rules, () => abilities.resolved, () => owned.current);
  const attackCtx = $derived.by<AttackCalcContext | null>(() => {
    const c = read();
    return c && rules() && owned.current ? {
      mods: abilityRecordOf((k) => mod(abilities.resolved[k].score)),
      proficiencyBonus: effectiveProficiencyBonus(c),
      declared: declaredAttackEffects(itemIndex, c.inventory ?? [], owned.current, spellRiders),
      spells: {
        spellOf: spellAttackSourceOf(spellIndex),
        characterLevel: totalLevel(c.classes ?? []) || 1,
      },
    } : null;
  });

  /**
   * Die Eigenschaft hängt am Item, die Erlaubnis an `character.masteries`, aufgelöst über
   * Name und Waffenart: ein Waffentausch wirkt sofort auf alle Angriffe, ohne dass in
   * `attacks[]` etwas zurückgeschrieben werden müsste.
   */
  const masteredWeaponKinds = $derived(weaponNameSet(read()?.masteries ?? [], (n) => matchItem(itemIndex, { name: n })));

  function masteryOf(name: string): WeaponMastery | undefined {
    const lib = matchItem(itemIndex, { name });
    if (!lib?.mastery) return undefined;
    return coversWeapon(masteredWeaponKinds, lib) ? lib.mastery : undefined;
  }

  /**
   * Namen, die die Bibliothek nicht (mehr) kennt, bleiben bewusst STEHEN — sonst zeigte
   * der Bogen weniger als die Datei enthält; der Editor markiert sie als Überhang.
   */
  const masteryChips = $derived((read()?.masteries ?? []).map((n) => ({ name: n, mastery: matchItem(itemIndex, { name: n })?.mastery })));

  return {
    get itemIndex() { return itemIndex; },
    get spellIndex() { return spellIndex; },
    masteryOf,
    get spellcasting() { return spellcasting; },
    get abilities() { return abilities.resolved; },
    get hpTipHtml() { return hpTipHtml; },
    get acTipHtml() { return acTip.html; },
    get acForms() { return acTip.forms; },
    get acSituational() { return acTip.situational; },
    get shown() { return shown; },
    get tips() { return tips; },
    get hitDice() { return fallbacks?.hitDice ?? []; },
    get defenses() { return defenses; },
    get attackNotes() { return attackNotes; },
    get checks() { return checks; },
    get classValues() { return classExtras.values; },
    get pools() { return classExtras.pools; },
    get movement() { return movement; },
    get saves() { return saving.saves; },
    get saveNotes() { return saving.notes; },
    get auras() { return saving.auras; },
    get deathSaveAdvantage() { return saving.deathSaveAdvantage; },
    get attackCtx() { return attackCtx; },
    get masteryChips() { return masteryChips; },
  };
}

export type CharacterSheetModel = ReturnType<typeof createCharacterSheetModel>;
