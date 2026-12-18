/** Die Uhr eines Fadens im Spielerfenster; dreht die Spielleitung weiter, dreht sie dort mit. */
import type { Clock } from '../../schemas/thread';
import { hideHandout, playerHandout, showHandout } from './playerHandout.svelte';

export const isClockShown = (name: string): boolean => !!playerHandout.current?.clock && playerHandout.current.name === name;

export async function toggleClock(name: string, clock: Clock): Promise<void> {
  if (isClockShown(name)) hideHandout();
  else await showHandout({ name, imageUrl: '', clock: { ...clock } });
}

/** Ändert nichts, wenn gerade etwas anderes gezeigt wird. */
export async function updateShownClock(name: string, clock: Clock): Promise<void> {
  if (isClockShown(name)) await showHandout({ name, imageUrl: '', clock: { ...clock } });
}
