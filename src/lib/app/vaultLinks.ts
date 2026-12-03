// Interne Navigation über Markdown-Links zwischen Vault-Dateien: Ziel relativ zur
// offenen Datei auflösen, Typ aus dem Pfad ableiten, an `navigateTo` übergeben.

import { navigateTo } from './navigation';
import { characterLabel, readCharacterName } from '../services/characterDirectory';
import { getSpellLibrary } from '../libraries/spellLibrary';
import { spellInfoByKey } from '../domain/spells';
import { getRuleByKey } from '../libraries/rulesLibrary';
import type { FileEntry } from '../schemas/types';

/**
 * Zauberverweise im Regeltext stehen als `[Feuerball](spell:srd-2024_fireball)` im Vault —
 * über den Key, nicht über den Pfad, weil der Dateiname dem deutschen Namen folgt.
 */
export const SPELL_REF_SCHEME = 'spell:';

/** Regelbegriffe (`[Heldische Inspiration](rule:srd-2024_heroic-inspiration)`), ebenfalls über den Key. */
export const RULE_REF_SCHEME = 'rule:';

function isExternal(href: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#') || href.startsWith('//');
}

export function spellRefKey(href: string): string {
  return href.startsWith(SPELL_REF_SCHEME) ? href.slice(SPELL_REF_SCHEME.length).trim() : '';
}

/** Ergebnis ist immer die `./vault/…`-Form, die die Tauri-Kommandos erwarten. */
export function resolveVaultPath(fromFilePath: string, href: string): string {
  const cleanHref = href.split('#')[0].split('?')[0];
  const baseDir = fromFilePath.replace(/\/[^/]*$/, '');
  const segments = `${baseDir}/${cleanHref}`.split('/');
  const out: string[] = [];
  for (const seg of segments) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') { out.pop(); continue; }
    out.push(seg);
  }
  return './' + out.join('/');
}

/** Die eine Stelle, die aus einem Vault-Pfad einen Dateityp macht. */
export function inferFileType(path: string): FileEntry['type'] | null {
  if (/\/campaign\.md$/i.test(path)) return 'campaign';
  if (/\/acts\/[^/]+\/index\.md$/i.test(path)) return 'act';
  if (/\/acts\/[^/]+\/encounters\/[^/]+\.json$/i.test(path)) return 'encounter';
  if (/\/acts\/[^/]+\/monsters\/[^/]+\.json$/i.test(path)) return 'monster';
  if (/\/encounters\/[^/]+\.json$/i.test(path)) return 'encounter';
  if (/\/npcs\/[^/]+\.json$/i.test(path)) return 'npc';
  if (/\/sessions\/[^/]+\.md$/i.test(path)) return 'session';
  if (/\/world\/[^/]+\.md$/i.test(path)) return 'world';
  if (/\/notes\/[^/]+\.md$/i.test(path)) return 'notes';
  if (/\/vault\/monsters\/.+\.json$/i.test(path)) return 'monster';
  if (/\/vault\/spells\/.+\.json$/i.test(path)) return 'spell';
  if (/\/vault\/items\/.+\.json$/i.test(path)) return 'item';
  if (/\/vault\/classes\/[^/]+\.json$/i.test(path)) return 'class';
  if (/\/vault\/species\/[^/]+\.json$/i.test(path)) return 'species';
  if (/\/vault\/feats\/[^/]+\.json$/i.test(path)) return 'feat';
  if (/\/vault\/backgrounds\/[^/]+\.json$/i.test(path)) return 'background';
  if (/\/vault\/rules\/[^/]+\.json$/i.test(path)) return 'rule';
  if (/\/vault\/traps\/[^/]+\.json$/i.test(path)) return 'trap';
  // Charaktere sind verzeichnisbasiert, tragen also kein Suffix.
  if (/\/vault\/characters\/[^/]+\/?$/i.test(path)) return 'character';
  if (/\.md$/i.test(path)) return 'notes';
  return null;
}

export function itemEntry(item: { name: string; path: string }): FileEntry {
  const name = item.path.split('/').pop()?.replace('.json', '') ?? item.name;
  return { name, path: item.path, type: 'item' };
}

export function featEntry(feat: { path: string }): FileEntry {
  return { name: feat.path.split('/').pop()!.replace('.json', ''), path: feat.path, type: 'feat' };
}

export async function openItemPage(item: { name: string; path: string }): Promise<void> {
  await navigateTo(itemEntry(item));
}

/** Muss dem Sidebar-Öffnen gleichen: beim Akt der Verzeichnis-Slug, sonst der Dateiname. */
function displayName(path: string, type: FileEntry['type']): string {
  if (type === 'campaign') return 'campaign';
  if (type === 'act') {
    const m = path.match(/\/acts\/([^/]+)\/index\.md$/i);
    return m ? m[1] : 'index';
  }
  const base = path.split('/').pop() ?? '';
  return base.replace(/\.(md|json)$/i, '');
}

/** @returns false, wenn der Key in der Bibliothek fehlt — der Verweis bleibt dann toter Text. */
export async function openSpellRef(key: string): Promise<boolean> {
  const info = spellInfoByKey(await getSpellLibrary(), key);
  if (!info?.path) return false;
  await navigateTo({ name: displayName(info.path, 'spell'), path: info.path, type: 'spell' });
  return true;
}

export async function openRuleRef(key: string): Promise<boolean> {
  const rule = await getRuleByKey(key);
  if (!rule?.path) return false;
  await navigateTo({ name: displayName(rule.path, 'rule'), path: rule.path, type: 'rule' });
  return true;
}

/**
 * @returns true = intern behandelt, auch wenn der Guard abbricht; false nur bei externen
 *          oder nicht auflösbaren Links, die der Aufrufer dann selbst öffnen darf.
 */
export async function openVaultLink(href: string, fromFilePath: string): Promise<boolean> {
  const spellKey = spellRefKey(href);
  if (spellKey) {
    // Auch ein unbekannter Key gilt als behandelt: extern geöffnet wäre `spell:` ein Fehler.
    await openSpellRef(spellKey);
    return true;
  }
  if (href.startsWith(RULE_REF_SCHEME)) {
    await openRuleRef(href.slice(RULE_REF_SCHEME.length).trim());
    return true;
  }
  if (!href || !fromFilePath || isExternal(href)) return false;

  let decoded = href;
  try { decoded = decodeURI(href); } catch { /* href bereits dekodiert */ }

  const target = resolveVaultPath(fromFilePath, decoded);
  const type = inferFileType(target);
  if (!type) return false;

  const cleanTarget = type === 'character' ? target.replace(/\/$/, '') : target;
  const entry: FileEntry = { name: displayName(cleanTarget, type), path: cleanTarget, type };
  if (type === 'character') {
    // Das letzte Pfadsegment ist bei Charakteren eine UID — der Name kommt aus der Datei.
    const uid = cleanTarget.split('/').pop() ?? '';
    entry.name = characterLabel({ uid, name: await readCharacterName(uid) });
    entry.dirPath = cleanTarget;
  }
  await navigateTo(entry);
  return true;
}
