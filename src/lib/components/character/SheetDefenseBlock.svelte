<script lang="ts">
  import './sheet.css';
  import { defenseWhenDe, type CharacterDefense } from '../../domain/derived/defenses';
  import { textTip } from '../ui/textTip.svelte';
  import SheetBox from './SheetBox.svelte';

  let { defenses }: { defenses: CharacterDefense[] } = $props();
</script>

<SheetBox title="Resistenzen &amp; Immunitäten">
  {#each defenses as d}
    <div class="row">
      <strong class="term" use:textTip={`Quelle: ${d.labelDe}`}>{d.textDe}</strong>
      {#if defenseWhenDe(d.effect)}<span class="soft">{defenseWhenDe(d.effect)}</span>{/if}
    </div>
  {/each}
</SheetBox>
