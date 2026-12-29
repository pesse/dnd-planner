<script lang="ts">
  /** Kampagnen, in denen man mitspielt — der Stand, den die Spielleitung freigegeben hat. */
  import type { JoinedCampaign } from '../../schemas/sharing';
  import { joinedFilePath, listJoined } from '../../services/sharing/playerShare';
  import { navigateTo } from '../../app/navigation';
  import { activeFile } from '../../stores/campaign';
  import { sharingVersion } from '../../stores/sharing';
  import JoinDialog from '../sharing/JoinDialog.svelte';
  import './tree.css';

  let joined = $state<JoinedCampaign[]>([]);
  let joining = $state(false);

  $effect(() => {
    void $sharingVersion;
    void listJoined().then((j) => (joined = j.filter((x) => !x.leading)));
  });

  function open(j: JoinedCampaign) {
    void navigateTo({ name: j.campaignName, path: joinedFilePath(j.campaignId), type: 'joined' });
  }
</script>

<div class="section-row joined-header">
  <span class="joined-label">Mitspielen</span>
  <button class="add-btn" style="opacity:1" title="Mit Kampagnencode beitreten" onclick={() => (joining = true)}>+</button>
</div>

{#each joined as j (j.campaignId)}
  <button class="joined-row" class:active={$activeFile?.path === joinedFilePath(j.campaignId)} onclick={() => open(j)}>{j.campaignName}</button>
{/each}

{#if joining}
  <JoinDialog onclose={() => (joining = false)} />
{/if}

<style>
  .joined-header { padding: 0.4rem 0.5rem 0.4rem 1rem; }
  .joined-label {
    flex: 1;
    font-size: 0.8rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--ink-muted);
  }
  .joined-row {
    display: block;
    width: 100%;
    text-align: left;
    background: none;
    border: none;
    padding: 0.25rem 1rem 0.25rem 1.6rem;
    font: inherit;
    font-size: 0.85rem;
    color: var(--ink-soft);
    cursor: pointer;
  }
  .joined-row:hover, .joined-row.active { background: var(--surface); color: var(--ink); }
</style>
