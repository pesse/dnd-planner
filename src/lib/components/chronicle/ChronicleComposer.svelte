<script lang="ts">
  /** Einen Chronik-Eintrag schreiben: freier Text, Session, verknüpfte Orte und NSCs. */
  import { addEntry, listLinkTargets, newEntry, type LinkTarget } from '../../services/chronicle';
  import { watchSessions } from '../../services/sessions';
  import type { SessionRef } from '../../utils/session';
  import SessionSelect from '../journal/SessionSelect.svelte';
  import ImagePick from '../ui/ImagePick.svelte';
  import type { SharedImage } from '../../schemas/sharedImage';
  import { storeChronicleImage } from '../../services/chronicleImages';
  import { imageDataUrl } from '../../services/sharing/sharedImages';
  import MarkdownField from '../ui/MarkdownField.svelte';

  let {
    campaignDir,
    draft = $bindable({ text: '', links: [] }),
    compact = false,
    initialSession,
    oncreated,
  }: {
    campaignDir: string;
    draft?: { text: string; links: string[]; image?: SharedImage };
    compact?: boolean;
    /** Vorausgewählt; ohne Angabe die neueste. */
    initialSession?: string;
    oncreated?: () => void;
  } = $props();

  let sessions = $state<SessionRef[]>([]);
  /** Unberührt folgt die Auswahl der Vorgabe. */
  let picked = $state<string>();
  const session = $derived(picked ?? initialSession ?? sessions.at(-1)?.name ?? '');
  let targets = $state<LinkTarget[]>([]);
  let summary = $state(false);
  let busy = $state(false);
  let error = $state('');

  $effect(() => {
    const dir = campaignDir;
    let live = true;
    picked = undefined;
    void listLinkTargets(dir).then((t) => { if (live) targets = t; });
    const off = watchSessions(dir, (s) => (sessions = s));
    return () => {
      live = false;
      off();
    };
  });

  const labelOf = (ref: string): string => targets.find((t) => t.ref === ref)?.label ?? ref.replace(/^.*\//, '').replace(/\.json$/, '');
  const free = $derived(targets.filter((t) => !draft.links.includes(t.ref)));

  async function submit() {
    if (!draft.text.trim() || busy) return;
    busy = true;
    error = '';
    try {
      const entry = newEntry(draft.text, session, draft.links, new Date(), summary ? 'summary' : 'event');
      await addEntry(campaignDir, { ...entry, image: await storeChronicleImage(campaignDir, draft.image) });
      draft.text = '';
      draft.links = [];
      draft.image = undefined;
      summary = false;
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
  <MarkdownField value={draft.text} onChange={(md) => (draft.text = md)} label="Chronik-Eintrag" placeholder="Was ist passiert?" {compact} onsubmit={() => void submit()} />
  {#if draft.links.length}
    <ul class="links" aria-label="Verknüpft">
      {#each draft.links as ref (ref)}
        <li class="chip">{labelOf(ref)}<button aria-label="Verknüpfung {labelOf(ref)} entfernen" onclick={() => (draft.links = draft.links.filter((l) => l !== ref))}>✕</button></li>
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
    <SessionSelect value={session} {sessions} onchange={(s) => (picked = s)} />
    <ImagePick src={imageDataUrl(draft.image)} onpick={(image) => (draft.image = image)} onremove={() => (draft.image = undefined)} />
    {#if !compact}<label class="kind"><input type="checkbox" bind:checked={summary} /> Zusammenfassung der Session</label>{/if}
    <button class="primary primary-btn" disabled={!draft.text.trim() || busy} title="Strg+Enter" onclick={submit}>Eintragen</button>
  </div>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</div>

<style>
  .composer {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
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
  .kind {
    font-size: 0.8rem;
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
  .error {
    margin: 0;
    color: var(--red);
    font-size: 0.8rem;
  }
</style>
