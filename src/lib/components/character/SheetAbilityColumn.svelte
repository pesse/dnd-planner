<script lang="ts">
  import './sheet.css';
  import { sign } from '../../utils/num';
  import { ABILITY_KEYS, ABILITY_LABEL, type AbilityKey } from '../../schemas/abilities';
  import { attrModTip } from '../../services/characterSheetTips';
  import { skillCheckEffects, type CheckSource } from '../../domain/derived/abilityChecks';
  import { effectiveProficiencyBonus } from '../../domain/core/classProgression';
  import { rollSheetCheck } from '../../services/sheetRolls';
  import SheetBox from './SheetBox.svelte';
  import type { Character } from '../../schemas/characterSchema';
  import type { AbilityResolution } from '../../domain/derived/effectiveAbilities';

  let { character, abilities, checks }: {
    character: Character;
    abilities: Record<AbilityKey, AbilityResolution>;
    checks: readonly CheckSource[];
  } = $props();

  function roll(key: AbilityKey) {
    const fx = skillCheckEffects({ attr: key }, checks, { mods: character.mods, profBonus: effectiveProficiencyBonus(character) });
    const bonus = fx.rows.reduce((n, r) => n + r.value, character.mods[key]);
    rollSheetCheck(character, { title: ABILITY_LABEL[key], bonus, advantage: fx.advantage });
  }
</script>

<div class="panel attrs">
  {#each ABILITY_KEYS as key (key)}
    <SheetBox title={ABILITY_LABEL[key]} cls="attr">
      <button type="button" class="body has-tip roll-btn" aria-label="{ABILITY_LABEL[key]} würfeln, {sign(character.mods[key])}" onclick={() => roll(key)}>
        <span class="mod">{sign(character.mods[key])}</span>
        <span class="score">{abilities[key].score}</span>
        <span class="tip tip-left">{@html attrModTip(ABILITY_LABEL[key], abilities[key], character.mods[key])}</span>
      </button>
    </SheetBox>
  {/each}
</div>

<style>
  .attrs { grid-area: attrs; display: flex; flex-direction: column; gap: 0.6rem; }
  .attrs :global(.attr) { flex: 1; padding-inline: 0.3rem; }
  .attrs :global(.attr .box-cap) { font-size: 0.56rem; letter-spacing: -0.01em; padding-inline: 0.15rem; max-width: none; }
  .body { width: 100%; height: 100%; padding: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.15rem; }
  .mod { font-size: 1.45rem; font-weight: 700; line-height: 1; color: var(--arcane); }
  .score {
    display: grid;
    place-items: center;
    width: 2rem;
    height: 2.2rem;
    border: 1px solid var(--ink-soft);
    border-radius: 50%;
    font-size: 0.82rem;
    font-weight: 600;
  }

  @container card (max-width: 760px) {
    .attrs { display: grid; grid-template-columns: repeat(6, 1fr); }
  }
  @container card (max-width: 640px) {
    .attrs { grid-template-columns: repeat(3, 1fr); }
  }
  @container card (max-width: 360px) {
    .attrs { grid-template-columns: repeat(2, 1fr); }
  }
</style>
