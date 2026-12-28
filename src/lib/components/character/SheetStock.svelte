<script lang="ts">
  /** Ein Vorrat zum Verbrauchen: Kreise, bei großen Mengen eine Zahl. */
  import './sheet.css';
  import { textTip } from '../ui/textTip.svelte';
  import SheetNumber from './SheetNumber.svelte';
  import SheetPips from './SheetPips.svelte';

  let { label, name = '', left, max, spend, onchange }: {
    label: string;
    /** Kurzbeschriftung über den Kreisen. */
    name?: string;
    left: number;
    max: number;
    /** Verbrauchen löst mehr aus als Herunterzählen; `blocked` nennt, warum es gerade nicht geht. */
    spend?: { title: string; blocked: string; run: () => void };
    onchange: (left: number) => void;
  } = $props();

  /** Darüber zählt niemand mehr Punkte ab. */
  const MAX_DOTS = 10;
</script>

<div class="stock">
  {#if name}<span class="lbl" use:textTip={`${label}: ${left} von ${max}`}>{name}</span>{/if}
  {#if max <= MAX_DOTS}<SheetPips {label} value={left} {max} {onchange} offTitle={spend && (spend.blocked || spend.title)} offBlocked={!!spend?.blocked} onspend={spend?.run} />
  {:else}
    <span class="count"><SheetNumber {label} value={String(left)} {max} steps size="2rem" onchange={(v) => onchange(Number(v) || 0)} /> / {max}</span>
    {#if spend}<button type="button" class="spend" disabled={!left || !!spend.blocked} title={spend.blocked || spend.title} onclick={spend.run}>Würfeln</button>{/if}
  {/if}
</div>

<style>
  .stock { text-align: center; }
  .lbl { display: block; cursor: help; }
  .spend { display: block; margin: 0.2rem auto 0; padding: 0.1rem 0.5rem; font-size: 0.72rem; }
  .count { font-weight: 700; white-space: nowrap; }
</style>
