<script lang="ts">
  /** Eine Rast beenden: zeigt vorher, was sie zurückbringt. */
  import './sheet.css';
  import type { Character } from '../../schemas/characterSchema';
  import type { PlayPatch } from '../../domain/derived/playState';
  import type { HitDieStock } from '../../domain/derived/hitDice';
  import type { ResolvedResource } from '../../domain/resources/resolve';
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
<Modal title={kind === 'short-rest' ? 'Kurze Rast' : 'Lange Rast'} width="min(380px, 92vw)" layer={1300} {onclose}>
  <div class="sheet rest">
    {#if kind === 'short-rest'}
      <p>Trefferpunkte <strong>{c.hpCurrent || c.hpMax || '—'}</strong> von {c.hpMax || '—'}. Trefferwürfel anklicken, um dich zu heilen:</p>
      <div class="dice" data-no-dice-refs><SheetHitDice character={c} {hitDice} {onPlay} /></div>
    {/if}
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
  .rest { display: flex; flex-direction: column; gap: 0.6rem; font-size: 0.85rem; color: var(--ink); }
  p, ul { margin: 0; }
  ul { padding-left: 1.1rem; }
  .dice { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.3rem 1rem; }
  .quiet { color: var(--ink-muted); }
  .actions { display: flex; justify-content: flex-end; gap: 0.5rem; }
  .actions button { padding: 0.3rem 0.7rem; border: 1px solid var(--border-strong); border-radius: 5px; background: var(--bg); color: var(--ink); cursor: pointer; }
  .actions button:disabled { opacity: 0.55; cursor: default; }
  .actions .done { font-weight: 700; }
  @media (pointer: coarse) { .actions button { min-height: 2.4rem; } }
</style>
