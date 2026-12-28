<script lang="ts">
  /** Mehrzeiliges Eingabefeld für kurze Markdown-Texte, mit Rahmen und Formatierungsleiste. */
  import RichTextEditor from './RichTextEditor.svelte';

  let { value, onChange, label, placeholder = '', compact = false, onsubmit }: {
    value: string;
    onChange: (markdown: string) => void;
    /** Für Screenreader. */
    label: string;
    placeholder?: string;
    compact?: boolean;
    /** Strg+Enter. */
    onsubmit?: () => void;
  } = $props();

  let editor = $state<RichTextEditor>();
  export const focus = () => editor?.focus();

  // In der Capture-Phase, sonst macht TipTap aus Strg+Enter vorher einen Zeilenumbruch.
  function onkeydowncapture(e: KeyboardEvent) {
    if (!onsubmit || e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    e.stopPropagation();
    onsubmit();
  }
</script>

<div class="markdown-field" class:empty={!value} role="group" aria-label={label} {onkeydowncapture}>
  <RichTextEditor bind:this={editor} {value} {onChange} {label} {placeholder} collapsedToolbar={compact} lineBreaks />
</div>

<style>
  .markdown-field { display: flex; flex-direction: column; min-height: 6.5rem; box-sizing: border-box; border: 1px solid var(--border); border-radius: 4px; overflow: hidden; resize: vertical; }
  .markdown-field:focus-within { border-color: var(--red); }
  .markdown-field :global(.editor-shell) { background: var(--surface); }
  .markdown-field :global(.editor-mount) { position: relative; max-height: 40vh; }
  /* Beim Ziehen am Griff setzt der Browser die Höhe als style-Attribut. */
  .markdown-field:global([style*='height']) :global(.editor-mount) { max-height: none; }
  .markdown-field:global([style*='height']) :global(.ProseMirror) { min-height: 100%; }
  .markdown-field :global(.ProseMirror) { min-height: 5rem; padding: 0.5rem 0.6rem; font: inherit; line-height: 1.5; box-sizing: border-box; }
  .markdown-field :global(.ProseMirror :is(h1, h2, h3)) { font-size: 1.1em; margin: 0.4rem 0 0.2rem; }
  .markdown-field :global(.ProseMirror :is(p, ul, ol)) { margin-bottom: 0.5rem; }
  .markdown-field :global(.source-ta) { min-height: 5rem; padding: 0.5rem 0.6rem; background: var(--surface); }
  .empty :global(.editor-mount)::before { content: attr(data-placeholder); position: absolute; top: 0.5rem; left: 0.65rem; color: var(--ink-muted); pointer-events: none; }
</style>
