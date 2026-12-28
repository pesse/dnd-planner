<script lang="ts">
  /** Todesrettungswürfe: je drei Kreise für Erfolge und Fehlschläge. */
  import './sheet.css';
  import type { Character } from '../../schemas/characterSchema';
  import { withDeathSaves, type PlayPatch } from '../../domain/derived/playState';
  import { textTip } from '../ui/textTip.svelte';
  import GlossaryTerm from '../ui/GlossaryTerm.svelte';
  import SheetPips from './SheetPips.svelte';

  let { character: c, advantage, onPlay }: {
    character: Character;
    /** Woher ein Vorteil kommt. */
    advantage: string[];
    onPlay: (patch: PlayPatch) => void;
  } = $props();

  const ROWS = [['successes', 'Erfolge'], ['failures', 'Fehlschläge']] as const;
</script>

<div class="death">
  <span class="head"><GlossaryTerm term="Todesrettungswurf">Todesrettungswürfe</GlossaryTerm>
    {#if advantage.length}<span class="badge good" use:textTip={advantage.join('\n')}>Vorteil</span>{/if}</span>
  {#each ROWS as [key, label] (key)}
    <div class="row-line"><span>{label}</span>
      <SheetPips {label} value={c.deathSaves?.[key] ?? 0} max={3} onTitle="eintragen" offTitle="zurücknehmen"
        onchange={(n) => onPlay({ deathSaves: withDeathSaves(c.deathSaves, { [key]: n }) })} /></div>
  {/each}
</div>

<style>
  .death { margin-top: 0.4rem; padding-top: 0.3rem; border-top: 1px solid var(--border-strong); font-size: 0.8rem; }
  .head { font-weight: 600; }
  .row-line { display: flex; align-items: center; justify-content: space-between; }
</style>
