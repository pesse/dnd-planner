<script lang="ts">
  import SectionHeader from './SectionHeader.svelte';
  import ActRow from './ActRow.svelte';
  import FileRow from './FileRow.svelte';
  import { askName } from '../../stores/nameDialog';
  import { sectionEntryPath, sectionKeyOf, type CampaignSection, type CampaignTreeState } from './campaignTreeState.svelte';
  import type { Campaign } from '../../schemas/types';
  import './tree.css';

  let { tree, campaign, section }: {
    tree: CampaignTreeState;
    campaign: Campaign;
    section: CampaignSection;
  } = $props();

  const key = $derived(sectionKeyOf(campaign.path, section));

  /** Encounter und Karten mit Ort stehen im Ortsbaum. */
  const atPlaces = $derived.by(() => {
    const data = tree.placeData[campaign.path];
    if (!data || (section.type !== 'encounter' && section.type !== 'map')) return new Set<string>();
    const places = new Set(data.places.map((p) => p.ref));
    const items = section.type === 'map' ? data.maps : data.encounters;
    return new Set(items.filter((i) => places.has(i.place)).map((i) => i.ref.slice(section.subdir.length + 1)));
  });
  const files = $derived((tree.sectionFiles[key] ?? []).filter((f) => !atPlaces.has(f)));

  async function create() {
    const name = await askName({ title: section.newLabel });
    if (!name) return;
    tree.expanded[key] = true;
    await tree.createFile(campaign.path, section, name);
  }
</script>

<div class="section">
  <SectionHeader
    label={section.label}
    expanded={tree.expanded[key]}
    ontoggle={() => tree.toggleSection(campaign.path, section)}
  >
    {#snippet actions()}
      <button class="add-btn" title={section.newLabel} onclick={create}>+</button>
    {/snippet}
  </SectionHeader>

  {#if tree.expanded[key]}
    <div class="file-list">
      {#if files.length}
        {#each files as filename, i}
          {@const filePath = sectionEntryPath(campaign.path, section, filename)}
          {#if section.type === 'act'}
            <ActRow {tree} {campaign} {section} {filePath} {filename} index={i} count={files.length} />
          {:else}
            <FileRow {tree} {campaign} {section} {filePath} {filename} />
          {/if}
        {/each}
      {:else if !atPlaces.size}
        <span class="empty">Keine Dateien</span>
      {/if}
      {#if atPlaces.size}
        <span class="empty">{atPlaces.size} weitere bei Orten</span>
      {/if}
    </div>
  {/if}
</div>

<style>
  .section {
    padding: 0 0 0.25rem 0;
  }
</style>
