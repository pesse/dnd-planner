/**
 * Was von einem Kampagnendokument bei den Spielern ankommt. Eine Überschrift mit `{spieler}`
 * oder `{sl}` am Ende gibt ihren Abschnitt samt Unterabschnitten frei bzw. behält ihn der SL vor.
 */
import { parseFrontmatter } from '../../utils/frontmatter';

export type SectionMark = 'spieler' | 'sl';

const HEADING = /^(#{1,6})\s+(.*?)\s*$/;
const MARK = /\s*\{(spieler|sl)\}\s*$/i;
const FENCE = /^\s*(```|~~~)/;

/** Die Markierung am Ende eines Überschriftentexts. */
export function headingMarkOf(text: string): SectionMark | null {
  const m = text.match(MARK);
  return m ? (m[1].toLowerCase() as SectionMark) : null;
}

export function stripHeadingMark(text: string): string {
  return text.replace(MARK, '');
}

/** `null`, wenn nichts davon für Spieler bestimmt ist. */
export function playerMarkdown(markdown: string): string | null {
  const { frontmatter, body } = parseFrontmatter(markdown);
  const fileMark: SectionMark = frontmatter.visibility === 'players' ? 'spieler' : 'sl';
  const stack: { level: number; mark: SectionMark }[] = [];
  const out: string[] = [];
  let inFence = false;
  for (const line of body.split(/\r?\n/)) {
    if (FENCE.test(line)) inFence = !inFence;
    const heading = inFence ? null : line.match(HEADING);
    if (heading) {
      const level = heading[1].length;
      while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
      const mark = headingMarkOf(heading[2]) ?? stack[stack.length - 1]?.mark ?? fileMark;
      stack.push({ level, mark });
      if (mark === 'spieler') out.push(`${heading[1]} ${stripHeadingMark(heading[2])}`);
      continue;
    }
    if ((stack[stack.length - 1]?.mark ?? fileMark) === 'spieler') out.push(line);
  }
  const text = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return text ? text : null;
}
