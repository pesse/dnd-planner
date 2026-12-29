<script lang="ts">
  /** Die Chronik der Spielleitung: dieselben Kapitel wie im Spieler-Journal, dazu Eingang und Werkzeuge. */
  import { addEntry, listLinkTargets, newEntry, watchChronicle, type LinkTarget } from '../../services/chronicle';
  import { watchKnockouts } from '../../services/knockouts';
  import { ensureSession, sessionPath, watchSessions, writeSessionOrder, type SessionDoc } from '../../services/sessions';
  import { groupBySession } from '../../services/sharing/contributions';
  import type { Chronicle, ChronicleEntry } from '../../schemas/chronicle';
  import type { Knockout } from '../../schemas/knockout';
  import { navigateTo } from '../../app/navigation';
  import { pushError } from '../../platform/toasts';
  import Markdown from '../ui/Markdown.svelte';
  import ChronicleComposer from './ChronicleComposer.svelte';
  import ChronicleEntryItem from './ChronicleEntryItem.svelte';
  import ContributionInbox from './ContributionInbox.svelte';
  import JournalChapters from '../journal/JournalChapters.svelte';
  import KnockoutPanel from '../knockouts/KnockoutPanel.svelte';
  import '../campaign/campaignDoc.css';

  let { campaignDir }: { campaignDir: string } = $props();

  let chronicle = $state<Chronicle>({ entries: [] });
  let knockouts = $state<Knockout[]>([]);
  let sessions = $state<SessionDoc[]>([]);
  let targets = $state<LinkTarget[]>([]);
  let about = $state('');
  let writing = $state(false);
  let draft = $state({ text: '', links: [] as string[] });

  $effect(() => watchChronicle(campaignDir, (c) => (chronicle = c)));
  $effect(() => watchKnockouts(campaignDir, (list) => (knockouts = list)));
  $effect(() => watchSessions(campaignDir, (list) => (sessions = list)));
  $effect(() => {
    void listLinkTargets(campaignDir).then((t) => (targets = t));
  });

  const groups = $derived(about
    ? groupBySession(chronicle.entries.filter((e) => e.links.includes(about)), [] as Knockout[], sessions)
    : groupBySession(chronicle.entries, knockouts, sessions, true));
  /** Wie angezeigt: neueste zuerst. */
  const order = $derived(groups.map((g) => g.session).filter(Boolean));
  const docOf = (session: string) => sessions.find((s) => s.name === session);

  async function run(task: () => Promise<unknown>) {
    try {
      await task();
    } catch (e) {
      pushError(e instanceof Error ? e.message : String(e));
    }
  }

  const move = (session: string, delta: number) => run(async () => {
    const next = order.filter((s) => s !== session);
    next.splice(order.indexOf(session) + delta, 0, session);
    // Nur Sessions mit Dokument haben einen festen Platz.
    const names: string[] = [];
    for (const s of next.reverse()) names.push(await ensureSession(campaignDir, s));
    await writeSessionOrder(campaignDir, names);
  });

  const openDoc = (session: string) => run(async () => {
    const name = await ensureSession(campaignDir, session);
    await navigateTo({ name, path: sessionPath(campaignDir, name), type: 'session' });
  });

  const adoptSummary = (doc: SessionDoc) => run(() => addEntry(campaignDir, newEntry(doc.summary, doc.name, [], new Date(), 'summary')));
</script>

<div class="chronicle-view doc-page campaign-doc">
  <header class="doc-header">
    <h1 class="doc-title">Chronik</h1>
    {#if targets.length}
      <select bind:value={about} aria-label="Einträge eingrenzen">
        <option value="">Alle Einträge</option>
        {#each targets as t (t.ref)}<option value={t.ref}>{t.kind === 'npc' ? '👤' : '📍'} {t.label}</option>{/each}
      </select>
    {/if}
  </header>
  <div class="doc-content">
    <ContributionInbox {campaignDir} {sessions} />
    <KnockoutPanel {campaignDir} {sessions} />
    <div class="opening">
      <h3>Was bisher geschah</h3>
      <button class="secondary-btn" aria-expanded={writing} onclick={() => (writing = !writing)}>{writing ? 'Schließen' : 'Etwas festhalten'}</button>
    </div>
    {#if writing}<ChronicleComposer {campaignDir} bind:draft />{/if}
    <div>
      <JournalChapters {groups}>
        {#snippet heading(group)}
          {@const at = order.indexOf(group.session)}
          <span class="heading">
            <button class="open" title={docOf(group.session) ? 'Session-Dokument öffnen' : 'Session-Dokument anlegen'} onclick={() => openDoc(group.session)}>{group.title}</button>
            {#if !about && order.length > 1}
              <button class="move" title="Nach oben (später)" aria-label="{group.title} nach oben" disabled={at === 0} onclick={() => move(group.session, -1)}>▲</button>
              <button class="move" title="Nach unten (früher)" aria-label="{group.title} nach unten" disabled={at === order.length - 1} onclick={() => move(group.session, 1)}>▼</button>
            {/if}
          </span>
        {/snippet}
        {#snippet intro(group)}
          {@const doc = docOf(group.session)}
          {#if !about && doc?.summary && !group.summaries.length}
            <div class="from-doc">
              <Markdown source={doc.summary} />
              <p>Steht nur im Session-Dokument. <button onclick={() => adoptSummary(doc)}>In die Chronik übernehmen</button></p>
            </div>
          {:else if !group.summaries.length && !group.events.length && !group.knockouts.length}
            <p class="blank">Noch nichts festgehalten.</p>
          {/if}
        {/snippet}
        {#snippet entry(e: ChronicleEntry)}
          <ChronicleEntryItem {campaignDir} entry={e} {targets} {sessions} showSession={false} story />
        {/snippet}
      </JournalChapters>
    </div>
  </div>
</div>

<style>
  .opening { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.6rem; }
  h3 { font-size: 1.35rem; margin: 0; }
  .heading { display: inline-flex; align-items: center; gap: 0.2rem; }
  .heading button { border: none; background: none; padding: 0 0.15rem; }
  .heading .open { font: inherit; color: inherit; text-align: center; }
  .heading .open:hover { color: var(--red-bright); text-decoration: underline; }
  .move { font-size: 0.65rem; color: var(--ink-muted); }
  .from-doc { margin-bottom: 1.2rem; padding: 0.5rem 0.9rem; border: 1px dashed var(--border-strong); border-radius: 4px; }
  .from-doc p { margin: 0.4rem 0 0; font-size: 0.78rem; color: var(--ink-muted); }
  .blank { margin: 0; color: var(--ink-muted); font-style: italic; text-align: center; }
</style>
