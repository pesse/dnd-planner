<script lang="ts">
  /** Einen Faden ansehen und bearbeiten; gespeichert wird bei jeder Änderung. */
  import { invalidateVault } from '../../stores/campaign';
  import { THREAD_STATUSES, THREAD_STATUS_LABEL, turnClock, type Thread } from '../../schemas/thread';
  import { readThread, writeThread } from '../../services/threads';
  import { listLinkTargets, type LinkTarget } from '../../services/chronicle';
  import { isClockShown, toggleClock, updateShownClock } from '../../services/handouts/clockOnBeamer';
  import ClockFace from './ClockFace.svelte';
  import VisibilityToggle from '../sharing/VisibilityToggle.svelte';
  import AudiencePicker from '../sharing/AudiencePicker.svelte';
  import '../campaign/campaignDoc.css';

  let { path }: { path: string } = $props();

  let thread = $state<Thread | null>(null);
  let targets = $state<LinkTarget[]>([]);
  let error = $state('');

  const campaignDir = $derived(path.replace(/\/threads\/[^/]+$/, ''));
  const labelOf = (ref: string): string => targets.find((t) => t.ref === ref)?.label ?? ref;
  const free = $derived(thread ? targets.filter((t) => !thread!.links.includes(t.ref)) : []);
  const clockShown = $derived(!!thread?.clock && isClockShown(thread.name));

  $effect(() => {
    const p = path;
    thread = null;
    error = '';
    void readThread(p).then(
      (loaded) => { if (p === path) thread = loaded; },
      () => { if (p === path) error = 'Der Faden konnte nicht gelesen werden.'; },
    );
  });
  $effect(() => {
    void listLinkTargets(campaignDir).then((t) => (targets = t));
  });

  async function save(refreshTree = false) {
    if (!thread) return;
    try {
      await writeThread(path, $state.snapshot(thread) as Thread);
      if (refreshTree) invalidateVault();
      if (thread.clock) await updateShownClock(thread.name, thread.clock);
    } catch {
      error = 'Der Faden konnte nicht gespeichert werden.';
    }
  }

  function setClock(on: boolean) {
    if (!thread) return;
    thread.clock = on ? { segments: 6, filled: 0 } : null;
    void save();
  }
</script>

<div class="thread doc-page campaign-doc">
  {#if thread}
    <header class="doc-header">
      <input class="doc-title" bind:value={thread.name} onchange={() => save(true)} aria-label="Faden" placeholder="Der Faden in einem Satz" />
      <select bind:value={thread.status} onchange={() => save(true)} aria-label="Stand" class="pill {thread.status}">
        {#each THREAD_STATUSES as s (s)}<option value={s}>{THREAD_STATUS_LABEL[s]}</option>{/each}
      </select>
      <VisibilityToggle value={thread.visibility} label="Im Spieler-Journal" onchange={(v) => { thread!.visibility = v; void save(); }} />
      {#if thread.visibility === 'players'}
        <AudiencePicker {campaignDir} audience={thread.audience} onchange={(a) => { thread!.audience = a; void save(); }} />
      {/if}
    </header>

    <div class="doc-content">
    <div class="clock-row">
      {#if thread.clock}
        <ClockFace clock={thread.clock} size={96} label={thread.name} onset={(filled) => { thread!.clock = { ...thread!.clock!, filled }; void save(); }} />
        <div class="clock-tools">
          <span>{thread.clock.filled} / {thread.clock.segments}</span>
          <span class="pair">
            <button onclick={() => { thread!.clock = turnClock(thread!.clock!, -1); void save(); }} aria-label="Ein Feld zurück">−</button>
            <button onclick={() => { thread!.clock = turnClock(thread!.clock!, 1); void save(); }} aria-label="Ein Feld weiter">+</button>
          </span>
          <label>
            Felder
            <select value={thread.clock.segments} onchange={(e) => { const segments = Number(e.currentTarget.value); thread!.clock = { segments, filled: Math.min(thread!.clock!.filled, segments) }; void save(); }}>
              {#each [4, 6, 8, 10, 12] as n (n)}<option value={n}>{n}</option>{/each}
            </select>
          </label>
          <button class:active={clockShown} onclick={() => toggleClock(thread!.name, thread!.clock!)}>{clockShown ? 'Vom Beamer nehmen' : 'Auf den Beamer'}</button>
          <button onclick={() => setClock(false)}>Uhr entfernen</button>
        </div>
      {:else}
        <button onclick={() => setClock(true)}>Uhr hinzufügen</button>
      {/if}
    </div>

    <label class="field">
      <span>Frist</span>
      <input bind:value={thread.deadline} onchange={() => save()} placeholder="bis Vollmond, Session 5 …" />
    </label>
    <label class="field">
      <span>Mehr dazu</span>
      <textarea bind:value={thread.text} onchange={() => save()} rows="6"></textarea>
    </label>

    <div class="links">
      <span class="field-name">Betrifft</span>
      <ul>
        {#each thread.links as ref (ref)}
          <li class="chip">{labelOf(ref)}<button aria-label="Verknüpfung {labelOf(ref)} entfernen" onclick={() => { thread!.links = thread!.links.filter((l) => l !== ref); void save(); }}>✕</button></li>
        {/each}
      </ul>
      {#if free.length}
        <select aria-label="Ort oder NSC verknüpfen" onchange={(e) => { const ref = e.currentTarget.value; e.currentTarget.value = ''; if (ref) { thread!.links = [...thread!.links, ref]; void save(); } }}>
          <option value="">Verknüpfen …</option>
          {#each free as t (t.ref)}<option value={t.ref}>{t.label}</option>{/each}
        </select>
      {/if}
    </div>
    </div>
  {/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</div>

<style>
  select.fulfilled {
    color: var(--green);
    border-color: var(--green);
  }
  select.broken {
    color: var(--red);
    border-color: var(--red);
  }
  select.dropped {
    color: var(--ink-muted);
  }
  .clock-row {
    display: flex;
    gap: 1rem;
    align-items: center;
  }
  .clock-tools {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    align-items: center;
    font-size: 0.85rem;
  }
  .pair {
    display: flex;
    gap: 0.2rem;
  }
  button.active {
    border-color: var(--red);
    color: var(--red);
  }
  .clock-tools label {
    display: flex;
    align-items: center;
    gap: 0.3rem;
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    align-items: center;
  }
  .links ul {
    display: contents;
    list-style: none;
  }
  .error {
    color: var(--red);
    padding: 0 1.5rem;
  }
</style>
