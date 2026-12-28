<script lang="ts">
  /** Was vor dem Wirken gezählt wird: Plätze, Klassen-Vorräte, Klassenwerte und Options-Pools. */
  import './sheet.css';
  import type { ResourceView } from '../../domain/resources/project';
  import type { ClassValues } from '../../domain/derived/classValues';
  import type { OptionPoolOffer } from '../../domain/declaration/optionPool';
  import type { OptionPick } from '../../schemas/characterSchema';
  import { textTip } from '../ui/textTip.svelte';
  import SheetBox from './SheetBox.svelte';
  import SheetClassValuesBlock from './SheetClassValuesBlock.svelte';
  import SheetOptionPoolBlock from './SheetOptionPoolBlock.svelte';

  let { resources, classValues, pools, picks }: {
    resources: ResourceView[];
    classValues: ClassValues[];
    pools: OptionPoolOffer[];
    picks: readonly OptionPick[];
  } = $props();

  /** Darüber zählt niemand mehr Punkte ab. */
  const MAX_DOTS = 10;
</script>

{#if resources.length || classValues.length || pools.length}
  <div class="top">
    {#each resources as pool (pool.id)}
      <SheetBox title={pool.label} hint={pool.hint}>
        <div class="cells">
          {#each pool.cells as cell (cell.label)}
            <div class="cell" use:textTip={`${pool.label}${cell.label ? ` ${cell.label}` : ''}: ${cell.count}`}>
              {#if cell.label}<span class="lbl">{cell.label}</span>{/if}
              {#if cell.count <= MAX_DOTS}
                <span class="dots">{#each { length: cell.count } as _}<i class="ring on"></i>{/each}</span>
              {:else}<strong>{cell.count}</strong>{/if}
            </div>
          {/each}
        </div>
      </SheetBox>
    {/each}
    {#if classValues.length}<SheetClassValuesBlock values={classValues} />{/if}
    {#each pools as offer (offer.featureKey)}<SheetOptionPoolBlock {offer} {picks} />{/each}
  </div>
{/if}

<style>
  .top { display: flex; flex-wrap: wrap; gap: 0.9rem 0.8rem; }
  .top > :global(.box) { flex: 1 1 auto; min-width: 7rem; display: flex; flex-direction: column; }
  /* Im Fluss statt absolut: so bestimmen Titel und Rast die Breite der schmalen Kästen mit. */
  .top :global(.box-cap), .top :global(.box-hint) { display: block; position: relative; left: auto; transform: none; margin-inline: auto; max-width: 100%; }
  .top :global(.box-cap) { top: 0; margin-top: -1.3rem; margin-bottom: 0.3rem; }
  .top :global(.box-hint) { bottom: 0; margin-top: auto; margin-bottom: -1.15rem; }
  .top > :global(.box.grow) { flex: 1 1 18rem; }
  .cells { margin-bottom: 0.3rem; display: flex; flex-wrap: wrap; gap: 0.3rem 1rem; justify-content: center; }
  .cell { cursor: help; text-align: center; }
  .cell .lbl { display: block; }
  .dots { display: inline-flex; gap: 0.2rem; }
</style>
