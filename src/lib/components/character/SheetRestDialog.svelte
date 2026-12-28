<script lang="ts">
  /** Eine Rast beenden: zeigt vorher, was sie zurückbringt. */
  import './sheet.css';
  import type { Character } from '../../schemas/characterSchema';
  import type { PlayPatch } from '../../domain/derived/playState';
  import type { HitDieStock } from '../../domain/derived/hitDice';
  import type { ResolvedResource } from '../../domain/resources/resolve';
  import { currentHp } from '../../domain/derived/playState';
  import { int } from '../../utils/num';
  import { REST_ICON, REST_LABEL } from './restLabels';
  import { restBlocked, rested, type RestKind } from '../../domain/derived/rest';
  import Modal from '../ui/Modal.svelte';
  import SheetHitDice from './SheetHitDice.svelte';

  let { character: c, kind, resources, hitDice, onPlay, onclose }: {
    character: Character;
    kind: RestKind;
    resources: ResolvedResource[];
    hitDice: readonly HitDieStock[];
    onPlay: (patch: PlayPatch) => void;
    onclose: () => void;
  } = $props();

  const result = $derived(rested(c, kind, resources));
  const blocked = $derived(restBlocked(c));
  const hp = $derived(currentHp(c));
  const share = $derived(Math.max(0, Math.min(100, (100 * (hp ?? 0)) / (int(c.hpMax) || 1))));

  /** Vor dem Bogen-Popup der Kampfkarte, das bei Esc sonst mit zuginge. */
  function onKey(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    onclose();
  }

  function finish() {
    onPlay(result.patch);
    onclose();
  }
</script>

<svelte:window onkeydowncapture={onKey} />

<!-- Ohne Backdrop: beim Einsetzen der Trefferwürfel bleibt die Würfel-Box sichtbar. -->
<Modal title={REST_LABEL[kind]} contentClass="rest-dialog" width="min(400px, 94vw)" pad="0px" padBottom="0px" layer={1300} {onclose}>
  <div class="sheet rest">
    <div class="intro">
      <img src={REST_ICON[kind]} alt="" />
      <div class="hp">
        <span class="hp-line"><span>Trefferpunkte</span><span><strong>{hp ?? '—'}</strong> / {c.hpMax || '—'}</span></span>
        <span class="bar"><span style:width="{share}%"></span></span>
      </div>
    </div>
    {#if kind === 'short-rest'}
      <div class="dice" data-no-dice-refs><SheetHitDice character={c} {hitDice} {onPlay} /></div>
      <p class="quiet">Trefferwürfel anklicken, um zu würfeln und zu heilen.</p>
    {/if}
    <h4>Das bringt die Rast</h4>
    {#if result.gainsDe.length}
      <ul>{#each result.gainsDe as line (line)}<li>{line}</li>{/each}</ul>
    {:else}<p class="quiet">{kind === 'short-rest' ? 'Kein Vorrat füllt sich auf.' : 'Alles ist schon voll.'}</p>{/if}
    {#if kind === 'long-rest' && result.dawnDe.length}
      <p class="quiet">Erst im Morgengrauen, bitte selbst auffüllen: {result.dawnDe.join(', ')}</p>
    {/if}
    <div class="actions">
      <button type="button" onclick={onclose}>Abbrechen</button>
      <button type="button" class="done" disabled={!!blocked} title={blocked} onclick={finish}>Rast beenden</button>
    </div>
  </div>
</Modal>

<style>
  /* Lederleiste und Pergamentteil der Würfel-Box. */
  :global(.dialog.rest-dialog) { gap: 0; background: none; border: none; border-radius: 0; box-shadow: none; filter: drop-shadow(0 8px 12px rgba(20, 8, 0, 0.55)); }
  :global(.rest-dialog .modal-header) {
    flex: none;
    box-sizing: border-box;
    aspect-ratio: 1100 / 136;
    margin: 0;
    padding: 0.2rem 3.2rem 0 3.6rem;
    border: none;
    background: url('/branding/dice/header.webp') center / 100% 100% no-repeat;
  }
  :global(.rest-dialog .modal-title) { font-family: var(--font-display); letter-spacing: 0.08em; color: #f0d68e; text-shadow: 0 1px 2px #000; }
  :global(.rest-dialog .modal-header .close-btn), :global(.rest-dialog .modal-header .close-btn:hover) { color: #f0d68e; }
  .rest {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    padding: 0.8rem 1rem 0.9rem;
    border: 1px solid #3a2416;
    border-radius: 10px;
    background: var(--bg-panel);
    color: var(--ink);
    font-size: 0.85rem;
  }
  p, ul, h4 { margin: 0; }
  .intro { display: flex; align-items: center; gap: 0.8rem; }
  .intro img { width: 4rem; height: 4rem; }
  .hp { flex: 1; }
  .hp-line { display: flex; justify-content: space-between; align-items: baseline; }
  .hp-line strong { font-family: var(--font-display); font-size: 1.4rem; }
  .bar { display: block; height: 0.5rem; margin-top: 0.2rem; border: 1px solid var(--border-strong); border-radius: 1rem; background: var(--surface); overflow: hidden; }
  .bar span { display: block; height: 100%; background: var(--red-fill); transition: width 0.4s; }
  .dice { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.3rem 1.2rem; }
  .dice + .quiet { text-align: center; }
  h4 { padding-top: 0.5rem; border-top: 1px solid var(--border); font-family: var(--font-display); font-size: 0.9rem; color: var(--gold); }
  ul { padding: 0; list-style: none; }
  li { padding: 0.1rem 0; }
  li::before { content: '◆'; margin-right: 0.5rem; font-size: 0.6rem; vertical-align: 0.1rem; color: var(--gold); }
  .quiet { color: var(--ink-muted); font-size: 0.78rem; }
  .actions { display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 0.2rem; }
  .actions button { padding: 0.35rem 0.9rem; border: 1px solid var(--border-strong); border-radius: 5px; background: var(--bg-raised); color: var(--ink); cursor: pointer; }
  .actions .done { border-color: var(--red-fill); background: var(--red-fill); color: var(--on-red-fill); font-family: var(--font-display); font-weight: 700; }
  .actions button:disabled { opacity: 0.55; cursor: default; }
  @media (pointer: coarse) { .actions button { min-height: 2.4rem; } }
</style>
