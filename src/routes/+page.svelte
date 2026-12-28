<script lang="ts">
  import Sidebar from '$lib/components/Sidebar.svelte';
  import MarkdownEditor from '$lib/components/MarkdownEditor.svelte';
  import CharacterSheet from '$lib/components/CharacterSheet.svelte';
  import CardHost from '$lib/components/CardHost.svelte';
  import CatalogView from '$lib/components/catalog/CatalogView.svelte';
  import StartPage from '$lib/components/start/StartPage.svelte';
  import MapView from '$lib/components/battleMap/MapView.svelte';
  import HandoutView from '$lib/components/campaign/HandoutView.svelte';
  import PlaceView from '$lib/components/place/PlaceView.svelte';
  import ChronicleView from '$lib/components/chronicle/ChronicleView.svelte';
  import SessionLog from '$lib/components/chronicle/SessionLog.svelte';
  import SessionPlan from '$lib/components/session/SessionPlan.svelte';
  import ThreadView from '$lib/components/thread/ThreadView.svelte';
  import JoinedCampaignView from '$lib/components/sharing/JoinedCampaignView.svelte';
  import CampaignSharePanel from '$lib/components/sharing/CampaignSharePanel.svelte';
  import VisibilityToggle from '$lib/components/sharing/VisibilityToggle.svelte';
  import type { Visibility } from '$lib/schemas/sharing';
  import { parseFrontmatter, replaceFrontmatterVisibility } from '$lib/utils/frontmatter';
  import { parseCatalogPath } from '$lib/services/catalog/catalogTypes';
  import CharacterBadgeBar from '$lib/components/CharacterBadgeBar.svelte';
  import FileTitle from '$lib/components/ui/FileTitle.svelte';
  import LlmPanel from '$lib/components/LlmPanel.svelte';
  import StructureHint from '$lib/components/StructureHint.svelte';
  import HistoryNav from '$lib/components/HistoryNav.svelte';
  import ToastStack from '$lib/components/ToastStack.svelte';
  import UpdateDialog from '$lib/components/UpdateDialog.svelte';
  import RateLimitToast from '$lib/components/RateLimitToast.svelte';
  import UnsavedChangesDialog from '$lib/components/UnsavedChangesDialog.svelte';
  import SaveAsDialog from '$lib/components/SaveAsDialog.svelte';
  import ConfirmDialog from '$lib/components/ConfirmDialog.svelte';
  import NameDialog from '$lib/components/NameDialog.svelte';
  import EntryPeekHost from '$lib/components/EntryPeekHost.svelte';
  import ImageMarkCapture from '$lib/components/imageMarks/ImageMarkCapture.svelte';
  import ImageMarkOverview from '$lib/components/imageMarks/ImageMarkOverview.svelte';
  import { imageMarksOpen } from '$lib/stores/imageMarks';
  import ContextActionModal from '$lib/components/ContextActionModal.svelte';
  import SpellTooltip from '$lib/components/tooltips/SpellTooltip.svelte';
  import { spellRefTip } from '$lib/components/ui/spellRefLinks.svelte';
  import { ruleRefTip } from '$lib/components/ui/ruleRefLinks.svelte';
  import TextTooltip from '$lib/components/ui/TextTooltip.svelte';
  import { textTipState } from '$lib/components/ui/textTip.svelte';
  import { installTitleTips, titleTipState } from '$lib/components/titleTips.svelte';
  import { cardTypeOf } from '$lib/components/cardRegistry';
  import { actionsFor, type ContextAction } from '$lib/app/contextActions';
  import { runStartupTasks } from '$lib/app/startupTasks';
  import { deleteActiveEntry } from '$lib/app/deleteEntry';
  import { fileContent, activeFile, activeCampaign, historyState, undoContent, redoContent, replaceContent } from '$lib/stores/campaign';
  import { dragPanelWidth } from '$lib/utils/panelResize';
  import { onMount } from 'svelte';
  import CampaignPrintDialog from '$lib/components/campaign/CampaignPrintDialog.svelte';
  import KnockoutPanel from '$lib/components/knockouts/KnockoutPanel.svelte';
  import AdventureProgress from '$lib/components/campaign/AdventureProgress.svelte';
  import TemplateUpdateNotice from '$lib/components/campaign/TemplateUpdateNotice.svelte';
  import { buildPrintHtmlMarkdown } from '$lib/print/printEncounter';
  import { printHtmlDocument } from '$lib/print/printFrame';
  import { renderMarkdown } from '$lib/utils/markdown';
  import { extractActTitle } from '$lib/utils/actExtract';
  import '$lib/components/toolbar.css';

  let isPdfCharacter = $derived(
    $activeFile?.type === 'character' && !!$activeFile?.dirPath
  );

  const showCharBar = $derived(
    $activeFile?.type === 'campaign' || $activeFile?.type === 'session'
  );

  let cardType = $derived(cardTypeOf($activeFile?.type));

  const SHAREABLE_MARKDOWN = new Set(['campaign', 'act', 'session', 'world', 'notes']);
  let fileVisibility = $derived<Visibility | null>(
    $activeFile && SHAREABLE_MARKDOWN.has($activeFile.type) && $activeFile.path.startsWith('./vault/campaigns/')
      ? (parseFrontmatter($fileContent).frontmatter.visibility === 'players' ? 'players' : 'gm')
      : null,
  );
  let catalog = $derived($activeFile?.type === 'catalog' ? parseCatalogPath($activeFile.path) : null);

  let isMarkdownPrintable = $derived(
    $activeFile?.type === 'act' || $activeFile?.type === 'campaign' || $activeFile?.type === 'notes'
  );

  // Kontextsensitive KI-Aktionen für den gerade geöffneten Entity-Typ
  let contextActions = $derived(actionsFor($activeFile?.type));
  let activeContextAction = $state<ContextAction | null>(null);

  let showCampaignPrint = $state(false);

  let entryLabel = $derived.by(() => {
    if (!$activeFile) return '';
    if ($activeFile.type === 'campaign') return $activeCampaign?.name ?? '';
    const name = $activeFile.name.replace('.md', '');
    return $activeFile.type === 'act' ? extractActTitle($fileContent, name) : name;
  });

  function openPrint() {
    if ($activeFile?.type === 'campaign') { showCampaignPrint = true; return; }
    if (!$fileContent || !$activeFile) return;
    const campaign = $activeCampaign?.name ?? '';
    const docName = extractActTitle($fileContent, $activeFile.name.replace('.md', ''));
    const typeLabel: Partial<Record<string, string>> = { act: 'Akt', notes: 'Notiz' };
    const label = typeLabel[$activeFile.type] ?? $activeFile.type;
    const title = `${campaign} – ${label}: ${docName}`;
    printHtmlDocument(buildPrintHtmlMarkdown(title, renderMarkdown($fileContent)), title);
  }

  const MIN_W = 140;
  const MAX_SIDEBAR = 520;
  const MAX_LLM = 1400;

  let sidebarWidth = $state(parseInt(localStorage.getItem('sidebar-width') ?? '220'));
  let llmWidth = $state(parseInt(localStorage.getItem('llm-width') ?? '460'));

  // KI-Panel ein-/ausklappbar, standardmäßig zugeklappt.
  let llmCollapsed = $state(localStorage.getItem('llm-collapsed') !== '0');
  let llmDragging = $state(false);
  let effLlmWidth = $derived(llmCollapsed ? 0 : llmWidth);

  function toggleLlm() {
    llmCollapsed = !llmCollapsed;
    localStorage.setItem('llm-collapsed', llmCollapsed ? '1' : '0');
  }

  function startResize(side: 'sidebar' | 'llm', e: MouseEvent) {
    const sidebar = side === 'sidebar';
    if (!sidebar) llmDragging = true;
    dragPanelWidth(e, {
      start: sidebar ? sidebarWidth : llmWidth,
      min: MIN_W,
      max: sidebar ? MAX_SIDEBAR : MAX_LLM,
      invert: !sidebar, // LLM-Panel ist rechts — nach links ziehen vergrößert
      onWidth: (w) => { if (sidebar) sidebarWidth = w; else llmWidth = w; },
      ondone: () => {
        localStorage.setItem('sidebar-width', String(sidebarWidth));
        localStorage.setItem('llm-width', String(llmWidth));
        llmDragging = false;
      },
    });
  }

  onMount(runStartupTasks);
  onMount(installTitleTips);
</script>

<div class="app">
  <div class="panel-wrap" style="width: {sidebarWidth}px">
    <Sidebar />
  </div>

  <div
    class="resize-handle"
    role="separator"
    aria-label="Sidebar-Breite ändern"
    onmousedown={(e) => startResize('sidebar', e)}
  ></div>

  <div class="main">
    <div class="backdrop"></div>
    <HistoryNav />
    {#if isPdfCharacter}
      <CharacterSheet dirPath={$activeFile!.dirPath!} />
    {:else if catalog}
      <CatalogView kind={catalog.kind} group={catalog.group} />
    {:else if $activeFile?.type === 'map' || $activeFile?.type === 'mapTemplate'}
      <MapView />
    {:else if $activeFile?.type === 'handout'}
      <HandoutView path={$activeFile.path} />
    {:else if $activeFile?.type === 'place'}
      <PlaceView path={$activeFile.path} />
    {:else if $activeFile?.type === 'thread'}
      <ThreadView path={$activeFile.path} />
    {:else if $activeFile?.type === 'chronicle'}
      <ChronicleView campaignDir={$activeFile.path.replace(/\/chronicle\.json$/, '')} />
    {:else if $activeFile?.type === 'joined'}
      <JoinedCampaignView campaignId={$activeFile.path.split('/').at(-2) ?? ''} />
    {:else if cardType}
      <CardHost type={cardType} />
    {:else if !$activeFile}
      <StartPage />
    {:else}
      <div class="toolbar">
        {#if $activeFile}
          <FileTitle
            label={$activeFile.type === 'campaign' ? ($activeCampaign?.path ?? '') : $activeFile.name.replace('.md', '')}
            renamable
          />
        {/if}

        <div class="toolbar-sep"></div>
        {#each contextActions as ca}
          <button class="context-action-btn" onclick={() => (activeContextAction = ca)} title={ca.label}>
            {ca.icon} {ca.label}
          </button>
        {/each}
        {#if fileVisibility}
          <VisibilityToggle value={fileVisibility} label="Ganze Datei für Spieler" onchange={(v) => replaceContent(replaceFrontmatterVisibility($fileContent, v))} />
        {/if}
        {#if isMarkdownPrintable}
          <button class="history-btn" onclick={openPrint} title="Drucken / PDF">🖨</button>
        {/if}
        <button
          class="history-btn"
          onclick={undoContent}
          disabled={!$historyState.canUndo}
          title="Rückgängig (Ctrl+Z)"
        >↩</button>
        <button
          class="history-btn"
          onclick={redoContent}
          disabled={!$historyState.canRedo}
          title="Wiederherstellen (Ctrl+Y)"
        >↪</button>
        {#if $activeFile}
          <button class="delete-entry" onclick={() => deleteActiveEntry(entryLabel)}>🗑 Löschen</button>
        {/if}
      </div>

      {#if showCharBar}
        <CharacterBadgeBar />
      {/if}
      {#if $activeFile?.type === 'campaign' && $activeCampaign}
        <TemplateUpdateNotice campaignPath={$activeCampaign.path} />
        <AdventureProgress campaignPath={$activeCampaign.path} />
        <KnockoutPanel campaignPath={$activeCampaign.path} />
        <CampaignSharePanel campaignPath={$activeCampaign.path} campaignName={$activeCampaign.name} />
      {/if}

      <StructureHint />
      {#if $activeFile?.type === 'session'}
        <SessionPlan sessionPath={$activeFile.path} />
        <SessionLog sessionPath={$activeFile.path} />
      {/if}

      <div class="content">
        <MarkdownEditor />
      </div>
    {/if}
  </div>

  <div
    class="resize-handle"
    class:hidden={llmCollapsed}
    role="separator"
    aria-label="LLM-Panel-Breite ändern"
    onmousedown={(e) => startResize('llm', e)}
  ></div>

  <div
    class="panel-wrap llm-wrap"
    class:no-transition={llmDragging}
    style="width: {effLlmWidth}px"
  >
    <LlmPanel />
  </div>

  <button
    class="llm-toggle"
    class:no-transition={llmDragging}
    style="right: {effLlmWidth}px"
    onclick={toggleLlm}
    title={llmCollapsed ? 'KI-Panel öffnen' : 'KI-Panel schließen'}
    aria-label={llmCollapsed ? 'KI-Panel öffnen' : 'KI-Panel schließen'}
  >{llmCollapsed ? '✦' : '›'}</button>
</div>

<SpellTooltip spell={spellRefTip.spell} x={spellRefTip.x} y={spellRefTip.y} />
<TextTooltip text={textTipState.text} x={textTipState.x} y={textTipState.y} />
<TextTooltip plain text={titleTipState.text} x={titleTipState.x} y={titleTipState.y} />
<TextTooltip text={ruleRefTip.text} x={ruleRefTip.x} y={ruleRefTip.y} />
<ToastStack />
<UpdateDialog />
<RateLimitToast />
<EntryPeekHost />
<UnsavedChangesDialog />
<SaveAsDialog />
{#if $imageMarksOpen}
  <ImageMarkOverview onclose={() => imageMarksOpen.set(false)} />
{/if}
<ConfirmDialog />
<NameDialog />
<ImageMarkCapture />
{#if activeContextAction}
  <ContextActionModal action={activeContextAction} onclose={() => (activeContextAction = null)} />
{/if}
{#if showCampaignPrint && $activeCampaign}
  <CampaignPrintDialog
    campaignPath={$activeCampaign.path}
    campaignName={$activeCampaign.name}
    onclose={() => (showCampaignPrint = false)}
  />
{/if}

<style>
  :global(*, *::before, *::after) {
    box-sizing: border-box;
  }

  :global(body) {
    margin: 0;
    padding: 0;
    background: var(--bg);
    font-family: Inter, system-ui, sans-serif;
  }

  .app {
    display: flex;
    height: 100vh;
    overflow: hidden;
    position: relative;
  }

  .panel-wrap {
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
  }

  .resize-handle {
    width: 4px;
    flex-shrink: 0;
    background: var(--surface);
    cursor: col-resize;
    transition: background 0.15s;
    position: relative;
    z-index: 10;
  }

  .resize-handle:hover,
  .resize-handle:active {
    background: var(--red);
  }

  .resize-handle.hidden {
    display: none;
  }

  /* KI-Panel: weiche Breiten-Transition beim Auf-/Zuklappen */
  .llm-wrap {
    transition: width 0.2s ease;
  }
  .llm-wrap.no-transition {
    transition: none;
  }

  /* Lasche am linken Rand des KI-Panels zum Auf-/Zuklappen */
  .llm-toggle {
    position: absolute;
    top: 50%;
    z-index: 20;
    width: 24px;
    height: 80px;
    transform: translateY(-50%);
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--bg-panel);
    color: var(--ink-muted);
    border: 1px solid var(--surface);
    border-right: none;
    border-radius: 8px 0 0 8px;
    cursor: pointer;
    font-size: 1.05rem;
    line-height: 1;
    box-shadow: -2px 0 6px rgba(0, 0, 0, 0.15);
    transition: right 0.2s ease, color 0.1s, background 0.1s;
  }
  .llm-toggle.no-transition {
    transition: color 0.1s, background 0.1s;
  }
  .llm-toggle:hover {
    color: var(--red);
    background: var(--surface);
  }

  .main {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    position: relative;
  }

  /* Über den Inhalten statt darunter: Bogen, Karten und Editor haben deckende Flächen. */
  .backdrop {
    position: absolute;
    inset: 0;
    background: url('/branding/background-color-v2.webp') center / cover no-repeat;
    mix-blend-mode: multiply;
    opacity: 0.45;
    pointer-events: none;
    z-index: 1;
  }

  .history-btn {
    font-size: 1rem;
    padding: 0.25rem 0.5rem;
  }

  .history-btn:disabled {
    opacity: 0.3;
    cursor: not-allowed;
  }

  .context-action-btn {
    font-size: 0.8rem;
    padding: 0.25rem 0.7rem;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 4px;
    color: var(--ink-soft);
    cursor: pointer;
    font-family: inherit;
    white-space: nowrap;
  }
  .context-action-btn:hover {
    border-color: var(--red);
    color: var(--red);
  }

  .content {
    flex: 1;
    display: flex;
    min-height: 0;
    overflow: hidden;
  }
</style>
