/** Angelegte (und, wo verlangt, eingestimmte) Gegenstände als Träger ihrer Deklarationen. */
import type { CharacterInventoryEntry } from '$lib/schemas/characterSchema';
import { wornItemsIn } from '../../domain/core/wornItems';
import { getItemIndex } from '$lib/libraries/itemLibrary';
import { NO_ANSWERS, type Carrier } from './carriers';

export async function itemCarriers(inventory: CharacterInventoryEntry[]): Promise<Carrier[]> {
  return wornItemsIn(await getItemIndex(), inventory)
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
