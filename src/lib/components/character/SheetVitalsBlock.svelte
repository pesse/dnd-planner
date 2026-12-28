<script lang="ts">
  /** Trefferpunkte und Rettungswürfe. */
  import './sheet.css';
  import { ABILITY_KEYS, ABILITY_LABEL, type AbilityKey } from '../../schemas/abilities';
  import { saveTip, type CombatTips } from '../../services/characterSheetTips';
  import { linkLabels } from '../../utils/text';
  import type { Character } from '../../schemas/characterSchema';
  import type { SavingThrowDerivation, SavingThrowNote } from '../../domain/derived/savingThrows';
  import type { PlayPatch } from '../../domain/derived/playState';
  import { rollSheetCheck } from '../../services/sheetRolls';
  import { restBlocked, type RestKind } from '../../domain/derived/rest';
  import type { HitDieStock } from '../../domain/derived/hitDice';
  import SheetBox from './SheetBox.svelte';
  import SheetDeathSaves from './SheetDeathSaves.svelte';
  import SheetHitDice from './SheetHitDice.svelte';
  import SheetHitPoints from './SheetHitPoints.svelte';
  import SheetNumber from './SheetNumber.svelte';
  import SheetValueLine from './SheetValueLine.svelte';

  let { character: c, tips, hpTipHtml, hitDice, saves, saveNotes, deathSaveAdvantage, restReady, onRest, onPlay }: {
    character: Character;
    tips: CombatTips;
    /** Leer, solange die Bibliotheken laden. */
    hpTipHtml: string;
    /** Leer, solange ein Trefferwürfel unbekannt ist. */
    hitDice: readonly HitDieStock[];
    saves: Record<AbilityKey, SavingThrowDerivation>;
    saveNotes: SavingThrowNote[];
    deathSaveAdvantage: string[];
    /** Erst mit geladener Bibliothek ist bekannt, was sich auffüllt. */
    restReady: boolean;
    onRest: (kind: RestKind) => void;
    onPlay: (patch: PlayPatch) => void;
  } = $props();

  const RESTS: [RestKind, string][] = [['short-rest', 'Kurze Rast'], ['long-rest', 'Lange Rast']];

  /** Hinweise, die für alle Würfe gelten, stehen einmal darunter statt an jeder Zeile. */
  const shared = $derived(saveNotes.filter((n) => !n.abilities.length));
</script>

<div class="panel vitals">
  <div class="col">
    <SheetHitPoints character={c} {tips} {hpTipHtml} {onPlay} />
    <div class="pair">
      <SheetBox title="Temporär" tip="Temporäre Trefferpunkte werden bei Schaden zuerst abgezogen."><div class="mid-val">
        <SheetNumber label="Temporäre Trefferpunkte" value={c.hpTemp} onchange={(hpTemp) => onPlay({ hpTemp })} /></div></SheetBox>
      <SheetBox title="Trefferwürfel" tip="Trefferwürfel setzt du bei einer Kurzen Rast ein, um dich zu heilen. Ein Klick würfelt, rechnet den Konstitutionsmodifikator dazu und heilt."><div class="mid-val dice" data-no-dice-refs>
        <SheetHitDice character={c} {hitDice} {onPlay} /></div></SheetBox>
    </div>
    <div class="rests">
      {#each RESTS as [kind, label] (kind)}
        <button type="button" disabled={!restReady || !!restBlocked(c)} title={restBlocked(c)} onclick={() => onRest(kind)}>{label}</button>
      {/each}
    </div>
  </div>
  <SheetBox title="Rettungswürfe">
    {#each ABILITY_KEYS as key (key)}
      <SheetValueLine label={ABILITY_LABEL[key]} value={saves[key].total} prof={c.saveProfs[key]}
        noted={saveNotes.some((n) => n.abilities.includes(key))} tipHtml={saveTip(saves[key])} tipSide="right"
        onroll={() => rollSheetCheck(c, { title: `Rettungswurf ${ABILITY_LABEL[key]}`, bonus: saves[key].total, advantage: saves[key].advantage })} />
    {/each}
    {#each shared as note (note.text)}<p class="note">{linkLabels(note.text)}</p>{/each}
    <SheetDeathSaves character={c} advantage={deathSaveAdvantage} {onPlay} />
  </SheetBox>
</div>

<style>
  .vitals { display: grid; grid-template-columns: 1fr 12.8rem; gap: 0.6rem; }
  .col { display: flex; flex-direction: column; gap: 0.7rem; min-width: 0; }
  .col :global(.hp) { flex: 1; display: flex; flex-direction: column; }
  .pair { display: grid; grid-template-columns: 1fr 1.35fr; gap: 0.6rem; }
  .pair :global(.box) { padding-inline: 0.4rem; }
  .pair :global(.box-cap) { letter-spacing: 0; padding-inline: 0.2rem; font-size: 0.58rem; max-width: none; }
  .rests { display: grid; grid-template-columns: 1fr 1fr; gap: 0.4rem; }
  .rests button { padding: 0.25rem 0; font-size: 0.72rem; font-weight: 600; border: 1px solid var(--border-strong); border-radius: 5px; background: var(--bg); color: var(--ink); cursor: pointer; }
  .rests button:disabled { opacity: 0.55; cursor: default; }
  @media (pointer: coarse) { .rests button { min-height: 2.4rem; } }
  .mid-val { text-align: center; font-size: 1.05rem; font-weight: 700; padding: 0.2rem 0; }
  .dice { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.2rem 0.7rem; font-size: 0.85rem; }

  @container card (max-width: 480px) {
    .vitals { grid-template-columns: 1fr; }
  }
</style>
