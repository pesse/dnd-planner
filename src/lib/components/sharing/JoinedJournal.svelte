<script lang="ts">
  /** Das Journal aus Spielersicht, samt eigenen Beiträgen und dem, was Chronisten geschrieben haben. */
  import type { JoinedCampaign, PartyCards, PlayerBundle, SharedEntry } from '../../schemas/sharing';
  import type { MemberContributions } from '../../schemas/contribution';
  import type { CharacterRef } from '../../services/characterDirectory';
  import type { MemberKnockouts } from '../../schemas/knockout';
    import { knockoutsWithChroniclers } from '../../services/sharing/knockoutChanges';
  import { authorLabel, groupBySession, journalWithChroniclers, mayChronicle } from '../../services/sharing/contributions';
  import { guestName } from '../../services/sharing/members';
  import { isForCharacters } from '../../services/sharing/playerBundle';
  import { loadChroniclerContributions, loadChroniclerKnockouts } from '../../services/sharing/playerShare';
  import { renderUntrustedMarkdown } from '../../utils/markdown';
  import { orderSessions, resolveSession, titleOfSession } from '../../utils/session';
  import { imageDataUrl } from '../../services/sharing/sharedImages';
  import EntryImage from '../journal/EntryImage.svelte';
  import JournalChapters from '../journal/JournalChapters.svelte';
  import '../journal/story.css';
  import ContributionBox from './ContributionBox.svelte';
  import JoinedKnockouts from './JoinedKnockouts.svelte';

  let { joined, bundle, party, ownCharacters, version }: {
    joined: JoinedCampaign;
    bundle: PlayerBundle | null;
    party: PartyCards;
    ownCharacters: CharacterRef[];
    /** Zählt hoch, wenn ein neuer Stand geholt wurde. */
    version: number;
  } = $props();

  let contributions = $state<MemberContributions>([]);
  let knockoutChanges = $state<MemberKnockouts>([]);
  let box = $state<ContributionBox>();

  const reload = async () => {
    const id = joined.campaignId;
    const [texts, knockouts] = await Promise.all([loadChroniclerContributions(id), loadChroniclerKnockouts(id)]);
    if (id !== joined.campaignId) return;
    contributions = texts;
    knockoutChanges = knockouts;
  };
  $effect(() => {
    void version;
    void joined.campaignId;
    void reload();
  });

  const forMe = (x: { audience: string[] }) => isForCharacters(x.audience, joined.characters);
  const chroniclers = $derived(bundle?.chroniclers ?? []);
  const decisions = $derived(bundle?.decisions ?? []);
  const published = $derived(bundle?.journal.entries ?? []);
  const entries = $derived(journalWithChroniclers(published, { chroniclers, decisions }, contributions).filter(forMe));
  const places = $derived((bundle?.journal.places ?? []).filter(forMe));
  const threads = $derived((bundle?.journal.threads ?? []).filter(forMe));
  const grant = $derived(chroniclers.find((c) => c.memberId === joined.memberId));
  const mine = $derived(ownCharacters.filter((c) => joined.characters.includes(c.uid)));
  const authors = $derived.by(() => {
    const names = [...new Set(mine.map(authorLabel).filter(Boolean))];
    return names.length ? names : [guestName(joined)];
  });
  const knockouts = $derived(knockoutsWithChroniclers(bundle?.knockouts ?? [], { chroniclers, applied: bundle?.knockoutsApplied ?? [] }, knockoutChanges));
  const groups = $derived(groupBySession(entries, knockouts, bundle?.journal.sessions));
  const cards = $derived(party.members.flatMap((m) => m.cards));
  const characters = $derived([
    ...new Map([...mine, ...cards, ...knockouts.map((k) => ({ uid: k.character, name: k.name }))]
      .reverse().map(({ uid, name }) => [uid, { uid, name }])).values(),
  ].reverse());
  const sessions = $derived.by(() => {
    const known = bundle?.journal.sessions ?? [];
    const used = [...entries, ...knockouts, ...(grant ? [grant] : [])].map((x) => resolveSession(x.session, known)).filter(Boolean);
    return orderSessions([...known.map((s) => s.name), ...used], known.map((s) => s.name)).map((name) => ({ name, title: titleOfSession(name, known) }));
  });

  const editable = (e: SharedEntry) =>
    mayChronicle(chroniclers, joined.memberId, e.session) && published.some((p) => p.id && p.id === e.id);
  const change = (e: SharedEntry) => box?.editEntry(e, published.find((p) => p.id === e.id)!.text);
</script>

{#snippet entryView(e: SharedEntry)}
  <article class="entry story" class:summary={e.kind === 'summary'}>
    <EntryImage src={imageDataUrl(e.image)} text={e.text} />
    <div class="md">{@html renderUntrustedMarkdown(e.text)}</div>
    <footer>
      {new Date(e.at).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}{e.author ? ` · erzählt von ${e.author}` : ''}
      {#if editable(e)}<button class="edit" title="Bearbeiten" aria-label="Eintrag bearbeiten" onclick={() => change(e)}>✎</button>{/if}
    </footer>
  </article>
{/snippet}

<div class="journal" class:with-aside={threads.length || places.length}>
  <section>
    {#key joined.campaignId}
      <JoinedKnockouts {joined} {knockouts} published={bundle?.knockouts ?? []} {chroniclers} {cards} {characters} {sessions} onsent={reload} />
      <div class="opening">
        <h3>Was bisher geschah</h3>
        <ContributionBox bind:this={box} {joined} {authors} {sessions} {grant} {decisions} {published} journal={entries} onsent={reload} />
      </div>
    {/key}
    <JournalChapters {groups} entry={entryView} />
  </section>
  {#if threads.length || places.length}
  <aside>
    {#if threads.length}
      <h3>Offene Fäden</h3>
      <ul class="threads">
        {#each threads as t, i (i)}
          <li>{t.name} <span class="muted">· {t.status}{t.deadline ? ` · ${t.deadline}` : ''}</span></li>
        {/each}
      </ul>
    {/if}
    {#if places.length}
      <h3>Besuchte Orte</h3>
      {#each places as p, i (i)}
        <details class="place">
          <summary>{p.name}</summary>
          {#if p.readAloud}<div class="md">{@html renderUntrustedMarkdown(p.readAloud)}</div>{/if}
        </details>
      {/each}
    {/if}
  </aside>
  {/if}
</div>

<style>
  .journal { max-width: 52rem; margin-top: 0.8rem; }
  .journal.with-aside { display: grid; grid-template-columns: minmax(0, 1fr) minmax(200px, 260px); gap: 2rem; max-width: 72rem; }
  .opening { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.6rem; }
  h3 { font-size: 1.35rem; margin: 0; }
  aside h3 { font-size: 1rem; margin: 1rem 0 0.4rem; }
  .muted { color: var(--ink-muted); font-size: 0.78rem; }
  .edit { border: none; background: none; color: inherit; padding: 0 0.3rem; cursor: pointer; opacity: 0; }
  .entry:hover .edit, .edit:focus-visible { opacity: 1; }
  .threads { margin: 0; padding-left: 1.1rem; font-size: 0.88rem; }
  .place summary { cursor: pointer; font-size: 0.88rem; padding: 0.15rem 0; }
  .place .md { font-style: italic; font-size: 0.85rem; }
</style>
