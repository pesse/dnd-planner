import type { SharedImage } from '../schemas/sharedImage';

/** Der Eintrag, der in der Schnelleingabe der Karte entsteht; „Ist passiert“ am Ortsblatt füllt ihn vor. */
export const chronicleDraft = $state<{ text: string; links: string[]; image?: SharedImage }>({ text: '', links: [] });

export function suggestEntry(text: string, links: string[] = []): void {
  chronicleDraft.text = [chronicleDraft.text.trim(), text.trim()].filter(Boolean).join('\n\n');
  chronicleDraft.links = [...new Set([...chronicleDraft.links, ...links])];
}

export function clearDraft(): void {
  chronicleDraft.text = '';
  chronicleDraft.links = [];
  chronicleDraft.image = undefined;
}
