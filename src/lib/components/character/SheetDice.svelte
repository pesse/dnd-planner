<script lang="ts">
  /** Rasten und Würfel-Box über dem Bogen; Schaden und Heilung gehen an diese Figur. */
  import type { Character } from '../../schemas/characterSchema';
  import { damaged, healed, type PlayPatch } from '../../domain/derived/playState';
  import type { HitDieStock } from '../../domain/derived/hitDice';
  import { restBlocked, type RestKind } from '../../domain/derived/rest';
  import type { ResolvedResource } from '../../domain/resources/resolve';
  import { diceLog } from '../../services/dice/diceLog.svelte';
  import { diceTray } from '../../services/dice/diceTray.svelte';
  import DiceTray from '../dice/DiceTray.svelte';
  import SheetRestDialog from './SheetRestDialog.svelte';

  let { character, resources, hitDice, sharable = false, right = '0.75rem', onPlay }: {
    character: Character;
    /** Fehlt, solange die Bibliotheken laden — vorher ist unbekannt, was eine Rast auffüllt. */
    resources: ResolvedResource[] | undefined;
    hitDice: readonly HitDieStock[];
    /** Es gibt ein Spielerfenster, das die Würfe zeigen kann. */
    sharable?: boolean;
    /** Abstand vom rechten Rand der umgebenden Fläche. */
    right?: string;
    onPlay: (patch: PlayPatch) => void;
  } = $props();

  const RESTS: { kind: RestKind; label: string; icon: string }[] = [
    { kind: 'short-rest', label: 'Kurze Rast', icon: '🔥' },
    { kind: 'long-rest', label: 'Lange Rast', icon: '🌙' },
  ];
  let resting = $state<RestKind | null>(null);
  const blocked = $derived(restBlocked(character));

  const apply = (sign: 1 | -1, amount: number) => onPlay((sign < 0 ? damaged : healed)(character, amount));
</script>

{#snippet rests()}
  <div class="rests" class:docked={diceTray.open}>
    {#each RESTS as { kind, label, icon } (kind)}
      <button type="button" class="rest" disabled={!resources || !!blocked} title={blocked ? `${label}: ${blocked}` : label} aria-label={label} onclick={() => (resting = kind)}>{icon}</button>
    {/each}
  </div>
{/snippet}

<div class="lay" style="--dice-right: {right}">
  {#if diceTray.open}
    <DiceTray target={diceLog.rolls[0]?.damageOf ? undefined : { name: character.name, apply }} {sharable} above={rests} onclose={() => (diceTray.open = false)} />
  {:else}
    {@render rests()}
    <button type="button" class="open" title="Würfel" aria-label="Würfel öffnen" onclick={() => (diceTray.open = true)}>🎲</button>
  {/if}
</div>
{#if resting && resources}
  <SheetRestDialog {character} kind={resting} {resources} {hitDice} {onPlay} onclose={() => (resting = null)} />
{/if}

<style>
  .lay { display: contents; --dice-top: auto; --dice-bottom: 0.75rem; }
  .open {
    position: absolute;
    right: var(--dice-right);
    bottom: var(--dice-bottom);
    z-index: 20;
  }
  .rests {
    position: absolute;
    right: var(--dice-right);
    bottom: calc(var(--dice-bottom) + 3.3rem);
    z-index: 20;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .rests.docked { position: static; flex-direction: row; justify-content: flex-end; padding: 0 0.4rem 0.4rem; }
  button {
    width: 2.8rem;
    height: 2.8rem;
    padding: 0;
    border: 1px solid var(--border-strong);
    border-radius: 50%;
    background: var(--bg-raised);
    font-size: 1.4rem;
    line-height: 1;
    box-shadow: 0 3px 10px rgba(20, 8, 0, 0.35);
    cursor: pointer;
  }
  button:hover:enabled { border-color: var(--red); }
  button:disabled { filter: grayscale(1); cursor: default; }
</style>
