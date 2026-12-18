<script lang="ts">
  /** Einen Chronik-Eintrag schreiben: freier Text, Session, verknüpfte Orte und NSCs. */
  import { addEntry, listLinkTargets, listSessions, newEntry, type LinkTarget } from '../../services/chronicle';

  let {
    campaignDir,
    draft = $bindable({ text: '', links: [] }),
    compact = false,
    oncreated,
  }: {
    campaignDir: string;
    draft?: { text: string; links: string[] };
    compact?: boolean;
    oncreated?: () => void;
  } = $props();

  let sessions = $state<string[]>([]);
  let session = $state('');
  let targets = $state<LinkTarget[]>([]);
  let busy = $state(false);
  let error = $state('');

  $effect(() => {
    const dir = campaignDir;
    let live = true;
    void Promise.all([listSessions(dir), listLinkTargets(dir)]).then(([s, t]) => {
      if (!live) return;
      sessions = s;
      if (!s.includes(session)) session = s.at(-1) ?? '';
      targets = t;
    });
    return () => { live = false; };
  });

  const labelOf = (ref: string): string => targets.find((t) => t.ref === ref)?.label ?? ref.replace(/^.*\//, '').replace(/\.json$/, '');
  const free = $derived(targets.filter((t) => !draft.links.includes(t.ref)));

  async function submit() {
    if (!draft.text.trim() || busy) return;
    busy = true;
    error = '';
    try {
      await addEntry(campaignDir, newEntry(draft.text, session, draft.links));
      draft.text = '';
      draft.links = [];
      oncreated?.();
    } catch {
      error = 'Der Eintrag konnte nicht gespeichert werden.';
    } finally {
      busy = false;
    }
  }

  function addLink(e: Event & { currentTarget: HTMLSelectElement }) {
    const ref = e.currentTarget.value;
    if (ref) draft.links = [...draft.links, ref];
    e.currentTarget.value = '';
  }
</script>

<div class="composer" class:compact>
  <textarea
    bind:value={draft.text}
    rows={compact ? 3 : 4}
    placeholder="Was ist passiert?"
    aria-label="Chronik-Eintrag"
    onkeydown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void submit(); } }}
  ></textarea>
  {#if draft.links.length}
    <ul class="links" aria-label="Verknüpft">
      {#each draft.links as ref (ref)}
        <li>{labelOf(ref)}<button aria-label="Verknüpfung {labelOf(ref)} entfernen" onclick={() => (draft.links = draft.links.filter((l) => l !== ref))}>✕</button></li>
      {/each}
    </ul>
  {/if}
  <div class="row">
    {#if free.length}
      <select aria-label="Ort oder NSC verknüpfen" onchange={addLink}>
        <option value="">Verknüpfen …</option>
        {#each free as t (t.ref)}<option value={t.ref}>{t.kind === 'npc' ? '👤' : '📍'} {t.label}</option>{/each}
      </select>
    {/if}
    {#if sessions.length}
      <select aria-label="Session" bind:value={session}>
        <option value="">Ohne Session</option>
        {#each sessions as s (s)}<option value={s}>{s}</option>{/each}
      </select>
    {/if}
    <button class="primary" disabled={!draft.text.trim() || busy} title="Strg+Enter" onclick={submit}>Eintragen</button>
  </div>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</div>

<style>
  .composer {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  textarea {
    font: inherit;
    resize: vertical;
  }
  .compact {
    font-size: 0.85rem;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    align-items: center;
  }
  .row select {
    flex: 1;
    min-width: 6rem;
  }
  .primary {
    margin-left: auto;
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .links li {
    display: flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0.05rem 0.2rem 0.05rem 0.5rem;
    border: 1px solid var(--border);
    border-radius: 999px;
    font-size: 0.78rem;
  }
  .links button {
    border: none;
    background: none;
    padding: 0 0.2rem;
    font-size: 0.7rem;
    cursor: pointer;
  }
  .error {
    margin: 0;
    color: var(--red);
    font-size: 0.8rem;
  }
</style>
