<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { activeFile } from '../../stores/campaign';
  import { historyScroll } from '../../editor/historyScroll';
  import type { CatalogColumn, CatalogRow, CatalogSpec } from '../../services/catalog/catalogTypes';
  import type { FileEntry } from '../../schemas/types';
  import GallerySpotlight from './GallerySpotlight.svelte';
  import ThumbImg from '../ui/ThumbImg.svelte';
  import TextTooltip from '../ui/TextTooltip.svelte';
  import { createHoverTip } from '../../utils/hoverTip.svelte';
  import { CatalogSpotlight, catalogImages } from './catalogSpotlight.svelte';
  import { RowWindow } from '../../utils/rowWindow.svelte';

  let { spec, rows, columnIds, showGroup, groupLabel, activeSort, sortAsc, loading, entryOf, onsort, onopen, inPage = true, openLabel, count, ondecrement, onhover, note }: {
    spec: CatalogSpec;
    rows: CatalogRow[];
    columnIds: string[];
    showGroup: boolean;
    groupLabel: (id: string) => string;
    activeSort: string;
    sortAsc: boolean;
    loading: boolean;
    onsort: (col: string) => void;
    entryOf: (row: CatalogRow) => FileEntry;
    onopen: (row: CatalogRow) => void;
    /** Nur eine Tabelle, die die Seite ist, gehört in deren Verlauf und markiert den offenen Eintrag. */
    inPage?: boolean;
    openLabel?: string;
    /** Wie oft die Zeile schon gewählt ist; ab 1 erscheint sie als „×N“ mit „−“. */
    count?: (row: CatalogRow) => number;
    ondecrement?: (row: CatalogRow) => void;
    /** Ersetzt die Bildvorschau am Icon durch einen Schwebe-Tooltip; `null` beim Verlassen. */
    onhover?: (e: MouseEvent, row: CatalogRow | null) => void;
    /** Kleiner Hinweis hinter dem Namen, z. B. die eigene Herkunft eines Verweises. */
    note?: (row: CatalogRow) => string | undefined;
  } = $props();

  let failed = $state<Record<string, true>>({});
  const tip = createHoverTip<string>();
  const spot = new CatalogSpotlight(() => rows, (row) => onopen(row), false);
  const scrollMemory = (node: HTMLElement) => (inPage ? historyScroll(node) : undefined);

  const win = new RowWindow();
  let tbody = $state<HTMLElement>();
  let thead = $state<HTMLElement>();
  const visible = $derived(rows.slice(win.start, win.end));
  $effect(() => {
    const n = rows.length;
    untrack(() => win.setCount(n));
  });
  $effect(() => {
    const i = spot.index;
    if (i >= 0) untrack(() => win.reveal(i));
  });
  $effect(() => {
    void visible;
    void tick().then(() => {
      win.measure(tbody ?? null);
      holdWidths();
    });
  });

  // Die Spaltenbreite folgt dem Inhalt der gerade gezeigten Zeilen; ohne Untergrenze springen die
  // Spalten beim Scrollen. Breiter werden dürfen sie, schmaler erst bei einem neuen Spaltensatz.
  let widths: Record<string, number> = {};
  let widthsFor = '';
  function holdWidths() {
    if (widthsFor !== columnIds.join()) {
      widths = {};
      widthsFor = columnIds.join();
      thead?.querySelectorAll<HTMLElement>('th[data-col]').forEach((th) => (th.style.minWidth = ''));
    }
    thead?.querySelectorAll<HTMLElement>('th[data-col]').forEach((th) => {
      const col = th.dataset.col!;
      const w = th.getBoundingClientRect().width;
      if (w > (widths[col] ?? 0)) th.style.minWidth = `${(widths[col] = w)}px`;
    });
  }
</script>

<svelte:window onkeydown={spot.onkeydown} />

{#snippet sortHead(label: string, col: string, def: CatalogColumn = {} as CatalogColumn)}
  <th data-col={col === 'name' ? undefined : col} class:numeric={def.numeric} class:center={def.center} aria-sort={activeSort === col ? (sortAsc ? 'ascending' : 'descending') : 'none'}>
    <button type="button" title={def.title} onclick={() => onsort(col)}>
      {label}<span class="sort-mark">{activeSort === col ? (sortAsc ? '▲' : '▼') : ''}</span>
    </button>
  </th>
{/snippet}

<div class="table-wrap" use:scrollMemory use:win.attach>
  <table>
    <thead bind:this={thead}>
      <tr>
        {#if !spec.textOnly}<th class="icon-col"></th>{/if}
        {@render sortHead('Name', 'name')}
        {#each columnIds as id}{@render sortHead(spec.columns[id].label, id, spec.columns[id])}{/each}
      </tr>
    </thead>
    <tbody bind:this={tbody}>
      {#if win.topSpace}<tr class="spacer" style:height="{win.topSpace}px"></tr>{/if}
      {#each visible as row (row.path)}
        <tr data-row class:active={inPage && $activeFile?.path === row.path} class:chosen={!!count?.(row)} onclick={() => onopen(row)}
          onmouseenter={(e) => tip.show(e, row.tip ?? null)}
          onmousemove={(e) => tip.move(e)}
          onmouseleave={() => tip.hide()}
        >
          {#if !spec.textOnly}
          <td class="icon-col">
            {#if row.icon && !failed[row.icon] && onhover}
              <span
                class="icon hover-tip"
                class:portrait={spec.portraits}
                style="--ic:{row.iconColor}"
                role="presentation"
                onmouseenter={(e) => onhover(e, row)}
                onmousemove={(e) => onhover(e, row)}
                onmouseleave={(e) => onhover(e, null)}
              >
                <ThumbImg thumb={row.thumb} full={row.icon} onfail={() => row.icon && (failed[row.icon] = true)} />
              </span>
            {:else if row.icon && !failed[row.icon]}
              <button
                type="button"
                class="icon"
                class:portrait={spec.portraits}
                style="--ic:{row.iconColor}"
                class:selected={row.path === spot.selected}
                title="Vorschau"
                bind:this={spot.anchors[row.path]}
                onclick={(e) => { e.stopPropagation(); spot.show(row, e.currentTarget); }}
              >
                <ThumbImg thumb={row.thumb} full={row.icon} onfail={() => row.icon && (failed[row.icon] = true)} />
              </button>
            {/if}
          </td>
          {/if}
          <td class="name">
            {row.name}
            {#if note?.(row)}<span class="note" title="Stammt aus {note(row)}, kommt im gewählten Buch vor">{note(row)}</span>{/if}
            {#if count?.(row)}
              <span class="picked">×{count(row)}{#if ondecrement}<button type="button" title="Eins weniger" onclick={(e) => { e.stopPropagation(); ondecrement(row); }}>−</button>{/if}</span>
            {/if}
            {#if showGroup}<span class="group">{groupLabel(row.group)}</span>{/if}
          </td>
          {#each columnIds as id}
            {@const cell = row.cells[id]}
            {@const col = spec.columns[id]}
            <td
              class:numeric={col.numeric}
              class:wrap={col.wrap}
              class:center={col.center}
              title={cell.title}
              style={cell.color && !col.badge ? `color:${cell.color}` : undefined}
            >
              {#if col.badge}
                <span class="badge" style:background={cell.color}>{cell.text}</span>
              {:else}{cell.text}{/if}
            </td>
          {/each}
        </tr>
      {/each}
      {#if win.bottomSpace}<tr class="spacer" style:height="{win.bottomSpace}px"></tr>{/if}
      {#if !rows.length && !loading}
        <tr><td class="empty" colspan={columnIds.length + (spec.textOnly ? 1 : 2)}>Keine Treffer</td></tr>
      {/if}
    </tbody>
  </table>
</div>

<TextTooltip text={tip.data} x={tip.x} y={tip.y} />

{#if spot.index >= 0}
  {@const row = rows[spot.index]}
  <GallerySpotlight
    {row}
    entry={entryOf(row)}
    images={catalogImages(row, failed)}
    position={`${spot.index + 1} / ${rows.length}`}
    origin={spot.origin}
    onclose={() => spot.close()}
    onstep={(d) => void spot.step(d)}
    onopen={() => onopen(row)}
    {openLabel}
  />
{/if}

<style>
  .table-wrap {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.85rem;
  }

  thead th {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--bg-panel);
    border-bottom: 1px solid var(--border);
    text-align: left;
    padding: 0;
  }
  th button {
    width: 100%;
    background: none;
    border: none;
    padding: 0.4rem 0.6rem;
    font: inherit;
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--ink-soft);
    text-align: inherit;
    cursor: pointer;
    white-space: nowrap;
  }
  th button:hover { color: var(--red); }
  .sort-mark {
    display: inline-block;
    width: 1em;
    font-size: 0.65rem;
    margin-left: 0.2rem;
  }

  td {
    padding: 0.2rem 0.6rem;
    border-bottom: 1px solid var(--surface);
    color: var(--ink-soft);
    white-space: nowrap;
  }
  .numeric { text-align: right; font-variant-numeric: tabular-nums; }
  td.wrap { white-space: normal; min-width: 10rem; }
  .center { text-align: center; }
  td.center { font-weight: 700; }

  .note {
    margin-left: 0.4rem;
    padding: 0 0.3rem;
    border: 1px solid var(--surface);
    border-radius: 0.25rem;
    color: var(--ink-muted);
    font-size: 0.7rem;
  }

  .badge {
    display: inline-block;
    min-width: 1.2rem;
    padding: 0 0.35rem;
    border-radius: 0.25rem;
    color: var(--bg);
    font-size: 0.75rem;
    font-weight: 700;
    text-align: center;
    line-height: 1.25rem;
  }

  tbody tr[data-row] { cursor: pointer; }
  tr.spacer { pointer-events: none; }
  tbody tr[data-row]:hover { background: var(--bg-raised); }
  tbody tr.active { background: var(--surface); }
  tbody tr.chosen { background: color-mix(in srgb, var(--red) 7%, transparent); }
  tbody tr.chosen:hover { background: color-mix(in srgb, var(--red) 12%, transparent); }

  td.name {
    color: var(--ink);
    font-weight: 500;
    white-space: normal;
    width: 100%;
  }
  .group {
    margin-left: 0.5rem;
    font-size: 0.72rem;
    font-weight: 400;
    color: var(--ink-faint);
  }

  .picked {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    margin-left: 0.4rem;
    padding: 0 0.1rem 0 0.4rem;
    border-radius: 0.6rem;
    background: var(--red-fill);
    color: var(--on-red-fill);
    font-size: 0.72rem;
    font-weight: 700;
  }
  .picked button {
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    padding: 0 0.3rem;
  }
  .picked button:hover { background: color-mix(in srgb, var(--on-accent) 25%, transparent); border-radius: 0.5rem; }

  .icon-col { width: 40px; padding: 0.15rem 0.3rem 0.15rem 0.8rem; }
  .icon {
    display: block;
    width: 32px;
    height: 32px;
    padding: 0;
    border: none;
    background: none;
    cursor: zoom-in;
    filter: drop-shadow(0 1px 3px color-mix(in srgb, var(--ic) 45%, transparent));
  }
  .icon.selected { visibility: hidden; }
  .icon.hover-tip { cursor: inherit; }
  .icon :global(img) { display: block; width: 100%; height: 100%; }
  .icon.portrait { height: 40px; filter: none; }
  .icon.portrait :global(img) {
    object-fit: cover;
    border-radius: 4px;
    border: 1px solid var(--ic);
    box-sizing: border-box;
  }

  .empty {
    text-align: center;
    color: var(--ink-muted);
    padding: 1.5rem;
  }
</style>
