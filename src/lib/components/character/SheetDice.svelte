<script lang="ts">
  /** Die Würfel-Box über dem Bogen; Schaden und Heilung gehen an diese Figur. */
  import type { Character } from '../../schemas/characterSchema';
  import { damaged, healed, type PlayPatch } from '../../domain/derived/playState';
  import { diceLog } from '../../services/dice/diceLog.svelte';
  import { diceTray } from '../../services/dice/diceTray.svelte';
  import DiceTray from '../dice/DiceTray.svelte';

  let { character, sharable = false, right = '0.75rem', onPlay }: {
    character: Character;
    /** Es gibt ein Spielerfenster, das die Würfe zeigen kann. */
    sharable?: boolean;
    /** Abstand vom rechten Rand der umgebenden Fläche. */
    right?: string;
    onPlay: (patch: PlayPatch) => void;
  } = $props();

  const apply = (sign: 1 | -1, amount: number) => onPlay((sign < 0 ? damaged : healed)(character, amount));
</script>

<div class="lay" style="--dice-right: {right}">
  {#if diceTray.open}
    <DiceTray target={diceLog.rolls[0]?.damageOf ? undefined : { name: character.name, apply }} {sharable} onclose={() => (diceTray.open = false)} />
  {:else}
    <button type="button" title="Würfel" aria-label="Würfel öffnen" onclick={() => (diceTray.open = true)}>🎲</button>
  {/if}
</div>

<style>
  .lay { display: contents; --dice-top: auto; --dice-bottom: 0.75rem; }
  button {
    position: absolute;
    right: var(--dice-right);
    bottom: var(--dice-bottom);
    z-index: 20;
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
  button:hover { border-color: var(--red); }
</style>
