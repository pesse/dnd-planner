<script lang="ts">
  /** Offene Fäden im Spiel-Tab: die der Orte auf dieser Karte zuerst, Uhren per Klick weiterdrehen. */
  import PanelSection from './PanelSection.svelte';
  import ClockFace from '../thread/ClockFace.svelte';
  import { navigateTo } from '../../app/navigation';
  import type { MapEditor } from '../../services/battleMap/mapEditor.svelte';
  import { THREAD_STATUSES, THREAD_STATUS_LABEL, type ThreadStatus } from '../../schemas/thread';
  import { createThread, listThreads, newThread, threadsForScene, writeThread, type ThreadEntry } from '../../services/threads';
  import { isClockShown, toggleClock, updateShownClock } from '../../services/handouts/clockOnBeamer';
  import { suggestEntry } from '../../services/chronicleDraft.svelte';

  let { editor, campaignDir }: { editor: MapEditor; campaignDir: string } = $props();

  let threads = $state<ThreadEntry[]>([]);
  let newName = $state('');
  let showAll = $state(false);

  const refs = $derived(new Set((editor.map?.tokens ?? []).map((t) => t.place).filter(Boolean)));
  const scene = $derived(threadsForScene(threads, refs));
  const shown = $derived(showAll || !scene.here.length ? [...scene.here, ...scene.elsewhere] : scene.here);

  async function load() {
    threads = await listThreads(campaignDir);
  }

  $effect(() => {
    void campaignDir;
    void load();
  });

  async function setFilled(entry: ThreadEntry, filled: number) {
    if (!entry.thread.clock) return;
    entry.thread.clock = { ...entry.thread.clock, filled };
    await writeThread(entry.path, $state.snapshot(entry.thread));
    await updateShownClock(entry.thread.name, entry.thread.clock);
  }

  async function setStatus(entry: ThreadEntry, status: ThreadStatus) {
    entry.thread.status = status;
    await writeThread(entry.path, $state.snapshot(entry.thread));
    if (status !== 'open') suggestEntry(`Faden „${entry.thread.name}“: ${THREAD_STATUS_LABEL[status]}.`, entry.thread.links);
    await load();
  }

  async function create() {
    const name = newName.trim();
    if (!name) return;
    await createThread(campaignDir, newThread(name));
    newName = '';
    await load();
  }

  const open = (entry: ThreadEntry) => navigateTo({ name: entry.thread.name, path: entry.path, type: 'thread' });
</script>

<PanelSection title="Fäden">
  {#snippet actions()}
    <button class="reload" title="Neu laden" aria-label="Fäden neu laden" onclick={load}>⟳</button>
  {/snippet}
  <ul class="threads">
    {#each shown as entry (entry.path)}
      {@const t = entry.thread}
      <li class:here={scene.here.includes(entry)}>
        {#if t.clock}
          <ClockFace clock={t.clock} size={34} label={t.name} onset={(f) => setFilled(entry, f)} />
        {/if}
        <div class="body">
          <button class="name" title="Faden öffnen" onclick={() => open(entry)}>{t.name}</button>
          {#if t.deadline}<span class="deadline">{t.deadline}</span>{/if}
          <span class="tools">
            {#if t.clock}
              <button class:active={isClockShown(t.name)} title="Uhr im Spielerfenster" onclick={() => toggleClock(t.name, t.clock!)}>Beamer</button>
            {/if}
            <select aria-label="Stand von {t.name}" value={t.status} onchange={(e) => setStatus(entry, e.currentTarget.value as ThreadStatus)}>
              {#each THREAD_STATUSES as s (s)}<option value={s}>{THREAD_STATUS_LABEL[s]}</option>{/each}
            </select>
          </span>
        </div>
      </li>
    {:else}
      <li class="empty">Keine offenen Fäden.</li>
    {/each}
  </ul>
  {#if scene.here.length && scene.elsewhere.length}
    <button class="more" onclick={() => (showAll = !showAll)}>{showAll ? 'Nur die dieser Karte' : `Alle offenen (${scene.here.length + scene.elsewhere.length})`}</button>
  {/if}
  <input
    class="new"
    bind:value={newName}
    placeholder="Neuer Faden …"
    aria-label="Neuer Faden"
    onkeydown={(e) => e.key === 'Enter' && create()}
  />
</PanelSection>

<style>
  .threads {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    margin: 0 0 0.4rem;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    gap: 0.45rem;
    align-items: flex-start;
    font-size: 0.82rem;
  }
  li.here .name {
    font-weight: 600;
  }
  li.empty {
    color: var(--ink-muted);
  }
  .body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }
  .name {
    padding: 0;
    border: none;
    background: none;
    text-align: left;
    color: var(--ink);
    cursor: pointer;
    font: inherit;
  }
  .name:hover {
    text-decoration: underline;
  }
  .deadline {
    font-size: 0.72rem;
    color: var(--ink-muted);
  }
  .tools {
    display: flex;
    gap: 0.25rem;
  }
  .tools button,
  .tools select {
    padding: 0 0.3rem;
    font-size: 0.7rem;
  }
  button.active {
    border-color: var(--red);
    color: var(--red);
  }
  .more {
    margin-bottom: 0.4rem;
    font-size: 0.72rem;
  }
  .new {
    width: 100%;
    box-sizing: border-box;
    font-size: 0.82rem;
  }
  .reload {
    padding: 0 0.3rem;
    border: none;
    background: none;
    cursor: pointer;
  }
</style>
