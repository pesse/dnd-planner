/**
 * Regeltext-Styles für die Druck-Iframes. Die Druck-Dokumente sind eigene HTML-Seiten und
 * sehen die Theme-Tokens aus app.css nicht; `ruleText.css` kommt deshalb per `?inline` als
 * Text herein, mit Papierwerten davor — eine Quelle für Karte und PDF.
 */
import ruleTextCss from '../utils/ruleText.css?inline';

/**
 * Hält Papier hell. Ohne `only light` färbt ein erzwungener Dunkelmodus, ohne
 * `forced-color-adjust` ein Windows-Kontrastdesign die Flächen um — Rahmen und Schild
 * behalten dabei ihre dunkle Tinte und verschwinden.
 */
export const PAPER_CSS = `
:root { color-scheme: only light; forced-color-adjust: none; }
@page { background: #fff; }
`;

// Auf `.md` gesetzt, nicht auf :root — die Druck-Seiten haben eigene Paletten.
const RULE_TEXT_PAPER_VARS = `
.md {
  --surface:   #f3e9d0;
  --border:    #b3a47d;
  --arcane:    #6d3b8e;
  --ink-soft:  #5a4a30;
}
`;

export const RULE_TEXT_PRINT_CSS = `${RULE_TEXT_PAPER_VARS}${ruleTextCss}`;
