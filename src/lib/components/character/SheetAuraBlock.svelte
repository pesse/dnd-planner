<script lang="ts">
  import './sheet.css';
  import { ftToM } from '../../utils/units';
  import { auraLinesDe, type CharacterAura } from '../../domain/derived/auras';
  import SheetBox from './SheetBox.svelte';

  let { auras }: { auras: CharacterAura[] } = $props();
</script>

<SheetBox title="Auren" hint="du und Verbündete darin">
  {#each auras as aura (aura.id)}
    <div class="row">
      <strong>{aura.nameDe}{#if aura.radiusFeet}{' '}{ftToM(aura.radiusFeet)}{/if}</strong>
      {#each auraLinesDe(aura) as line}<div class="soft">{line}</div>{/each}
    </div>
  {/each}
</SheetBox>
