<script lang="ts">
  /** Chronik-Einträge zu einem Ort, NSC oder einer Session; neueste oben. */
  import type { ChronicleEntry } from '../../schemas/chronicle';
  import { listLinkTargets, type LinkTarget } from '../../services/chronicle';
  import { watchSessions } from '../../services/sessions';
  import type { SessionRef } from '../../utils/session';
  import ChronicleEntryItem from './ChronicleEntryItem.svelte';

  let { campaignDir, entries, showSession = true, empty = 'Noch nichts passiert.' }: {
    campaignDir: string;
    entries: ChronicleEntry[];
    showSession?: boolean;
    empty?: string;
  } = $props();

  let targets = $state<LinkTarget[]>([]);
  let sessions = $state<SessionRef[]>([]);
  $effect(() => {
    void listLinkTargets(campaignDir).then((t) => (targets = t));
  });
  $effect(() => watchSessions(campaignDir, (s) => (sessions = s)));

  const newestFirst = $derived([...entries].reverse());
</script>

<ol>
  {#each newestFirst as entry (entry.id)}
    <li><ChronicleEntryItem {campaignDir} {entry} {targets} {sessions} {showSession} /></li>
  {:else}
    <li class="empty">{empty}</li>
  {/each}
</ol>

<style>
  ol { display: flex; flex-direction: column; gap: 0.6rem; margin: 0; padding: 0; list-style: none; }
  .empty { color: var(--ink-muted); font-size: 0.85rem; }
</style>
