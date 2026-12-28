<script lang="ts">
  /** Was vor dem Wirken gezählt wird: Plätze, Klassen-Vorräte, Klassenwerte und Options-Pools. */
  import './sheet.css';
  import type { ResourceView } from '../../domain/resources/project';
  import type { ClassValues } from '../../domain/derived/classValues';
  import type { OptionPoolOffer } from '../../domain/declaration/optionPool';
  import type { OptionPick } from '../../schemas/characterSchema';
  import type { PlayPatch } from '../../domain/derived/playState';
  import { resourceLeft, withResourceLeft, type ResourcesSpent } from '../../domain/resources/spent';
  import SheetBox from './SheetBox.svelte';
  import SheetClassValuesBlock from './SheetClassValuesBlock.svelte';
  import SheetOptionPoolBlock from './SheetOptionPoolBlock.svelte';
  import SheetStock from './SheetStock.svelte';

  let { resources, spent, classValues, pools, picks, onPlay }: {
    resources: ResourceView[];
    spent: ResourcesSpent | undefined;
    classValues: ClassValues[];
    pools: OptionPoolOffer[];
    picks: readonly OptionPick[];
    onPlay: (patch: PlayPatch) => void;
  } = $props();
</script>

{#if resources.length || classValues.length || pools.length}
  <div class="top">
    {#each resources as pool (pool.id)}
      <SheetBox title={pool.label} hint={pool.hint}>
        <div class="cells">
          {#each pool.cells as cell (cell.label)}
            <SheetStock label={`${pool.label} ${cell.label}`.trim()} name={cell.label} max={cell.count}
              left={resourceLeft(spent, pool.id, cell.index, cell.count)}
              onchange={(left) => onPlay({ resourcesSpent: withResourceLeft(spent, pool.id, cell.index, cell.count, left) })} />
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
</style>
