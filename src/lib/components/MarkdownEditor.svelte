<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { get } from 'svelte/store';
  import { Editor } from '@tiptap/core';
  import StarterKit from '@tiptap/starter-kit';
  import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
  import { Markdown } from 'tiptap-markdown';
  import { invoke } from '@tauri-apps/api/core';
  import { fileContent, activeFile, historyState, undoContent, redoContent } from '../stores/campaign';
  import { openVaultLink } from '../app/vaultLinks';
  import { parseFrontmatter } from '../utils/frontmatter';
  import { SectionMarks, currentSectionMark, toggleSectionMark } from './sharing/sectionMarks';
  import './editor.css';

  let editorEl: HTMLElement | null = null;
  let editor = $state<Editor | null>(null);

  // tiptap-markdown (v0.9) ist für TipTap v2 geschrieben, seine Storage-Augmentation greift
  // unter @tiptap/core v3 nicht — ein typisierter Zugriff statt verstreuter any-Casts.
  function markdownStorage(ed: Editor): { getMarkdown(): string } {
    return (ed.storage as unknown as { markdown: { getMarkdown(): string } }).markdown;
  }

  let saveStatus = $state<'saved' | 'saving' | 'unsaved'>('saved');
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let showSource = $state(false);
  let sourceValue = $state('');

  let tick = $state(0);

  // Frontmatter bleibt aus dem TipTap-Inhalt heraus und wird beim Speichern wieder
  // vorangestellt.
  let rawFrontmatterBlock = ''; // der "---...---\n"-Block (leer wenn kein Frontmatter)
  let lastBody = '';             // letzter Körper (ohne Frontmatter) im Editor

  function splitFull(content: string): { block: string; body: string } {
    const { rawBlock, body } = parseFrontmatter(content);
    return { block: rawBlock, body };
  }

  function onLinkClick(e: MouseEvent) {
    const anchor = (e.target as HTMLElement | null)?.closest?.('a') as HTMLAnchorElement | null;
    if (!anchor) return;
    // Bei aufgezogener Auswahl nicht navigieren — der Nutzer markiert den Link, um ihn
    // zu bearbeiten.
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) return;
    const href = anchor.getAttribute('href');
    if (!href) return;
    e.preventDefault();
    const fromPath = get(activeFile)?.path ?? '';
    void openVaultLink(href, fromPath).then((handled) => {
      if (!handled && /^https?:\/\//i.test(href)) window.open(href, '_blank', 'noopener');
    });
  }

  function openLinkEditor() {
    if (!editor) return;
    linkUrlValue = (editor.getAttributes('link').href as string) ?? '';
    showLinkInput = true;
  }

  function applyLink() {
    if (!editor) { showLinkInput = false; return; }
    const url = linkUrlValue.trim();
    const chain = editor.chain().focus();
    if (!url) {
      chain.extendMarkRange('link').unsetLink().run();
    } else if (editor.state.selection.empty && !editor.isActive('link')) {
      chain.insertContent({ type: 'text', text: url, marks: [{ type: 'link', attrs: { href: url } }] }).run();
    } else {
      chain.extendMarkRange('link').setLink({ href: url }).run();
    }
    showLinkInput = false;
    linkUrlValue = '';
  }

  function cancelLinkEditor() {
    showLinkInput = false;
    linkUrlValue = '';
  }

  function onLinkInputKey(e: KeyboardEvent) {
    if (e.key === 'Enter')  { e.preventDefault(); applyLink(); }
    if (e.key === 'Escape') { e.preventDefault(); cancelLinkEditor(); }
  }

  function toFull(body: string): string {
    return rawFrontmatterBlock ? rawFrontmatterBlock + body : body;
  }

  let isBold       = $derived(tick >= 0 && (editor?.isActive('bold') ?? false));
  let isItalic     = $derived(tick >= 0 && (editor?.isActive('italic') ?? false));
  let isStrike     = $derived(tick >= 0 && (editor?.isActive('strike') ?? false));
  let isH1         = $derived(tick >= 0 && (editor?.isActive('heading', { level: 1 }) ?? false));
  let isH2         = $derived(tick >= 0 && (editor?.isActive('heading', { level: 2 }) ?? false));
  let isH3         = $derived(tick >= 0 && (editor?.isActive('heading', { level: 3 }) ?? false));
  let isBullet     = $derived(tick >= 0 && (editor?.isActive('bulletList') ?? false));
  let isOrdered    = $derived(tick >= 0 && (editor?.isActive('orderedList') ?? false));
  let isBlockquote = $derived(tick >= 0 && (editor?.isActive('blockquote') ?? false));
  let isCode       = $derived(tick >= 0 && (editor?.isActive('code') ?? false));
  let isCodeBlock  = $derived(tick >= 0 && (editor?.isActive('codeBlock') ?? false));
  let isTable      = $derived(tick >= 0 && (editor?.isActive('table') ?? false));
  let isLink       = $derived(tick >= 0 && (editor?.isActive('link') ?? false));
  let sectionMark  = $derived(tick >= 0 && editor ? currentSectionMark(editor) : undefined);

  let showLinkInput = $state(false);
  let linkUrlValue = $state('');

  onMount(() => {
    const { block, body } = splitFull($fileContent);
    rawFrontmatterBlock = block;
    lastBody = body;

    const ed = new Editor({
      element: editorEl!,
      extensions: [
        // `openOnClick: false`, damit `onLinkClick` intern navigiert statt die Webview auf
        // die relative URL umzuleiten; ohne `isAllowedUri` verwirft TipTap v3 schemalose
        // relative Links (world/dorf.md) schon beim Parsen und die Link-Mark ginge verloren.
        StarterKit.configure({ link: { openOnClick: false, isAllowedUri: () => true } }),
        Table.configure({ resizable: true }),
        TableRow,
        TableHeader,
        TableCell,
        Markdown.configure({ html: false, transformPastedText: true }),
        SectionMarks,
      ],
      content: body,
      editorProps: {
        attributes: { spellcheck: 'false' },
        handleKeyDown: (_view, e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === 's') {
            e.preventDefault();
            if (debounceTimer) clearTimeout(debounceTimer);
            save(toFull(lastBody));
            return true;
          }
          if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 'z' && $historyState.canUndo) {
            e.preventDefault(); undoContent(); return true;
          }
          if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.shiftKey && e.key === 'z')) && $historyState.canRedo) {
            e.preventDefault(); redoContent(); return true;
          }
          return false;
        },
      },
      onUpdate: ({ editor: ed }) => {
        const body = markdownStorage(ed).getMarkdown();
        if (body === lastBody) return;
        lastBody = body;
        const full = toFull(body);
        fileContent.set(full);
        saveStatus = 'unsaved';
        scheduleAutoSave(full);
      },
      // Microtask, weil eine während Sveltes Update-Flush ausgelöste Transaktion (Blur beim
      // Unmount durch Link-Navigation) sonst `state_unsafe_mutation` wirft.
      onSelectionUpdate: () => { queueMicrotask(() => { if (editor) tick++; }); },
      onTransaction:    () => { queueMicrotask(() => { if (editor) tick++; }); },
    });

    editor = ed;

    editorEl!.addEventListener('click', onLinkClick);

    const unsubscribe = fileContent.subscribe((content) => {
      const { block, body } = splitFull(content);
      if (body === lastBody && block === rawFrontmatterBlock) return;
      rawFrontmatterBlock = block;
      lastBody = body;
      ed.commands.setContent(body, { emitUpdate: false });
      if (showSource) sourceValue = content;
      tick++;
    });

    return () => {
      editorEl?.removeEventListener('click', onLinkClick);
      unsubscribe();
      ed.destroy();
      editor = null;
    };
  });

  const MARKDOWN_TYPES = new Set(['campaign', 'act', 'session', 'npc', 'world', 'notes']);

  async function save(content: string) {
    const file = $activeFile;
    if (!file?.path || !MARKDOWN_TYPES.has(file.type)) return;
    try {
      saveStatus = 'saving';
      await invoke('write_file_content', { path: file.path, content });
      saveStatus = 'saved';
    } catch {
      saveStatus = 'unsaved';
    }
  }

  function scheduleAutoSave(content: string) {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => save(content), 800);
  }

  onDestroy(() => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = null;
  });

  function toggleSource() {
    if (!showSource) {
      sourceValue = toFull(editor ? markdownStorage(editor).getMarkdown() : lastBody);
    } else {
      if (editor) {
        const { block, body } = splitFull(sourceValue);
        rawFrontmatterBlock = block;
        lastBody = body;
        const full = toFull(body);
        editor.commands.setContent(body);
        fileContent.set(full);
        saveStatus = 'unsaved';
        scheduleAutoSave(full);
      }
      requestAnimationFrame(() => editor?.commands.focus());
    }
    showSource = !showSource;
  }

  function handleSourceInput(e: Event) {
    sourceValue = (e.currentTarget as HTMLTextAreaElement).value;
    const { block, body } = splitFull(sourceValue);
    rawFrontmatterBlock = block;
    lastBody = body;
    fileContent.set(sourceValue);
    saveStatus = 'unsaved';
    scheduleAutoSave(sourceValue);
  }

  function handleSourceKeydown(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      if (debounceTimer) clearTimeout(debounceTimer);
      save(sourceValue);
    }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 'z' && $historyState.canUndo) {
      e.preventDefault(); undoContent();
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.shiftKey && e.key === 'z')) && $historyState.canRedo) {
      e.preventDefault(); redoContent();
    }
  }
</script>

<div class="editor-shell">
  <div class="toolbar">
    {#if !showSource}
      <button class="tb" class:on={isBold}       onclick={() => editor?.chain().focus().toggleBold().run()}           title="Fett (Strg+B)"><b>B</b></button>
      <button class="tb" class:on={isItalic}     onclick={() => editor?.chain().focus().toggleItalic().run()}         title="Kursiv (Strg+I)"><em>I</em></button>
      <button class="tb" class:on={isStrike}     onclick={() => editor?.chain().focus().toggleStrike().run()}         title="Durchgestrichen"><s>S</s></button>
      <div class="tb-sep"></div>
      <button class="tb" class:on={isH1}         onclick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()} title="H1">H1</button>
      <button class="tb" class:on={isH2}         onclick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()} title="H2">H2</button>
      <button class="tb" class:on={isH3}         onclick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()} title="H3">H3</button>
      <div class="tb-sep"></div>
      <button class="tb" class:on={isBullet}     onclick={() => editor?.chain().focus().toggleBulletList().run()}     title="Liste">•</button>
      <button class="tb mono" class:on={isOrdered}   onclick={() => editor?.chain().focus().toggleOrderedList().run()}   title="Numm. Liste">1.</button>
      <div class="tb-sep"></div>
      <button class="tb" class:on={isBlockquote} onclick={() => editor?.chain().focus().toggleBlockquote().run()}     title="Zitat">❝</button>
      <button class="tb mono" class:on={isCode}      onclick={() => editor?.chain().focus().toggleCode().run()}           title="Inline-Code">`</button>
      <button class="tb mono" class:on={isCodeBlock} onclick={() => editor?.chain().focus().toggleCodeBlock().run()}      title="Code-Block">```</button>
      <div class="tb-sep"></div>
      <button class="tb" onclick={() => editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} title="Tabelle einfügen (3×3)">▦</button>
      {#if isTable}
        <button class="tb mono" onclick={() => editor?.chain().focus().addColumnAfter().run()} title="Spalte rechts einfügen">Sp+</button>
        <button class="tb mono" onclick={() => editor?.chain().focus().deleteColumn().run()}   title="Spalte löschen">Sp−</button>
        <button class="tb mono" onclick={() => editor?.chain().focus().addRowAfter().run()}     title="Zeile darunter einfügen">Ze+</button>
        <button class="tb mono" onclick={() => editor?.chain().focus().deleteRow().run()}       title="Zeile löschen">Ze−</button>
        <button class="tb" onclick={() => editor?.chain().focus().toggleHeaderRow().run()}      title="Kopfzeile umschalten">⤒</button>
        <button class="tb" onclick={() => editor?.chain().focus().deleteTable().run()}          title="Tabelle löschen">▦✕</button>
      {/if}
      <div class="tb-sep"></div>
      <button class="tb" class:on={isLink} onclick={openLinkEditor} title="Link einfügen/bearbeiten (leeres Feld übernehmen = entfernen)">🔗</button>
      {#if $activeFile?.path.startsWith('./vault/campaigns/')}
        <div class="tb-sep"></div>
        <button class="tb section-btn players" class:on={sectionMark === 'spieler'} disabled={sectionMark === undefined} onclick={() => editor && toggleSectionMark(editor, 'spieler')} title="Diesen Abschnitt samt Unterabschnitten für Spieler freigeben (Überschrift mit {'{spieler}'})">👁 Spieler</button>
        <button class="tb section-btn gm" class:on={sectionMark === 'sl'} disabled={sectionMark === undefined} onclick={() => editor && toggleSectionMark(editor, 'sl')} title="Diesen Abschnitt nur für die Spielleitung, auch in einer freigegebenen Datei (Überschrift mit {'{sl}'})">Nur SL</button>
      {/if}
    {/if}

    <div class="tb-flex"></div>

    <span class="save-indicator" class:unsaved={saveStatus === 'unsaved'} class:saving={saveStatus === 'saving'}>
      {saveStatus === 'saving' ? 'Speichert…' : saveStatus === 'unsaved' ? '●' : ''}
    </span>
    <button class="source-btn" class:active={showSource} onclick={toggleSource}>Quelle</button>
  </div>

  {#if showLinkInput}
    <div class="link-edit-row">
      <span class="link-edit-label">🔗 Link-Ziel</span>
      <input
        class="link-edit-input"
        bind:value={linkUrlValue}
        placeholder="z.B. world/ort.md oder https://…"
        onkeydown={onLinkInputKey}
        autofocus
      />
      <button class="confirm-btn" onclick={applyLink} title="Übernehmen (leer = entfernen)">✓</button>
      <button class="confirm-btn cancel" onclick={cancelLinkEditor} title="Abbrechen">✕</button>
    </div>
  {/if}

  <div bind:this={editorEl} class="editor-mount" class:hidden={showSource}></div>

  {#if showSource}
    <textarea
      class="source-ta"
      value={sourceValue}
      oninput={handleSourceInput}
      onkeydown={handleSourceKeydown}
      spellcheck="false"
    ></textarea>
  {/if}
</div>
