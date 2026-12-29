<script lang="ts">
  import type { CharacterSheetModel } from '../../services/characterSheetModel.svelte';
  import type { PlayPatch } from '../../domain/derived/playState';
  import CharacterSheetView from './CharacterSheetView.svelte';

  let { model: m, portraitUrl, companionImageUrl, figureUrl, onPlay }: {
    model: CharacterSheetModel;
    portraitUrl: string;
    companionImageUrl: string;
    figureUrl: string;
    /** Ein am Tisch geänderter Wert. */
    onPlay: (patch: PlayPatch) => void;
  } = $props();
</script>

{#if m.sheet}
  <CharacterSheetView sheet={m.sheet} itemIndex={m.itemIndex} spellIndex={m.spellIndex} tips={m.tips} hpTipHtml={m.hpTipHtml} acTipHtml={m.acTipHtml}
    {portraitUrl} {companionImageUrl} {figureUrl} {onPlay} />
{/if}
