<script lang="ts">
  /** Trefferpunkte und Rettungswürfe. */
  import './sheet.css';
  import { ABILITY_KEYS, ABILITY_LABEL, type AbilityKey } from '../../schemas/abilities';
  import { saveTip, type CombatTips } from '../../services/characterSheetTips';
  import { sign } from '../../utils/num';
  import { linkLabels } from '../../utils/text';
  import type { Character } from '../../schemas/characterSchema';
  import type { SavingThrowDerivation, SavingThrowNote } from '../../domain/derived/savingThrows';
  import type { PlayPatch } from '../../domain/derived/playState';
  import { rollHitDie, rollSheetCheck } from '../../services/sheetRolls';
  import { currentHp } from '../../domain/derived/playState';
  import { leftOf, withHitDiceLeft, type HitDieStock } from '../../domain/derived/hitDice';
  import SheetBox from './SheetBox.svelte';
  import SheetDeathSaves from './SheetDeathSaves.svelte';
  import SheetHitPoints from './SheetHitPoints.svelte';
  import SheetNumber from './SheetNumber.svelte';
  import SheetStock from './SheetStock.svelte';
  import SheetValueLine from './SheetValueLine.svelte';

  let { character: c, tips, hpTipHtml, hitDice, saves, saveNotes, deathSaveAdvantage, onPlay }: {
    character: Character;
    tips: CombatTips;
    /** Leer, solange die Bibliotheken laden. */
    hpTipHtml: string;
    /** Leer, solange ein Trefferwürfel unbekannt ist. */
    hitDice: readonly HitDieStock[];
    saves: Record<AbilityKey, SavingThrowDerivation>;
    saveNotes: SavingThrowNote[];
    deathSaveAdvantage: string[];
    onPlay: (patch: PlayPatch) => void;
  } = $props();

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
        {#each hitDice as s (s.die)}
          <SheetStock label="Trefferwürfel W{s.die}" name="W{s.die}" left={leftOf(s, c.hitDiceSpent)} max={s.total}
            onchange={(left) => onPlay({ hitDiceSpent: withHitDiceLeft(c.hitDiceSpent, s, left) })}
            spend={{ title: `W${s.die} ${sign(c.mods.con)} würfeln und heilen`, blocked: (currentHp(c) ?? 1) <= 0 ? 'Eine Kurze Rast braucht mindestens 1 Trefferpunkt' : '', run: () => onPlay(rollHitDie(c, s.die)) }} />
        {:else}{c.hitDice || '—'}{/each}</div></SheetBox>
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
  .mid-val { text-align: center; font-size: 1.05rem; font-weight: 700; padding: 0.2rem 0; }
  .dice { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.2rem 0.7rem; font-size: 0.85rem; }

  @container card (max-width: 480px) {
    .vitals { grid-template-columns: 1fr; }
  }
</style>
