import { describe, expect, it } from 'vitest';
import type { ZodType } from 'zod';
import { ITEM_EFFECT_GROUPS } from '$lib/components/item/itemEffectGroups';
import { nodeOf, unwrap } from '$lib/components/schemaForm/introspect';
import { fieldLabel, valueLabel } from '$lib/components/schemaForm/labels';

function collect(schema: ZodType, fields: Set<string>, values: Set<string>, seen = new Set<ZodType>()): void {
  const inner = unwrap(schema).inner;
  if (seen.has(inner)) return;
  seen.add(inner);
  const n = nodeOf(inner);
  if (n.kind === 'object') for (const [k, s] of n.fields) { fields.add(k); collect(s, fields, values, seen); }
  else if (n.kind === 'array') collect(n.item, fields, values, seen);
  else if (n.kind === 'record') collect(n.value, fields, values, seen);
  else if (n.kind === 'union') for (const o of n.options) collect(o, fields, values, seen);
  else if (n.kind === 'enum') for (const v of n.values) values.add(v);
  else if (n.kind === 'literal' && typeof n.value === 'string') values.add(n.value);
}

// Lauten deutsch wie englisch.
const SAME_IN_GERMAN = new Set(['Charisma', 'verbal']);

describe('Mechanik-Editor der Gegenstände', () => {
  const fields = new Set<string>();
  const values = new Set<string>();
  for (const g of ITEM_EFFECT_GROUPS) collect(g.schema, fields, values);

  it('beschriftet jedes Feld der Item-Effekte deutsch', () => {
    expect([...fields].filter((k) => fieldLabel(k) === k)).toEqual([]);
  });

  it('beschriftet jeden festen Wert der Item-Effekte deutsch', () => {
    expect([...values].filter((v) => valueLabel(v) === v && !SAME_IN_GERMAN.has(v))).toEqual([]);
  });
});
