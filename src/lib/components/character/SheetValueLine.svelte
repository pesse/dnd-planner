<script lang="ts">
  /** Eine Zeile aus Übungsring, Wert und Name — Fertigkeit oder Rettungswurf. */
  import './sheet.css';
  import { sign } from '../../utils/num';
  import { textTip } from '../ui/textTip.svelte';

  let { label, value, prof, exp = false, advantage = false, noted = false, tipHtml = '', tipSide = 'left', onroll }: {
    label: string;
    value: number;
    prof: boolean;
    exp?: boolean;
    advantage?: boolean;
    /** Der Tooltip trägt einen Hinweis, der nur in bestimmten Lagen gilt. */
    noted?: boolean;
    tipHtml?: string;
    /** An welcher Kante der Tooltip bündig sitzt. */
    tipSide?: 'left' | 'right';
    onroll?: () => void;
  } = $props();
</script>

{#snippet content()}
  <i class="ring" class:on={prof || exp} class:exp use:textTip={exp ? 'Expertise: doppelter Übungsbonus' : prof ? 'Geübt' : 'Nicht geübt'}></i>
  <span class="val">{sign(value)}</span>
  <span class="name">{label}{#if advantage}{' '}<span class="badge good">Vorteil</span>{/if}{#if noted}<span class="noted">✦</span>{/if}</span>
  {#if tipHtml}<span class="tip tip-{tipSide}">{@html tipHtml}</span>{/if}
{/snippet}

{#if onroll}<button type="button" class="line roll-btn" class:has-tip={tipHtml} aria-label="{label} würfeln, {sign(value)}" onclick={onroll}>{@render content()}</button>
{:else}<div class="line" class:has-tip={tipHtml}>{@render content()}</div>{/if}

<style>
  .line { width: 100%; display: grid; grid-template-columns: 0.95rem 2.3rem 1fr; gap: 0.45rem; align-items: center; padding: 0.09rem 0; }
  .val { background: var(--surface); border-radius: 3px; text-align: center; font-weight: 700; font-size: 0.82rem; }
  .name { font-size: 0.84rem; }
  .noted { margin-left: 0.25rem; font-size: 0.65rem; color: var(--copper); }
</style>
