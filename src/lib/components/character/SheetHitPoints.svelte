<script lang="ts">
  /** Trefferpunkte zum Mitführen: Wert überschreiben oder Schaden und Heilung verrechnen. */
  import './sheet.css';
  import type { Character } from '../../schemas/characterSchema';
  import type { CombatTips } from '../../services/characterSheetTips';
  import { currentHp, damaged, healed, type PlayPatch } from '../../domain/derived/playState';
  import SheetBox from './SheetBox.svelte';
  import SheetNumber from './SheetNumber.svelte';

  let { character: c, tips, hpTipHtml, onPlay }: {
    character: Character;
    tips: CombatTips;
    /** Leer, solange die Bibliotheken laden. */
    hpTipHtml: string;
    onPlay: (patch: PlayPatch) => void;
  } = $props();

  let amount = $state('');
  const n = $derived(Math.max(0, Number.parseInt(amount, 10) || 0));
  const ready = $derived(n > 0 && currentHp(c) !== null);

  function book(change: typeof damaged) {
    onPlay(change(c, n));
    amount = '';
  }
</script>

<SheetBox title="Trefferpunkte" cls="hp">
  <div class="max" class:has-tip={hpTipHtml}>
    <span class="lbl">Maximum</span><span class="max-val">{c.hpMax || '—'}</span>
    {#if hpTipHtml}<span class="tip tip-left tip-below">{@html hpTipHtml}</span>{/if}
  </div>
  <div class="big" class:has-tip={tips.hpCurrent}>
    <SheetNumber label="Aktuelle Trefferpunkte" value={c.hpCurrent} min={-Infinity} size="4.5rem" onchange={(hpCurrent) => onPlay({ hpCurrent })} />
    {#if tips.hpCurrent}<span class="tip">{@html tips.hpCurrent}</span>{/if}
  </div>
  <div class="book">
    <button type="button" class="hurt" disabled={!ready} title="Temporäre Trefferpunkte gehen zuerst" onclick={() => book(damaged)}>Schaden</button>
    <input inputmode="numeric" aria-label="Menge für Schaden oder Heilung" placeholder="0" bind:value={amount} />
    <button type="button" class="heal" disabled={!ready} title="Höchstens bis zum Maximum" onclick={() => book(healed)}>Heilung</button>
  </div>
</SheetBox>

<style>
  .max { display: flex; align-items: baseline; justify-content: space-between; border-bottom: 1px solid var(--border-strong); }
  .max-val { font-weight: 700; }
  .big { flex: 1; display: grid; place-items: center; min-height: 3rem; font-size: 1.9rem; font-weight: 700; }
  .book { display: grid; grid-template-columns: 1fr 2.6rem 1fr; gap: 0.25rem; }
  .book input { min-width: 0; text-align: center; font-weight: 600; padding: 0.2rem; border: 1px solid var(--border-strong); border-radius: 5px; background: var(--bg); color: var(--ink); }
  .book button {
    padding: 0.25rem 0;
    border: 1px solid currentColor;
    border-radius: 5px;
    background: var(--bg);
    font-size: 0.72rem;
    font-weight: 600;
    cursor: pointer;
  }
  .book button:disabled { opacity: 0.55; cursor: default; }
  .hurt { color: var(--red); }
  .heal { color: var(--green); }
  @media (pointer: coarse) { .book button, .book input { min-height: 2.4rem; } }
</style>
