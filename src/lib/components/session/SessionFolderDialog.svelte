<script lang="ts">
  /** Spielmappe einer Session: Vorschau und Druck, für die Spielleitung oder für die Spieler. */
  import { printHtmlDocument } from '../../print/printFrame';
  import { buildGmFolderHtml, buildPlayerHtml, mapsWithoutPlayerImage, playerPages } from '../../print/session/folder';
  import { loadFolderData, type FolderData } from '../../services/sessionPlan';
  import { vaultFileUrl } from '../../services/battleMap/mapFiles';
  import type { SessionPlan } from '../../schemas/sessionPlan';
  import Modal from '../ui/Modal.svelte';
  import PrintPreview from '../print/PrintPreview.svelte';

  let { campaignDir, title, plan, onclose }: { campaignDir: string; title: string; plan: SessionPlan; onclose: () => void } = $props();

  let data = $state<FolderData | null>(null);
  let urls = $state<Record<string, string>>({});
  let error = $state('');
  let audience = $state<'gm' | 'players'>('gm');
  let zoom = $state(0.6);

  void (async () => {
    try {
      const loaded = await loadFolderData(campaignDir, title, plan);
      const paths = playerPages(loaded).map((p) => p.imagePath).filter(Boolean);
      urls = Object.fromEntries(await Promise.all(paths.map(async (p) => [p, await vaultFileUrl(p)] as const)));
      data = loaded;
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  })();

  const pages = $derived(data ? playerPages(data) : []);
  const missing = $derived(data ? mapsWithoutPlayerImage(data) : []);
  const html = $derived(!data ? '' : audience === 'gm' ? buildGmFolderHtml(data) : buildPlayerHtml(title, pages, (p) => urls[p] ?? ''));
</script>

<Modal title="Spielmappe — {title}" label="Spielmappe" draggable={false} width="min(1180px, 96vw)" maxHeight="92vh" {onclose}>
  <div class="body">
    <aside>
      <label><input type="radio" bind:group={audience} value="gm" /> Für die Spielleitung</label>
      <label><input type="radio" bind:group={audience} value="players" /> Für die Spieler</label>
      {#if error}
        <p class="error">{error}</p>
      {:else if !data}
        <p class="hint">Lade …</p>
      {:else if audience === 'players'}
        <p class="hint">{pages.length === 1 ? 'Eine Seite' : `${pages.length} Seiten`}: Handouts und Spielerfassungen der Karten.</p>
        {#if missing.length}
          <p class="hint">Ohne Spielerfassung, daher nicht dabei: {missing.join(', ')}</p>
        {/if}
      {/if}
    </aside>
    <PrintPreview {html} {zoom} margin={{ x: 20, y: 20 }} />
  </div>
  <div class="bar">
    <label class="zoom">Zoom <input type="range" min="0.3" max="1.2" step="0.05" bind:value={zoom} /></label>
    <button class="primary" disabled={!data} onclick={() => printHtmlDocument(html, `${title} – ${audience === 'gm' ? 'Spielmappe' : 'Spieler'}`)}>
      Drucken / Als PDF speichern
    </button>
  </div>
</Modal>

<style>
  .body {
    display: flex;
    gap: 0.9rem;
    min-height: 0;
    flex: 1;
  }
  aside {
    width: 15rem;
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  label {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    cursor: pointer;
  }
  .hint {
    color: var(--ink-muted);
    font-size: 0.85rem;
  }
  .error {
    color: var(--danger);
  }
  .bar {
    display: flex;
    align-items: center;
    gap: 1rem;
    border-top: 1px solid var(--surface);
    padding-top: 0.7rem;
  }
  .zoom {
    font-size: 0.8rem;
    color: var(--ink-muted);
  }
  .primary {
    margin-left: auto;
    background: var(--arcane);
    color: var(--bg);
    border: none;
    border-radius: 4px;
    padding: 0.45rem 0.9rem;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }
  .primary:disabled {
    opacity: 0.5;
    cursor: default;
  }
</style>
