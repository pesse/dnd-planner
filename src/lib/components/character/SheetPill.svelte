<script lang="ts">
  /** Liegende Kapsel: Wert im Kreis, Beschriftung daneben. */
  import './sheet.css';
  import type { Snippet } from 'svelte';

  let { value, tipHtml = '', pressed = false, onclick, onroll, children }: {
    value: string;
    tipHtml?: string;
    /** Mit `onclick` ist der Kreis ein Schalter. */
    pressed?: boolean;
    onclick?: () => void;
    onroll?: () => void;
    children: Snippet;
  } = $props();
</script>

<div class="pill" class:has-tip={tipHtml}>
  {#if onclick}<button type="button" class="val" aria-label="Umschalten" aria-pressed={pressed} title={pressed ? 'Ausgeben' : 'Erhalten'} {onclick}>{value}</button>
  {:else if onroll}<button type="button" class="val roll" title="Würfeln" onclick={onroll}>{value}</button>
  {:else}<span class="val">{value}</span>{/if}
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
  button.val { padding: 0; background: none; color: var(--arcane); font-size: 1.1rem; cursor: pointer; }
  button.roll { color: inherit; font-size: inherit; }
  button.val:hover { background: var(--surface); }
  .lbl { flex: 1; text-align: center; }
</style>
