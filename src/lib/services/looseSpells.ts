/** Der Kasten der Zauber ohne Quelle: Altbestand aus `manual.extra` und aus dem alten Zauberblock (`spellsFix`). */
import { matchSpell, type SpellIndex } from '../domain/spells';
import { groupedSpellOf, type GroupedSpellcasting } from '../domain/spellcasting/grouped';
import type { LoadedSpellcasting } from '../domain/spellcasting/project';
import { asListedSpells, type ListedSpell } from '../domain/spellcasting/sheetSpells';

export interface LooseSpellBox {
  title: string;
  hint: string;
  /** Die Werte des alten Blocks; ohne ihn gibt es keine gerechneten. */
  row: LoadedSpellcasting['legacy']['row'];
  spells: ListedSpell[];
}

export function looseSpellBox(casting: LoadedSpellcasting, grouped: GroupedSpellcasting, index: SpellIndex): LooseSpellBox | null {
  const { row, spells: old } = casting.legacy;
  // Nach einer Migration steht ein Zauber oft in beidem — er gehört dann in den Kasten seiner Quelle.
  const placed = new Set(grouped.sources.flatMap((s) => s.quotas).flatMap((q) => q.spells).map((s) => s.key));
  const spells = [
    ...asListedSpells(grouped.extra.filter((s) => !placed.has(s.key))),
    ...old.map((s) => {
      const key = s.key || matchSpell(index, { name: s.label })?.key || '';
      return { ...asListedSpells([{ ...groupedSpellOf(key, casting.lookup), label: s.label }])[0], prepared: s.prepared };
    }),
  ];
  if (!spells.length && !row) return null;
  return {
    title: row?.label || 'Weitere Zauber',
    hint: row ? 'aus dem alten Zauberblock' : 'keiner Quelle zugeordnet',
    row,
    spells,
  };
}
