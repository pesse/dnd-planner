<script lang="ts">
  /** Die Mittelspalte des Bogens: Kapseln, darunter die Fertigkeiten. */
  import './sheet.css';
  import { sign, withSign } from '../../utils/num';
  import { SKILL_DEFS } from '../../schemas/skills';
  import { skillCheckEffects, type CheckSource } from '../../domain/derived/abilityChecks';
  import { effectiveProficiencyBonus } from '../../domain/core/classProgression';
  import { skillTip, type CombatTips } from '../../services/characterSheetTips';
  import { rollSheetCheck } from '../../services/sheetRolls';
  import type { PlayPatch } from '../../domain/derived/playState';
  import type { Character } from '../../schemas/characterSchema';
  import GlossaryTerm from '../ui/GlossaryTerm.svelte';
  import SheetBox from './SheetBox.svelte';
  import SheetNumber from './SheetNumber.svelte';
  import SheetPill from './SheetPill.svelte';
  import SheetValueLine from './SheetValueLine.svelte';

  let { character, checks, tips, onPlay }: {
    character: Character;
    checks: readonly CheckSource[];
    tips: CombatTips;
    onPlay: (patch: PlayPatch) => void;
  } = $props();

  const profBonus = $derived(effectiveProficiencyBonus(character));
  const known = new Set<string>(SKILL_DEFS.map((d) => d.key));
  /** Schlüssel aus Fremd- und Altbestand, die das Vokabular nicht kennt. */
  const foreign = $derived(Object.entries(character.skills).filter(([key]) => !known.has(key)));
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
      {#each SKILL_DEFS as def (def.key)}
        {@const skill = character.skills[def.key] ?? { value: 0, prof: false, exp: false }}
        {@const fx = skillCheckEffects(def, checks, { mods: character.mods, profBonus })}
        <SheetValueLine label={def.label} value={skill.value} prof={skill.prof} exp={skill.exp}
          advantage={fx.advantage} noted={fx.notes.length > 0} tipHtml={skillTip(character, def.attr, skill, fx)}
          onroll={() => rollSheetCheck(character, { title: def.label, bonus: skill.value, advantage: fx.advantage })} />
      {/each}
      {#each foreign as [key, skill] (key)}
        <SheetValueLine label={key} value={skill.value} prof={skill.prof} exp={skill.exp}
          onroll={() => rollSheetCheck(character, { title: key, bonus: skill.value })} />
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
