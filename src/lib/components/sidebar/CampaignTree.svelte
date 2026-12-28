<script lang="ts">
  import { untrack } from 'svelte';
  import { activeCampaign, activeFile, invalidateVault, vaultVersion } from '../../stores/campaign';
  import { onSessionsChange } from '../../services/sessions';
  import { loadActSummaries, loadEncounterContext, loadCampaignContent } from '../../stores/context';
  import { campaignTree as tree, groupKeyOf, sectionKeyOf, VAULT_BASE, SECTIONS } from './campaignTreeState.svelte';
  import CampaignRow from './CampaignRow.svelte';
  import NewCampaignChooser from './NewCampaignChooser.svelte';
  import './tree.css';


  // Am Store, nicht am Aufrufer: sonst fehlt der Kontext nach HMR-Store-Reset und auf
  // Pfaden, die `activeCampaign.set()` ohne eigenen Lade-Call benutzen.
  $effect(() => {
    const campaign = $activeCampaign;
    if (campaign?.path) {
      loadCampaignContent(campaign.path);
      loadActSummaries(campaign.path);
      loadEncounterContext(campaign.path);
    }
  });

  $effect(() => onSessionsChange(invalidateVault));

  $effect(() => {
    const _v = $vaultVersion;
    untrack(() => void tree.loadCampaigns());
  });

  $effect(() => {
    const _v = $vaultVersion;
    const campaign = $activeCampaign;
    if (!campaign) return;
    for (const section of SECTIONS) {
      const key = sectionKeyOf(campaign.path, section);
      if (tree.expanded[key]) tree.loadSection(campaign.path, section);
    }
  });

  // Reagiert nur auf den Pfad-Wechsel: `untrack` verhindert ein Re-Expandieren, wenn der
  // Nutzer manuell zuklappt.
  $effect(() => {
    const path = $activeFile?.path;
    if (!path) return;
    const campaign = $activeCampaign;
    if (!campaign) return;
    const base = `${VAULT_BASE}/${campaign.path}/`;
    if (!path.startsWith(base)) return; // nur Dateien der aktiven Kampagne
    const rel = path.slice(base.length);
    const subdir = rel.split('/')[0]; // acts | world | npcs | sessions | notes
    untrack(() => {
      const data = tree.placeData[campaign.path];
      const atPlace = !!data && [...data.maps, ...data.encounters].some((i) => i.ref === rel && data.places.some((p) => p.ref === i.place));
      const section = SECTIONS.find((s) => s.subdir === (atPlace ? 'places' : subdir));
      if (!section) return; // z.B. campaign.md selbst → kein Überpunkt
      const key = sectionKeyOf(campaign.path, section);
      tree.expanded[groupKeyOf(campaign.path, section.group)] = true;
      if (!tree.expanded[key]) {
        tree.expanded[key] = true;
        tree.loadSection(campaign.path, section);
      }
    });
  });
</script>

<div class="section-row campaigns-header">
  <span class="campaigns-label">Kampagnen</span>
  <button class="add-btn" style="opacity:1" title="Neue Kampagne" onclick={() => (tree.showChooser = true)}>+</button>
</div>

{#if tree.showChooser}
  <NewCampaignChooser
    oncreate={(name) => tree.createNamedCampaign(name)}
    ontemplate={(t, options) => tree.createFromTemplate(t, options)}
    oncancel={() => (tree.showChooser = false)}
  />
{/if}

{#each tree.campaigns as campaign}
  <CampaignRow {tree} {campaign} />
{/each}

<style>
  .campaigns-header {
    padding: 0.4rem 0.5rem 0.4rem 1rem;
  }

  .campaigns-label {
    flex: 1;
    font-size: 0.8rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--ink-muted);
  }
</style>
