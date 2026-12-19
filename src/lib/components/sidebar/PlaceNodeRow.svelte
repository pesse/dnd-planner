<script lang="ts">
  /** Ein Ort im Baum: aufklappbar, darunter seine Karten, Encounter und Unterorte. */
  import { activeFile } from '../../stores/campaign';
  import { navigateTo } from '../../app/navigation';
  import { placeTitle } from '../../schemas/place';
  import type { PlaceNode } from '../../services/placeTree';
  import type { FileEntry } from '../../schemas/types';
  import { VAULT_BASE, type CampaignTreeState } from './campaignTreeState.svelte';
  import PlaceNodeRow from './PlaceNodeRow.svelte';
  import './tree.css';

  let { tree, campaignPath, node, depth, openPath }: {
    tree: CampaignTreeState;
    campaignPath: string;
    node: PlaceNode;
    depth: number;
    /** Orte auf dem Weg zur geöffneten Datei: klappen von selbst auf. */
    openPath: Set<string>;
  } = $props();

  const pathOf = (ref: string) => `${VAULT_BASE}/${campaignPath}/${ref}`;
  const path = $derived(pathOf(node.place.ref));
  const key = $derived(`node:${path}`);
  const hasContent = $derived(node.children.length + node.maps.length + node.encounters.length > 0);
  const open = $derived(tree.expanded[key] ?? openPath.has(node.place.ref));
  const indent = (d: number) => `padding-left: ${2.5 + d * 0.9}rem`;
  const mark = $derived(tree.fileMarks[path]);
  const MARK_SIGN = { untouched: '◦', changed: '✎', played: '✓' } as const;

  const open_ = (ref: string, name: string, type: FileEntry['type']) => navigateTo({ name, path: pathOf(ref), type });
</script>

<div class="node-row">
  {#if hasContent}
    <button class="node-arrow" style="left: {1.6 + depth * 0.9}rem" aria-label={open ? 'Zuklappen' : 'Aufklappen'} onclick={() => (tree.expanded[key] = !open)}>
      <span class="arrow" class:open>›</span>
    </button>
  {/if}
  <button class="file-entry" style={indent(depth)} class:active={$activeFile?.path === path} onclick={() => open_(node.place.ref, node.place.name, 'place')}>
    {placeTitle(node.place)}{#if mark}<span class="mark mark-{mark}">{MARK_SIGN[mark]}</span>{/if}
  </button>
</div>

{#if open}
  {#each node.maps as m (m.ref)}
    <button class="file-entry attached" style={indent(depth + 1)} class:active={$activeFile?.path === pathOf(m.ref)} onclick={() => open_(m.ref, m.name, 'map')} title="Karte">⊞ {m.name}</button>
  {/each}
  {#each node.encounters as e (e.ref)}
    <button class="file-entry attached encounter-entry" style={indent(depth + 1)} class:active={$activeFile?.path === pathOf(e.ref)} onclick={() => open_(e.ref, e.name, 'encounter')} title="Encounter">⚔ {e.name}</button>
  {/each}
  {#each node.children as child (child.place.ref)}
    <PlaceNodeRow {tree} {campaignPath} node={child} depth={depth + 1} {openPath} />
  {/each}
{/if}

<style>
  .node-row {
    position: relative;
  }
  .node-arrow {
    position: absolute;
    top: 0.2rem;
    background: none;
    border: none;
    padding: 0;
    color: var(--ink-muted);
    cursor: pointer;
  }
  .attached {
    font-size: 0.8rem;
  }
  .mark {
    margin-left: 0.35rem;
    font-size: 0.75rem;
    color: var(--ink-muted);
  }
  .mark-changed {
    color: var(--arcane);
  }
  .mark-played {
    color: var(--red);
  }
</style>
