/** HTML-Text aus Freitext: Escaping und Absatzbildung für die String-Renderer. */

export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Eine Zeile wie „[Eigenschaften]" gliedert den Freitext, sie ist kein Inhalt. */
const HEADING_LINE = /^\s*\[([^\]\n]*)\]\s*$/;

/**
 * Mehrzeiliger Freitext als Absätze: nur so kann `break-inside: avoid` einen Merkmalstext
 * zusammenhalten, statt ihn irgendwo zwischen Überschrift und Rumpf über die Spalte zu reißen.
 * Aus dem Editor kommt CRLF — ohne die Normalisierung bleibt der ganze Text ein Absatz und
 * fällt als Ganzes in die erste Spalte. Die führende Gliederungszeile wiederholt nur die
 * Kastenüberschrift.
 */
export const escLines = (s: string): string => {
  const lines = s.replace(/\r\n?/g, '\n').split('\n');
  if (HEADING_LINE.test(lines[0] ?? '')) lines.shift();
  const text = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!text) return '';
  return text.split('\n\n').map((para) => {
    const inner = para.split('\n').map((line) => {
      const heading = HEADING_LINE.exec(line);
      return heading ? `<b class="phead">${esc(heading[1])}</b>` : esc(line);
    }).join('<br>');
    return `<p>${inner}</p>`;
  }).join('');
};
