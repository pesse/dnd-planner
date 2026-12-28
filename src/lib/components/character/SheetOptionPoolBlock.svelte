<script lang="ts">
  import './sheet.css';
  import type { OptionPick } from '../../schemas/characterSchema';
  import { poolPickLines, type OptionPoolOffer } from '../../domain/declaration/optionPool';
  import SheetBox from './SheetBox.svelte';

  let { offer, picks }: { offer: OptionPoolOffer; picks: readonly OptionPick[] } = $props();
  const shown = $derived(poolPickLines(picks, offer));
</script>

<SheetBox title={offer.titleDe} hint={`höchstens ${offer.allowance}`} cls="grow">
  {#each shown.lines as l (l.labelDe)}
    <div class="row"><strong>{l.labelDe}</strong>{#if l.helpDe}{' '}<span class="soft">{l.helpDe}</span>{/if}</div>
  {/each}
  {#if shown.open}<p class="note">{shown.open} offen</p>{/if}
</SheetBox>
