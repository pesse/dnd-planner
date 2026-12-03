<script lang="ts">
  /**
   * Gemeinsames Picker-UI für Charakterbogen UND Erstell-Wizard, rein präsentierend wie der
   * `WeaponMasteryPicker`: Kontingent und Optionen beschafft der Aufrufer über
   * `optionPoolOffers(...)`. Gebunden ist die GANZE Liste des Charakters — den Schnitt auf
   * diesen Pool macht `poolPicks`, damit es nur einen Schreibweg gibt.
   */
  import type { OptionPick } from '../../schemas/characterSchema';
  import { poolPicks, toggleOptionPick, unmetPrerequisite, type OptionPoolOffer } from '../../services/declaration/optionPool';
  import { createHoverTip } from '../../utils/hoverTip.svelte';
  import TextTooltip from '../ui/TextTooltip.svelte';
  import type { DiffDir } from '../../utils/diffHighlight';

  let {
    offer,
    picks = $bindable(),
    diff = 'none',
  }: {
    offer: OptionPoolOffer;
    picks: OptionPick[];
    diff?: DiffDir;
  } = $props();

  const mine = $derived(poolPicks(picks, offer.featureKey));

  // Eigener Schwebe-Tooltip statt `title`: die Optionshilfe ist Markdown, das Attribut kann nur Text.
  const tip = createHoverTip<string>();

  // Gewähltes, das die Deklaration nicht mehr anbietet — ANGEZEIGT statt still gekappt.
  const overflow = $derived(mine.filter((p) => !offer.options.some((o) => o.value === p.value)));

  const drop = (value: string) => {
    picks = picks.filter((p) => p.sourceKey !== offer.featureKey || p.value !== value);
  };
</script>

<div class="pool-panel" class:diff-up={diff === 'up'} class:diff-down={diff === 'down'}>
  <div class="head">
    <span class="title">
      {offer.titleDe} — {offer.className}: {offer.allowance} {offer.allowance === 1 ? 'Option' : 'Optionen'}
    </span>
    <span class="count" class:full={mine.length >= offer.allowance}>
      {mine.length} von {offer.allowance} belegt
    </span>
  </div>

  <div class="options">
    {#each offer.options as o (o.value)}
      {@const picked = mine.some((p) => p.value === o.value)}
      {@const unmet = unmetPrerequisite(picks, offer, o)}
      <button
        type="button"
        class="opt"
        class:picked
        class:unmet={picked && !!unmet}
        disabled={!picked && (!!unmet || mine.length >= offer.allowance)}
        onmouseenter={(e) => tip.show(e, unmet ? `**Voraussetzung fehlt:** ${unmet}\n\n${o.helpDe}` : o.helpDe || null)}
        onmousemove={tip.move}
        onmouseleave={tip.hide}
        onclick={() => { picks = toggleOptionPick(picks, offer, o); tip.hide(); }}
      >{o.labelDe || o.value}</button>
    {/each}
  </div>

  {#if overflow.length}
    <p class="warn">Nicht (mehr) angeboten — Deklaration geändert:</p>
    <div class="options">
      {#each overflow as p (p.value)}
        <button type="button" class="opt overflow" title="Entfernen" onclick={() => drop(p.value)}>
          {p.valueDe || p.value} ✕
        </button>
      {/each}
    </div>
  {/if}
</div>

<TextTooltip text={tip.data} x={tip.x} y={tip.y} />

<style>
  .pool-panel {
    border: 1px solid color-mix(in srgb, var(--arcane, var(--gold)) 35%, var(--surface));
    border-radius: 5px; background: color-mix(in srgb, var(--arcane, var(--gold)) 6%, var(--bg-panel));
    padding: 0.45rem 0.6rem;
    display: flex; flex-direction: column; gap: 0.3rem;
  }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
  .title { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--arcane, var(--gold)); }
  .count { font-size: 0.72rem; color: var(--ink-muted); }
  .count.full { color: var(--arcane, var(--gold)); }
  .options { display: flex; flex-wrap: wrap; gap: 0.25rem; }
  .opt {
    background: var(--bg-panel); border: 1px solid var(--border); border-radius: 10px;
    color: var(--ink-soft); cursor: help; font-family: inherit; font-size: 0.74rem;
    padding: 0.05rem 0.45rem;
  }
  .opt:hover:not(:disabled) { border-color: var(--arcane, var(--gold)); color: var(--arcane, var(--gold)); }
  .opt.picked {
    background: color-mix(in srgb, var(--arcane, var(--gold)) 30%, var(--bg-panel));
    color: var(--ink); border-color: var(--arcane, var(--gold));
  }
  .opt:disabled { opacity: 0.45; cursor: not-allowed; }
  .opt.picked.unmet { border-color: var(--danger); color: var(--danger); }
  .opt.overflow { border-color: var(--danger); color: var(--danger); cursor: pointer; }
  .warn { margin: 0.1rem 0 0; font-size: 0.72rem; color: var(--danger); }
</style>
