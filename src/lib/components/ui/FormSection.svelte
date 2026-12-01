<script lang="ts">
  /** Abschnitt eines Bibliotheks-Formulars: Trennlinie, Überschrift, Hinweiszeile. */
  import { untrack, type Snippet } from 'svelte';

  let {
    title,
    divider = true,
    gap = '0.35rem',
    hint,
    children,
    collapsed,
  }: {
    title?: string;
    divider?: boolean;
    gap?: string;
    hint?: Snippet;
    children: Snippet;
    /** Gesetzt = einklappbar, mit diesem Anfangszustand. */
    collapsed?: boolean;
  } = $props();

  let closed = $state(untrack(() => collapsed ?? false));
</script>

{#if divider}<div class="divider"></div>{/if}
<div class="section" style="--section-gap: {gap}">
  {#if title && collapsed !== undefined}
    <button type="button" class="section-title toggle" aria-expanded={!closed} onclick={() => (closed = !closed)}>
      <span class="caret">{closed ? '▸' : '▾'}</span>{title}{#if closed}<span class="empty">leer</span>{/if}
    </button>
  {:else if title}<div class="section-title">{title}</div>{/if}
  {#if !closed}
    {#if hint}<p class="section-hint">{@render hint()}</p>{/if}
    {@render children()}
  {/if}
</div>

<style>
  .divider {
    height: 2px;
    background: linear-gradient(to right, var(--bg-raised), var(--mef-accent, var(--arcane)) 55%);
    margin: 0.6rem 0; border-radius: 1px;
  }

  .section { display: flex; flex-direction: column; gap: var(--section-gap); }
  .section-title {
    font-size: 1rem; font-weight: 700; color: var(--mef-accent, var(--arcane));
    margin: 0 0 0.3rem; font-variant: small-caps;
    border-bottom: 1px solid var(--mef-accent, var(--arcane)); padding-bottom: 0.15rem;
  }
  .toggle {
    display: flex; align-items: baseline; gap: 0.35rem; width: 100%; text-align: left; cursor: pointer;
    background: none; border-top: none; border-left: none; border-right: none; font-family: inherit;
  }
  .caret { font-size: 0.75rem; }
  .empty { font-size: 0.72rem; font-weight: 400; font-variant: normal; color: var(--ink-muted); margin-left: auto; }
  .section-hint { font-size: 0.75rem; color: var(--ink-muted); font-style: italic; margin: 0 0 0.2rem; }
</style>
