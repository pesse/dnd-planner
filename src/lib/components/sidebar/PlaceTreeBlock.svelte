<script lang="ts">
  /** Der Abschnitt „Orte“: geschachtelt, mit den Karten und Encountern der Orte. */
  import { activeFile } from '../../stores/campaign';
  import { askName } from '../../stores/nameDialog';
  import { buildPlaceTree } from '../../services/placeTree';
  import SectionHeader from './SectionHeader.svelte';
  import PlaceNodeRow from './PlaceNodeRow.svelte';
  import { sectionKeyOf, VAULT_BASE, type CampaignSection, type CampaignTreeState } from './campaignTreeState.svelte';
  import type { Campaign } from '../../schemas/types';
  import './tree.css';

  let { tree, campaign, section }: { tree: CampaignTreeState; campaign: Campaign; section: CampaignSection } = $props();

  const key = $derived(sectionKeyOf(campaign.path, section));
  const data = $derived(tree.placeData[campaign.path]);
  const roots = $derived(data ? buildPlaceTree(data.places, data.maps, data.encounters) : []);

  /** Der geöffnete Ort, der Ort der geöffneten Karte oder des Encounters, und alle Orte darüber. */
  const openPath = $derived.by(() => {
    const out = new Set<string>();
    const active = $activeFile?.path ?? '';
    const base = `${VAULT_BASE}/${campaign.path}/`;
    if (!data || !active.startsWith(base)) return out;
    const ref = active.slice(base.length);
    const attached = [...data.maps, ...data.encounters].find((i) => i.ref === ref);
    let current = attached ? attached.place : data.places.find((p) => p.ref === ref)?.parent ?? '';
    while (current && !out.has(current)) {
      out.add(current);
      current = data.places.find((p) => p.ref === current)?.parent ?? '';
    }
    return out;
  });

  async function create() {
    const name = await askName({ title: section.newLabel });
    if (!name) return;
    tree.expanded[key] = true;
    await tree.createFile(campaign.path, section, name);
  }
</script>

<div class="section">
  <SectionHeader label={section.label} expanded={tree.expanded[key]} ontoggle={() => tree.toggleSection(campaign.path, section)}>
    {#snippet actions()}
      <button class="add-btn" title={section.newLabel} onclick={create}>+</button>
    {/snippet}
  </SectionHeader>

  {#if tree.expanded[key]}
    <div class="file-list">
      {#each roots as node (node.place.ref)}
        <PlaceNodeRow {tree} campaignPath={campaign.path} {node} depth={0} {openPath} />
      {:else}
        <span class="empty">Keine Orte</span>
      {/each}
    </div>
  {/if}
</div>

<style>
  .section {
    padding: 0 0 0.25rem 0;
  }
</style>
