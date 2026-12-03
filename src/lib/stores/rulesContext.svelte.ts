/** Der eine Regelstand einer Ansicht: Bogen, Editor und Vorschauen rechnen alle gegen ihn. */
import { fromStore } from 'svelte/store';
import type { RulesContext } from '../domain/rulesContext';
import { loadRulesContext } from '../libraries/loadRulesContext';
import { vaultVersion } from './campaign';

export interface RulesView {
  /** null, bis der erste Stand geladen ist; beim Nachladen bleibt der alte stehen. */
  readonly current: RulesContext | null;
  /** Der Grund des Fehlschlags; ohne ihn bliebe der Ladehinweis für immer stehen. */
  readonly error: string;
  /** Nach dem Verwerfen EINER Bibliothek (Inline-Zauber), das den Vault nicht weckt. */
  reload(): Promise<void>;
}

/** Lädt neu, sobald `invalidateLibraryCaches` den Vault verwirft (Pack-Import, Homebrew). */
export function createRulesView(): RulesView {
  const version = fromStore(vaultVersion);
  let current = $state<RulesContext | null>(null);
  let error = $state('');
  let generation = 0;
  async function load(): Promise<void> {
    const mine = ++generation;
    try {
      const rules = await loadRulesContext();
      if (mine === generation) { current = rules; error = ''; }
    } catch (e) {
      if (mine === generation) error = `${e}`;
    }
  }
  $effect(() => {
    void version.current;
    void load();
  });
  return {
    get current() { return current; },
    get error() { return error; },
    reload: load,
  };
}
