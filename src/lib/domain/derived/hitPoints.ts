/**
 * Trefferpunkte als Würfelsumme plus Ableitung: TP-Maximum = Würfel + KON-Mod × Charakterstufe +
 * Boni je Stufe × Stufe ihres Trägers + feste Zuschläge. Alles je Stufe gilt rückwirkend.
 */
import { resolveClassFeatures, resolveFeatLinks, resolveSpeciesTraits, type FeatureRules, type ResolvedFeature } from './characterFeatures';
import { chosenOption } from '../declaration/optionList';
import { chosenPoolOption } from '../declaration/optionPool';
import { ledgerAnswers } from '../declaration/ledgerAnswers';
import { classOf, type RulesContext } from '../rulesContext';
import { characterLevel } from '../declaration/carriers';
import { hpFlatSum, hpPerLevelSources, hpPerLevelSum, hpPerLevelTotal, withLevels, type LeveledSource, type PerLevelFeature, type PerLevelSource } from './perLevelEffects';
import type { Character } from '../../schemas/characterSchema';
import type { ChoiceOption } from '../../schemas/featureChoice';
import { adjustmentSum } from '../../schemas/combatAdjustment';

export interface HpBasis {
  conMod: number;
  level: number;
  /** `grants.perLevel.hpMax`, je Quelle mal der Stufe ihres Trägers (`hpPerLevelTotal`). */
  perLevelTotal: number;
  /** Summe der `grants.hpMaxBonus` (`hpFlatSum`). */
  flat?: number;
  /** Höchste Würfelsumme der Klassenstufen; fehlt, solange ein Trefferwürfel unbekannt ist. */
  maxDice?: number;
}

export const hpBonusTotal = (b: HpBasis): number => b.conMod * b.level + b.perLevelTotal + (b.flat ?? 0);

export type HpInput = Pick<Character, 'hpMax' | 'hpDiceTotal' | 'combatAdjustments'>;

/** Gespeichert oder aus dem eingetragenen TP-Maximum zurückgerechnet; `null`, wenn das keine Zahl ist. */
export function hpDiceTotalOf(c: HpInput, b: HpBasis): number | null {
  if (c.hpDiceTotal !== undefined) return c.hpDiceTotal;
  const max = c.hpMax.trim();
  if (!/^\d+$/.test(max)) return null;
  return Number(max) - hpBonusTotal(b) - adjustmentSum(c.combatAdjustments?.hpMax);
}

/** Was kein Würfelergebnis sein kann, war ein von Hand gesetztes Maximum. */
export const plausibleDiceTotal = (total: number, b: HpBasis): boolean =>
  total >= b.level && total <= (b.maxDice ?? b.level * 12);

/** Die Würfelsumme, auf die sich eine Rechnung stützen darf; null, solange sie unbekannt ist. */
export function knownDiceTotal(c: HpInput, b: HpBasis): number | null {
  const dice = hpDiceTotalOf(c, b);
  return dice !== null && (c.hpDiceTotal !== undefined || plausibleDiceTotal(dice, b)) ? dice : null;
}

/** Das gerechnete TP-Maximum samt Anpassungen; null, solange die Würfelsumme unbekannt ist. */
export function hpMaxTotal(c: HpInput, b: HpBasis): number | null {
  const dice = knownDiceTotal(c, b);
  return dice === null ? null : dice + hpBonusTotal(b) + adjustmentSum(c.combatAdjustments?.hpMax);
}

export interface OwnedGrantFeature extends PerLevelFeature {
  /** Anzeigesprache, wie `ResolvedFeature.desc`. */
  desc: string;
  /** Klassenstufe bei Klassenmerkmalen, sonst Charakterstufe. */
  level: number;
}

export type OwnedLinks = Pick<Character, 'species' | 'classes' | 'features' | 'backgroundRef'> & Partial<Pick<Character, 'optionPicks'>>;

/** Die Merkmale, die der Charakter JETZT trägt: Volk, Klassen bis zur Stufe, Talent-Links, Herkunftstalent. */
export function ownedGrantFeatures(c: OwnedLinks, ctx: FeatureRules): OwnedGrantFeature[] {
  const charLevel = characterLevel(c.classes);
  const classKeyOf = (groupKey: string): string | undefined =>
    groupKey ? c.classes.find((k) => k.sourceKey === groupKey || k.subclassKey === groupKey)?.sourceKey : undefined;
  const groups = [
    ...(resolveSpeciesTraits(c.species, charLevel, ctx) ?? []).map((g) => ({ g, classKey: undefined })),
    ...resolveClassFeatures(c.classes, ctx).map((g) => ({ g, classKey: classKeyOf(g.sourceKey) })),
  ];
  // Nur die Talent-Links: Wahl-Annotationen bringen keinen eigenen Merkmalstext mit,
  // ihr Merkmal steckt schon in `groups`.
  const links = (c.features ?? []).filter((f) => !f.choice?.trim());
  const originKey = c.backgroundRef?.sourceKey ? ctx.backgrounds.get(c.backgroundRef.sourceKey)?.featKey : '';
  // Älterer Bestand führt das Herkunftstalent zusätzlich als Link — doppelt zählte es zweimal.
  if (originKey && !links.some((f) => f.sourceKey === originKey && !f.grantedBy)) links.push({ sourceKey: originKey, name: '', choice: '', choiceDe: '', choiceId: '', desc: '' });
  const featLinks = resolveFeatLinks(links, ctx);
  const owned = [
    ...groups.flatMap(({ g, classKey }) => g.features.map((f) => ({ f, level: g.level ?? charLevel, classKey }))),
    ...featLinks.map((f) => ({ f, level: charLevel, classKey: undefined })),
  ];
  return [
    ...owned.map(({ f, level, classKey }) => ({ key: f.key ?? '', name: f.name, desc: f.desc, grants: f.grants, level, ...(classKey ? { classKey } : {}) })),
    ...chosenOptionGrants(owned, c.features ?? [], c.optionPicks ?? []),
  ];
}

/**
 * Was die gewählte Option gewährt, steht neben der Option statt am Merkmal (Drachenabstammung →
 * Resistenz, Pakt der Klinge). Der Rider schreibt davon nur Übungen und Sprachen in die Datei;
 * was zur Laufzeit wirkt, fehlte sonst. Pool-Wahlen stehen in `optionPicks`, nicht im Ledger.
 */
function chosenOptionGrants(
  features: readonly { f: ResolvedFeature; level: number; classKey?: string }[],
  ledger: Character['features'],
  picks: Character['optionPicks'],
): OwnedGrantFeature[] {
  const out: OwnedGrantFeature[] = [];
  for (const { f, level, classKey } of features) {
    if (!f.key || !f.grantsChoice?.length) continue;
    const label = (o: ChoiceOption): string => o.labelDe || o.value;
    // Eine Anrufung steht für sich — „Schauerliche Anrufungen (Pakt der Klinge)“ wäre nur länger.
    const chosen = [
      ...ledgerAnswers(ledger, f.key).map((answer) => {
        const o = chosenOption(f, answer);
        return o && { o, name: `${f.name} (${label(o)})` };
      }),
      ...picks.filter((p) => p.sourceKey === f.key).map((p) => {
        const o = chosenPoolOption(f, p.value);
        return o && { o, name: label(o) };
      }),
    ];
    for (const c of chosen) {
      const key = `${f.key}:${c?.o.value}`;
      if (!c?.o.grants || out.some((x) => x.key === key)) continue;
      out.push({ key, name: c.name, desc: '', grants: c.o.grants, level, ...(classKey ? { classKey } : {}) });
    }
  }
  return out;
}

export const ownedHpPerLevelSources = (c: OwnedLinks, ctx: FeatureRules): PerLevelSource[] =>
  hpPerLevelSources(ownedGrantFeatures(c, ctx));

export const ownedHpPerLevel = (c: OwnedLinks, ctx: FeatureRules): number => hpPerLevelSum(ownedHpPerLevelSources(c, ctx));

/** Was zur TP-Basis aus der Bibliothek kommt; KON und Stufe rechnet `hpBasisOf` dazu. */
export interface HpLibraryParts {
  sources: LeveledSource[];
  maxDice?: number;
  hitDice?: string;
}

export const hpLibraryParts = (c: OwnedLinks, ctx: FeatureRules): HpLibraryParts => ({
  sources: withLevels(ownedHpPerLevelSources(c, ctx), c.classes, characterLevel(c.classes)),
  maxDice: maxDiceTotal(c.classes, ctx),
  hitDice: hitDicePool(c.classes, ctx),
});

export const hpBasisOf = (classes: Character['classes'], conMod: number, parts: HpLibraryParts): HpBasis => ({
  conMod,
  level: characterLevel(classes),
  perLevelTotal: hpPerLevelTotal(parts.sources),
  flat: hpFlatSum(parts.sources),
  maxDice: parts.maxDice,
});

export function maxDiceTotal(classes: Character['classes'], ctx: Pick<RulesContext, 'classes'>): number | undefined {
  let max = 0;
  for (const cls of classes) {
    const die = classOf(ctx, cls.sourceKey)?.hitDie ?? 0;
    if (!die) return undefined;
    max += die * (cls.level || 1);
  }
  return max;
}

/** „5W10 + 2W8“: gleiche Würfel zusammengefasst, große zuerst; fehlt, solange ein Trefferwürfel unbekannt ist. */
export function hitDicePool(classes: Character['classes'], ctx: Pick<RulesContext, 'classes'>): string | undefined {
  const count = new Map<number, number>();
  for (const cls of classes) {
    const die = classOf(ctx, cls.sourceKey)?.hitDie ?? 0;
    if (!die) return undefined;
    count.set(die, (count.get(die) ?? 0) + (cls.level || 1));
  }
  if (!count.size) return undefined;
  return [...count].sort(([a], [b]) => b - a).map(([die, n]) => `${n}W${die}`).join(' + ');
}
