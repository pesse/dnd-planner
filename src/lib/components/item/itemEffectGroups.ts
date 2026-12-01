/** Die Mechanik-Felder eines Gegenstands, die der Karten-Editor als Effekte einblendet. */
import type { ZodType } from 'zod';
import { itemSchema, type Item } from '$lib/schemas/item';
import { initialValue, nodeOf, unwrap } from '../schemaForm/introspect';

export type ItemEffectField =
  | 'abilityEffects'
  | 'armorClassEffects'
  | 'attackEffects'
  | 'savingThrowEffects'
  | 'defenses'
  | 'resistanceChoice'
  | 'optionChoice'
  | 'grantsResource'
  | 'grantsCasting';

const LABEL: Record<ItemEffectField, string> = {
  abilityEffects: 'Attribute',
  armorClassEffects: 'Rüstungsklasse',
  attackEffects: 'Angriffe',
  savingThrowEffects: 'Rettungswürfe',
  defenses: 'Resistenz / Immunität',
  resistanceChoice: 'Resistenz nach Wahl',
  optionChoice: 'Ausprägung nach Wahl',
  grantsResource: 'Ladungen und Vorräte',
  grantsCasting: 'Zauber',
};

export interface ItemEffectGroup {
  field: ItemEffectField;
  label: string;
  schema: ZodType;
}

export const ITEM_EFFECT_GROUPS: ItemEffectGroup[] = (Object.keys(LABEL) as ItemEffectField[]).map((field) => ({
  field,
  label: LABEL[field],
  schema: itemSchema.shape[field] as unknown as ZodType,
}));

// Ein Gegenstand ohne Effekt bekommt kein `[]`: das Feld fehlt, wie in den übrigen Vault-Dateien.
export const isFilled = (item: Item, field: ItemEffectField): boolean => {
  const v = item[field];
  return Array.isArray(v) ? v.length > 0 : v !== undefined;
};

export function setEffect(item: Item, field: ItemEffectField, value: unknown): void {
  (item as Record<string, unknown>)[field] = Array.isArray(value) && !value.length ? undefined : value;
}

/** Ein neuer Listen-Effekt beginnt mit einem Eintrag, sonst stünde nur „+ hinzufügen" da. */
export function startValue(group: ItemEffectGroup): unknown {
  const inner = unwrap(group.schema).inner;
  const node = nodeOf(inner);
  return node.kind === 'array' ? [initialValue(node.item)] : initialValue(inner);
}
