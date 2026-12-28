<script lang="ts">
  /** Ein Vorrat zum Verbrauchen: Kreise, bei großen Mengen eine Zahl. */
  import './sheet.css';
  import { textTip } from '../ui/textTip.svelte';
  import SheetNumber from './SheetNumber.svelte';
  import SheetPips from './SheetPips.svelte';

  let { label, name = '', left, max, onchange }: {
    label: string;
    /** Kurzbeschriftung über den Kreisen. */
    name?: string;
    left: number;
    max: number;
    onchange: (left: number) => void;
  } = $props();

  /** Darüber zählt niemand mehr Punkte ab. */
  const MAX_DOTS = 10;
</script>

<div class="stock">
  {#if name}<span class="lbl" use:textTip={`${label}: ${left} von ${max}`}>{name}</span>{/if}
  {#if max <= MAX_DOTS}<SheetPips {label} value={left} {max} {onchange} />
  {:else}
    <span class="count"><SheetNumber {label} value={String(left)} {max} steps size="2rem" onchange={(v) => onchange(Number(v) || 0)} /> / {max}</span>
  {/if}
</div>

<style>
  .stock { text-align: center; }
  .lbl { display: block; cursor: help; }
  .count { font-weight: 700; white-space: nowrap; }
</style>
