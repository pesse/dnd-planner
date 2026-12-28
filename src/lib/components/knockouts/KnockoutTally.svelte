<script lang="ts" generics="K extends SharedKnockout">
  /** Wie oft und warum jeder Charakter K.O. ging. */
  import type { Snippet } from 'svelte';
  import type { SharedKnockout } from '../../schemas/knockout';
  import { tallyKnockouts } from '../../services/knockouts';

  let { knockouts, row }: { knockouts: K[]; /** Ersetzt den Text einer Zeile, etwa zum Bearbeiten. */ row?: Snippet<[K]> } = $props();

  const when = (k: K) => [k.session, k.at && new Date(k.at).toLocaleDateString('de-DE', { dateStyle: 'short' })].filter(Boolean).join(' · ');
</script>

{#each tallyKnockouts(knockouts) as t (t.character)}
  <details class="tally">
    <summary><strong class="count">{t.knockouts.length}×</strong> {t.name || 'Unbenannter Charakter'}</summary>
    <ol>
      {#each t.knockouts as k (k.id)}
        <li>
          {#if row}{@render row(k)}{:else}{k.cause || 'Grund unbekannt'}{/if}
          {#if when(k)}<span class="when">{when(k)}</span>{/if}
        </li>
      {/each}
    </ol>
  </details>
{/each}

<style>
  .tally { margin-top: 0.3rem; }
  summary { cursor: pointer; }
  .count { display: inline-block; min-width: 2.2rem; font-family: var(--font-display); font-size: 1.15rem; color: var(--red); text-align: right; }
  ol { margin: 0.2rem 0 0.4rem; padding-left: 3.6rem; }
  li { margin-bottom: 0.2rem; }
  .when { margin-left: 0.4rem; color: var(--ink-muted); font-size: 0.78rem; }
</style>
