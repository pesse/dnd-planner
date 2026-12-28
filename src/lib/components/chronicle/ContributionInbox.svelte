<script lang="ts">
  /** Beiträge der Spieler, über die die Spielleitung noch entscheidet. */
  import type { ContributionState } from '../../schemas/contribution';
  import type { Chronicle } from '../../schemas/chronicle';
  import type { CampaignShare } from '../../schemas/sharing';
  import { listSessions, watchChronicle } from '../../services/chronicle';
  import { fetchParty, loadCampaignShare } from '../../services/sharing/gmShare';
  import { acceptContribution, readContributions, rejectContribution } from '../../services/sharing/gmContributions';
  import { pushError, pushNotice } from '../../platform/toasts';
  import Markdown from '../ui/Markdown.svelte';
  import MarkdownField from '../ui/MarkdownField.svelte';

  let { campaignDir }: { campaignDir: string } = $props();

  let share = $state<CampaignShare | null>(null);
  let inbox = $state<ContributionState['inbox']>([]);
  let chronicle = $state<Chronicle>({ entries: [] });
  let sessions = $state<string[]>([]);
  let edits = $state<Record<string, { text: string; session: string }>>({});
  let busy = $state(false);

  const campaignPath = $derived(campaignDir.replace(/^.*\/campaigns\//, ''));

  $effect(() => {
    const dir = campaignDir;
    void Promise.all([loadCampaignShare(campaignPath), listSessions(dir)]).then(([s, list]) => {
      if (dir !== campaignDir) return;
      share = s;
      sessions = list;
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
  const finalOf = (c: Item) => edits[keyOf(c)] ?? { text: c.text, session: c.session };
  const edit = (c: Item, patch: Partial<{ text: string; session: string }>) => (edits[keyOf(c)] = { ...finalOf(c), ...patch });
</script>

{#if share || inbox.length}
  <section class="inbox">
    <header>
      <h2>Beiträge der Spieler{inbox.length ? ` (${inbox.length})` : ''}</h2>
      {#if share}<button class="secondary-btn small" disabled={busy} onclick={fetchNow} title="Holt auch die aktuellen Bögen der Gruppe">{busy ? 'Moment…' : 'Beiträge holen'}</button>{/if}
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
        <div class="row">
          <select value={final.session} aria-label="Session" onchange={(e) => edit(c, { session: e.currentTarget.value })}>
            <option value="">Ohne Session</option>
            {#each [...new Set([...sessions, c.session])].filter(Boolean) as s (s)}<option value={s}>{s}</option>{/each}
          </select>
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
  .row { display: flex; gap: 0.4rem; margin-top: 0.4rem; justify-content: flex-end; }
</style>
