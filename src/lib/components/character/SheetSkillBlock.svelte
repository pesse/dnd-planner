<script lang="ts">
  /** Die Mittelspalte des Bogens: Kapseln, darunter die Fertigkeiten. */
  import './sheet.css';
  import { sign, withSign } from '../../utils/num';
  import { effectiveProficiencyBonus } from '../../domain/core/classProgression';
  import { skillTip, type CombatTips } from '../../services/characterSheetTips';
  import type { SheetSkill } from '../../services/characterSheetValues';
  import { rollSheetCheck } from '../../services/sheetRolls';
  import type { PlayPatch } from '../../domain/derived/playState';
  import type { Character } from '../../schemas/characterSchema';
  import GlossaryTerm from '../ui/GlossaryTerm.svelte';
  import SheetBox from './SheetBox.svelte';
  import SheetNumber from './SheetNumber.svelte';
  import SheetPill from './SheetPill.svelte';
  import SheetValueLine from './SheetValueLine.svelte';

  let { character, skills, tips, onPlay }: {
    character: Character;
    skills: SheetSkill[];
    tips: CombatTips;
    onPlay: (patch: PlayPatch) => void;
  } = $props();

  const profBonus = $derived(effectiveProficiencyBonus(character));
</script>

<div class="mid">
  <SheetPill value={character.heroicInspiration ? '✦' : ''} pressed={character.heroicInspiration}
    onclick={() => onPlay({ heroicInspiration: !character.heroicInspiration })}><GlossaryTerm term="Heldische Inspiration">Inspiration</GlossaryTerm></SheetPill>
  <SheetPill value={sign(profBonus)} tipHtml={tips.proficiencyBonus}>Übungsbonus</SheetPill>
  <SheetPill value={withSign(character.initiative) || '—'} tipHtml={tips.initiative}
    onroll={() => rollSheetCheck(character, { title: 'Initiative', bonus: Number.parseInt(character.initiative, 10) || 0, advantage: !!tips.initiativeAdvantage })}>
    Initiative{#if tips.initiativeAdvantage}{' '}<span class="badge good">Vorteil</span>{/if}
  </SheetPill>
  <div class="exhaustion">
    <span class="lbl"><GlossaryTerm term="Erschöpfung" /></span>
    <SheetNumber label="Erschöpfung" value={String(character.exhaustion)} max={6} steps size="1.6rem"
      onchange={(v) => onPlay({ exhaustion: Number(v) || 0 })} />
  </div>

  <div class="panel">
    <SheetBox title="Fertigkeiten">
      {#each skills as s (s.key)}
        <SheetValueLine label={s.label} value={s.value} prof={s.prof} exp={s.exp}
          advantage={s.effects.advantage} noted={s.effects.notes.length > 0} tipHtml={skillTip(character, s.attr, s, s.effects)}
          onroll={() => rollSheetCheck(character, { title: s.label, bonus: s.value, advantage: s.effects.advantage })} />
      {/each}
      {#if character.alleskoenner}
        <p class="note">Alleskönner: halber Übungsbonus auf Fertigkeiten ohne Übung</p>
      {/if}
    </SheetBox>
  </div>
</div>

<style>
  .mid { grid-area: mid; display: flex; flex-direction: column; gap: 0.5rem; min-width: 0; }
  .exhaustion { display: flex; align-items: center; justify-content: space-between; padding: 0 0.6rem; font-weight: 700; }
</style>
