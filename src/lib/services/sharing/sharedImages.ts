/** Bilder reisen eingebettet in den Blob mit; beim Empfänger werden sie zur data-URL. */
import { invoke } from '@tauri-apps/api/core';
import type { SharedImage } from '../../schemas/sharing';

const MIME: Record<string, string> = {
  avif: 'image/avif', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
};

export async function readSharedImage(path: string): Promise<SharedImage | undefined> {
  const ext = path.slice(path.lastIndexOf('.') + 1).toLowerCase();
  const mime = MIME[ext];
  if (!mime) return undefined;
  try {
    return { mime, data: await invoke<string>('read_file_base64', { path }) };
  } catch {
    return undefined;
  }
}

export function imageDataUrl(image: SharedImage | undefined): string {
  return image && /^image\/[a-z+.-]+$/.test(image.mime) ? `data:${image.mime};base64,${image.data}` : '';
}
