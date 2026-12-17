<script lang="ts">
  import { diffMark, type DiffDir } from '../../utils/diffHighlight';
  import type { Character } from '../../schemas/characterSchema';
  import type { CombatFallbacks } from '../../domain/derived/combatFallbacks';
  import type { CombatTips } from '../../services/characterSheetTips';
  import type { CharacterFormFields } from '../../services/characterFormFields';
  import { adjustmentSum, type CombatStat } from '../../schemas/combatAdjustment';
  import { sign } from '../../utils/num';
  import AdjustmentPopover from './AdjustmentPopover.svelte';
  import HitDicePopover from './HitDicePopover.svelte';
  import { hitDiceText } from '../../domain/derived/hitDice';
  import GlossaryTerm from '../ui/GlossaryTerm.svelte';
  import './form.css';

  let { form, fallbacks, tips, saved, dirOf, hpTipHtml = '', acTipHtml = '' }: {
    form: CharacterFormFields;
    fallbacks: CombatFallbacks;
    tips: CombatTips;
    saved?: Character | null;
    dirOf: (old: unknown, now: unknown) => DiffDir;
    /** Leer, solange die Bibliotheken laden. */
    hpTipHtml?: string;
    /** Leer, solange die Bibliotheken laden. */
    acTipHtml?: string;
  } = $props();

  const orDash = (n: number | null): string => (n === null ? '—' : String(n));
  const hpMax = $derived(form.hpMax.trim() || orDash(fallbacks.hpMax));
  const speed = $derived(form.speed.trim() || fallbacks.speed);

  const hpMaxNumber = $derived.by(() => {
    const n = Number.parseInt(hpMax, 10);
    return Number.isNaN(n) ? null : n;
  });
  let diceOpen = $state(false);

  let open = $state<CombatStat | null>(null);
  const toggle = (stat: CombatStat) => { open = open === stat ? null : stat; };
  const legacy = (stat: CombatStat): boolean =>
    stat === 'proficiencyBonus' ? form.proficiencyBonus !== null : !!form[stat].trim();
</script>

{#snippet computed(stat: CombatStat, label: string, value: string, tipHtml: string)}
  {@const list = form.combatAdjustments[stat]}
  <div class="stat" class:has-tip={tipHtml && open !== stat}
    use:diffMark={dirOf(
      [saved?.combatAdjustments?.[stat] ?? [], stat === 'hpMax' ? saved?.hpDiceTotal : undefined],
      [$state.snapshot(list), stat === 'hpMax' ? form.hpDiceTotal ?? undefined : undefined],
    )}>
    {label}
    <span class="value" class:legacy={legacy(stat)}>{value}</span>
    <button type="button" class="adj-toggle" class:active={list.length}
      title="Anpassungen: Zu- und Abschläge mit Anlass" onclick={() => toggle(stat)}>
      {list.length ? `${sign(adjustmentSum(list))}${stat === 'speed' ? ' ft' : ''}` : '±'}
    </button>
    {#if tipHtml}<span class="tip">{@html tipHtml}</span>{/if}
    {#if open === stat}
      <AdjustmentPopover {stat} {list} onclose={() => (open = null)}>
        {#if stat === 'hpMax'}
          <label class="dice" title="Summe aller Trefferwürfel, Stufe 1 mit Maximum, ohne KON und Boni je Stufe">
            Würfelsumme <input type="number" min="1" bind:value={form.hpDiceTotal} placeholder="—" />
          </label>
        {/if}
      </AdjustmentPopover>
    {/if}
  </div>
{/snippet}

<div class="combat-grid">
  {@render computed('ac', 'RK', form.ac.trim() || orDash(fallbacks.ac), acTipHtml)}
  {@render computed('initiative', 'Initiative', form.initiative.trim() || fallbacks.initiative, tips.initiative)}
  {@render computed('speed', 'Bewegung', speed ? `${speed} m` : '—', tips.speed)}
  {@render computed('proficiencyBonus', 'Übungsbonus', sign(form.proficiencyBonus ?? fallbacks.proficiencyBonus), tips.proficiencyBonus)}
  {@render computed('hpMax', 'TP max', hpMax, hpTipHtml)}
  <label class="stat" use:diffMark={dirOf(saved?.hpCurrent, form.hpCurrent)} class:has-tip={tips.hpCurrent}>TP aktuell<input bind:value={form.hpCurrent} placeholder={hpMax} />
    {#if tips.hpCurrent}<span class="tip">{@html tips.hpCurrent}</span>{/if}
  </label>
  <label class="stat" use:diffMark={dirOf(saved?.hpTemp, form.hpTemp)}>Temp. TP<input bind:value={form.hpTemp} placeholder="0" /></label>
  {#if fallbacks.hitDice.length}
    <div class="stat" use:diffMark={dirOf(saved?.hitDiceSpent ?? {}, $state.snapshot(form.hitDiceSpent))}>
      Trefferwürfel<span class="value">{hitDiceText(fallbacks.hitDice, form.hitDiceSpent)}</span>
      <button type="button" class="adj-toggle" class:active={diceOpen}
        title="Trefferwürfel bei kurzer Rast ausgeben" onclick={() => (diceOpen = !diceOpen)}>Rast</button>
      {#if diceOpen}
        <HitDicePopover stock={fallbacks.hitDice} bind:spent={form.hitDiceSpent} bind:hpCurrent={form.hpCurrent}
          hpMax={hpMaxNumber} conMod={fallbacks.conMod} onclose={() => (diceOpen = false)} />
      {/if}
    </div>
  {:else}
    <label class="stat" use:diffMark={dirOf(saved?.hitDice, form.hitDice)}>Trefferwürfel<input bind:value={form.hitDice} placeholder="5W10" /></label>
  {/if}
  <label class="stat" use:diffMark={dirOf(saved?.heroicInspiration, form.heroicInspiration)}>
    <GlossaryTerm term="Heldische Inspiration">Inspiration</GlossaryTerm>
    <input type="checkbox" class="flag" bind:checked={form.heroicInspiration} />
  </label>
  <label class="stat" use:diffMark={dirOf(saved?.exhaustion, form.exhaustion)}>
    <GlossaryTerm term="Erschöpfung" />
    <select bind:value={form.exhaustion}>
      {#each [0, 1, 2, 3, 4, 5, 6] as n (n)}<option value={n}>{n}</option>{/each}
    </select>
  </label>
</div>

<style>
  .combat-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(4.5rem, 6rem));
    gap: 0.4rem;
  }
  .stat {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    background: var(--surface);
    border-radius: 6px;
    padding: 0.3rem 0.4rem 0.4rem;
    align-items: center;
    text-align: center;
    font-size: 0.68rem;
    color: var(--ink-muted);
  }
  .stat input {
    width: 100%;
    text-align: center;
    font-size: 0.95rem;
    font-weight: 600;
    background: var(--bg);
  }
  .stat input.flag { width: auto; margin: 0.3rem 0; }
  .stat select { width: 100%; text-align: center; font-weight: 600; background: var(--bg); }
  .value {
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--arcane);
    padding: 0.25rem 0;
  }
  .value.legacy { color: var(--copper); }
  .adj-toggle {
    position: absolute; top: 0.15rem; right: 0.2rem;
    background: none; border: none; cursor: pointer; padding: 0 0.15rem;
    font-size: 0.65rem; color: var(--ink-muted); opacity: 0.6;
  }
  .stat:hover .adj-toggle, .adj-toggle.active { opacity: 1; }
  .adj-toggle.active { color: var(--arcane); font-weight: 600; }
  .adj-toggle:hover { color: var(--arcane); }
  .dice { flex-direction: row; align-items: center; gap: 0.4rem; font-size: 0.75rem; }
  .dice input { width: 3.6rem; font-size: 0.75rem; padding: 0.1rem 0.25rem; text-align: center; }
</style>
