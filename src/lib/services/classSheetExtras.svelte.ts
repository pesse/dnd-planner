/** Klassenwerte und Options-Pools des Bogens, nachgeladen, sobald sich Klassen oder Stufen ändern. */
import type { Character } from '../schemas/characterSchema';
import { loadClassValues, type ClassValues } from './classValues';
import { optionPoolOffers, type OptionPoolOffer } from '../domain/declaration/optionPool';
import { loadRulesContext } from '$lib/libraries/loadRulesContext';

export function createClassSheetExtras(input: () => Pick<Character, 'classes'> | null) {
  let values = $state<ClassValues[]>([]);
  let pools = $state<OptionPoolOffer[]>([]);
  // Nur die Klassen sind Abhängigkeit des Ladens — kein Neuladen bei jedem Tastendruck im Formular.
  const classes = $derived.by(() => {
    const c = input();
    return c && c.classes.map((k) => ({ sourceKey: k.sourceKey, subclassKey: k.subclassKey, name: k.name, level: k.level }));
  });
  $effect(() => {
    const cls = classes;
    if (!cls) return;
    let cancelled = false;
    void loadClassValues({ classes: cls })
      .then((v) => { if (!cancelled) values = v; })
      .catch(() => { if (!cancelled) values = []; });
    void loadRulesContext()
      .then((rules) => optionPoolOffers({ classes: cls }, rules))
      .then((o) => { if (!cancelled) pools = o.filter((p) => p.allowance > 0); })
      .catch(() => { if (!cancelled) pools = []; });
    return () => { cancelled = true; };
  });
  return {
    get values() { return values; },
    get pools() { return pools; },
  };
}
