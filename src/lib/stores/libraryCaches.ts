/**
 * Der eine Weg, alle Lese-Indizes zu verwerfen: für Änderungen AM STÜCK (Bibliotheks-
 * Installation, Vault-Import, KI-Artefakte), nach denen niemand weiß, welche Ordner es traf.
 *
 * Wer eine einzelne Datei speichert, ruft stattdessen die Invalidierung seiner Bibliothek —
 * sonst liest der nächste Charakterbogen alles neu, was gerade erst geladen wurde.
 */
import { invalidateSpellLibrary } from '../libraries/spellLibrary';
import { invalidateClassCache } from '../libraries/classLibrary';
import { invalidateSpeciesCache } from '../libraries/speciesLibrary';
import { invalidateFeatsCache } from '../libraries/featsLibrary';
import { invalidateBackgroundsCache } from '../libraries/backgroundsLibrary';
import { invalidateItemCache } from '../libraries/itemLibrary';
import { invalidateRulesCache } from '../libraries/rulesLibrary';
import { invalidateTrapsCache } from '../libraries/trapsLibrary';
import { invalidateMonsterLore } from '../libraries/monsterLoreLibrary';
import { invalidateMonsterPaths } from '../services/contextLoad';
import { invalidateVault } from './campaign';
import { invalidateArtProbes } from '../services/wizard/originArt';
import { invalidateSourceDeclarations } from '../services/sourceRegistry';

/** `invalidateVault` weckt zusätzlich die Sidebar-Listen. */
export function invalidateLibraryCaches(): void {
  invalidateSpellLibrary();
  invalidateClassCache();
  invalidateSpeciesCache();
  invalidateFeatsCache();
  invalidateBackgroundsCache();
  invalidateItemCache();
  invalidateRulesCache();
  invalidateTrapsCache();
  invalidateMonsterLore();
  invalidateMonsterPaths();
  invalidateArtProbes();
  invalidateSourceDeclarations();
  invalidateVault();
}
