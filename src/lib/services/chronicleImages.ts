/** Bilder der Chronik-Einträge: liegen im Kampagnenordner, der Eintrag nennt nur den Dateinamen. */
import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import type { SharedImage } from '../schemas/sharedImage';

const EXTENSION: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** Ein Journal reist als ein Paket, der Gruppenserver nimmt höchstens 20 MB. */
const MAX_SIDE = 1280;
const QUALITY = 0.8;

export const chronicleImagePath = (campaignDir: string, name: string): string => `${campaignDir}/chronicle-images/${name}`;

/** cyrb53; der Name hängt nur am Inhalt, nie an etwas Empfangenem wie einer ID. */
function contentHash(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** Leer bei einem Format, das die Chronik nicht aufnimmt. */
export function chronicleImageName(image: SharedImage | null | undefined): string {
  const ext = image && EXTENSION[image.mime];
  return ext ? `${contentHash(image.data)}.${ext}` : '';
}

/** Legt das Bild ab und gibt den Dateinamen für den Eintrag zurück. */
export async function storeChronicleImage(campaignDir: string, image: SharedImage | null | undefined): Promise<string> {
  const name = chronicleImageName(image);
  if (name) await invoke('write_file_base64', { path: chronicleImagePath(campaignDir, name), data: image!.data });
  return name;
}

/** Löscht Bilder, auf die nach einer Änderung kein Eintrag mehr verweist. */
export async function dropUnusedImages(campaignDir: string, before: { image: string }[], after: { image: string }[]): Promise<void> {
  const used = new Set(after.map((e) => e.image));
  for (const name of new Set(before.map((e) => e.image))) {
    if (name && !used.has(name)) await invoke('delete_path', { path: chronicleImagePath(campaignDir, name) }).catch(() => {});
  }
}

export async function chronicleImageSrc(campaignDir: string, name: string): Promise<string> {
  if (!name) return '';
  try {
    return convertFileSrc(await invoke<string>('get_absolute_path', { path: chronicleImagePath(campaignDir, name) }));
  } catch {
    return '';
  }
}

/** Verkleinert ein ausgewähltes Bild und kodiert es als JPEG. */
export async function shrinkImage(file: Blob): Promise<SharedImage> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Dieses Bild lässt sich nicht lesen. JPG, PNG und WebP funktionieren.');
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d')!;
  // JPEG kennt keine Transparenz, sie würde schwarz.
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return { mime: 'image/jpeg', data: canvas.toDataURL('image/jpeg', QUALITY).split(',')[1] };
}
