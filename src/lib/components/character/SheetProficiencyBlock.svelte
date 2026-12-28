<script lang="ts">
  /** Passive Wahrnehmung, Übungen, Sprachen und Waffenbeherrschung. */
  import './sheet.css';
  import { MASTERY_INFO, masteryLabel } from '../../domain/core/itemLabels';
  import { PROFICIENCY_FLAGS, proficiencyLabel } from '../../domain/proficiencies';
  import { textTip } from '../ui/textTip.svelte';
  import GlossaryTerm from '../ui/GlossaryTerm.svelte';
  import type { WeaponMastery } from '../../schemas/vocabulary';
  import type { Character } from '../../schemas/characterSchema';
  import SheetBox from './SheetBox.svelte';
  import SheetPill from './SheetPill.svelte';

  let { character, masteryChips }: {
    character: Character;
    masteryChips: { name: string; mastery: WeaponMastery | undefined }[];
  } = $props();

  const lists = $derived([
    ['Sonstige Waffen', [...character.proficiencies.individualWeapons, character.proficiencies.otherWeapons]],
    ['Sprachen', character.languages],
    ['Werkzeuge & andere', character.tools],
  ].map(([label, values]) => [label, (values as string[]).map((v) => v?.trim()).filter(Boolean).join(', ')])
    .filter(([, text]) => text));
</script>

{#if character.passivePerception}
  <SheetPill value={character.passivePerception}><GlossaryTerm term="Passive Wahrnehmung" /></SheetPill>
{/if}

<SheetBox title="Übung und Sprachen">
  <div class="flags">
    {#each PROFICIENCY_FLAGS as f (f.field)}
      {@const has = !!character.proficiencies[f.field]}
      <span class="flag" class:off={!has}><i class="ring" class:on={has} use:textTip={has ? 'Geübt' : 'Nicht geübt'}></i>{proficiencyLabel(f.def)}</span>
    {/each}
  </div>
  {#each lists as [label, text] (label)}
    <div class="list"><span class="lbl">{label}</span>{text}</div>
  {/each}
</SheetBox>

{#if masteryChips.length}
  <SheetBox title="Waffenbeherrschung">
    {#each masteryChips as chip (chip.name)}
      <div class="row">
        <strong>{chip.name}</strong>
        {#if chip.mastery}
          <span class="term" use:textTip={MASTERY_INFO[chip.mastery].descDe}>{masteryLabel(chip.mastery)}</span>
        {:else}
          <span class="term" use:textTip={'Waffe nicht in der Bibliothek, Eigenschaft unbekannt'}>unbekannt</span>
        {/if}
      </div>
    {/each}
  </SheetBox>
{/if}

<style>
  .flags {
    display: grid;
    grid-auto-flow: column;
    grid-template-rows: repeat(2, auto);
    grid-template-columns: repeat(3, auto);
    justify-content: space-between;
    gap: 0.25rem 0.5rem;
    margin-bottom: 0.3rem;
    font-size: 0.78rem;
  }
  .flag { display: flex; align-items: center; gap: 0.35rem; }
  .flag.off { color: var(--ink-muted); }
  .list { margin-top: 0.3rem; font-size: 0.82rem; }
  .list .lbl { display: block; }
</style>
