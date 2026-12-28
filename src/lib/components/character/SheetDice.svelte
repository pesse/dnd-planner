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
  import { REST_ICON, REST_LABEL } from './restLabels';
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

  const RESTS: RestKind[] = ['short-rest', 'long-rest'];
  let resting = $state<RestKind | null>(null);
  const blocked = $derived(restBlocked(character));

  const apply = (sign: 1 | -1, amount: number) => onPlay((sign < 0 ? damaged : healed)(character, amount));
</script>

{#snippet rests()}
  <div class="rests" class:docked={diceTray.open}>
    {#each RESTS as kind (kind)}
      {@const label = REST_LABEL[kind]}
      <button type="button" class="rest" disabled={!resources || !!blocked} title={blocked ? `${label}: ${blocked}` : label} aria-label={label} onclick={() => (resting = kind)}><img src={REST_ICON[kind]} alt="" /></button>
    {/each}
  </div>
{/snippet}

<div class="lay" style="--dice-right: {right}">
  {#if diceTray.open}
    <DiceTray target={diceLog.rolls[0]?.damageOf ? undefined : { name: character.name, apply }} {sharable} above={rests} onclose={() => (diceTray.open = false)} />
  {:else}
    {@render rests()}
    <button type="button" class="open" title="Würfel" aria-label="Würfel öffnen" onclick={() => (diceTray.open = true)}><img src="/branding/dice/button.webp" alt="" /></button>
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
    bottom: calc(var(--dice-bottom) + 3.7rem);
    z-index: 20;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .rests.docked { position: static; flex-direction: row; justify-content: flex-end; padding: 0 0.4rem 0.4rem; }
  button {
    width: 3.2rem;
    height: 3.2rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: none;
    box-shadow: 0 3px 10px rgba(20, 8, 0, 0.45);
    cursor: pointer;
    transition: transform 0.12s, filter 0.12s;
  }
  img { display: block; width: 100%; height: 100%; }
  button:hover:enabled { transform: scale(1.07); filter: brightness(1.15); }
  button:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
  button:disabled { filter: grayscale(1) brightness(0.8); cursor: default; }
</style>
