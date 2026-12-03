/** Die skalierenden Klassenspalten eines Charakters: Rauschschaden, Hinterhältiger Angriff, Kampfkunst. */
import type { ClassProgression } from '../schemas/classProgression';
import { valueTracks, type ValueTrack } from '../domain/classResources';
import { levelColumns, levelTables } from '../domain/core/classProgression';
import { getProgressionByKey } from '../libraries/classLibrary';

/** Ein Werte-Block trägt seine Klasse, weil zwei Klassen gleichnamige Spalten führen. */
export interface ClassValues {
  className: string;
  tracks: ValueTrack[];
}

export function classValuesOf(
  className: string,
  prog: ClassProgression,
  sub: ClassProgression | null,
  level: number,
): ClassValues | null {
  // Späterer Eintrag gewinnt, die Kette steht spezifisch zuerst — deshalb rückwärts.
  const columns = Object.assign({}, ...levelTables(prog, sub).reverse().map((p) => levelColumns(p, level)));
  const tracks = valueTracks(columns);
  return tracks.length ? { className, tracks } : null;
}

/** Ein `Character` erfüllt das strukturell. */
export interface ClassValuesInput {
  classes?: readonly { sourceKey?: string; subclassKey?: string; name?: string; level: number }[];
}

export async function loadClassValues(c: ClassValuesInput): Promise<ClassValues[]> {
  const out: ClassValues[] = [];
  for (const cls of c.classes ?? []) {
    if (!cls.sourceKey) continue;
    const prog = await getProgressionByKey(cls.sourceKey).catch(() => null);
    if (!prog) continue;
    const sub = cls.subclassKey ? await getProgressionByKey(cls.subclassKey).catch(() => null) : null;
    const values = classValuesOf(cls.name || prog.nameDe || prog.name, prog, sub, cls.level);
    if (values) out.push(values);
  }
  return out;
}
