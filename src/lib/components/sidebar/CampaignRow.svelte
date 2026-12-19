<script lang="ts" module>
  const synced = new Set<string>();
</script>

<script lang="ts">
  import { activeCampaign, activeFile, invalidateVault } from '../../stores/campaign';
  import { checkTemplate } from '../../services/templates/templateUpdate';
  import { actSummaries } from '../../stores/context';
  import { navigateTo } from '../../app/navigation';
  import { CHRONICLE_FILE } from '../../services/chronicle';
  import SectionBlock from './SectionBlock.svelte';
  import PlaceTreeBlock from './PlaceTreeBlock.svelte';
  import CharacterTemplatesBlock from './CharacterTemplatesBlock.svelte';
  import { groupKeyOf, isGroupOpen, SECTION_GROUPS, SECTIONS, VAULT_BASE, type CampaignTreeState } from './campaignTreeState.svelte';
  import type { Campaign } from '../../schemas/types';
  import './tree.css';

  let { tree, campaign }: { tree: CampaignTreeState; campaign: Campaign } = $props();

  /** Akte gibt es nur noch in älteren Kampagnen; neue arbeiten mit Orten. */
  const sections = $derived(SECTIONS.filter((s) => s.type !== 'act' || $actSummaries.length));
  const chroniclePath = $derived(`${VAULT_BASE}/${campaign.path}/${CHRONICLE_FILE}`);

  /** Ein Pack-Update kommt an, sobald die Kampagne aufgeklappt wird, nicht erst auf ihrer Seite. */
  $effect(() => {
    if ($activeCampaign?.id !== campaign.id) return;
    const slug = campaign.path.split('/').pop()!;
    if (synced.has(slug)) return;
    synced.add(slug);
    void checkTemplate(slug)
      .then((c) => { if (c && (c.added.length || c.updated.length || c.retired.length)) invalidateVault(); })
      .catch((e) => console.error('Vorlagen-Abgleich fehlgeschlagen:', e));
  });
</script>

<div class="campaign-section">
  <button
    class="campaign-title"
    class:active={$activeCampaign?.id === campaign.id}
    onclick={() => tree.selectCampaign(campaign)}
  >
    {campaign.name}
  </button>

  {#if $activeCampaign?.id === campaign.id}
    {#each SECTION_GROUPS as group (group.id)}
      {@const open = isGroupOpen(tree.expanded, campaign.path, group.id)}
      <button class="group-toggle" onclick={() => (tree.expanded[groupKeyOf(campaign.path, group.id)] = !open)}>
        <span class="arrow" class:open>›</span>{group.label}
      </button>
      {#if open}
        {#if group.id === 'table'}
          <div class="section-row">
            <button
              class="section-toggle chronicle-link"
              class:current={$activeFile?.path === chroniclePath}
              onclick={() => navigateTo({ name: 'Chronik', path: chroniclePath, type: 'chronicle' })}
            ><span class="arrow">·</span>Chronik</button>
          </div>
        {/if}
        {#each sections.filter((s) => s.group === group.id) as section (section.subdir)}
          {#if section.type === 'place'}
            <PlaceTreeBlock {tree} {campaign} {section} />
          {:else}
            <SectionBlock {tree} {campaign} {section} />
          {/if}
        {/each}
        {#if group.id === 'material'}<CharacterTemplatesBlock {campaign} />{/if}
      {/if}
    {/each}
  {/if}
</div>

<style>
  :global(.sidebar) .chronicle-link.current {
    color: var(--arcane);
  }

  .group-toggle {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    width: 100%;
    padding: 0.35rem 0.5rem 0.2rem 1rem;
    background: none;
    border: none;
    color: var(--ink-soft);
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    cursor: pointer;
  }
  .group-toggle:hover {
    color: var(--ink);
  }

  .campaign-section {
    padding: 0.25rem 0;
  }

  .campaign-title {
    width: 100%;
    text-align: left;
    padding: 0.4rem 1rem;
    background: none;
    border: none;
    color: var(--ink);
    cursor: pointer;
    font-size: 0.9rem;
    font-weight: 600;
  }

  .campaign-title:hover,
  .campaign-title.active {
    background: var(--surface);
    color: var(--arcane);
  }
</style>
