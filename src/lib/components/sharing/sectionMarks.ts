/**
 * Spieler- und SL-Abschnitte im Markdown-Editor: hebt markierte Überschriften und ihren
 * Abschnitt hervor und setzt die Markierung. Gelesen wird sie in `visibleMarkdown`.
 */
import { Extension, type Editor } from '@tiptap/core';
import { Plugin, type EditorState } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { Node as PmNode } from '@tiptap/pm/model';
import { headingMarkOf, stripHeadingMark, type SectionMark } from '../../services/sharing/visibleMarkdown';

const headingLevel = (node: PmNode): number | null => (node.type.name === 'heading' ? (node.attrs.level as number) : null);

function decorate(doc: PmNode): DecorationSet {
  const decos: Decoration[] = [];
  const stack: { level: number; mark: SectionMark | null }[] = [];
  doc.forEach((node, pos) => {
    const level = headingLevel(node);
    if (level !== null) {
      while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
      const own = headingMarkOf(node.textContent);
      stack.push({ level, mark: own ?? stack[stack.length - 1]?.mark ?? null });
      if (own) {
        const text = node.textContent;
        const at = pos + 1 + stripHeadingMark(text).length;
        decos.push(Decoration.inline(at, pos + node.nodeSize - 1, { class: `heading-mark heading-mark-${own}` }));
      }
    }
    const mark = stack[stack.length - 1]?.mark;
    if (mark) decos.push(Decoration.node(pos, pos + node.nodeSize, { class: `in-section in-section-${mark}` }));
  });
  return DecorationSet.create(doc, decos);
}

export const SectionMarks = Extension.create({
  name: 'sectionMarks',
  addProseMirrorPlugins() {
    return [new Plugin({ props: { decorations: (state) => decorate(state.doc) } })];
  },
});

/** Die Überschrift, zu deren Abschnitt der Cursor gehört. */
function sectionHeading(state: EditorState): { node: PmNode; pos: number } | null {
  const cursor = state.selection.$from.depth >= 1 ? state.selection.$from.before(1) : state.selection.from;
  let found: { node: PmNode; pos: number } | null = null;
  state.doc.forEach((node, pos) => {
    if (pos <= cursor && headingLevel(node) !== null) found = { node, pos };
  });
  return found;
}

export function currentSectionMark(editor: Editor): SectionMark | null | undefined {
  const h = sectionHeading(editor.state);
  return h ? headingMarkOf(h.node.textContent) : undefined;
}

/** Setzt die Markierung an der Abschnittsüberschrift; dieselbe noch einmal nimmt sie weg. */
export function toggleSectionMark(editor: Editor, mark: SectionMark): void {
  const h = sectionHeading(editor.state);
  if (!h) return;
  const text = h.node.textContent;
  const next = headingMarkOf(text) === mark ? '' : ` {${mark}}`;
  const from = h.pos + 1 + stripHeadingMark(text).length;
  const to = h.pos + h.node.nodeSize - 1;
  const tr = editor.state.tr;
  if (next) tr.insertText(next, from, to);
  else tr.delete(from, to);
  editor.view.dispatch(tr);
  editor.commands.focus();
}
