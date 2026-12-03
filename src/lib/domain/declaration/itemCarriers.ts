/** Angelegte (und, wo verlangt, eingestimmte) Gegenstände als Träger ihrer Deklarationen. */
import type { CharacterInventoryEntry } from '$lib/schemas/characterSchema';
import { wornItemsIn } from '../core/wornItems';
import type { ItemIndex } from '$lib/domain/items';
import { NO_ANSWERS, type Carrier } from './carriers';

export function itemCarriers(inventory: CharacterInventoryEntry[], items: ItemIndex): Carrier[] {
  return wornItemsIn(items, inventory)
    .filter(({ item }) => item.grantsResource || item.grantsCasting)
    .map(({ id, item, option, rolled }) => ({
      key: id,
      instanceId: id,
      name: item.name,
      nameDe: item.name_de,
      desc: '',
      gainedAt: [1],
      origin: 'item',
      level: 1,
      classKey: '',
      answers: option ? { ...NO_ANSWERS, values: [option] } : NO_ANSWERS,
      grantsResource: item.grantsResource,
      grantsCasting: item.grantsCasting,
      rolledMax: rolled,
    }));
}
