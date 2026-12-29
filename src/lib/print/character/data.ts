/**
 * Das eine Bündel, aus dem der Bogen gebaut wird. Nur hier wird geladen — jeder Renderer
 * darunter ist synchron, damit ein Häkchen im Vorschau-Dialog kein Nachladen auslöst. Einzige
 * Ausnahme sind die Volltext-Karten: die messen im DOM und kommen erst beim Anhaken dazu.
 */
import type { Character } from '$lib/schemas/characterSchema';
import { resolveCharacterFeatures } from '$lib/domain/derived/characterFeatures';
import type { RulesContext } from '$lib/domain/rulesContext';
import { loadRulesContext } from '$lib/libraries/loadRulesContext';
import { characterSheetValues } from '$lib/services/characterSheetValues';
import { masteryOffer } from '$lib/services/weaponMastery';
import { cardItemInfos } from './pages/itemCards';
import { loadPrintFigure } from './pages/figure';
import type { PrintImage, CharacterPrintData } from './pages/types';

export interface PrintDataInput {
  character: Character;
  portraitUrl?: string;
  companionImageUrl?: string;
  figureUrl?: string;
  freetext?: string;
  images?: PrintImage[];
  /** Der Regelstand des Bogens, damit Druck und Bildschirm dieselben Werte zeigen; sonst wird geladen. */
  rules?: RulesContext | null;
}

/** Ein Fehlschlag darf den Bogen nicht verhindern — er druckt dann weniger. */
const safe = <T>(p: Promise<T>, fallback: T): Promise<T> => p.catch(() => fallback);

export async function loadCharacterPrintData(input: PrintDataInput): Promise<CharacterPrintData> {
  const c = input.character;
  const rules = input.rules ?? (await loadRulesContext());
  const [masteryAllowance, figure] = await Promise.all([
    safe(masteryOffer(c).then((o) => o.allowance), 0),
    safe(loadPrintFigure(c, rules.items, input.figureUrl), null),
  ]);
  return {
    ...characterSheetValues(c, rules),
    portraitUrl: input.portraitUrl ?? '',
    companionImageUrl: input.companionImageUrl ?? '',
    freetext: input.freetext ?? '',
    features: resolveCharacterFeatures(c, rules),
    masteryAllowance,
    cardItems: cardItemInfos(c, rules.items),
    figure,
    images: input.images ?? [],
    spellCards: '',
    itemCards: '',
  };
}
