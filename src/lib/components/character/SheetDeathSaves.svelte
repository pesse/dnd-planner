<script lang="ts">
  /** Todesrettungswürfe: je drei Kreise für Erfolge und Fehlschläge. */
  import './sheet.css';
  import type { Character } from '../../schemas/characterSchema';
  import { currentHp, withDeathSaves, type PlayPatch } from '../../domain/derived/playState';
  import { rollDeathSave } from '../../services/sheetRolls';
  import { textTip } from '../ui/textTip.svelte';
  import GlossaryTerm from '../ui/GlossaryTerm.svelte';
  import SheetPips from './SheetPips.svelte';

  let { character: c, advantage, onPlay }: {
    character: Character;
    /** Woher ein Vorteil kommt. */
    advantage: string[];
    onPlay: (patch: PlayPatch) => void;
  } = $props();

  /** Leer, solange gewürfelt werden darf. */
  const blocked = $derived(
    (c.deathSaves?.failures ?? 0) >= 3 ? 'Drei Fehlschläge: tot'
    : (c.deathSaves?.successes ?? 0) >= 3 ? 'Drei Erfolge: stabil'
    : (currentHp(c) ?? 0) > 0 ? 'Erst bei 0 Trefferpunkten' : '');

  const ROWS = [['successes', 'Erfolge'], ['failures', 'Fehlschläge']] as const;
</script>

<div class="death">
  <span class="head"><GlossaryTerm term="Todesrettungswurf">Todesrettungswürfe</GlossaryTerm>
    {#if advantage.length}<span class="badge good" use:textTip={advantage.join('\n')}>Vorteil</span>{/if}</span>
  <button type="button" class="throw" disabled={!!blocked} title={blocked || 'W20 werfen und eintragen'} onclick={() => onPlay(rollDeathSave(c, advantage.length > 0))}>{(currentHp(c) ?? 0) > 0 ? 'Würfeln' : blocked || 'Würfeln'}</button>
  {#each ROWS as [key, label] (key)}
    <div class="row-line"><span>{label}</span>
      <SheetPips {label} value={c.deathSaves?.[key] ?? 0} max={3} onTitle="eintragen" offTitle="zurücknehmen"
        onchange={(n) => onPlay({ deathSaves: withDeathSaves(c.deathSaves, { [key]: n }) })} /></div>
  {/each}
</div>

<style>
  .death { margin-top: 0.4rem; padding-top: 0.3rem; border-top: 1px solid var(--border-strong); font-size: 0.8rem; }
  .head { font-weight: 600; }
  .throw { width: 100%; margin: 0.2rem 0; padding: 0.15rem; font-size: 0.72rem; }
  .row-line { display: flex; align-items: center; justify-content: space-between; }
</style>
