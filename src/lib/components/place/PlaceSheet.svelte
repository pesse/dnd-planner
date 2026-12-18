<script lang="ts">
  /** Das Ortsblatt zum Leiten: Hinweise, Vorlesetext und die übrigen Abschnitte, leere fallen weg. */
  import type { Snippet } from 'svelte';
  import Markdown from '../ui/Markdown.svelte';
  import { PLACE_SECTIONS, type Place, type PlaceSectionField } from '../../schemas/place';

  let { place, sectionActions }: { place: Place; sectionActions?: Snippet<[PlaceSectionField]> } = $props();

  const sections = $derived(PLACE_SECTIONS.filter((s) => place[s.field].trim()));
  const hints = $derived(place.hints.filter((h) => h.trim()));
</script>

<div class="place-sheet">
  {#if hints.length}
    <aside class="hints" aria-label="Hinweise aus der Vorlage">
      {#each hints as hint, i (i)}
        <div class="hint"><Markdown source={hint} /></div>
      {/each}
    </aside>
  {/if}
  {#each sections as section (section.field)}
    <section class={section.field}>
      <header>
        <h3>{section.label}</h3>
        {@render sectionActions?.(section.field)}
      </header>
      <Markdown source={place[section.field]} />
    </section>
  {:else}
    {#if !hints.length}<p class="empty">Noch nichts eingetragen.</p>{/if}
  {/each}
</div>

<style>
  .place-sheet {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  h3 {
    flex: 1;
    margin: 0 0 0.25rem;
    font-family: var(--font-display);
    font-size: 0.95rem;
    color: var(--red);
  }
  .readAloud :global(.md) {
    padding: 0.5rem 0.75rem;
    border-left: 3px solid var(--red);
    background: var(--bg-deep);
    font-style: italic;
  }
  .hints {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  .hint {
    padding: 0.35rem 0.6rem;
    border: 1px dashed var(--border);
    border-radius: 4px;
    font-size: 0.85rem;
    color: var(--ink-soft);
  }
  .hint::before {
    content: 'Vorlage';
    display: block;
    font-size: 0.7rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--ink-muted);
  }
  .empty {
    color: var(--ink-muted);
  }
</style>
