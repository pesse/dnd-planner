<script lang="ts">
  /** Was die Chronik zu einer Session festhält, unter ihrem Dokument. */
  import { entriesOfSession, listLinkTargets, watchChronicle, type LinkTarget } from '../../services/chronicle';
  import type { Chronicle } from '../../schemas/chronicle';
  import ChronicleList from './ChronicleList.svelte';

  let { sessionPath }: { sessionPath: string } = $props();

  const campaignDir = $derived(sessionPath.replace(/\/sessions\/[^/]+$/, ''));
  const session = $derived(sessionPath.replace(/^.*\//, '').replace(/\.md$/, ''));

  let chronicle = $state<Chronicle>({ entries: [] });
  let targets = $state<LinkTarget[]>([]);
  let open = $state(true);

  $effect(() => watchChronicle(campaignDir, (c) => (chronicle = c)));
  $effect(() => {
    void listLinkTargets(campaignDir).then((t) => (targets = t));
  });

  const entries = $derived(entriesOfSession(chronicle, session));
  const summaries = $derived(entries.filter((e) => e.kind === 'summary'));
  const events = $derived(entries.filter((e) => e.kind === 'event'));
  const labelOf = (ref: string): string => targets.find((t) => t.ref === ref)?.label ?? ref;
</script>

{#if entries.length}
  <details class="session-log" bind:open>
    <summary>Chronik dieser Session ({entries.length})</summary>
    {#if summaries.length}<ChronicleList {campaignDir} entries={summaries} showSession={false} />{/if}
    {#if events.length}<ChronicleList {campaignDir} entries={events} showSession={false} />{/if}
  </details>
{/if}

<style>
  .session-log {
    max-height: 40vh;
    overflow: auto;
    padding: 0.5rem 1rem;
    border-bottom: 1px solid var(--border);
  }
  summary {
    cursor: pointer;
    font-family: var(--font-display);
    margin-bottom: 0.4rem;
  }
</style>
