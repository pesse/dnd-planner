<script lang="ts">
  import {
    hitDieHealing, healedHp, leftOf, returnHitDie, spendHitDie, spentOf,
    type HitDiceSpent, type HitDieStock,
  } from '../../domain/derived/hitDice';
  import { throwDice } from '../../utils/dice';
  import { sign } from '../../utils/num';
  import GlossaryTerm from '../ui/GlossaryTerm.svelte';
  import './form.css';

  let { stock, spent = $bindable(), hpCurrent = $bindable(), hpMax, conMod, onclose }: {
    stock: HitDieStock[];
    spent: HitDiceSpent;
    hpCurrent: string;
    hpMax: number | null;
    conMod: number;
    onclose: () => void;
  } = $props();

  let root: HTMLDivElement;
  /** Je Würfelgröße der selbst geworfene Wert; leer = die App würfelt. */
  let typed = $state<Record<number, number | null>>({});
  let last = $state('');

  function onWindowClick(e: MouseEvent) {
    if (!root.parentElement?.contains(e.target as Node)) onclose();
  }

  function spend(s: HitDieStock) {
    const own = typed[s.die];
    const roll = own && own >= 1 && own <= s.die ? own : throwDice({ count: 1, sides: s.die, bonus: 0 }).total;
    const heal = hitDieHealing(roll, conMod);
    // Leer heißt unverletzt — dann gibt es nichts zu heilen, der Würfel ist trotzdem weg.
    hpCurrent = healedHp(hpCurrent, hpMax, heal);
    spent = spendHitDie(spent, s.die);
    typed[s.die] = null;
    last = `W${s.die}: ${roll} ${sign(conMod)} = ${heal} TP`;
  }

  function longRest() {
    spent = {};
    last = 'Alle Trefferwürfel zurück';
  }
</script>

<svelte:window onclick={onWindowClick} onkeydown={(e) => e.key === 'Escape' && onclose()} />

<div class="hd-pop" bind:this={root}>
  <div class="hd-title"><GlossaryTerm term="Kurze Rast" />: Würfel ausgeben</div>
  {#each stock as s (s.die)}
    <div class="hd-row">
      <span class="hd-die">W{s.die}</span>
      <span class="hd-left">{leftOf(s, spent)} von {s.total}</span>
      <input type="number" min="1" max={s.die} bind:value={typed[s.die]} placeholder="Wurf"
        title="Selbst gewürfelt eintragen; leer würfelt die App" />
      <button type="button" class="hd-btn" disabled={!leftOf(s, spent)} onclick={() => spend(s)}>Ausgeben</button>
      <button type="button" class="hd-undo" disabled={!spentOf(s, spent)} title="Einen Würfel zurückgeben, ohne die TP zu ändern"
        onclick={() => (spent = returnHitDie(spent, s.die))}>↶</button>
    </div>
  {/each}
  {#if last}<div class="hd-last">{last}</div>{/if}
  <button type="button" class="hd-btn hd-rest" onclick={longRest}>
    <GlossaryTerm term="Lange Rast" />: alle zurück
  </button>
</div>

<style>
  .hd-pop {
    position: absolute; top: calc(100% + 0.2rem); right: 0; z-index: 20;
    display: flex; flex-direction: column; gap: 0.3rem;
    width: 17rem; padding: 0.45rem;
    background: var(--bg); border: 1px solid var(--border-strong); border-radius: 6px;
    box-shadow: 0 4px 12px rgb(0 0 0 / 0.2);
    text-align: left; color: var(--ink);
  }
  .hd-title { font-size: 0.72rem; color: var(--ink-muted); }
  .hd-row { display: flex; align-items: center; gap: 0.35rem; font-size: 0.75rem; }
  .hd-die { font-weight: 700; color: var(--arcane); width: 2.2rem; }
  .hd-left { flex: 1; color: var(--ink-soft); }
  .hd-row input { width: 3.4rem; font-size: 0.75rem; padding: 0.1rem 0.25rem; text-align: center; }
  .hd-btn { font-size: 0.72rem; padding: 0.1rem 0.4rem; }
  .hd-undo { background: none; border: none; cursor: pointer; color: var(--ink-muted); padding: 0 0.15rem; }
  .hd-undo:disabled, .hd-btn:disabled { opacity: 0.4; cursor: default; }
  .hd-last { font-size: 0.72rem; color: var(--copper); }
  .hd-rest { align-self: flex-start; }
</style>
