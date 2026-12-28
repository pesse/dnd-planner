<script lang="ts">
  /** Die Charakterkarte im Raster des Druckbogens (`print/character`). */
  import './sheet.css';
  import { CORNER, frameUrl } from '../../print/character/css/frames';
  import type { RestKind } from '../../domain/derived/rest';
  import { resourceViews } from '../../domain/resources/project';
  import type { PlayPatch } from '../../domain/derived/playState';
  import type { HitDieStock } from '../../domain/derived/hitDice';
  import type { CheckSource } from '../../domain/derived/abilityChecks';
  import type { AbilityKey } from '../../schemas/abilities';
  import type { ItemIndex } from '../../domain/items';
  import type { SpellIndex } from '../../domain/spells';
  import type { WeaponMastery } from '../../schemas/vocabulary';
  import type { Character } from '../../schemas/characterSchema';
  import type { LoadedSpellcasting } from '../../domain/spellcasting/project';
  import type { AbilityResolution } from '../../domain/derived/effectiveAbilities';
  import type { ArmorClassForm } from '../../domain/derived/armorClass';
  import type { AttackCalcContext } from '../../services/attackContext';
  import type { SavingThrowDerivation, SavingThrowNote } from '../../domain/derived/savingThrows';
  import type { CharacterAura } from '../../domain/derived/auras';
  import type { CharacterDefense } from '../../domain/derived/defenses';
  import type { MovementLine } from '../../services/movement';
  import type { CombatTips } from '../../services/characterSheetTips';
  import type { AttackFootnote } from '../../domain/derived/attackEffects';
  import type { ClassValues } from '../../domain/derived/classValues';
  import type { OptionPoolOffer } from '../../domain/declaration/optionPool';
  import SheetHeadBlock from './SheetHeadBlock.svelte';
  import SheetAbilityColumn from './SheetAbilityColumn.svelte';
  import SheetSkillBlock from './SheetSkillBlock.svelte';
  import SheetVitalsBlock from './SheetVitalsBlock.svelte';
  import SheetAttackBlock from './SheetAttackBlock.svelte';
  import SheetProficiencyBlock from './SheetProficiencyBlock.svelte';
  import SheetAuraBlock from './SheetAuraBlock.svelte';
  import SheetDefenseBlock from './SheetDefenseBlock.svelte';
  import SheetMovementBlock from './SheetMovementBlock.svelte';
  import SheetRestDialog from './SheetRestDialog.svelte';
  import SheetResourceRow from './SheetResourceRow.svelte';
  import SheetSessionNotes from './SheetSessionNotes.svelte';
  import SheetPersonalBlock from './SheetPersonalBlock.svelte';
  import SheetInventoryBlock from './SheetInventoryBlock.svelte';
  import SheetSpellBlock from './SheetSpellBlock.svelte';

  let { character, itemIndex, spellIndex, spellcasting, masteryOf, masteryChips, portraitUrl, companionImageUrl, figureUrl,
        abilities, combatTips, hpTipHtml, acTipHtml, acForms, acSituational, attackCtx, saves, saveNotes, deathSaveAdvantage,
        auras, defenses, movement, attackNotes, checks, classValues, pools, hitDice, onPlay }: {
    character: Character;
    itemIndex: ItemIndex;
    spellIndex: SpellIndex;
    spellcasting: LoadedSpellcasting | null;
    masteryOf: (name: string) => WeaponMastery | undefined;
    masteryChips: { name: string; mastery: WeaponMastery | undefined }[];
    portraitUrl: string;
    companionImageUrl: string;
    figureUrl: string;
    abilities: Record<AbilityKey, AbilityResolution>;
    combatTips: CombatTips;
    hpTipHtml: string;
    acTipHtml: string;
    acForms: ArmorClassForm[];
    acSituational: { labelDe: string; line: string }[];
    attackCtx: AttackCalcContext | null;
    saves: Record<AbilityKey, SavingThrowDerivation>;
    saveNotes: SavingThrowNote[];
    auras: CharacterAura[];
    deathSaveAdvantage: string[];
    defenses: CharacterDefense[];
    attackNotes: AttackFootnote[];
    movement: MovementLine[];
    checks: readonly CheckSource[];
    classValues: ClassValues[];
    pools: OptionPoolOffer[];
    hitDice: readonly HitDieStock[];
    onPlay: (patch: PlayPatch) => void;
  } = $props();

  let resting = $state<RestKind | null>(null);
</script>

<div class="sheet card" style='--frame:{frameUrl('#000')};--frame-slice:{CORNER}'>
  <div class="overview">
    <SheetHeadBlock {character} {portraitUrl} {acTipHtml} speedTipHtml={combatTips.speed} {acForms} {acSituational} />
    <SheetAbilityColumn {character} {abilities} {checks} />
    <SheetSkillBlock {character} {checks} tips={combatTips} {onPlay} />
    <div class="extra"><SheetProficiencyBlock {character} {masteryChips} /></div>
    <div class="main">
      <SheetVitalsBlock {character} tips={combatTips} {hpTipHtml} {hitDice} {saves} {saveNotes} {deathSaveAdvantage}
        restReady={!!spellcasting} onRest={(kind) => (resting = kind)} {onPlay} />
      <SheetAttackBlock {character} {masteryOf} {attackCtx} {attackNotes} />
      {#if movement.length}<SheetMovementBlock lines={movement} />{/if}
      {#if defenses.length}<SheetDefenseBlock {defenses} />{/if}
      {#if auras.length}<SheetAuraBlock {auras} />{/if}
      <SheetSessionNotes notes={character.sessionNotes ?? ''} {onPlay} />
    </div>
  </div>

  <SheetInventoryBlock {character} {itemIndex} {figureUrl} dexMod={attackCtx?.mods.dex ?? character.mods.dex} {onPlay} />
  <SheetResourceRow resources={resourceViews(spellcasting?.state.resources ?? [])} spent={character.resourcesSpent} {classValues} {pools}
    picks={character.optionPicks ?? []} {onPlay} />
  <SheetSpellBlock characterName={character.name} casting={spellcasting} {spellIndex} />
  <SheetPersonalBlock {character} {companionImageUrl} />
</div>
{#if resting && spellcasting}
  <SheetRestDialog {character} kind={resting} resources={spellcasting.state.resources} {hitDice} {onPlay} onclose={() => (resting = null)} />
{/if}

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
