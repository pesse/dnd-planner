<script lang="ts">
  /** Die Charakterkarte im Raster des Druckbogens (`print/character`). */
  import './sheet.css';
  import { CORNER, frameUrl } from '../../print/character/css/frames';
  import { resourceViews } from '../../domain/resources/project';
  import { mod } from '../../schemas/abilities';
  import type { PlayPatch } from '../../domain/derived/playState';
  import type { ItemIndex } from '../../domain/items';
  import type { SpellIndex } from '../../domain/spells';
  import type { CharacterSheetValues } from '../../services/characterSheetValues';
  import type { CombatTips } from '../../services/characterSheetTips';
  import SheetHeadBlock from './SheetHeadBlock.svelte';
  import SheetAbilityColumn from './SheetAbilityColumn.svelte';
  import SheetSkillBlock from './SheetSkillBlock.svelte';
  import SheetVitalsBlock from './SheetVitalsBlock.svelte';
  import SheetAttackBlock from './SheetAttackBlock.svelte';
  import SheetProficiencyBlock from './SheetProficiencyBlock.svelte';
  import SheetAuraBlock from './SheetAuraBlock.svelte';
  import SheetDefenseBlock from './SheetDefenseBlock.svelte';
  import SheetMovementBlock from './SheetMovementBlock.svelte';
  import SheetResourceRow from './SheetResourceRow.svelte';
  import SheetSessionNotes from './SheetSessionNotes.svelte';
  import SheetPersonalBlock from './SheetPersonalBlock.svelte';
  import SheetInventoryBlock from './SheetInventoryBlock.svelte';
  import SheetSpellBlock from './SheetSpellBlock.svelte';

  let { sheet: s, itemIndex, spellIndex, tips, hpTipHtml, acTipHtml, portraitUrl, companionImageUrl, figureUrl, onPlay }: {
    sheet: CharacterSheetValues;
    itemIndex: ItemIndex;
    spellIndex: SpellIndex;
    tips: CombatTips;
    /** Leer, solange die Bibliotheken laden; `acTipHtml` ebenso. */
    hpTipHtml: string;
    acTipHtml: string;
    portraitUrl: string;
    companionImageUrl: string;
    figureUrl: string;
    onPlay: (patch: PlayPatch) => void;
  } = $props();

  const character = $derived(s.character);
</script>

<div class="sheet card" style='--frame:{frameUrl('#000')};--frame-slice:{CORNER}'>
  <div class="overview">
    <SheetHeadBlock {character} {portraitUrl} {acTipHtml} speed={s.speed} speedTipHtml={tips.speed} acForms={s.acForms} acSituational={s.acSituational} />
    <SheetAbilityColumn {character} abilities={s.abilities} checks={s.checks} />
    <SheetSkillBlock {character} skills={s.skills} {tips} {onPlay} />
    <div class="extra"><SheetProficiencyBlock {character} masteries={s.masteries} /></div>
    <div class="main">
      <SheetVitalsBlock {character} {tips} {hpTipHtml} hitDice={s.derivation.combat.hitDice} saves={s.saves} saveNotes={s.saveNotes} deathSaveAdvantage={s.deathSaveAdvantage} {onPlay} />
      <SheetAttackBlock {character} attacks={s.attacks} attackCtx={s.derivation.attack} attackNotes={s.attackNotes} />
      {#if s.movement.length}<SheetMovementBlock lines={s.movement} />{/if}
      {#if s.defenses.length}<SheetDefenseBlock defenses={s.defenses} />{/if}
      {#if s.auras.length}<SheetAuraBlock auras={s.auras} />{/if}
      <SheetSessionNotes notes={character.sessionNotes ?? ''} {onPlay} />
    </div>
  </div>

  <SheetInventoryBlock {character} items={s.items} {itemIndex} {figureUrl} dexMod={mod(s.abilities.dex.score)} {onPlay} />
  <SheetResourceRow resources={resourceViews(s.resources)} spent={character.resourcesSpent} classValues={s.classValues} pools={s.pools}
    picks={character.optionPicks ?? []} {onPlay} />
  <SheetSpellBlock characterName={character.name} grouped={s.grouped} loose={s.looseSpells} {spellIndex} />
  <SheetPersonalBlock {character} {companionImageUrl} />
</div>

<style>
  .card {
    container: card / inline-size;
    width: 100%;
    max-width: 1150px;
    margin: 0 auto;
    box-sizing: border-box;
    padding: 1.2rem 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    color: var(--ink);
  }
  .overview {
    display: grid;
    grid-template-columns: 7.2rem minmax(14.5rem, 0.62fr) 1fr;
    grid-template-rows: auto auto 1fr;
    grid-template-areas:
      'head head head'
      'attrs mid main'
      'extra extra main';
    gap: 0.9rem 0.8rem;
  }
  /* Wie auf dem Papier nehmen die Schreiblinien die Höhe, die übrig bleibt. */
  .main :global(.session-notes) { flex: 1; display: flex; flex-direction: column; }
  .extra { grid-area: extra; }
  .main { grid-area: main; min-width: 0; }
  .extra, .main { display: flex; flex-direction: column; gap: 0.9rem; }

  @container card (max-width: 760px) {
    .overview {
      grid-template-columns: 1fr 1fr;
      grid-template-rows: none;
      grid-template-areas: 'head head' 'attrs attrs' 'main main' 'mid extra';
    }
  }
  @container card (max-width: 560px) {
    .overview { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'head' 'attrs' 'main' 'mid' 'extra'; }
  }
</style>
