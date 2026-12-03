/** Lädt und cached den Zauber-Index aus `vault/spells`, inkl. Klassen-Filterung. */
import { invoke } from '@tauri-apps/api/core';
import { slugKeepUmlauts } from '../utils/text';
import { dedupeSpellsByKey, type SpellInfo } from '../domain/spells';
import { memoOnce } from '../platform/memo';
import { OWN_SOURCE } from '../schemas/source';
import { spellKeyOf } from '../schemas/spell';
import type { Spell } from '../schemas/types';

export function blankSpell(name: string, level = 1, school = 'evocation', nameEn = ''): Spell {
  return {
    name: name || 'Neuer Zauber', name_en: nameEn.trim() || undefined, level, school: school as Spell['school'],
    casting_time: '1 Aktion', range: '9 Meter',
    components: { verbal: true, somatic: false, material: false, materials_needed: null },
    duration: 'Unmittelbar', concentration: false, ritual: false,
    classes: [], desc: [''], source: OWN_SOURCE,
  };
}

export const SCHOOL_COLORS: Record<string, string> = {
  abjuration:    'var(--steel)',
  conjuration:   'var(--green)',
  divination:    'var(--gold)',
  enchantment:   'var(--magenta)',
  evocation:     'var(--red)',
  illusion:      'var(--teal)',
  necromancy:    'var(--arcane)',
  transmutation: 'var(--copper)',
};

// Nicht `s.key`: eine Zauber-Datei ohne Key-Feld wäre sonst nicht verlinkbar — dieselbe
// Ableitung wie beim Parsen, analog `itemKeyOf` im Item-Index.
const withKey = (s: SpellInfo): SpellInfo => (s.key ? s : { ...s, key: spellKeyOf({ ...s }) });

export const SPELLS_PATH = './vault/spells';

const index = memoOnce(() =>
  invoke<SpellInfo[]>('load_spells_index', { path: SPELLS_PATH })
    .then((spells) => dedupeSpellsByKey(spells.map(withKey)))
    .catch(() => [] as SpellInfo[]),
);

export const getSpellLibrary = index.get;
export const invalidateSpellLibrary = index.invalidate;

// school (englisch im JSON) → Ordnername (deutsch im Vault); auch in SpellCard.svelte.
export const SPELL_SCHOOL_DIR: Record<string, string> = {
  abjuration: 'bannmagie', conjuration: 'beschwörung', divination: 'erkenntnismagie',
  enchantment: 'verzauberung', evocation: 'hervorrufung', illusion: 'illusionsmagie',
  necromancy: 'nekromantie', transmutation: 'verwandlung',
};

/**
 * Ohne CardEditor, für die Inline-Anlage im Stufenaufstieg: entwertet danach den Cache und
 * lädt neu, damit der Zauber sofort auflöst.
 */
export async function createSpellInline(spell: Spell): Promise<string> {
  const dir = SPELL_SCHOOL_DIR[spell.school] ?? 'hervorrufung';
  const name = (spell.name || 'Neuer Zauber').trim();
  const slug = slugKeepUmlauts(name);
  const path = `${SPELLS_PATH}/${dir}/${slug}.json`;
  // Ohne `key` wäre der Zauber am Charakter nicht verlinkbar (Picks tragen nur Keys) — derselbe
  // Slug wie im Dateipfad, damit beide zusammen eindeutig bleiben.
  await invoke('write_file_content', { path, content: JSON.stringify({ ...spell, name, key: `${OWN_SOURCE}_${slug}` }, null, 2) });
  invalidateSpellLibrary();
  await getSpellLibrary();
  return name;
}

export async function loadSpellByPath(path: string): Promise<import('../schemas/types').Spell | null> {
  try {
    const content = await invoke<string>('read_file_content', { path });
    return JSON.parse(content);
  } catch {
    return null;
  }
}
