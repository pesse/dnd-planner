<script lang="ts">
  /** Zeigt eine Szene des Monsters groß im Spielerfenster, über der Karte. */
  import type { Monster } from '../../../schemas/types';
  import { monsterArtSlug } from '../../../libraries/libraryArt';
  import { loadEntryArt } from '../../../services/art/libraryEntryArt';
  import { hideHandout, isShownImage, showHandout } from '../../../services/handouts/playerHandout.svelte';

  let { monster, name }: { monster: Monster; name: string } = $props();

  let scenes = $state<string[]>([]);

  $effect(() => {
    const slug = monsterArtSlug(monster);
    let live = true;
    scenes = [];
    void loadEntryArt('monster', slug).then((urls) => { if (live) scenes = urls; });
    return () => { live = false; };
  });

  function toggle(url: string) {
    if (isShownImage(url)) hideHandout();
    else void showHandout({ name, imageUrl: url });
  }
</script>

{#if scenes.length}
  <div class="present">
    {#each scenes as url, i (url)}
      <button class:on={isShownImage(url)} title="Szenenbild groß im Spielerfenster zeigen" onclick={() => toggle(url)}>
        {isShownImage(url) ? 'Ausblenden' : scenes.length > 1 ? `Szene ${i + 1} zeigen` : 'Den Spielern zeigen'}
      </button>
    {/each}
  </div>
{/if}

<style>
  .present {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }
  button {
    flex: 1;
    padding: 0.25rem 0.5rem;
    font-size: 0.78rem;
    background: var(--bg-raised);
    border: 1px solid var(--border);
    border-radius: 4px;
    color: var(--ink-soft);
    cursor: pointer;
  }
  button.on {
    background: var(--red-fill);
    border-color: var(--red-fill);
    color: var(--on-red-fill);
  }
</style>
