<script lang="ts">
  /** Die Chronik einer Session unter ihrem Dokument, zum Lesen und Weiterschreiben. */
  import { entriesOfSession, watchChronicle } from '../../services/chronicle';
  import type { Chronicle } from '../../schemas/chronicle';
  import ChronicleComposer from './ChronicleComposer.svelte';
  import ChronicleList from './ChronicleList.svelte';

  let { sessionPath }: { sessionPath: string } = $props();

  const campaignDir = $derived(sessionPath.replace(/\/sessions\/[^/]+$/, ''));
  const session = $derived(sessionPath.replace(/^.*\//, '').replace(/\.md$/, ''));

  let chronicle = $state<Chronicle>({ entries: [] });
  let open = $state(true);
  let writing = $state(false);

  $effect(() => watchChronicle(campaignDir, (c) => (chronicle = c)));

  const entries = $derived(entriesOfSession(chronicle, session));
  const summaries = $derived(entries.filter((e) => e.kind === 'summary'));
  const events = $derived(entries.filter((e) => e.kind === 'event'));
</script>

<details class="session-log" bind:open>
  <summary>Chronik dieser Session{entries.length ? ` (${entries.length})` : ''}</summary>
  <div class="body">
    {#if summaries.length}<ChronicleList {campaignDir} entries={summaries} showSession={false} />{/if}
    {#if events.length}<ChronicleList {campaignDir} entries={events} showSession={false} />{/if}
    {#if writing}{#key session}<ChronicleComposer {campaignDir} initialSession={session} oncreated={() => (writing = false)} />{/key}{/if}
    <button class="secondary-btn small" aria-expanded={writing} onclick={() => (writing = !writing)}>{writing ? 'Schließen' : 'Etwas festhalten'}</button>
  </div>
</details>

<style>
  .session-log { max-height: 40vh; flex-shrink: 0; overflow: auto; padding: 0.5rem 1rem; border-bottom: 1px solid var(--border); }
  summary { cursor: pointer; font-family: var(--font-display); }
  .body { display: flex; flex-direction: column; gap: 0.6rem; margin-top: 0.4rem; }
  .body > button { align-self: flex-start; }
</style>
