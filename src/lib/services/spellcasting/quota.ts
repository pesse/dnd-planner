/**
 * Eine Quota gegen die Stufe der Quelle: `since`, `when`, Kontingent, Grade und Pool.
 */
import { abilityRecordOf, type AbilityKey } from '$lib/schemas/abilities';
import type { ClassProgression } from '$lib/schemas/classProgression';
import type { CastableIn, ComponentWaiver } from '$lib/schemas/casting';
import type { SpellSchool } from '$lib/schemas/vocabulary';
import { resolveAmount, type AmountContext } from '../../domain/resources/amount';
import { columnValueIn, levelTables } from '../../domain/core/classProgression';
import { descTableSection, parseSpellGrantRows } from '../../domain/core/grantedSpells';
import { slotLevels } from '../../domain/resources/slots';
import { branchMatch } from '../../domain/declaration/branch';
import {
  castingIssue,
  quotaSwap,
  type CastingIssue,
  type CastingSource,
  type CastOption,
  type Quota,
  type SwapRule,
} from './source';

export interface ResolvedPool {
  lists: string[];
  listMode: 'union' | 'choose-one';
  schools: SpellSchool[];
  ritual: boolean;
  /** Gewährte Zauber als `spell.key`. */
  keys: string[];
  /** Der Pool IST die Auswahl einer anderen Quota (Zauberbuch). */
  from?: { sourceId: string; quotaId: string };
}

export interface QuotaView {
  sourceId: string;
  quotaId: string;
  tier: 'known' | 'prepared';
  /** Wählbare Grade; leer = keine Gradschranke. */
  levels: number[];
  /** Wie viele gewählt werden; bei festem Pool die Zahl der gewährten Zauber. */
  count: number;
  /** true = nichts zu wählen, der Pool selbst ist die Gewährung. */
  fixed: boolean;
  pool: ResolvedPool;
  /** Das Kontingent, in das die Auswahl zusätzlich gehört (`into`) — gezählt wird sie hier. */
  into?: { sourceId: string; quotaId: string };
  swap: SwapRule;
  cast: CastOption[];
  castableIn?: CastableIn;
  waivers: ComponentWaiver[];
}

export interface QuotaContext {
  /** Spaltenwert der Stufentabelle der Quelle, auf ihrer Stufe. */
  column: (name: string) => string | undefined;
  /** Grade, für die der genannte Platz-Pool Plätze hergibt. */
  slotLevels: (pool: string) => number[];
  /** Deklarierter Zaubername → `spell.key` (`resolveSpell` der Bibliothek). */
  spellKey: (name: string) => string | undefined;
  /** Kontingente und freie Wirkungen zählen gleich — eine Auswertung für beide. */
  amount: AmountContext;
}

/** Was eine Menge außer der Stufe skalieren kann. */
export interface AmountScale {
  profBonus: number;
  mods: Record<AbilityKey, number>;
}

/**
 * Für die Frage-Pfade (Wizard-Angebot, Merkmals-Zugang): sie fragen, WAS gewählt wird, und haben
 * weder Übungsbonus noch Modifikatoren zur Hand. Ein Kontingent, das daran hinge, käme dort als 0
 * heraus — im Bestand gibt es keins, und `castingDeclarations.test.ts` hält das fest.
 */
export const NO_SCALE: AmountScale = { profBonus: 0, mods: abilityRecordOf(() => 0) };

/** Dieselben Pfade fragen ohne Charakter — ohne Plätze bleibt eine Gradschranke leer. */
export const NO_SLOTS = (): number[] => [];

/** Eine Subklassen-Quelle liest zuerst ihre eigene Tabelle — nur dort stehen die Spalten eines Drittel-Zauberwirkers. */
export function sourceTables(
  classes: readonly { prog: ClassProgression; sub: ClassProgression | null }[],
  source: Pick<CastingSource, 'classKey' | 'origin'>,
): ClassProgression[] {
  const cls = classes.find((c) => c.prog.key === source.classKey);
  return levelTables(cls?.prog, source.origin === 'subclass' ? cls?.sub : null);
}

export function quotaContext(
  /** Die Tabellen der Quelle in Lesereihenfolge (`levelTables`); leer bei den Frage-Pfaden. */
  tables: readonly ClassProgression[],
  level: number,
  slotsOf: (pool: string) => number[],
  spellKey: (name: string) => string | undefined,
  scale: AmountScale,
): QuotaContext {
  const column = (name: string): string | undefined => columnValueIn(tables, name, level);
  return {
    column,
    slotLevels: (pool) => slotLevels(slotsOf(pool)),
    spellKey,
    amount: { level, profBonus: scale.profBonus, mods: scale.mods, column },
  };
}

/** Der einzige `when`-Schlüssel, den der Flow beantworten kann. */
function branchMatches(source: CastingSource, quota: Quota, issues?: CastingIssue[]): boolean {
  const match = branchMatch(quota.when, source);
  if (match.unknown) issues?.push(castingIssue('unknownBranchKey', source.featureKey, `${quota.id}: when.${match.unknown}`));
  return match.ok;
}

/**
 * Dieselbe `id` mehrfach ist EIN Kontingent über mehrere Stufen (Mystic Arcanum,
 * Mondzirkel-Tabelle): das höchste erreichte `since` gewinnt.
 */
export function activeQuotas(source: CastingSource, issues?: CastingIssue[]): Quota[] {
  const best = new Map<string, Quota>();
  for (const quota of source.quotas) {
    if ((quota.since ?? 1) > source.level) continue;
    if (!branchMatches(source, quota, issues)) continue;
    const prev = best.get(quota.id);
    if (!prev || (quota.since ?? 1) >= (prev.since ?? 1)) best.set(quota.id, quota);
  }
  return [...best.values()];
}

/** Kumulativ: für die Stufe der Quelle und niedriger. */
function descTableNames(source: CastingSource, quota: Quota, issues?: CastingIssue[]): string[] {
  const table = quota.pool.descTable;
  const rows = parseSpellGrantRows(table ? descTableSection(source.desc, table) : source.desc);
  if (!rows.length) {
    issues?.push(castingIssue('unreadableSpellTable', source.featureKey, `pool.fromDescTable ohne Tabelle im desc${table ? ` („${table}")` : ''}`));
    return [];
  }
  const out: string[] = [];
  for (const row of rows) {
    if (row.level > source.level) continue;
    for (const name of row.names) if (!out.includes(name)) out.push(name);
  }
  return out;
}

/** Die Deklaration nennt Namen (Regeltext), der Charakter speichert Keys. */
function poolKeys(source: CastingSource, quota: Quota, ctx: QuotaContext, issues?: CastingIssue[]): string[] {
  const names = [...quota.pool.names];
  if (quota.pool.fromDescTable)
    for (const name of descTableNames(source, quota, issues)) if (!names.includes(name)) names.push(name);

  const keys: string[] = [];
  for (const name of names) {
    const key = ctx.spellKey(name);
    if (!key) {
      issues?.push(castingIssue('unknownSpell', source.featureKey, `${quota.id}: ${name}`));
      continue;
    }
    if (!keys.includes(key)) keys.push(key);
  }
  return keys;
}

function quotaLevels(quota: Quota, ctx: QuotaContext): number[] {
  if (!quota.levels) return [];
  if (Array.isArray(quota.levels)) return [...quota.levels];
  // Ohne Platz-Option gilt der Standard-Pool — das Zauberbuch trägt `cast: []`.
  const pool = quota.cast.find((c) => c.kind === 'slots')?.pool ?? 'standard';
  const slotted = ctx.slotLevels(pool);
  return quota.levels === 'cantrip-or-slotted' ? [0, ...slotted] : slotted;
}

function quotaCount(quota: Quota, keys: string[], ctx: QuotaContext): number {
  return quota.count === undefined ? keys.length : resolveAmount(quota.count, ctx.amount);
}

export function quotaView(
  source: CastingSource,
  quota: Quota,
  ctx: QuotaContext,
  issues?: CastingIssue[],
): QuotaView {
  const keys = poolKeys(source, quota, ctx, issues);
  const from = quota.pool.from;
  const into = quota.into;
  return {
    sourceId: source.id,
    quotaId: quota.id,
    tier: quota.tier,
    levels: quotaLevels(quota, ctx),
    count: quotaCount(quota, keys, ctx),
    fixed: quota.count === undefined && keys.length > 0,
    pool: {
      lists: [...quota.pool.lists],
      listMode: quota.pool.listMode,
      schools: [...quota.pool.schools],
      ritual: quota.pool.ritual,
      keys,
      ...(from ? { from: { sourceId: from.feature || source.id, quotaId: from.quota } } : {}),
    },
    ...(into ? { into: { sourceId: into.feature || source.id, quotaId: into.quota } } : {}),
    swap: quotaSwap(source, quota),
    cast: quota.cast,
    ...(quota.castableIn ? { castableIn: quota.castableIn } : {}),
    waivers: quota.waiveComponents ?? [],
  };
}

export function quotaViews(
  source: CastingSource,
  ctx: QuotaContext,
  issues?: CastingIssue[],
): QuotaView[] {
  return activeQuotas(source, issues).map((q) => quotaView(source, q, ctx, issues));
}

export interface ClassQuotaRoles {
  cantrips: QuotaView | null;
  /** Zauberbuch ODER die einzige Zauber-Quota Grad 1+. */
  spells: QuotaView | null;
  /** Zieht aus `spells` (`pool.from`) — nur beim Zauberbuch-Regime gesetzt. */
  prepared: QuotaView | null;
}

/**
 * Zwei-Stufigkeit ist eine Pool-Komposition, kein Klassenname: die Quota mit `pool.from`
 * ist die Vorbereitung, die sie referenziert das Zauberbuch. Ohne eine solche Quota gibt es
 * nur „die eine" Zauber-Quota Grad 1+, offen oder fest je nach `swap`.
 */
export function classQuotaRoles(quotas: QuotaView[]): ClassQuotaRoles {
  const cantrips = quotas.find((q) => q.levels.includes(0)) ?? null;
  const rest = quotas.filter((q) => q !== cantrips);
  const prepared = rest.find((q) => q.pool.from) ?? null;
  const spells = prepared ? (rest.find((q) => q.quotaId === prepared.pool.from?.quotaId) ?? null) : (rest[0] ?? null);
  return { cantrips, spells, prepared };
}

/** Freie Wirkungen einer `uses`-Option; `null` für jede andere Wirk-Art. */
export function castUses(option: CastOption, ctx: QuotaContext): number | null {
  return option.kind === 'uses' ? resolveAmount(option.count, ctx.amount) : null;
}
