/**
 * Die Bogen-Zeilen der neu gewonnenen Merkmale — die formulierten aus dem Notiz-Pass und die
 * deterministische Ersatzfassung, wenn er nicht laufen konnte.
 */
import { SHEET_NOTE_MAX_CHARS, type FeatureNote } from '../../schemas/levelUp';
import type { GainedFeature } from '../../domain/core/analysisTypes';

/**
 * Welche Merkmale eine Bogen-Notiz bekommen, entscheidet der Notiz-Pass (leerer `sheetNote` =
 * keine) — nur er sieht, was der Bogen bereits anderswo führt.
 */
export function sheetNoteLines(notes: FeatureNote[]): string[] {
  return notes.map((n) => n.sheetNote.trim()).filter(Boolean);
}

/** Die Zeile aus `sheetNoteDe`, wo das Merkmal eine eigene Kurzbeschreibung trägt; sonst leer. */
export function ownSheetNote(f: { name: string; nameDe?: string; sheetNoteDe?: string }): string {
  const note = f.sheetNoteDe?.trim();
  return note ? clamp(`${f.nameDe || f.name}: ${note}`, SHEET_NOTE_MAX_CHARS) : '';
}

/** Kein Satzende nach Ordnungszahl oder Abkürzung: „Wähle zwei Zauber des 3. Grades", „z. B.". */
const NOT_AN_END = /(?:\d|\b(?:z|B|bzw|ca|ggf|evtl|usw|vgl|Nr|max|min|St))\.$/;

function firstSentence(text: string): string {
  const flat = text.replace(/\s*[\r\n]+\s*/g, ' ').trim();
  const ends = /[.!?](?=\s|$)/g;
  for (let m = ends.exec(flat); m; m = ends.exec(flat)) {
    const head = flat.slice(0, m.index + 1);
    if (!NOT_AN_END.test(head)) return head;
  }
  return flat;
}

function clamp(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${cut.slice(0, space > 0 ? space : cut.length).trimEnd()}…`;
}

/**
 * Die Bogen-Notizen OHNE KI: die eigene Kurzbeschreibung des Merkmals, sonst deutscher Name
 * plus erster Satz der Regelprosa. Sie liest
 * sich ungelenker als eine formulierte Zeile — aber ein Merkmal, das gar nicht auf dem Bogen
 * steht, ist der teurere Fehler, und am `class-features`-Checkpoint wird ohnehin editiert.
 */
export function fallbackSheetNotes(features: readonly GainedFeature[]): FeatureNote[] {
  const seen = new Set<string>();
  const notes: FeatureNote[] = [];
  for (const f of features) {
    const name = f.nameDe || f.name;
    const id = f.key || name;
    if (!name || seen.has(id)) continue;
    seen.add(id);
    const sentence = firstSentence(f.descDe || f.desc);
    notes.push({
      featureName: f.name,
      featureKey: f.key ?? '',
      sheetNote: ownSheetNote(f) || clamp(sentence ? `${name}: ${sentence}` : name, SHEET_NOTE_MAX_CHARS),
    });
  }
  return notes;
}
