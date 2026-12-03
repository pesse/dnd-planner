/**
 * Verweise im Karten-Cockpit: Regel-Links öffnen ein angeheftetes Tooltip-Fenster statt die
 * Karte zu verlassen, Würfelangaben („1W4", „2W6 + 3", „Angriffswurf: +4") legen ihren Wurf in die Würfel-Box.
 */
import { getRuleByKey } from '../../../libraries/rulesLibrary';
import { RULE_REF_SCHEME } from '../../../app/vaultLinks';
import { pinTip, tooltipSpot } from '../../../services/battleMap/pinnedTips.svelte';
import { rollNow } from '../../../services/battleMap/diceTray.svelte';
import { ruleTipMarkdown } from '../../../services/ruleTip';

/** Großes „D“ nur mit Anzahl davor — „D4“ allein ist eine Raumnummer. */
const DICE = /(?<![\p{L}\d])(?:\d*[Ww]|\d+[Dd]|d)\d+(?:\s*[+−-]\s*\d+(?![\p{L}\d]))?(?![\p{L}\d])/gu;
/** Nur der Bonus wird zum Verweis, geworfen wird ein W20 mit ihm. */
const ATTACK = /(?<=(?:angriffswurf|attack roll):\s*)[+−-]\d+/giu;
const SKIP = 'input, textarea, button, script, style, [data-no-dice-refs]';
const HIGHLIGHT = 'dice-ref';

interface DiceRef {
  range: Range;
  formula: string;
}

const normalize = (s: string): string => s.replace(/\s+/g, '').replace('−', '-').toUpperCase().replace('D', 'W');

function diceRefs(root: HTMLElement): DiceRef[] {
  const refs: DiceRef[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  // „*Angriffswurf:* +4" trennt Markdown in zwei Textknoten; der Bonus braucht den Vorgänger.
  let tail = '';
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.parentElement?.closest(SKIP)) continue;
    const text = n.textContent ?? '';
    const add = (index: number, length: number, formula: string) => {
      const range = document.createRange();
      range.setStart(n!, index);
      range.setEnd(n!, index + length);
      refs.push({ range, formula });
    };
    for (const m of text.matchAll(DICE)) add(m.index!, m[0].length, normalize(m[0]));
    for (const m of (tail + text).matchAll(ATTACK)) {
      const index = m.index! - tail.length;
      if (index >= 0) add(index, m[0].length, `W20${normalize(m[0])}`);
    }
    tail = text.slice(-40);
  }
  return refs;
}

export function mapRefs(node: HTMLElement) {
  const highlights = 'highlights' in CSS ? CSS.highlights : null;
  let refs: DiceRef[] = [];
  let frame = 0;
  let pointed: HTMLElement | null = null;

  const scan = () => {
    frame = 0;
    refs = diceRefs(node);
    highlights?.set(HIGHLIGHT, new Highlight(...refs.map((r) => r.range)));
  };
  const observer = new MutationObserver(() => {
    frame ||= requestAnimationFrame(scan);
  });
  observer.observe(node, { childList: true, subtree: true, characterData: true });
  scan();

  const hit = (e: MouseEvent): DiceRef | undefined => {
    const caret = document.caretRangeFromPoint?.(e.clientX, e.clientY);
    if (!caret) return;
    return refs.find((r) => r.range.isPointInRange(caret.startContainer, caret.startOffset));
  };

  // In einer Notiz, die gerade bearbeitet wird, setzt ein Klick den Cursor; sonst würfelt er.
  const editing = (dice: DiceRef): boolean => {
    const editable = dice.range.startContainer.parentElement?.closest('[contenteditable="true"]');
    return !!editable && editable.contains(document.activeElement);
  };
  const live = (e: MouseEvent): DiceRef | undefined => {
    const dice = hit(e);
    return dice && !editing(dice) ? dice : undefined;
  };

  const press = (e: MouseEvent) => {
    if (live(e)) e.preventDefault();
  };

  const click = (e: MouseEvent) => {
    const link = (e.target as Element).closest?.<HTMLAnchorElement>(`a[href^="${RULE_REF_SCHEME}"]`);
    if (link) {
      e.preventDefault();
      e.stopPropagation();
      const key = (link.getAttribute('href') ?? '').slice(RULE_REF_SCHEME.length).trim();
      const spot = tooltipSpot(e);
      void getRuleByKey(key).then((r) => r && pinTip(ruleTipMarkdown(r), spot.x, spot.y));
      return;
    }
    const dice = live(e);
    if (!dice) return;
    e.preventDefault();
    e.stopPropagation();
    rollNow(dice.formula, e.ctrlKey || e.metaKey);
  };

  const move = (e: MouseEvent) => {
    const over = live(e) ? (e.target as HTMLElement) : null;
    if (over === pointed) return;
    if (pointed) pointed.style.cursor = '';
    pointed = over;
    if (pointed) pointed.style.cursor = 'pointer';
  };

  node.addEventListener('mousedown', press, true);
  node.addEventListener('click', click, true);
  node.addEventListener('mousemove', move);
  return {
    destroy() {
      observer.disconnect();
      cancelAnimationFrame(frame);
      node.removeEventListener('mousedown', press, true);
      node.removeEventListener('click', click, true);
      node.removeEventListener('mousemove', move);
      highlights?.delete(HIGHLIGHT);
    },
  };
}
