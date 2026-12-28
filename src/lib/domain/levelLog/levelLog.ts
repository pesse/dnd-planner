/** Aufstiege protokollieren und den jeweils letzten zurücknehmen. */
import type { Character, CharacterClass } from '../../schemas/characterSchema';
import type { LevelLogEntry, LevelUpInputs } from '../../schemas/levelLog';
import { ABILITY_KEYS, mod } from '../../schemas/abilities';
import { formatClassLevel } from '../../schemas/classLevelText';
import { effectiveScore, type WornAbilityEffect } from '../derived/effectiveAbilities';
import { diffCharacter } from './diff';
import { revertPatches, type Resolution, type RevertReport } from './revert';

export interface LoggedLevelUp {
  sourceKey: string;
  klasseName: string;
  fromLevel: number;
  toLevel: number;
}

/** `after` mit dem Protokolleintrag seines Aufstiegs. */
export function withLevelLog(before: Character, after: Character, delta: LoggedLevelUp, inputs: LevelUpInputs): Character {
  const entry: LevelLogEntry = {
    classKey: delta.sourceKey,
    className: delta.klasseName,
    fromLevel: delta.fromLevel,
    toLevel: delta.toLevel,
    inputs,
    patches: diffCharacter(before, after),
  };
  return { ...after, levelLog: [...(before.levelLog ?? []), entry] };
}

export const lastLevelUp = (c: Character): LevelLogEntry | null => c.levelLog?.at(-1) ?? null;

const leveledClass = (classes: readonly CharacterClass[], entry: LevelLogEntry): CharacterClass | undefined =>
  classes.find((c) => c.sourceKey === entry.classKey && c.level === entry.toLevel);

/** `false`, wenn die Klassenstufe seitdem von Hand geändert wurde — der Eintrag beschreibt sie dann nicht mehr. */
export const canUndoLevelUp = (c: Character, entry: LevelLogEntry): boolean => !!leveledClass(c.classes, entry);

export interface UndoResult extends RevertReport {
  character: Character;
}

/** `c` muss ein schlichtes Objekt sein (`$state.snapshot`) — `structuredClone` scheitert an Proxys. */
export function undoLastLevelUp(
  c: Character,
  opts: { abilityEffects?: readonly WornAbilityEffect[]; resolutions?: Record<string, Resolution> } = {},
): UndoResult | null {
  const entry = lastLevelUp(c);
  if (!entry || !canUndoLevelUp(c, entry)) return null;
  const next = structuredClone(c);

  const cls = leveledClass(next.classes, entry)!;
  if (entry.fromLevel === 0) next.classes = next.classes.filter((x) => x !== cls);
  else cls.level = entry.fromLevel;
  if (entry.inputs.subclass) { delete cls.subclassKey; delete cls.subclassName; }
  next.classLevel = formatClassLevel(next.classes);

  const report = revertPatches(next as unknown as Record<string, unknown>, entry.patches, opts.resolutions);
  for (const k of ABILITY_KEYS)
    if (next.abilities[k] !== c.abilities[k]) next.mods[k] = mod(effectiveScore(next.abilities[k], opts.abilityEffects ?? [], k));

  next.levelLog = next.levelLog!.slice(0, -1);
  if (!next.levelLog.length) delete next.levelLog;
  return { character: next, ...report };
}
