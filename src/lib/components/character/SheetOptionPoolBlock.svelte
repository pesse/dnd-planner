<script lang="ts">
  import './sheet.css';
  import type { OptionPick } from '../../schemas/characterSchema';
  import { poolPickLines, type OptionPoolOffer } from '../../services/declaration/optionPool';

  let { offer, picks }: { offer: OptionPoolOffer; picks: readonly OptionPick[] } = $props();
  const shown = $derived(poolPickLines(picks, offer));
</script>

<div class="section">
  <h3>{offer.titleDe} <small>max. {offer.allowance}</small></h3>
  <ul class="picks">
    {#each shown.lines as l (l.labelDe)}
      <li><strong>{l.labelDe}</strong>{#if l.helpDe}{' '}<span class="help">– {l.helpDe}</span>{/if}</li>
    {/each}
  </ul>
  {#if shown.open}<p class="open">{shown.open} offen</p>{/if}
</div>

<style>
  h3 small { text-transform: none; letter-spacing: 0; font-weight: normal; }
  .picks { margin: 0; padding-left: 1.1rem; font-size: 0.85rem; color: var(--ink); }
  strong { font-weight: 600; }
  .help { color: var(--ink-soft); }
  .open { margin: 0.2rem 0 0; font-size: 0.8rem; color: var(--ink-soft); font-style: italic; }
</style>
