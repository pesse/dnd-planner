<script lang="ts">
  /** Figuren im Spiel-Tab: die an den Orten dieser Karte als Spickkarten, dazu eine neue in Sekunden. */
  import PanelSection from './PanelSection.svelte';
  import NpcCheatCard from '../npc/NpcCheatCard.svelte';
  import type { MapEditor } from '../../services/battleMap/mapEditor.svelte';
  import { createQuickNpc, listNpcs, type NpcEntry } from '../../services/npcs';
  import { invalidateVault } from '../../stores/campaign';

  let { editor, campaignDir }: { editor: MapEditor; campaignDir: string } = $props();

  let npcs = $state<NpcEntry[]>([]);
  let name = $state('');
  let sentence = $state('');

  const refs = $derived(new Set((editor.map?.tokens ?? []).map((t) => t.place).filter(Boolean)));
  const here = $derived(npcs.filter((n) => n.npc.places.some((p) => refs.has(p))));

  async function load() {
    npcs = await listNpcs(campaignDir);
  }

  $effect(() => {
    void campaignDir;
    void load();
  });

  async function create() {
    if (!name.trim()) return;
    await createQuickNpc(campaignDir, name, sentence);
    name = '';
    sentence = '';
    invalidateVault();
    await load();
  }
</script>

<PanelSection title="Figuren">
  {#snippet actions()}
    <button class="reload" title="Neu laden" aria-label="Figuren neu laden" onclick={load}>⟳</button>
  {/snippet}
  <div class="cards">
    {#each here as entry (entry.path)}
      <NpcCheatCard {entry} {campaignDir} />
    {:else}
      <p class="empty">Keine Figur an den Orten dieser Karte.</p>
    {/each}
  </div>
  <div class="quick">
    <input bind:value={name} placeholder="Neue Figur …" aria-label="Name der neuen Figur" onkeydown={(e) => e.key === 'Enter' && create()} />
    {#if name.trim()}
      <input bind:value={sentence} placeholder="in einem Satz" aria-label="Die Figur in einem Satz" onkeydown={(e) => e.key === 'Enter' && create()} />
    {/if}
  </div>
</PanelSection>

<style>
  .cards {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    margin-bottom: 0.4rem;
  }
  .empty {
    margin: 0;
    color: var(--ink-muted);
    font-size: 0.8rem;
  }
  .quick {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .quick input {
    width: 100%;
    box-sizing: border-box;
    font-size: 0.82rem;
  }
  .reload {
    padding: 0 0.3rem;
    border: none;
    background: none;
    cursor: pointer;
  }
</style>
