/** Ein Vorlesetext im Spielerfenster: ein Handout ohne Bild, nur mit Text. */
import { hideHandout, playerHandout, showHandout } from './playerHandout.svelte';

/** Markdown-Auszeichnung fällt weg, Absätze bleiben. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^> ?/gm, '')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(\*|_)(.+?)\1/g, '$2')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .trim();
}

export const isReadAloudShown = (title: string): boolean =>
  !!playerHandout.current && !playerHandout.current.imageUrl && !playerHandout.current.clock && playerHandout.current.name === title;

export async function toggleReadAloud(title: string, markdown: string): Promise<void> {
  if (isReadAloudShown(title)) hideHandout();
  else await showHandout({ name: title, imageUrl: '', text: plainText(markdown) });
}
