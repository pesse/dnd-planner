<script lang="ts">
  /** Die Chronik der Kampagne: was am Tisch passiert ist, nach Sessions. */
  import { watchChronicle, listLinkTargets, type LinkTarget } from '../../services/chronicle';
  import type { Chronicle } from '../../schemas/chronicle';
  import ChronicleComposer from './ChronicleComposer.svelte';
  import ChronicleList from './ChronicleList.svelte';
  import ContributionInbox from './ContributionInbox.svelte';
  import KnockoutPanel from '../knockouts/KnockoutPanel.svelte';
  import '../campaign/campaignDoc.css';

  let { campaignDir }: { campaignDir: string } = $props();

  let chronicle = $state<Chronicle>({ entries: [] });
  let targets = $state<LinkTarget[]>([]);
  let filter = $state('');
  let draft = $state({ text: '', links: [] as string[] });

  $effect(() => watchChronicle(campaignDir, (c) => (chronicle = c)));
  $effect(() => {
    void listLinkTargets(campaignDir).then((t) => (targets = t));
  });

  const labelOf = (ref: string): string => targets.find((t) => t.ref === ref)?.label ?? ref;
  const sessions = $derived([...new Set(chronicle.entries.map((e) => e.session).filter(Boolean))]);
  const shown = $derived(
    !filter ? chronicle.entries : filter === '-' ? chronicle.entries.filter((e) => !e.session) : chronicle.entries.filter((e) => e.session === filter || e.links.includes(filter)),
  );
</script>

<div class="chronicle-view doc-page campaign-doc">
  <header class="doc-header">
    <h1 class="doc-title">Chronik</h1>
    <select bind:value={filter} aria-label="Einträge eingrenzen">
      <option value="">Alle Einträge</option>
      {#if sessions.length}
        <optgroup label="Session">{#each sessions as s (s)}<option value={s}>{s}</option>{/each}</optgroup>
      {/if}
      <option value="-">Ohne Session</option>
      {#if targets.length}
        <optgroup label="Betrifft">{#each targets as t (t.ref)}<option value={t.ref}>{t.label}</option>{/each}</optgroup>
      {/if}
    </select>
  </header>
  <div class="doc-content">
    <ContributionInbox {campaignDir} />
    <ChronicleComposer {campaignDir} bind:draft />
    <KnockoutPanel {campaignDir} />
    <ChronicleList {campaignDir} entries={shown} />
  </div>
</div>

