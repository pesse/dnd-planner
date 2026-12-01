/**
 * Liest ein Zod-Schema als Formularbaum: welche Eingabe ein Feld braucht, welcher Wert ein neues
 * Feld anfängt und welche Union-Variante ein vorhandener Wert ist.
 */
import type { z } from 'zod';

type AnySchema = z.ZodType;

interface Def {
  type: string;
  innerType?: AnySchema;
  defaultValue?: unknown;
  shape?: Record<string, AnySchema>;
  element?: AnySchema;
  options?: AnySchema[];
  discriminator?: string;
  entries?: Record<string, string>;
  values?: unknown[];
  keyType?: AnySchema;
  valueType?: AnySchema;
  in?: AnySchema;
  checks?: { _zod: { def: { check: string; value?: unknown; pattern?: RegExp } } }[];
}

const defOf = (s: AnySchema): Def => (s as unknown as { _zod: { def: Def } })._zod.def;

export type FormNode =
  | { kind: 'string' }
  | { kind: 'number'; min?: number; max?: number }
  | { kind: 'boolean' }
  | { kind: 'enum'; values: string[] }
  | { kind: 'literal'; value: unknown }
  | { kind: 'object'; fields: [string, AnySchema][] }
  | { kind: 'array'; item: AnySchema }
  | { kind: 'record'; levelKeys: boolean; value: AnySchema }
  | { kind: 'union'; options: AnySchema[]; discriminator?: string }
  | { kind: 'unknown' };

export interface Unwrapped {
  inner: AnySchema;
  /** `optional()` ohne Vorgabe: fehlt = ausgeschaltet. */
  optional: boolean;
  hasDefault: boolean;
  defaultValue?: unknown;
  description?: string;
}

export function unwrap(schema: AnySchema): Unwrapped {
  let inner = schema;
  let optional = false;
  let hasDefault = false;
  let defaultValue: unknown;
  let description = schema.description;
  for (;;) {
    const d = defOf(inner);
    if (d.type === 'optional' || d.type === 'nullable') optional = !hasDefault;
    else if (d.type === 'default' || d.type === 'prefault') {
      hasDefault = true;
      optional = false;
      defaultValue = typeof d.defaultValue === 'function' ? (d.defaultValue as () => unknown)() : d.defaultValue;
    } else if (d.type === 'pipe') inner = d.in!;
    else break;
    if (d.type !== 'pipe') inner = d.innerType!;
    description ??= inner.description;
  }
  return { inner, optional, hasDefault, defaultValue, description };
}

function numberBounds(d: Def): { min?: number; max?: number } {
  const out: { min?: number; max?: number } = {};
  for (const c of d.checks ?? []) {
    const cd = c._zod.def as { check: string; value?: number; inclusive?: boolean };
    if (cd.check === 'greater_than') out.min = cd.inclusive ? cd.value : (cd.value ?? 0) + 1;
    if (cd.check === 'less_than') out.max = cd.inclusive ? cd.value : (cd.value ?? 0) - 1;
  }
  return out;
}

export function nodeOf(schema: AnySchema): FormNode {
  const d = defOf(schema);
  switch (d.type) {
    case 'string': return { kind: 'string' };
    case 'number': return { kind: 'number', ...numberBounds(d) };
    case 'boolean': return { kind: 'boolean' };
    case 'enum': return { kind: 'enum', values: Object.values(d.entries ?? {}) };
    case 'literal': return { kind: 'literal', value: d.values?.[0] };
    case 'object': return { kind: 'object', fields: Object.entries(d.shape ?? {}) };
    case 'array': return { kind: 'array', item: d.element! };
    case 'record': {
      const keyChecks = defOf(d.keyType!).checks ?? [];
      const levelKeys = keyChecks.some((c) => String(c._zod.def.pattern) === String(/^\d+$/));
      return { kind: 'record', levelKeys, value: d.valueType! };
    }
    case 'union': return { kind: 'union', options: d.options ?? [], discriminator: d.discriminator };
    default: return { kind: 'unknown' };
  }
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Strukturell statt `safeParse`: ein halb getippter Wert („1d") bleibt in seiner Variante. */
export function matches(schema: AnySchema, value: unknown): boolean {
  const { inner } = unwrap(schema);
  const n = nodeOf(inner);
  switch (n.kind) {
    case 'string': return typeof value === 'string';
    case 'number': return typeof value === 'number';
    case 'boolean': return typeof value === 'boolean';
    case 'enum': return typeof value === 'string' && n.values.includes(value);
    case 'literal': return value === n.value;
    case 'array': return Array.isArray(value);
    case 'record': return isPlainObject(value);
    case 'union': return n.options.some((o) => matches(o, value));
    case 'object': {
      if (!isPlainObject(value)) return false;
      const keys = new Set(n.fields.map(([k]) => k));
      if (Object.keys(value).some((k) => !keys.has(k))) return false;
      return n.fields.every(([k, s]) => {
        const u = unwrap(s);
        if (!(k in value)) return u.optional || u.hasDefault;
        const lit = nodeOf(u.inner);
        return lit.kind !== 'literal' || value[k] === lit.value;
      });
    }
    default: return true;
  }
}

export function variantIndex(options: AnySchema[], value: unknown, discriminator?: string): number {
  if (discriminator && isPlainObject(value)) {
    const i = options.findIndex((o) => {
      const f = nodeOf(unwrap(o).inner);
      if (f.kind !== 'object') return false;
      const d = f.fields.find(([k]) => k === discriminator);
      const lit = d && nodeOf(unwrap(d[1]).inner);
      return lit?.kind === 'literal' && lit.value === value[discriminator];
    });
    if (i >= 0) return i;
  }
  return Math.max(0, options.findIndex((o) => matches(o, value)));
}

/** Der Wert, mit dem ein neu eingeschaltetes Feld beginnt: Vorgabe, sonst die kleinste gültige Form. */
export function initialValue(schema: AnySchema): unknown {
  const u = unwrap(schema);
  if (u.hasDefault) return structuredClone(u.defaultValue);
  const n = nodeOf(u.inner);
  switch (n.kind) {
    case 'string': return '';
    case 'number': return n.min ?? 0;
    case 'boolean': return false;
    case 'enum': return n.values[0];
    case 'literal': return n.value;
    case 'array': return [];
    case 'record': return {};
    case 'union': return initialValue(n.options[0]);
    case 'object': {
      const out: Record<string, unknown> = {};
      for (const [k, s] of n.fields) {
        const f = unwrap(s);
        if (!f.optional) out[k] = initialValue(s);
      }
      return out;
    }
    default: return undefined;
  }
}

/** Wechsel der Union-Variante: gemeinsame Felder (Waffenfilter, Lage) bleiben stehen. */
export function switchVariant(option: AnySchema, previous: unknown, discriminator?: string): unknown {
  const next = initialValue(option);
  if (!isPlainObject(next) || !isPlainObject(previous)) return next;
  const n = nodeOf(unwrap(option).inner);
  if (n.kind !== 'object') return next;
  for (const [k] of n.fields) if (k !== discriminator && k in previous) next[k] = previous[k];
  return next;
}
