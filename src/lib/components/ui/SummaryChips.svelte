<script lang="ts">
  import type { SummaryChip } from '$lib/services/declarationSummary';

  let { chips, limit = Infinity }: { chips: SummaryChip[]; limit?: number } = $props();

  const shown = $derived(chips.slice(0, limit));
  const rest = $derived(chips.length - shown.length);
</script>

<span class="chips">
  {#each shown as chip}
    <span class="chip {chip.tone}">{chip.text}</span>
  {/each}
  {#if rest > 0}<span class="chip note" title={chips.slice(limit).map((c) => c.text).join('\n')}>+{rest}</span>{/if}
</span>

<style>
  .chips { display: inline-flex; flex-wrap: wrap; gap: 0.25rem; min-width: 0; }
  .chip {
    font-size: 0.7rem; line-height: 1.3; padding: 0.05rem 0.4rem; border-radius: 3px;
    border: 1px solid color-mix(in srgb, currentColor 35%, var(--bg));
    background: color-mix(in srgb, currentColor 8%, var(--bg));
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%;
  }
  .choice { color: var(--steel); }
  .mech { color: var(--green); }
  .cast { color: var(--arcane); }
  .resource { color: var(--copper); }
  .note { color: var(--ink-muted); }
  .open { color: var(--gold); font-weight: 600; }
</style>
