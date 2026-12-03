import { spellKeyOf, type Spell } from '../schemas/spell';
import type { Monster } from '../schemas/monster';
import { itemKeyOf, type Item } from '../schemas/item';
import type { ItemInfo } from '../domain/items';
import type { SpellInfo } from '../domain/spells';
import { keySlug, slugAscii } from '../utils/text';
import { artUrl as artFileUrl } from './artUrl';
import { TRAP_ICON_URL } from './conditionIcon';

/**
 * Bilder der Bibliothek unter `vault/art/<art>/<slug>.avif`, Slug = Key ohne Quellen-Präfix
 * (`srd-2024_fireball` → `fireball`). Ob es das Bild gibt, entscheidet erst das `<img>` —
 * nicht jeder Eintrag hat eins.
 */
const artUrl = (kind: string, slug: string, size: ArtSize = 'full'): string | null =>
  slug ? artFileUrl(artName(`${kind}/${slug}`, size)) : null;

/**
 * `thumb` ist die 96-px-Fassung unter `art/thumbs/` für Listen: das volle Bild hat 512 px, und
 * tausend davon zu dekodieren lässt einen Katalog auf schwachen Rechnern ruckeln.
 */
export type ArtSize = 'full' | 'thumb';

const artName = (name: string, size: ArtSize): string => (size === 'thumb' ? `thumbs/${name}` : name);

export const spellArtUrl = (spell: Spell, size?: ArtSize): string | null =>
  artUrl('spells', keySlug(spellKeyOf(spell as unknown as Record<string, unknown>)), size);

export const spellInfoArtUrl = (spell: SpellInfo, size?: ArtSize): string | null =>
  artUrl('spells', keySlug(spell.key), size);

/** `key` am Bibliothekstalent, `sourceKey` am Eintrag aus `featsLibrary`. */
export const featArtUrl = (feat: { key?: string; sourceKey?: string }, size?: ArtSize): string | null =>
  artUrl('feats', keySlug(feat.sourceKey || feat.key), size);

const UMLAUTS: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };

/** Eigene Monster ohne Key heißen nach ihrer Datei: „Goblin-Kämpfer" → `goblin-kaempfer`. */
export const monsterArtSlug = (monster: Monster): string =>
  monster.key
    ? keySlug(monster.key)
    : slugAscii(monster.name.toLowerCase().replace(/[äöüß]/g, (c) => UMLAUTS[c]));

export const monsterArtUrl = (monster: Monster, size?: ArtSize): string | null =>
  artUrl('monsters', monsterArtSlug(monster), size);

/**
 * Eigene Gegenstände leihen sich ihren Namen oft von einer SRD-Waffe (`homebrew-sam_warhammer`);
 * außerhalb des SRD trägt das Bild deshalb den ganzen Key.
 */
export const itemArtUrl = (item: Item): string | null =>
  itemKeyArtUrl(item.artKey || itemKeyOf(item as unknown as Record<string, unknown>));

export const itemInfoArtUrl = (item: ItemInfo, size?: ArtSize): string | null => {
  const key = item.artKey || item.key;
  return key ? itemKeyArtUrl(key, size) : null;
};

const itemKeyArtUrl = (key: string, size?: ArtSize): string | null =>
  artUrl('items', key.startsWith('srd-2024_') ? keySlug(key) : key, size);

/**
 * Eine ausgelöste Falle zeigt `<slug>-triggered`; fehlt ein Bild, tritt das nächstallgemeinere
 * ein, zuletzt das Fangeisen — die Karte braucht immer ein Token-Bild.
 */
export function trapArtUrl(key: string | undefined, available: Set<string>, triggered = false, size: ArtSize = 'full'): string {
  const slug = keySlug(key);
  const names = triggered ? [`traps/${slug}-triggered`, `traps/${slug}`] : [`traps/${slug}`];
  const hit = slug ? names.find((n) => available.has(n)) : undefined;
  if (!hit) return TRAP_ICON_URL;
  const thumb = artName(hit, size);
  return artFileUrl(available.has(thumb) ? thumb : hit);
}
