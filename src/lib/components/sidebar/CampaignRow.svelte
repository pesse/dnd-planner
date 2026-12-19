<script lang="ts">
  import { activeCampaign, activeFile } from '../../stores/campaign';
  import { actSummaries } from '../../stores/context';
  import { navigateTo } from '../../app/navigation';
  import { CHRONICLE_FILE } from '../../services/chronicle';
  import SectionBlock from './SectionBlock.svelte';
  import CharacterTemplatesBlock from './CharacterTemplatesBlock.svelte';
  import { SECTIONS, VAULT_BASE, type CampaignTreeState } from './campaignTreeState.svelte';
  import type { Campaign } from '../../schemas/types';
  import './tree.css';

  let { tree, campaign }: { tree: CampaignTreeState; campaign: Campaign } = $props();

  /** Akte gibt es nur noch in älteren Kampagnen; neue arbeiten mit Orten. */
  const sections = $derived(SECTIONS.filter((s) => s.type !== 'act' || $actSummaries.length));
  const chroniclePath = $derived(`${VAULT_BASE}/${campaign.path}/${CHRONICLE_FILE}`);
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
    <div class="section-row">
      <button
        class="section-toggle chronicle-link"
        class:current={$activeFile?.path === chroniclePath}
        onclick={() => navigateTo({ name: 'Chronik', path: chroniclePath, type: 'chronicle' })}
      ><span class="arrow">·</span>Chronik</button>
    </div>
    {#each sections as section}
      <SectionBlock {tree} {campaign} {section} />
    {/each}
    <CharacterTemplatesBlock {campaign} />
  {/if}
</div>

<style>
  :global(.sidebar) .chronicle-link.current {
    color: var(--arcane);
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
