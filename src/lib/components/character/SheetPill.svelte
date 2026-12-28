<script lang="ts">
  /** Liegende Kapsel: Wert im Kreis, Beschriftung daneben. */
  import './sheet.css';
  import type { Snippet } from 'svelte';

  let { value, tipHtml = '', children }: { value: string; tipHtml?: string; children: Snippet } = $props();
</script>

<div class="pill" class:has-tip={tipHtml}>
  <span class="val">{value}</span>
  <span class="lbl">{@render children()}</span>
  {#if tipHtml}<span class="tip tip-left">{@html tipHtml}</span>{/if}
</div>

<style>
  .pill {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.15rem 0.8rem 0.15rem 0.15rem;
    border: 1.5px solid var(--ink-soft);
    border-radius: 99px;
    background: var(--bg);
  }
  .val {
    flex: 0 0 auto;
    display: grid;
    place-items: center;
    min-width: 2.1rem;
    height: 2.1rem;
    border: 1.5px solid var(--ink-soft);
    border-radius: 99px;
    font-weight: 700;
  }
  .lbl { flex: 1; text-align: center; }
</style>
