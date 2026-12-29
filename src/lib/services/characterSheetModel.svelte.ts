/** Der Bogen zum aktuellen Stand einer Ansicht: die gerechneten Werte und ihre Tooltips. */
import { buildItemIndex } from '../domain/items';
import { buildSpellIndex } from '../domain/spells';
import type { RulesContext } from '../domain/rulesContext';
import type { Character } from '../schemas/characterSchema';
import { characterSheetValues } from './characterSheetValues';
import { acTip, combatTips, hpTip, NO_COMBAT_TIPS } from './characterSheetTips';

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
  const stored = $derived.by(() => {
    const c = read();
    return c ? ($state.snapshot(c) as Character) : null;
  });
  const sheet = $derived(stored && characterSheetValues(stored, rules(), spellIndex));
  const tips = $derived(stored && sheet ? combatTips(stored, sheet.derivation.combat) : NO_COMBAT_TIPS);
  const hpTipHtml = $derived(sheet?.derivation.hp ? hpTip(sheet.derivation.hp) : '');
  const acTipHtml = $derived(sheet?.derivation.ac ? acTip(sheet.derivation.ac) : '');

  return {
    get itemIndex() { return itemIndex; },
    get spellIndex() { return spellIndex; },
    get sheet() { return sheet; },
    get tips() { return tips; },
    get hpTipHtml() { return hpTipHtml; },
    get acTipHtml() { return acTipHtml; },
  };
}

export type CharacterSheetModel = ReturnType<typeof createCharacterSheetModel>;
