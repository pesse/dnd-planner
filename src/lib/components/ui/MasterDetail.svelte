<script lang="ts" generics="T">
  /**
   * Liste links, gewählter Eintrag rechts. Wird der Rahmen schmal (Container-Query), steht
   * die Liste über dem Detail.
   */
  import type { Snippet } from 'svelte';

  let {
    items,
    selected = $bindable(0),
    addLabel,
    onadd,
    item,
    detail,
    sortBy,
  }: {
    items: T[];
    selected?: number;
    addLabel: string;
    onadd: () => void;
    item: Snippet<[T, number]>;
    detail: Snippet<[T, number]>;
    /** Nur die Anzeige: die gespeicherte Reihenfolge und `selected` bleiben Indizes in `items`. */
    sortBy?: (item: T) => number;
  } = $props();

  const current = $derived(Math.min(selected, items.length - 1));
  const order = $derived.by(() => {
    const idx = items.map((_, i) => i);
    return sortBy ? idx.sort((a, b) => sortBy(items[a]) - sortBy(items[b]) || a - b) : idx;
  });

  function onkeydown(e: KeyboardEvent) {
    const delta = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const pos = Math.max(0, Math.min(order.length - 1, order.indexOf(current) + delta));
    selected = order[pos];
    (e.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('.md-item')[pos]?.focus();
  }
</script>

<div class="md">
  <div class="md-list" role="listbox" tabindex="-1" {onkeydown}>
    {#each order as i (i)}
      {@const entry = items[i]}
      <button type="button" class="md-item" class:active={i === current} role="option" aria-selected={i === current}
        onclick={() => (selected = i)}>
        {@render item(entry, i)}
      </button>
    {/each}
    <button type="button" class="md-add" onclick={onadd}>{addLabel}</button>
  </div>
  <div class="md-detail">
    {#if current >= 0}
      {#key current}
        {@render detail(items[current], current)}
      {/key}
    {/if}
  </div>
</div>

<style>
  .md { display: grid; grid-template-columns: 1fr; gap: 0.75rem; }
  @container (min-width: 760px) {
    .md { grid-template-columns: 17rem 1fr; align-items: start; }
    .md-list { position: sticky; top: calc(var(--ep-header-h, 0px) + 0.5rem); max-height: calc(100vh - var(--ep-header-h, 0px) - 2rem); overflow-y: auto; }
  }
  .md-list { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .md-item {
    display: flex; flex-direction: column; gap: 0.15rem; text-align: left;
    background: none; border: none; border-left: 3px solid transparent; border-radius: 0 4px 4px 0;
    padding: 0.35rem 0.5rem; cursor: pointer; font-family: inherit; color: var(--ink); min-width: 0;
  }
  .md-item:hover { background: var(--bg-raised); }
  .md-item.active {
    background: color-mix(in srgb, var(--mef-accent, var(--arcane)) 10%, var(--bg));
    border-left-color: var(--mef-accent, var(--arcane));
  }
  .md-add {
    align-self: flex-start; margin-top: 0.4rem; background: var(--surface); border: 1px solid var(--border);
    border-radius: 4px; color: var(--ink-soft); cursor: pointer; font-family: inherit;
    font-size: 0.78rem; padding: 0.2rem 0.55rem;
  }
  .md-detail { min-width: 0; }
</style>
