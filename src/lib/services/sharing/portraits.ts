/** Bilder zu Charakteren der Runde: vom gesendeten Datenblatt, bei eigenen notfalls vom Bogen auf diesem Rechner. */
import { invoke } from '@tauri-apps/api/core';
import type { Character } from '../../schemas/characterSchema';
import type { CharacterCard, SharedImage } from '../../schemas/sharing';
import { normalizeCharacter } from '../../schemas/schemaValidation';
import { portraitArtNames } from '../art/originArt';
import { CHARACTERS_PATH } from '../characterDirectory';
import { imageDataUrl, readSharedImage } from './sharedImages';

/** Das Stimmungsbild reist mit, weil Mitspieler das Bild-Pack nicht haben müssen. */
export async function sharedPortrait(character: Character, dir: string): Promise<SharedImage | undefined> {
  if (character.portraitFile) return readSharedImage(`${dir}/${character.portraitFile}`);
  for (const name of portraitArtNames(character)) {
    const image = await readSharedImage(`./vault/art/${name}.avif`);
    if (image) return image;
  }
  return undefined;
}

async function localPortrait(uid: string): Promise<SharedImage | undefined> {
  const dir = `${CHARACTERS_PATH}/${uid}`;
  try {
    return await sharedPortrait(normalizeCharacter(JSON.parse(await invoke<string>('read_file_content', { path: `${dir}/character.json` }))), dir);
  } catch {
    return undefined;
  }
}

/** data-URL je Charakter-uid; wer kein Bild hat, fehlt. */
export async function portraitUrls(uids: readonly string[], cards: readonly CharacterCard[]): Promise<Record<string, string>> {
  const found = await Promise.all(uids.map(async (uid) =>
    [uid, imageDataUrl(cards.find((c) => c.uid === uid)?.portrait ?? (await localPortrait(uid)))] as const));
  return Object.fromEntries(found.filter(([, url]) => url));
}
