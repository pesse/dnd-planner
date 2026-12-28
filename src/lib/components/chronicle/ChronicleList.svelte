<script lang="ts">
  /** Chronik-Einträge lesen, ändern und löschen; neueste oben. */
  import Markdown from '../ui/Markdown.svelte';
  import MarkdownField from '../ui/MarkdownField.svelte';
  import AudiencePicker from '../sharing/AudiencePicker.svelte';
  import type { ChronicleEntry } from '../../schemas/chronicle';
  import { listLinkTargets, removeEntry, updateEntry, type LinkTarget } from '../../services/chronicle';
  import { createThread, newThread, threadNameFrom } from '../../services/threads';
  import { navigateTo } from '../../app/navigation';
  import { invalidateVault } from '../../stores/campaign';

  let {
    campaignDir,
    entries,
    showSession = true,
    empty = 'Noch nichts passiert.',
  }: {
    campaignDir: string;
    entries: ChronicleEntry[];
    showSession?: boolean;
    empty?: string;
  } = $props();

  let targets = $state<LinkTarget[]>([]);
  $effect(() => {
    void listLinkTargets(campaignDir).then((t) => (targets = t));
  });
  const labelOf = (ref: string): string => targets.find((t) => t.ref === ref)?.label ?? ref.replace(/^.*\//, '').replace(/\.json$/, '');

  let editing = $state<string | null>(null);
  let draft = $state('');

  const newestFirst = $derived([...entries].reverse());
  const when = (iso: string): string =>
    new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  function edit(entry: ChronicleEntry) {
    editing = entry.id;
    draft = entry.text;
  }

  async function save(id: string) {
    if (draft.trim()) await updateEntry(campaignDir, id, { text: draft.trim() });
    editing = null;
  }

  async function toThread(entry: ChronicleEntry) {
    const name = threadNameFrom(entry.text);
    const path = await createThread(campaignDir, newThread(name, entry.text, entry.links));
    invalidateVault();
    await navigateTo({ name, path, type: 'thread' });
  }

  async function remove(entry: ChronicleEntry) {
    if (confirm('Diesen Eintrag aus der Chronik löschen?')) await removeEntry(campaignDir, entry.id);
  }
</script>

<ol class="chronicle">
  {#each newestFirst as entry (entry.id)}
    <li class:shared={entry.shared}>
      <header>
        <span class="meta">{#if entry.kind === 'summary'}<strong>Zusammenfassung</strong>{' · '}{/if}{showSession && entry.session ? `${entry.session} · ` : ''}{when(entry.at)}{entry.author ? ` · von ${entry.author}` : ''}{entry.editedBy ? ` · bearbeitet von ${entry.editedBy}` : ''}{#if entry.shared}<span class="journal">{' · '}im Spieler-Journal</span>{/if}</span>
        <span class="tools">
          <button title={entry.shared ? 'Aus dem Spieler-Journal nehmen' : 'Ins Spieler-Journal übernehmen'} aria-label={entry.shared ? 'Aus dem Spieler-Journal nehmen' : 'Ins Spieler-Journal übernehmen'} onclick={() => updateEntry(campaignDir, entry.id, { shared: !entry.shared })}>👁</button>
          <button title="Faden daraus machen" aria-label="Faden daraus machen" onclick={() => toThread(entry)}>🧵</button>
          <button title="Bearbeiten" aria-label="Eintrag bearbeiten" onclick={() => edit(entry)}>✎</button>
          <button title="Löschen" aria-label="Eintrag löschen" onclick={() => remove(entry)}>🗑</button>
        </span>
      </header>
      {#if editing === entry.id}
        <MarkdownField value={draft} onChange={(md) => (draft = md)} label="Eintrag bearbeiten" onsubmit={() => void save(entry.id)} />
        <div class="edit-row">
          <button onclick={() => (editing = null)}>Abbrechen</button>
          <button onclick={() => save(entry.id)}>Speichern</button>
        </div>
      {:else}
        <Markdown source={entry.text} untrusted={!!(entry.author || entry.editedBy)} />
      {/if}
      {#if entry.shared}
        <AudiencePicker {campaignDir} audience={entry.audience} onchange={(audience) => updateEntry(campaignDir, entry.id, { audience })} />
      {/if}
      {#if entry.links.length}
        <ul class="links">{#each entry.links as ref (ref)}<li>{labelOf(ref)}</li>{/each}</ul>
      {/if}
    </li>
  {:else}
    <li class="empty">{empty}</li>
  {/each}
</ol>

<style>
  .chronicle {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .chronicle > li {
    padding: 0.5rem 0.7rem;
    border-left: 3px solid var(--border);
    background: var(--surface);
    border-radius: 0 4px 4px 0;
  }
  .chronicle > li.shared {
    border-left-color: var(--green);
  }
  .journal {
    color: var(--green);
  }
  .chronicle > li.empty {
    border: none;
    background: none;
    color: var(--ink-muted);
    font-size: 0.85rem;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }
  .meta {
    flex: 1;
    font-size: 0.75rem;
    color: var(--ink-muted);
  }
  .tools {
    display: flex;
    gap: 0.2rem;
    opacity: 0;
  }
  .chronicle > li:hover .tools,
  .tools:focus-within {
    opacity: 1;
  }
  .tools button {
    border: none;
    background: none;
    padding: 0 0.2rem;
    cursor: pointer;
  }
  .edit-row {
    display: flex;
    justify-content: flex-end;
    gap: 0.3rem;
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    margin: 0.3rem 0 0;
    padding: 0;
    list-style: none;
  }
  .links li {
    padding: 0 0.45rem;
    border: 1px solid var(--border);
    border-radius: 999px;
    font-size: 0.72rem;
    color: var(--ink-muted);
  }
</style>
