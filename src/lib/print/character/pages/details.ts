/**
 * Die Detailseite: Volks- und Klassenmerkmale als Freitext, Talente und gepinnte Merkmale im
 * Volltext, Persönliches, Gefährte, Freitext. Die Textkästen nehmen die ganze Breite und
 * spalten sich innen (`cols`).
 */
import { renderMarkdown, ruleText } from '$lib/utils/markdown';
import type { ResolvedFeature } from '$lib/domain/derived/characterFeatures';
import { personalProse, personalRows } from '$lib/services/characterSheetTexts';
import { pinnedFeatures } from '$lib/services/featurePins';
import type { CharacterPrintData } from './types';
import { block, row } from './html';
import { esc, escLines } from '../../../utils/html';

function feature(f: ResolvedFeature): string {
  const level = f.gainedAt ? `<span class="feat-level"> (Stufe ${f.gainedAt})</span>` : '';
  const choice = f.choice ? `<div class="feat-choice">Gewählt: ${esc(f.choice)}</div>` : '';
  const desc = f.desc ? `<div class="feat-desc md">${renderMarkdown(ruleText(f.desc))}</div>` : '';
  return `<div class="feat"><div class="feat-name">${esc(f.name)}${level}</div>${choice}${desc}</div>`;
}

/**
 * Volks- und Klassenmerkmale stehen als gepflegter Freitext auf dem Bogen, nicht als die
 * aufgelöste Bibliotheksliste: die füllt mehrere Seiten und steht am Bildschirm ohnehin.
 */
const proseBlock = (title: string, text: string): string =>
  text.trim() ? block(title, `<div class="prose">${escLines(text)}</div>`, { cls: 'wide cols' }) : '';

export const renderSpeciesFeatures = (d: CharacterPrintData): string =>
  proseBlock('Volksmerkmale', d.character.personal?.rassenmerkmale ?? '');

export const renderClassFeatures = (d: CharacterPrintData): string =>
  proseBlock('Klassenmerkmale', d.character.classFeatures);

export function renderFeats(d: CharacterPrintData): string {
  const entries = d.features.featEntries;
  if (!entries.length) return '';
  return block('Talente', entries.map(feature).join(''), { cls: 'wide cols' });
}

/**
 * Was der Freitext nicht führt, aber am Tisch gebraucht wird: die in der Merkmalsleiste
 * gepinnten Merkmale mit dem Text der Bibliothek.
 */
export function renderPinnedFeatures(d: CharacterPrintData): string {
  const entries = pinnedFeatures(d.features, d.character.pinnedFeatures);
  if (!entries.length) return '';
  return block('Gepinnte Merkmale', entries.map(feature).join(''), { cls: 'wide cols' });
}

/** Ein Absatz mit Überschrift, wie ein Merkmal: Aussehen, Ideale, Makel. */
const proseEntry = (label: string, text: string): string =>
  `<div class="feat"><div class="feat-name">${esc(label)}</div><div class="prose">${escLines(text)}</div></div>`;

export function renderPersonal(d: CharacterPrintData): string {
  const body = personalRows(d.character).map(([label, text]) => row(label, esc(text))).join('') +
    personalProse(d.character).map(([label, text]) => proseEntry(label, text)).join('');
  return body ? block('Persönliches', body) : '';
}

/** Freitext und Bild des Gefährten; jedes von beidem steht auch allein. */
export function renderCompanion(d: CharacterPrintData): string {
  const text = d.character.companion?.text?.trim() ?? '';
  const image = d.companionImageUrl
    ? `<img class="comp-img" src="${esc(d.companionImageUrl)}" alt="">` : '';
  if (!text && !image) return '';
  return block('Gefährte', `${image}<div class="prose">${escLines(text)}</div>`, { cls: 'comp' });
}

export function renderFreetext(d: CharacterPrintData): string {
  const text = d.freetext.trim();
  if (!text) return '';
  return block('Notizen', `<div class="md">${renderMarkdown(text)}</div>`, { cls: 'wide cols' });
}
