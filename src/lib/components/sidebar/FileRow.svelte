<script lang="ts">
  import { activeFile } from '../../stores/campaign';
  import type { CampaignSection, CampaignTreeState } from './campaignTreeState.svelte';
  import type { Campaign } from '../../schemas/types';
  import './tree.css';

  let { tree, campaign, section, filePath, filename }: {
    tree: CampaignTreeState;
    campaign: Campaign;
    section: CampaignSection;
    filePath: string;
    filename: string;
  } = $props();

  const label = $derived(tree.fileTitles[filePath] ?? filename.replace(/\.(md|json)$/, ''));
  const mark = $derived(tree.fileMarks[filePath]);
  const MARKS = {
    untouched: { sign: '◦', title: 'Aus der Vorlage, unverändert' },
    changed: { sign: '✎', title: 'Gegenüber der Vorlage verändert' },
    played: { sign: '✓', title: 'Gespielt: steht in der Chronik' },
  } as const;
</script>

<button
  class="file-entry"
  class:active={$activeFile?.path === filePath}
  onclick={() => tree.openFile(campaign.path, section, filename)}
  title={mark ? `${label} · ${MARKS[mark].title}` : label}
>
  {label}{#if mark}<span class="mark mark-{mark}" aria-label={MARKS[mark].title}>{MARKS[mark].sign}</span>{/if}
</button>

<style>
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
