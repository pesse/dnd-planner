<script lang="ts">
  /** Als Spieler zur Chronik beitragen: schreiben, eigene Beiträge verfolgen, gesammelt senden. */
  import { tick, untrack } from 'svelte';
  import type { Chronicler, ContributionDecision, EntryKind, OwnContribution } from '../../schemas/contribution';
  import type { JoinedCampaign, SharedEntry } from '../../schemas/sharing';
  import { statusOf, type ContributionStatus } from '../../services/sharing/contributions';
  import {
    loadOwnContributions, saveDraft, sendContributions, withdrawContribution,
  } from '../../services/sharing/playerContributions';
  import { pushError, pushNotice } from '../../platform/toasts';
  import { newUid } from '../../utils/uid';
  import { renderUntrustedMarkdown } from '../../utils/markdown';
  import { titleOfSession, type SessionRef } from '../../utils/session';
  import ImagePick from '../ui/ImagePick.svelte';
  import EntryImage from '../journal/EntryImage.svelte';
  import { imageDataUrl } from '../../services/sharing/sharedImages';
  import type { SharedImage } from '../../schemas/sharedImage';
  import MarkdownField from '../ui/MarkdownField.svelte';
  import SessionSelect from '../journal/SessionSelect.svelte';

  let { joined, authors, sessions, grant, decisions, published, journal, onsent }: {
    joined: JoinedCampaign;
    /** Unter welchen Namen dieser Spieler schreiben kann. */
    authors: string[];
    /** Älteste zuerst. */
    sessions: SessionRef[];
    grant: Chronicler | undefined;
    decisions: ContributionDecision[];
    /** Was die SL veröffentlicht hat, ohne das noch nicht Abgeholte der Chronisten. */
    published: SharedEntry[];
    journal: SharedEntry[];
    onsent: () => void | Promise<void>;
  } = $props();

  interface Draft { id: string; at: string; text: string; session: string; kind: EntryKind; base: string | null; image?: SharedImage | null }
  const blank = (session: string): Draft => ({ id: '', at: '', text: '', session, kind: 'event', base: null });

  let items = $state<OwnContribution[]>([]);
  let draft = $state<Draft>(blank(untrack(() => grant?.session || sessions.at(-1)?.name || '')));
  let chosen = $state('');
  let busy = $state(false);
  let open = $state(false);
  let field = $state<MarkdownField>();

  const author = $derived(authors.includes(chosen) ? chosen : (authors[0] ?? ''));
  const unsent = $derived(items.filter((i) => i.sentVersion !== i.updatedAt).length);
  const STATUS: Record<ContributionStatus, string> = {
    draft: 'noch nicht gesendet', pending: 'liegt bei der Spielleitung', live: 'steht im Journal', accepted: 'übernommen', rejected: 'nicht übernommen',
  };

  $effect(() => {
    void loadOwnContributions(joined.campaignId).then((own) => {
      items = own.items;
      chosen = own.author;
    });
  });

  async function show() {
    open = true;
    await tick();
    field?.focus();
  }

  export function editEntry(entry: SharedEntry, base: string) {
    draft = { id: entry.id, at: entry.at, text: entry.text, session: entry.session, kind: entry.kind, base };
    void show();
  }

  function editOwn(item: OwnContribution) {
    const entry = published.find((e) => e.id === item.id);
    // Ist das Bild schon im Journal, gilt es als unverändert, sonst käme ein inzwischen entferntes zurück.
    const image = entry && statusOf(item, decisions, journal) === 'accepted' ? undefined : item.image;
    draft = { id: item.id, at: item.at, text: item.text, session: item.session, kind: item.kind, base: entry?.text ?? item.base, image };
    void show();
  }

  async function run(task: () => Promise<void>) {
    busy = true;
    try {
      await task();
    } catch (e) {
      pushError(e instanceof Error ? e.message : String(e));
    } finally {
      busy = false;
    }
  }

  const pictureOf = (c: Pick<Draft, 'id' | 'image'>) =>
    imageDataUrl(c.image === undefined ? published.find((e) => c.id && e.id === c.id)?.image : (c.image ?? undefined));

  const save = () => run(async () => {
    const own = await saveDraft(joined.campaignId, { ...draft, id: draft.id || newUid(), at: draft.at || new Date().toISOString(), author });
    items = own.items;
    draft = blank(draft.session);
  });

  const send = () => run(async () => {
    items = (await sendContributions(joined)).items;
    await onsent();
    if (!draft.text.trim()) open = false;
    pushNotice(grant ? 'Gesendet. Die Mitspieler sehen es nach „Aktualisieren".' : 'An die Spielleitung gesendet.');
  });

  const withdraw = (id: string) => run(async () => {
    items = (await withdrawContribution(joined, id)).items;
    await onsent();
  });
</script>

{#snippet sendButton()}
  <button class="primary-btn" disabled={busy || !unsent} onclick={send} title="Gespeicherte Beiträge senden; deine Charakterbögen gehen nicht mit">Senden{unsent ? ` (${unsent})` : ''}</button>
{/snippet}

{#if !open}
  <div class="closed">
    {#if unsent && authors.length}{@render sendButton()}{/if}
    <button class="secondary-btn" onclick={show}>Etwas beitragen</button>
  </div>
{:else}
  <div class="box">
    <header class="head">
      <h3>Zur Chronik beitragen</h3>
      <span class="head-actions">
        {#if authors.length}{@render sendButton()}{/if}
        <button class="secondary-btn" onclick={() => (open = false)}>Schließen</button>
      </span>
    </header>
    <p class="muted">
      {#if grant}
        Du bist Chronist{grant.session ? ` für „${titleOfSession(grant.session, sessions)}"` : ''}: Was du sendest, steht ohne Prüfung im Journal, und du kannst vorhandene Einträge ändern.
      {:else}
        Die Spielleitung entscheidet, was ins Journal kommt.
      {/if}
    </p>
    {#if !authors.length}
      <p class="muted">Wähle zuerst unter „Gruppe" den Charakter, mit dem du mitspielst.</p>
    {:else}
      <MarkdownField bind:this={field} value={draft.text} onChange={(md) => (draft.text = md)} label="Beitrag zur Chronik" placeholder="Was ist passiert?" onsubmit={() => { if (draft.text.trim() && !busy) void save(); }} />
      <div class="row">
        <SessionSelect value={draft.session} {sessions} onchange={(s) => (draft.session = s)} />
        <ImagePick src={pictureOf(draft)} onpick={(image) => (draft.image = image)} onremove={() => (draft.image = null)} />
        <label><input type="checkbox" checked={draft.kind === 'summary'} onchange={(e) => (draft.kind = e.currentTarget.checked ? 'summary' : 'event')} /> Zusammenfassung der Session</label>
        {#if authors.length > 1}
          <label>Schreibt als
            <select value={author} onchange={(e) => (chosen = e.currentTarget.value)}>{#each authors as a (a)}<option>{a}</option>{/each}</select>
          </label>
        {/if}
        <span class="actions">
          {#if draft.id}<button class="secondary-btn small" onclick={() => (draft = blank(draft.session))}>Abbrechen</button>{/if}
          <button class="secondary-btn" disabled={busy || !draft.text.trim()} onclick={save}>{draft.id ? 'Änderung speichern' : 'Speichern'}</button>
        </span>
      </div>
    {/if}
    {#if items.length}
      <details open={!!unsent}>
        <summary>Meine Beiträge ({items.length})</summary>
        <ul>
          {#each [...items].reverse() as item (item.id)}
            <li>
              <header>
                <span class="muted">{item.session ? `${titleOfSession(item.session, sessions)} · ` : ''}{item.kind === 'summary' ? 'Zusammenfassung · ' : ''}{item.author} · {STATUS[statusOf(item, decisions, journal)]}</span>
                <span>
                  <button class="icon" title="Bearbeiten" aria-label="Beitrag bearbeiten" onclick={() => editOwn(item)}>✎</button>
                  <button class="icon" title="Entfernen; schon Übernommenes bleibt im Journal" aria-label="Beitrag entfernen" disabled={busy} onclick={() => withdraw(item.id)}>🗑</button>
                </span>
              </header>
              <EntryImage src={pictureOf(item)} />
              <div class="md">{@html renderUntrustedMarkdown(item.text)}</div>
            </li>
          {/each}
        </ul>
      </details>
    {/if}
  </div>
{/if}

<style>
  .closed, .head-actions { display: flex; gap: 0.4rem; }
  .box { flex-basis: 100%; background: var(--bg-raised); border: 1px solid var(--border); border-radius: 4px; padding: 0.6rem 0.8rem; }
  .head { display: flex; align-items: center; justify-content: space-between; }
  h3 { font-size: 0.95rem; margin: 0; }
  .muted { color: var(--ink-muted); font-size: 0.78rem; margin: 0.2rem 0 0.4rem; }
  .row input:not([type='checkbox']), select { font: inherit; color: var(--ink); background: var(--surface); border: 1px solid var(--border); border-radius: 4px; padding: 0.25rem 0.4rem; }
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; margin-top: 0.4rem; font-size: 0.82rem; }
  .actions { display: flex; gap: 0.3rem; margin-left: auto; }
  details { margin-top: 0.6rem; font-size: 0.88rem; }
  summary { cursor: pointer; }
  ul { list-style: none; margin: 0.4rem 0 0; padding: 0; }
  li { border-top: 1px solid var(--border); padding: 0.3rem 0; }
  li::after { content: ''; display: block; clear: both; }
  li :global(.entry-image img) { max-height: 6rem; }
  li header { display: flex; justify-content: space-between; }
  .icon { border: none; background: none; padding: 0 0.2rem; cursor: pointer; }
</style>
