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

{#if m.saves && m.shown}
  <CharacterSheetView character={m.shown} itemIndex={m.itemIndex} spellIndex={m.spellIndex}
    spellcasting={m.spellcasting} masteryOf={m.masteryOf} masteryChips={m.masteryChips} {portraitUrl} {companionImageUrl} {figureUrl}
    abilities={m.abilities} combatTips={m.tips} hpTipHtml={m.hpTipHtml} acTipHtml={m.acTipHtml} acForms={m.acForms} acSituational={m.acSituational} attackCtx={m.attackCtx}
    saves={m.saves} saveNotes={m.saveNotes} deathSaveAdvantage={m.deathSaveAdvantage} auras={m.auras} defenses={m.defenses} movement={m.movement}
    attackNotes={m.attackNotes} checks={m.checks} classValues={m.classValues} pools={m.pools} hitDice={m.hitDice} {onPlay} />
{/if}
