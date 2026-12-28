<script lang="ts" module>
  /** Wurf in Arbeit und Lage der Box überdauern das Schließen der Box und der Karte. */
  let pos = $state<{ x: number; y: number } | null>(null);
  let historyOpen = $state(false);
</script>

<script lang="ts">
  /** Frei verschiebbare Würfel-Box über Kampfkarte oder Bogen; der letzte Wurf rollt in 3D. Lage über `--dice-top/-right/-bottom`. */
  import { onMount, type Snippet } from 'svelte';
  import { textTip } from '../ui/textTip.svelte';
  import { withRule } from '../ui/ruleTips.svelte';
  import { addToPool, EMPTY_POOL, parsePool, poolDe } from '../../utils/dice';
  import DiceStage from './DiceStage.svelte';
  import EyeIcon from '../ui/EyeIcon.svelte';
  import { diceLog, type Roll } from '../../services/dice/diceLog.svelte';
  import { diceTray, rollFormula, rollMode } from '../../services/dice/diceTray.svelte';

  let { target, sharable = false, tip = textTip, above, onclose }: {
    /** Wer den Wurf als Schaden oder Heilung bekommt; null = niemand gewählt, undefined = gibt es hier nicht. */
    target: { name: string; apply: (sign: 1 | -1, amount: number) => void } | null | undefined;
    /** Es gibt ein Spielerfenster, das die Würfe zeigen kann. */
    sharable?: boolean;
    tip?: typeof textTip;
    /** Knöpfe über der Box; sie wandern beim Verschieben mit. */
    above?: Snippet;
    onclose: () => void;
  } = $props();

  const QUICK = [4, 6, 8, 10, 12, 20, 100];
  const GLYPHS: Record<number, string> = {
    4: '12,2.5 22,20.5 2,20.5',
    6: '3.5,3.5 20.5,3.5 20.5,20.5 3.5,20.5',
    8: '12,1.5 21.5,12 12,22.5 2.5,12',
    10: '12,1.5 21.5,10 12,22.5 2.5,10',
    12: '12,1.5 22.5,9.2 18.5,21.5 5.5,21.5 1.5,9.2',
    20: '12,1.5 21.5,6.8 21.5,17.2 12,22.5 2.5,17.2 2.5,6.8',
    100: '12,1.5 21.5,10 12,22.5 2.5,10',
  };

  let box = $state<HTMLElement>();
  let invalid = $state(false);
  let drag: { dx: number; dy: number } | null = null;

  const history = $derived(diceLog.rolls);
  const latest = $derived(history[0]);
  const pool = $derived(diceTray.formula.trim() ? parsePool(diceTray.formula) : EMPTY_POOL);
  const counts = $derived(new Map(pool?.dice.map((d) => [d.sides, d.count])));

  function pick(sides: number) {
    if (!pool) return void (invalid = true);
    diceTray.formula = poolDe(addToPool(pool, sides));
  }

  function rollPool() {
    invalid = !rollFormula(diceTray.formula);
    if (!invalid) diceTray.formula = '';
  }

  function grab(e: PointerEvent) {
    if ((e.target as HTMLElement).closest('button') || !box) return;
    const r = box.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function place(x: number, y: number) {
    if (!box?.offsetParent) return;
    const area = box.offsetParent.getBoundingClientRect();
    const clamp = (v: number, max: number) => Math.min(Math.max(0, v), Math.max(0, max));
    pos = { x: clamp(x, area.width - box.offsetWidth), y: clamp(y, area.height - box.offsetHeight) };
  }

  function move(e: PointerEvent) {
    if (!drag || !box?.offsetParent) return;
    const area = box.offsetParent.getBoundingClientRect();
    place(e.clientX - drag.dx - area.left, e.clientY - drag.dy - area.top);
  }

  // Die gemerkte Lage kann von einer größeren Fläche stammen.
  onMount(() => pos && place(pos.x, pos.y));

  const adding = $derived(latest?.check ? `Wirft einen zweiten W20 zu „${latest.check.title}“` : 'Zwei W20');
</script>

{#snippet detail(r: Roll)}
  {r.label}
  {#if r.dice.length > 1 || r.bonus}
    · [{#each r.dice as d, j}{j ? ', ' : ''}<span class:dropped={r.kept != null && d.value !== r.kept}>{d.value}</span>{/each}]{r.bonus > 0 ? ` + ${r.bonus}` : r.bonus < 0 ? ` − ${-r.bonus}` : ''}
  {/if}
{/snippet}

<section bind:this={box} class="tray" data-no-dice-refs style={pos ? `left: ${pos.x}px; top: ${pos.y}px; right: auto; bottom: auto;` : ''} aria-label="Würfel">
  {@render above?.()}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <header onpointerdown={grab} onpointermove={move} onpointerup={() => (drag = null)}>
    <span class="title">Würfel</span>
    {#if sharable}<button class="share" class:on={diceTray.shared} aria-pressed={diceTray.shared} title={diceTray.shared ? 'Spieler sehen die Würfe — verdeckt würfeln' : 'Würfe im Spielerfenster zeigen'} onclick={() => (diceTray.shared = !diceTray.shared)}><EyeIcon closed={!diceTray.shared} /></button>{/if}
    {#if history.length}<button title="Verlauf leeren" onclick={() => (diceLog.rolls = [])}>🧹</button>{/if}
    <button title="Würfel schließen" onclick={onclose}>✕</button>
  </header>

  <DiceStage roll={latest} empty="Würfel wählen, dann werfen">
    {#if latest && !latest.noHp && target !== undefined}
      <div class="apply">
        <button class="hurt" disabled={!target || latest.total <= 0} title={target ? `${latest.total} Schaden auf ${target.name}` : 'Erst eine Figur auswählen'} onclick={() => target?.apply(-1, latest.total)}>⚔</button>
        <button class="mend" disabled={!target || latest.total <= 0} title={target ? `${latest.total} TP Heilung für ${target.name}` : 'Erst eine Figur auswählen'} onclick={() => target?.apply(1, latest.total)}>✚</button>
      </div>
    {/if}
  </DiceStage>

  <div class="content">
    <div class="quick">
      {#each QUICK as sides}
        <button class:picked={counts.has(sides)} title="W{sides} in den Wurf legen" aria-label="W{sides}" onclick={() => pick(sides)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <polygon points={GLYPHS[sides]} />
            <text x="12" y={sides === 4 ? 17.5 : 13}>{sides === 100 ? '%' : sides}</text>
          </svg>
          {#if counts.get(sides)}<span class="count">{counts.get(sides)}</span>{/if}
        </button>
      {/each}
    </div>
    <form class="row" onsubmit={(e) => { e.preventDefault(); rollPool(); }}>
      <span class="pool">
        <input bind:value={diceTray.formula} class:invalid placeholder="z. B. 3W8+2" aria-label="Wurf" oninput={() => (invalid = false)} />
        {#if diceTray.formula}<button type="button" class="clear" title="Wurf leeren" onclick={() => { diceTray.formula = ''; invalid = false; }}>✕</button>{/if}
      </span>
      <button type="submit" class="go" disabled={!diceTray.formula.trim()}>Würfeln</button>
    </form>
    <div class="row">
      <button class="d20" use:tip={withRule(`${adding}, der höhere zählt.`, 'srd-2024_advantage')} onclick={() => rollMode('adv')}>▲ Vorteil</button>
      <button class="d20" use:tip={withRule(`${adding}, der niedrigere zählt.`, 'srd-2024_disadvantage')} onclick={() => rollMode('dis')}>▼ Nachteil</button>
      {#if history.length > 1}
        <button class="toggle" aria-expanded={historyOpen} title="Verlauf {historyOpen ? 'zuklappen' : 'aufklappen'}" onclick={() => (historyOpen = !historyOpen)}>
          <span class="caret">▸</span>{history.length - 1}
        </button>
      {/if}
    </div>
    {#if history.length > 1 && historyOpen}
      <ol class="history">
        {#each history.slice(1) as r (r.id)}
          <li>
            <span class="total" class:hit={r.crit === 'hit'} class:miss={r.crit === 'miss'}>{r.total}</span>
            {#if r.formula}
              <button class="detail again" title="{r.formula} wieder in den Wurf legen" onclick={() => (diceTray.formula = r.formula)}>{@render detail(r)}</button>
            {:else}
              <span class="detail">{@render detail(r)}</span>
            {/if}
          </li>
        {/each}
      </ol>
    {/if}
  </div>
</section>

<style>
  .tray {
    position: absolute;
    top: var(--dice-top, 0.75rem);
    right: var(--dice-right, 0.75rem);
    bottom: var(--dice-bottom, auto);
    z-index: 20;
    width: 17rem;
    max-height: calc(100% - 1.5rem);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    filter: drop-shadow(0 8px 12px rgba(20, 8, 0, 0.55));
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.2rem;
    aspect-ratio: 1100 / 136;
    padding: 0.15rem 2.3rem 0 2.6rem;
    background: url('/branding/dice/header.webp') center / 100% 100% no-repeat;
    cursor: move;
    user-select: none;
    touch-action: none;
  }
  .title {
    flex: 1;
    font-family: var(--font-display);
    font-weight: 700;
    letter-spacing: 0.08em;
    color: #f0d68e;
    text-shadow: 0 1px 2px #000;
  }
  header .share.on {
    color: #9df0a0;
  }
  header button {
    background: none;
    border: none;
    color: #f0d68e;
    padding: 0.1rem 0.35rem;
  }
  .apply {
    position: absolute;
    right: 0.15rem;
    bottom: 0.1rem;
    display: flex;
    gap: 0.2rem;
  }
  .apply button {
    width: 1.5rem;
    height: 1.5rem;
    padding: 0;
    font-size: 0.8rem;
    line-height: 1;
    color: #fff;
    border: 1px solid rgba(0, 0, 0, 0.4);
    border-radius: 50%;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
    cursor: pointer;
  }
  .apply .hurt {
    background: #8e1c12;
  }
  .apply .mend {
    background: #2f6b2a;
  }
  .apply button:disabled {
    opacity: 0.35;
    cursor: default;
  }
  .content {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    padding: 0.55rem 0.6rem 0.6rem;
    min-height: 0;
    background: var(--bg-panel);
    border: 1px solid #3a2416;
    border-radius: 10px;
  }
  .quick {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 0.2rem;
  }
  .quick button {
    position: relative;
    padding: 0.15rem;
    aspect-ratio: 1;
    border-radius: 6px;
  }
  .quick svg {
    width: 100%;
    height: 100%;
    display: block;
  }
  .quick polygon {
    fill: color-mix(in srgb, var(--arcane) 14%, transparent);
    stroke: var(--arcane);
    stroke-width: 1.4;
    stroke-linejoin: round;
  }
  .quick text {
    font: 700 7.5px var(--font-ui);
    fill: var(--ink);
    text-anchor: middle;
    dominant-baseline: middle;
  }
  .quick button.picked {
    border-color: var(--red);
    background: color-mix(in srgb, var(--red) 10%, var(--bg-raised));
  }
  .quick button.picked polygon {
    fill: var(--arcane);
  }
  .quick button.picked text {
    fill: #fff;
  }
  .count {
    position: absolute;
    top: -0.35rem;
    right: -0.3rem;
    min-width: 1rem;
    padding: 0 0.2rem;
    border-radius: 0.5rem;
    background: var(--red-fill);
    color: var(--on-red-fill);
    font-size: 0.65rem;
    font-weight: 700;
    line-height: 1rem;
  }
  .row {
    display: flex;
    gap: 0.25rem;
  }
  button {
    background: var(--bg-raised);
    border: 1px solid var(--border);
    border-radius: 4px;
    color: var(--ink-soft);
    cursor: pointer;
    font-size: 0.75rem;
    padding: 0.2rem 0.3rem;
  }
  button:hover {
    border-color: var(--red);
  }
  .d20 {
    flex: 1;
  }
  .pool {
    position: relative;
    flex: 1;
    min-width: 0;
  }
  .pool input {
    width: 100%;
    box-sizing: border-box;
    padding: 0.2rem 1.4rem 0.2rem 0.35rem;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 4px;
    color: var(--ink);
    font-size: 0.8rem;
  }
  .clear {
    position: absolute;
    right: 0.1rem;
    top: 50%;
    transform: translateY(-50%);
    border: none;
    background: none;
    padding: 0 0.3rem;
  }
  .go {
    padding: 0.2rem 0.7rem;
    background: var(--red-fill);
    border-color: var(--red-fill);
    color: var(--on-red-fill);
    font-family: var(--font-display);
    font-weight: 700;
  }
  .go:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .pool input.invalid {
    border-color: var(--danger);
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: 0.2rem;
    color: var(--ink-muted);
    font-size: 0.7rem;
  }
  .caret {
    transition: transform 0.15s;
  }
  .toggle[aria-expanded='true'] .caret {
    transform: rotate(90deg);
  }
  .history {
    list-style: none;
    margin: 0;
    padding: 0.25rem 0 0;
    border-top: 1px solid var(--border);
    max-height: 7.5rem;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
  }
  li {
    display: flex;
    align-items: baseline;
    gap: 0.45rem;
    font-size: 0.75rem;
    color: var(--ink-muted);
  }
  .total {
    min-width: 1.8rem;
    text-align: right;
    font-weight: 700;
    color: var(--ink-soft);
  }
  .total.hit {
    color: var(--green);
  }
  .total.miss {
    color: var(--danger);
  }
  .detail.again {
    all: unset;
    cursor: pointer;
  }
  .detail.again:hover {
    text-decoration: underline dotted;
  }
  .dropped {
    text-decoration: line-through;
    opacity: 0.6;
  }
</style>
