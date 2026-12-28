<script lang="ts">
  /** Trefferpunkte und Rettungswürfe. */
  import './sheet.css';
  import { ABILITY_KEYS, ABILITY_LABEL, type AbilityKey } from '../../schemas/abilities';
  import { saveTip, type CombatTips } from '../../services/characterSheetTips';
  import { linkLabels } from '../../utils/text';
  import type { Character } from '../../schemas/characterSchema';
  import type { SavingThrowDerivation, SavingThrowNote } from '../../domain/derived/savingThrows';
  import GlossaryTerm from '../ui/GlossaryTerm.svelte';
  import { textTip } from '../ui/textTip.svelte';
  import SheetBox from './SheetBox.svelte';
  import SheetValueLine from './SheetValueLine.svelte';

  let { character: c, tips, hpTipHtml, saves, saveNotes, deathSaveAdvantage }: {
    character: Character;
    tips: CombatTips;
    /** Leer, solange die Bibliotheken laden. */
    hpTipHtml: string;
    saves: Record<AbilityKey, SavingThrowDerivation>;
    saveNotes: SavingThrowNote[];
    deathSaveAdvantage: string[];
  } = $props();

  /** Hinweise, die für alle Würfe gelten, stehen einmal darunter statt an jeder Zeile. */
  const shared = $derived(saveNotes.filter((n) => !n.abilities.length));
</script>

<div class="panel vitals">
  <div class="col">
    <SheetBox title="Trefferpunkte" cls="hp">
      <div class="max" class:has-tip={hpTipHtml}>
        <span class="lbl">Maximum</span><span class="max-val">{c.hpMax || '—'}</span>
        {#if hpTipHtml}<span class="tip tip-left tip-below">{@html hpTipHtml}</span>{/if}
      </div>
      <div class="big" class:has-tip={tips.hpCurrent}>
        {c.hpCurrent || '—'}
        {#if tips.hpCurrent}<span class="tip">{@html tips.hpCurrent}</span>{/if}
      </div>
    </SheetBox>
    <div class="pair">
      <SheetBox title="Temporär" tip="Temporäre Trefferpunkte werden bei Schaden zuerst abgezogen."><div class="mid-val">{c.hpTemp || '—'}</div></SheetBox>
      <SheetBox title="Trefferwürfel" tip="Trefferwürfel setzt du bei einer Kurzen Rast ein, um dich zu heilen."><div class="mid-val">{c.hitDice || '—'}</div></SheetBox>
    </div>
  </div>
  <SheetBox title="Rettungswürfe">
    {#each ABILITY_KEYS as key (key)}
      <SheetValueLine label={ABILITY_LABEL[key]} value={saves[key].total} prof={c.saveProfs[key]}
        noted={saveNotes.some((n) => n.abilities.includes(key))} tipHtml={saveTip(saves[key])} tipSide="right" />
    {/each}
    {#each shared as note (note.text)}<p class="note">{linkLabels(note.text)}</p>{/each}
    {#if deathSaveAdvantage.length}
      <p class="note"><GlossaryTerm term="Todesrettungswurf">Todesrettungswürfe</GlossaryTerm>:
        <span class="badge good" use:textTip={deathSaveAdvantage.join('\n')}>Vorteil</span></p>
    {/if}
  </SheetBox>
</div>

<style>
  .vitals { display: grid; grid-template-columns: 1fr 12.8rem; gap: 0.6rem; }
  .col { display: flex; flex-direction: column; gap: 0.7rem; min-width: 0; }
  .col :global(.hp) { flex: 1; display: flex; flex-direction: column; }
  .pair { display: grid; grid-template-columns: 1fr 1.35fr; gap: 0.6rem; }
  .pair :global(.box) { padding-inline: 0.4rem; }
  .pair :global(.box-cap) { letter-spacing: 0; padding-inline: 0.2rem; font-size: 0.58rem; max-width: none; }
  .max { display: flex; align-items: baseline; justify-content: space-between; border-bottom: 1px solid var(--border-strong); }
  .max-val { font-weight: 700; }
  .big { flex: 1; display: grid; place-items: center; min-height: 3rem; font-size: 1.9rem; font-weight: 700; }
  .mid-val { text-align: center; font-size: 1.05rem; font-weight: 700; padding: 0.2rem 0; }

  @container card (max-width: 480px) {
    .vitals { grid-template-columns: 1fr; }
  }
</style>
