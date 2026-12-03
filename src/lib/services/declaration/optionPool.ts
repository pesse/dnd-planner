/**
 * Deklarierter Options-Pool (`grantsChoice.kind === 'optionPool'`): Metamagie heute, die
 * Anrufungen des Hexenmeisters ohne zweiten Mechanismus. Reines ANGEBOT wie `weaponMastery.ts`
 * — Kontingent plus Optionsliste, KEIN KI-Pfad: ein Modell könnte hier nur Optionen erfinden.
 */
import type { ChoiceOption } from '../../schemas/featureChoice';
import type { OptionPick } from '../../schemas/characterSchema';
import type { ClassFeature, ClassProgression } from '../../schemas/classProgression';
import { featuresUpTo, columnValueIn, levelTables } from '../../domain/core/classProgression';
import { getProgressionByKey } from '../../libraries/classLibrary';
import { declaredChoicesOfKind, type DeclaredChoiceRef, type DeclaredChoiceSource } from '../../domain/core/declaredChoiceSource';
import { linkLabels } from '../../utils/text';

/** Ohne Optionen gibt es nichts anzubieten — die Deklaration ist dann unvollständig. */
export const isOptionPoolRef = (r: DeclaredChoiceRef): boolean =>
  r.grant.kind === 'optionPool' && r.grant.options.length > 0;

export const optionPoolRefs = <T extends DeclaredChoiceSource>(f: T): DeclaredChoiceRef<T>[] =>
  declaredChoicesOfKind(f, 'optionPool').filter(isOptionPoolRef);

export const isOptionPoolFeature = (f: DeclaredChoiceSource): boolean => optionPoolRefs(f).length > 0;

/**
 * Kumulativ über die erreichten Vergabe-Stufen (Metamagie: 2 / 4 / 6 auf 2 / 10 / 17). Führt
 * die Klassentabelle eine Spalte, gilt SIE — dort steht die Zahl schon summiert.
 */
export function poolAllowanceFor(
  tables: readonly ClassProgression[],
  feature: ClassFeature,
  grant: { count: number; column: string },
  level: number,
): number {
  if (grant.column.trim()) {
    const raw = columnValueIn(tables, grant.column.trim(), level);
    return Number(String(raw ?? '').match(/(\d+)/)?.[1] ?? 0);
  }
  return feature.gainedAt.filter((l) => l <= level).length * grant.count;
}

export interface OptionPoolOffer {
  /** Merkmals-Key = Schlüssel der Senke am Charakter (`optionPicks[].sourceKey`). */
  featureKey: string;
  titleDe: string;
  className: string;
  /** 0 = das Merkmal ist auf dieser Stufe noch nicht vergeben. */
  allowance: number;
  /** Stufe der tragenden Klasse — Maßstab für `prerequisite.level`. */
  level: number;
  options: ChoiceOption[];
  /** Regeltext des Merkmals — der Aufstieg stellt ihn neben den Picker (`featureNote`). */
  desc: string;
  descDe: string;
}

/** Ein `Character` erfüllt das strukturell (wie bei `MasteryInput`). */
export interface OptionPoolInput {
  classes?: { sourceKey?: string; subclassKey?: string; name?: string; level?: number }[];
}

function offersOf(tables: ClassProgression[], className: string, level: number): OptionPoolOffer[] {
  const out: OptionPoolOffer[] = [];
  for (const feature of featuresUpTo(tables[0], level))
    for (const r of optionPoolRefs(feature)) {
      const allowance = poolAllowanceFor(tables, feature, r.grant, level);
      if (allowance <= 0 || !feature.key) continue;
      out.push({
        featureKey: feature.key,
        titleDe: feature.nameDe || feature.name,
        className,
        allowance,
        level,
        options: r.grant.options,
        desc: feature.desc,
        descDe: feature.descDe ?? '',
      });
    }
  return out;
}

/**
 * ANDERS als bei der Waffenbeherrschung zählt nicht nur `classes[0]`: jeder Pool hängt an
 * seinem eigenen Merkmal, also bringt eine zweite Klasse ihren eigenen mit. Subklassen
 * inklusive — eine Homebrew-Subklasse darf einen Pool erweitern.
 */
export async function optionPoolOffers(input: OptionPoolInput): Promise<OptionPoolOffer[]> {
  const classes = input.classes?.filter((c) => c?.sourceKey) ?? [];
  const out: OptionPoolOffer[] = [];
  for (const c of classes) {
    const level = Math.min(20, Math.max(1, c.level ?? 1));
    const [prog, subProg] = await Promise.all([
      getProgressionByKey(c.sourceKey!),
      c.subclassKey ? getProgressionByKey(c.subclassKey) : Promise.resolve(null),
    ]);
    if (!prog) continue;
    const className = c.name?.trim() || prog.nameDe || prog.name;
    out.push(...offersOf(levelTables(prog), className, level));
    if (subProg) out.push(...offersOf(levelTables(prog, subProg), className, level));
  }
  return out;
}

/** Die Option eines Pools am Merkmal, gematcht über den kanonischen (englischen) Wert. */
export function chosenPoolOption(f: DeclaredChoiceSource, value: string): ChoiceOption | null {
  const want = value.trim();
  for (const r of optionPoolRefs(f)) {
    const option = r.grant.options.find((o) => o.value === want);
    if (option) return option;
  }
  return null;
}

export const poolPicks = (picks: readonly OptionPick[], featureKey: string): OptionPick[] =>
  picks.filter((p) => p.sourceKey === featureKey);

export interface PoolPickLine {
  labelDe: string;
  /** Klartext — Regel-Links stehen nur als ihr Text. */
  helpDe: string;
}

/** Die Wahl eines Pools, wie Bogen und Druck sie zeigen; `open` = noch freie Plätze. */
export function poolPickLines(picks: readonly OptionPick[], offer: OptionPoolOffer): { lines: PoolPickLine[]; open: number } {
  const picked = poolPicks(picks, offer.featureKey);
  const byValue = new Map(offer.options.map((o) => [o.value, o]));
  const lines = picked.map((p) => {
    const opt = byValue.get(p.value);
    return { labelDe: p.valueDe || opt?.labelDe || p.value, helpDe: linkLabels(opt?.helpDe ?? '').trim() };
  });
  return { lines, open: Math.max(0, offer.allowance - picked.length) };
}

/**
 * Warum die Option nicht wählbar ist, deutsch fürs Anzeigen — `null` = erfüllt. Eine schon
 * gewählte Option kann es nachträglich verlieren (Stufe gesenkt, Pakt abgewählt).
 */
export function unmetPrerequisite(
  picks: readonly OptionPick[],
  offer: OptionPoolOffer,
  option: ChoiceOption,
): string | null {
  const req = option.prerequisite;
  if (!req) return null;
  const missing: string[] = [];
  if (offer.level < req.level) missing.push(`ab Stufe ${req.level}`);
  const mine = poolPicks(picks, offer.featureKey);
  for (const value of req.options) {
    if (mine.some((p) => p.value === value)) continue;
    const o = offer.options.find((x) => x.value === value);
    missing.push(`erfordert ${o?.labelDe || value}`);
  }
  return missing.length ? missing.join(', ') : null;
}

/**
 * Am Maximum BLOCKIEREN statt die älteste Wahl herauszuschieben — der Tausch soll bewusst
 * sein. Zurückzunehmen ist dabei nichts: was eine Pool-Option gewährt, wirkt nur zur Laufzeit
 * (`chosenOptionGrants`) und steht nicht in der Datei.
 */
export function toggleOptionPick(
  picks: readonly OptionPick[],
  offer: OptionPoolOffer,
  option: ChoiceOption,
): OptionPick[] {
  const mine = poolPicks(picks, offer.featureKey);
  if (mine.some((p) => p.value === option.value))
    return picks.filter((p) => p.sourceKey !== offer.featureKey || p.value !== option.value);
  if (mine.length >= offer.allowance || unmetPrerequisite(picks, offer, option)) return [...picks];
  return [
    ...picks,
    { sourceKey: offer.featureKey, value: option.value, valueDe: option.labelDe || option.value },
  ];
}
