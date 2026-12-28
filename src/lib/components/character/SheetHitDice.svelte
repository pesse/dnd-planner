<script lang="ts">
  /** Trefferwürfel als Kreise; ein Klick würfelt und heilt. */
  import type { Character } from '../../schemas/characterSchema';
  import type { PlayPatch } from '../../domain/derived/playState';
  import { leftOf, withHitDiceLeft, type HitDieStock } from '../../domain/derived/hitDice';
  import { restBlocked } from '../../domain/derived/rest';
  import { rollHitDie } from '../../services/sheetRolls';
  import { sign } from '../../utils/num';
  import SheetStock from './SheetStock.svelte';

  let { character: c, hitDice, onPlay }: {
    character: Character;
    /** Leer, solange ein Trefferwürfel unbekannt ist. */
    hitDice: readonly HitDieStock[];
    onPlay: (patch: PlayPatch) => void;
  } = $props();
</script>

{#each hitDice as s (s.die)}
  <SheetStock label="Trefferwürfel W{s.die}" name="W{s.die}" left={leftOf(s, c.hitDiceSpent)} max={s.total}
    onchange={(left) => onPlay({ hitDiceSpent: withHitDiceLeft(c.hitDiceSpent, s, left) })}
    spend={{ title: `W${s.die} ${sign(c.mods.con)} würfeln und heilen`, blocked: restBlocked(c), run: () => onPlay(rollHitDie(c, s.die)) }} />
{:else}{c.hitDice || '—'}{/each}
