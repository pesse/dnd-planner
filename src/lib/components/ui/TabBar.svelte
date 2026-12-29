<script lang="ts" generics="T extends string">
  /** Reiter mit Unterstrich, wie in den Karten- und Charakter-Editoren. */
  let { tabs, active, label, onselect }: {
    tabs: { id: T; label: string; count?: number }[];
    active: T;
    /** Für Screenreader. */
    label: string;
    onselect: (id: T) => void;
  } = $props();
</script>

<div class="tab-bar" role="tablist" aria-label={label}>
  {#each tabs as t (t.id)}
    <button type="button" role="tab" aria-selected={active === t.id} class:active={active === t.id} onclick={() => onselect(t.id)}>
      {t.label}{#if t.count}<span class="count">{t.count}</span>{/if}
    </button>
  {/each}
</div>

<style>
  .tab-bar { display: flex; flex-wrap: wrap; border-bottom: 1px solid var(--border); }
  button { display: inline-flex; align-items: center; gap: 0.35rem; margin-bottom: -1px; padding: 0.4rem 0.85rem; background: transparent; border: none; border-bottom: 2px solid transparent; color: var(--ink-muted); font: inherit; font-size: 0.9rem; cursor: pointer; transition: color 0.1s, border-color 0.1s; }
  button:hover { color: var(--ink); }
  .active { color: var(--red); border-bottom-color: var(--red); }
  .count { font-size: 0.75rem; opacity: 0.75; }
</style>
