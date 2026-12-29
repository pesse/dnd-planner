<script lang="ts">
  /** Beiträge der Spieler, über die die Spielleitung noch entscheidet. */
  import type { ContributionState } from '../../schemas/contribution';
  import type { Chronicle } from '../../schemas/chronicle';
  import type { CampaignShare } from '../../schemas/sharing';
  import { watchChronicle } from '../../services/chronicle';
  import type { SessionRef } from '../../utils/session';
  import SessionSelect from '../journal/SessionSelect.svelte';
  import { fetchParty, loadCampaignShare } from '../../services/sharing/gmShare';
  import { acceptContribution, readContributions, rejectContribution } from '../../services/sharing/gmContributions';
  import { pushError, pushNotice } from '../../platform/toasts';
  import Markdown from '../ui/Markdown.svelte';
  import EntryImage from '../journal/EntryImage.svelte';
  import { imageDataUrl } from '../../services/sharing/sharedImages';
  import MarkdownField from '../ui/MarkdownField.svelte';

  let { campaignDir, sessions }: { campaignDir: string; sessions: SessionRef[] } = $props();

  let share = $state<CampaignShare | null>(null);
  let inbox = $state<ContributionState['inbox']>([]);
  let chronicle = $state<Chronicle>({ entries: [] });
  type Final = Pick<ContributionState['inbox'][number]['contribution'], 'text' | 'session' | 'image'>;
  let edits = $state<Record<string, Final>>({});
  let busy = $state(false);

  const campaignPath = $derived(campaignDir.replace(/^.*\/campaigns\//, ''));

  $effect(() => {
    const dir = campaignDir;
    void loadCampaignShare(campaignPath).then((s) => {
      if (dir === campaignDir) share = s;
    });
    return watchChronicle(dir, (c) => {
      chronicle = c;
      void readContributions(dir).then((state) => {
        if (dir === campaignDir) inbox = state.inbox;
      });
    });
  });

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

  const fetchNow = () => run(async () => {
    const r = await fetchParty(campaignPath, share!);
    share = r.share;
    pushNotice(r.adopted || r.waiting || r.knockouts ? `${r.adopted} vom Chronisten übernommen, ${r.waiting} im Eingang${r.knockouts ? `, K.O.-Tafel: ${r.knockouts} übernommen` : ''}.` : 'Keine neuen Beiträge.');
  });

  type Item = ContributionState['inbox'][number]['contribution'];
  const keyOf = (c: Item) => `${c.id}/${c.updatedAt}`;
  const currentOf = (c: Item) => chronicle.entries.find((e) => e.id === c.id);
  const finalOf = (c: Item) => edits[keyOf(c)] ?? { text: c.text, session: c.session, image: c.image };
  const edit = (c: Item, patch: Partial<Final>) => (edits[keyOf(c)] = { ...finalOf(c), ...patch });
</script>

{#if share || inbox.length}
  <section class="inbox">
    <header>
      <h2>Beiträge der Spieler{inbox.length ? ` (${inbox.length})` : ''}</h2>
      {#if share && !share.handover}<button class="secondary-btn small" disabled={busy} onclick={fetchNow} title="Holt auch die aktuellen Bögen der Gruppe">{busy ? 'Moment…' : 'Beiträge holen'}</button>{/if}
    </header>
    {#each inbox as { contribution: c } (keyOf(c))}
      {@const current = currentOf(c)}
      {@const final = finalOf(c)}
      <article>
        <p class="meta">
          {c.kind === 'summary' ? 'Zusammenfassung · ' : ''}von {c.author || 'unbekannt'} · {new Date(c.at).toLocaleDateString('de-DE')}{current ? ' · ändert einen vorhandenen Eintrag' : c.base !== null ? ' · der geänderte Eintrag ist nicht mehr in der Chronik' : ''}
        </p>
        {#if current}
          <details><summary>Bisheriger Text</summary><Markdown source={current.text} untrusted /></details>
        {/if}
        <MarkdownField value={final.text} onChange={(md) => edit(c, { text: md })} label="Beitrag von {c.author}" />
        {#if final.image}
          <div class="picture"><EntryImage src={imageDataUrl(final.image)} /><button class="secondary-btn small" onclick={() => edit(c, { image: undefined })}>Ohne dieses Bild</button></div>
        {:else if c.image}
          <p class="meta">Das Bild wird nicht übernommen. <button class="secondary-btn small" onclick={() => edit(c, { image: c.image })}>Doch übernehmen</button></p>
        {:else if c.image === null && current?.image}
          <p class="meta">Entfernt das Bild des Eintrags.</p>
        {/if}
        <div class="row">
          <SessionSelect value={final.session} {sessions} onchange={(session) => edit(c, { session })} />
          <button class="secondary-btn" disabled={busy} onclick={() => run(() => rejectContribution(campaignDir, c))}>Ablehnen</button>
          <button class="primary-btn" disabled={busy || !final.text.trim()} onclick={() => run(() => acceptContribution(campaignDir, c, { ...final, text: final.text.trim() }))}>Übernehmen</button>
        </div>
      </article>
    {:else}
      <p class="meta">Nichts offen.</p>
    {/each}
  </section>
{/if}

<style>
  .inbox { border: 1px solid var(--border); border-radius: 4px; padding: 0.6rem 0.8rem; margin-bottom: 1rem; }
  header { display: flex; align-items: center; justify-content: space-between; }
  h2 { margin: 0; font-size: 0.95rem; }
  article { border-top: 1px solid var(--border); margin-top: 0.5rem; padding-top: 0.5rem; }
  .meta { margin: 0.2rem 0; color: var(--ink-muted); font-size: 0.78rem; }
  details { font-size: 0.85rem; }
  .picture { display: flex; align-items: flex-end; gap: 0.6rem; margin-top: 0.4rem; }
  .picture :global(.entry-image) { margin: 0; }
  .row { display: flex; gap: 0.4rem; margin-top: 0.4rem; justify-content: flex-end; }
</style>
