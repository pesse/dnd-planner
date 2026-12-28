<script lang="ts">
  import './sheet.css';
  import type { MovementLine } from '../../services/movement';
  import { textTip } from '../ui/textTip.svelte';
  import SheetBox from './SheetBox.svelte';

  let { lines }: { lines: MovementLine[] } = $props();
</script>

<SheetBox title="Bewegung &amp; Sinne">
  {#each lines as l}
    <div class="row">
      <strong class="term" use:textTip={`Quelle: ${l.sourcesDe.join(', ')}`}>{l.labelDe} {l.valueDe}</strong>
      {#if l.whenDe}<span class="soft">{l.whenDe}</span>{/if}
    </div>
  {/each}
</SheetBox>
