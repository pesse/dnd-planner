<script lang="ts">
  /** Ein Chronik-Eintrag der Spielleitung: lesen, ändern, zuordnen, freigeben, löschen. */
  import Markdown from '../ui/Markdown.svelte';
  import ImagePick from '../ui/ImagePick.svelte';
  import EntryImage from '../journal/EntryImage.svelte';
  import type { SharedImage } from '../../schemas/sharedImage';
  import { chronicleImageSrc, storeChronicleImage } from '../../services/chronicleImages';
  import { imageDataUrl } from '../../services/sharing/sharedImages';
  import MarkdownField from '../ui/MarkdownField.svelte';
  import AudiencePicker from '../sharing/AudiencePicker.svelte';
  import SessionSelect from '../journal/SessionSelect.svelte';
  import type { ChronicleEntry } from '../../schemas/chronicle';
  import { removeEntry, updateEntry, type LinkTarget } from '../../services/chronicle';
  import { createThread, newThread, threadNameFrom } from '../../services/threads';
  import { titleOfSession, type SessionRef } from '../../utils/session';
  import { navigateTo } from '../../app/navigation';
  import { invalidateVault } from '../../stores/campaign';
  import { pushError } from '../../platform/toasts';
  import '../journal/story.css';

  let { campaignDir, entry, targets, sessions, showSession = true, story = false }: {
    campaignDir: string;
    entry: ChronicleEntry;
    targets: LinkTarget[];
    sessions: SessionRef[];
    showSession?: boolean;
    /** Als Erzählung wie im Spieler-Journal. */
    story?: boolean;
  } = $props();

  /** `image` fehlt, solange das Bild unverändert bleibt; null entfernt es. */
  let draft = $state<{ text: string; session: string; summary: boolean; image?: SharedImage | null } | null>(null);
  let imageSrc = $state('');
  const imageName = $derived(entry.image);

  $effect(() => {
    const name = imageName;
    void chronicleImageSrc(campaignDir, name).then((src) => { if (name === imageName) imageSrc = src; });
  });

  const labelOf = (ref: string): string => targets.find((t) => t.ref === ref)?.label ?? ref.replace(/^.*\//, '').replace(/\.json$/, '');
  const when = $derived(new Date(entry.at).toLocaleString('de-DE', story
    ? { day: 'numeric', month: 'long', year: 'numeric' }
    : { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }));
  const meta = $derived([
    entry.kind === 'summary' && !story && 'Zusammenfassung',
    showSession && titleOfSession(entry.session, sessions),
    when,
    entry.author && `${story ? 'erzählt von' : 'von'} ${entry.author}`,
    entry.editedBy && `bearbeitet von ${entry.editedBy}`,
  ].filter(Boolean).join(' · '));

  async function update(patch: Partial<Omit<ChronicleEntry, 'id'>>): Promise<boolean> {
    try {
      await updateEntry(campaignDir, entry.id, patch);
      return true;
    } catch {
      pushError('Der Eintrag konnte nicht gespeichert werden.');
      return false;
    }
  }

  async function save() {
    if (!draft?.text.trim()) return;
    const { text, session, summary, image } = draft;
    try {
      const picture = image === undefined ? {} : { image: await storeChronicleImage(campaignDir, image) };
      if (await update({ text: text.trim(), session, kind: summary ? 'summary' : 'event', ...picture })) draft = null;
    } catch {
      pushError('Das Bild konnte nicht gespeichert werden.');
    }
  }

  async function toThread() {
    const name = threadNameFrom(entry.text);
    const path = await createThread(campaignDir, newThread(name, entry.text, entry.links));
    invalidateVault();
    await navigateTo({ name, path, type: 'thread' });
  }

  async function remove() {
    if (confirm('Diesen Eintrag aus der Chronik löschen?')) await removeEntry(campaignDir, entry.id);
  }
</script>

{#snippet tools()}
  <span class="tools">
    <button title={entry.shared ? 'Aus dem Spieler-Journal nehmen' : 'Ins Spieler-Journal übernehmen'} aria-label={entry.shared ? 'Aus dem Spieler-Journal nehmen' : 'Ins Spieler-Journal übernehmen'} onclick={() => update({ shared: !entry.shared })}>👁</button>
    <button title="Faden daraus machen" aria-label="Faden daraus machen" onclick={toThread}>🧵</button>
    <button title="Bearbeiten, auch Session und Art" aria-label="Eintrag bearbeiten" onclick={() => (draft = { text: entry.text, session: entry.session, summary: entry.kind === 'summary' })}>✎</button>
    <button title="Löschen" aria-label="Eintrag löschen" onclick={remove}>🗑</button>
  </span>
{/snippet}

{#snippet shareState()}
  {#if entry.shared}<span class="journal">im Spieler-Journal</span>{:else if story}<span>nur für dich</span>{/if}
{/snippet}

{#snippet body()}
  {#if draft}
    <MarkdownField value={draft.text} onChange={(md) => { if (draft) draft.text = md; }} label="Eintrag bearbeiten" onsubmit={() => void save()} />
    <div class="edit-row">
      <SessionSelect value={draft.session} {sessions} onchange={(s) => { if (draft) draft.session = s; }} />
      <ImagePick src={draft.image === undefined ? imageSrc : imageDataUrl(draft.image ?? undefined)} onpick={(image) => { if (draft) draft.image = image; }} onremove={() => { if (draft) draft.image = null; }} />
      <label><input type="checkbox" bind:checked={draft.summary} /> Zusammenfassung der Session</label>
      <span class="edit-actions">
        <button class="secondary-btn small" onclick={() => (draft = null)}>Abbrechen</button>
        <button class="primary-btn small" disabled={!draft.text.trim()} onclick={save}>Speichern</button>
      </span>
    </div>
  {:else}
    <EntryImage src={imageSrc} text={entry.text} />
    <div class="md"><Markdown source={entry.text} untrusted={!!(entry.author || entry.editedBy)} /></div>
  {/if}
{/snippet}

{#snippet extras()}
  {#if entry.shared}
    <AudiencePicker {campaignDir} audience={entry.audience} onchange={(audience) => update({ audience })} />
  {/if}
  {#if entry.links.length}
    <ul class="links">{#each entry.links as ref (ref)}<li>{labelOf(ref)}</li>{/each}</ul>
  {/if}
{/snippet}

{#if story}
  <article class="entry story" class:summary={entry.kind === 'summary' && !draft}>
    {@render body()}
    <footer>
      <span>{meta}</span>
      {@render shareState()}
      {#if !entry.session && !draft}<SessionSelect value="" {sessions} empty="Session zuordnen …" onchange={(session) => void update({ session })} />{/if}
      {@render extras()}
      {@render tools()}
    </footer>
  </article>
{:else}
  <article class="entry card" class:shared={entry.shared}>
    <header><span class="meta">{meta}{entry.shared ? ' · ' : ''}{@render shareState()}</span>{@render tools()}</header>
    {@render body()}
    {@render extras()}
  </article>
{/if}

<style>
  .card { padding: 0.5rem 0.7rem; border-left: 3px solid var(--border); background: var(--surface); border-radius: 0 4px 4px 0; }
  .card::after { content: ''; display: block; clear: both; }
  .card.shared { border-left-color: var(--green); }
  .journal { color: var(--green); }
  header { display: flex; align-items: center; gap: 0.4rem; }
  .meta { flex: 1; font-size: 0.75rem; color: var(--ink-muted); }
  .tools { display: flex; gap: 0.2rem; opacity: 0; }
  .entry:hover .tools, .tools:focus-within { opacity: 1; }
  .tools button { border: none; background: none; padding: 0 0.2rem; cursor: pointer; }
  .edit-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.7rem; margin: 0.4rem 0; font-size: 0.85rem; }
  .edit-actions { display: flex; gap: 0.3rem; margin-left: auto; }
  .links { display: flex; flex-wrap: wrap; gap: 0.3rem; margin: 0; padding: 0; list-style: none; }
  .card .links { margin-top: 0.3rem; }
  .links li { padding: 0 0.45rem; border: 1px solid var(--border); border-radius: 999px; font-size: 0.72rem; color: var(--ink-muted); }
</style>
