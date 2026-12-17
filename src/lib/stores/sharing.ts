import { writable } from 'svelte/store';

export const shareGroupsOpen = writable(false);
/** Hochzählen, wenn sich die Liste der Spielgruppen oder beigetretenen Kampagnen geändert hat. */
export const sharingVersion = writable(0);
export const bumpSharing = () => sharingVersion.update((v) => v + 1);
