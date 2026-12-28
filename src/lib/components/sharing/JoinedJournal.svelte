<script lang="ts">
  /** Das Journal aus Spielersicht, samt eigenen Beiträgen und dem, was Chronisten geschrieben haben. */
  import type { JoinedCampaign, PartyCards, PlayerBundle, SharedEntry } from '../../schemas/sharing';
  import type { MemberContributions } from '../../schemas/contribution';
  import type { CharacterRef } from '../../services/characterDirectory';
  import type { MemberKnockouts, SharedKnockout } from '../../schemas/knockout';
  import { causesOf, tallyKnockouts } from '../../services/knockouts';
  import { knockoutsWithChroniclers } from '../../services/sharing/knockoutChanges';
  import { authorLabel, groupBySession, journalWithChroniclers, mayChronicle, sessionTitle } from '../../services/sharing/contributions';
  import { isForCharacters } from '../../services/sharing/playerBundle';
  import { loadChroniclerContributions, loadChroniclerKnockouts } from '../../services/sharing/playerShare';
  import { renderUntrustedMarkdown } from '../../utils/markdown';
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
  const authors = $derived([
    ...new Set(mine.map(authorLabel).filter(Boolean)),
  ]);
  const knockouts = $derived(knockoutsWithChroniclers(bundle?.knockouts ?? [], { chroniclers, applied: bundle?.knockoutsApplied ?? [] }, knockoutChanges));
  const groups = $derived(groupBySession(entries, knockouts));
  const cards = $derived(party.members.flatMap((m) => m.cards));
  const characters = $derived([
    ...new Map([...mine, ...cards, ...knockouts.map((k) => ({ uid: k.character, name: k.name }))]
      .reverse().map(({ uid, name }) => [uid, { uid, name }])).values(),
  ].reverse());
  const sessions = $derived([...new Set([...[...entries, ...knockouts].map((e) => e.session), grant?.session ?? ''])].filter(Boolean));

  const knockoutLine = (list: SharedKnockout[]): string =>
    tallyKnockouts(list).map((t) => {
      const causes = causesOf(t.knockouts).map((c) => c.cause).join(', ');
      return `${t.name}${t.knockouts.length > 1 ? ` ${t.knockouts.length}×` : ''}${causes ? ` (${causes})` : ''}`;
    }).join(' · ');

  const editable = (e: SharedEntry) =>
    !!authors.length && mayChronicle(chroniclers, joined.memberId, e.session) && published.some((p) => p.id && p.id === e.id);
  const change = (e: SharedEntry) => box?.editEntry(e, published.find((p) => p.id === e.id)!.text);
</script>

{#snippet entryView(e: SharedEntry)}
  <article class="entry" class:summary={e.kind === 'summary'}>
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
    {#each groups as group (group.session)}
      <section class="chapter">
        {#if group.session || groups.length > 1}<h4><span>{sessionTitle(group.session) || 'Zwischendurch'}</span></h4>{/if}
        {#each group.summaries as e, i (i)}{@render entryView(e)}{/each}
        <!-- Innerhalb eines Kapitels in der Reihenfolge, in der es passiert ist. -->
        {#each group.events.toReversed() as e, i (i)}{@render entryView(e)}{/each}
        {#if group.knockouts.length}<p class="knockouts"><strong>K.O. gingen:</strong> {knockoutLine(group.knockouts)}</p>{/if}
      </section>
    {:else}
      <p class="blank">Die erste Seite ist noch leer.</p>
    {/each}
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
  .blank { color: var(--ink-muted); font-style: italic; }

  .chapter { margin-top: 1.6rem; }
  h4 { display: flex; align-items: center; gap: 0.9rem; margin: 0 0 0.9rem; font-family: var(--font-display); font-size: 1.15rem; font-weight: 600; color: var(--red); }
  h4::before, h4::after { content: ''; flex: 1; height: 1px; background: var(--border-strong); }
  h4 span { overflow-wrap: anywhere; }
  .entry { margin: 0 0 1.2rem; }
  .entry .md { font-family: 'Palatino Linotype', Palatino, Georgia, serif; font-size: 1.08rem; line-height: 1.65; }
  .entry .md :global(p) { margin: 0 0 0.5em; }
  .entry.summary { padding-bottom: 0.8rem; border-bottom: 1px solid var(--border); }
  .entry.summary .md { font-size: 1.2rem; }
  .entry.summary .md > :global(p:first-child)::first-letter { float: left; padding: 0.06em 0.1em 0 0; font-family: var(--font-display); font-size: 3.1em; line-height: 0.8; color: var(--red); }
  footer { clear: both; color: var(--ink-muted); font-size: 0.78rem; }
  .edit { border: none; background: none; color: inherit; padding: 0 0.3rem; cursor: pointer; opacity: 0; }
  .entry:hover .edit, .edit:focus-visible { opacity: 1; }
  .knockouts { margin: 0; font-size: 0.92rem; color: var(--ink-soft); }
  .knockouts strong { color: var(--red); }
  .threads { margin: 0; padding-left: 1.1rem; font-size: 0.88rem; }
  .place summary { cursor: pointer; font-size: 0.88rem; padding: 0.15rem 0; }
  .place .md { font-style: italic; font-size: 0.85rem; }
</style>
