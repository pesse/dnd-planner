<script lang="ts">
  /** Das Journal aus Spielersicht, samt eigenen Beiträgen und dem, was Chronisten geschrieben haben. */
  import type { JoinedCampaign, PartyCards, PlayerBundle, SharedEntry } from '../../schemas/sharing';
  import type { MemberContributions } from '../../schemas/contribution';
  import type { CharacterRef } from '../../services/characterDirectory';
  import type { MemberKnockouts, SharedKnockout } from '../../schemas/knockout';
  import { tallyKnockouts } from '../../services/knockouts';
  import { knockoutsWithChroniclers } from '../../services/sharing/knockoutChanges';
  import { authorLabel, groupBySession, journalWithChroniclers, mayChronicle } from '../../services/sharing/contributions';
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
  const characters = $derived([
    ...new Map([...mine, ...party.members.flatMap((m) => m.cards), ...knockouts.map((k) => ({ uid: k.character, name: k.name }))]
      .reverse().map(({ uid, name }) => [uid, { uid, name }])).values(),
  ].reverse());
  const sessions = $derived([...new Set([...[...entries, ...knockouts].map((e) => e.session), grant?.session ?? ''])].filter(Boolean));

  const knockoutLine = (list: SharedKnockout[]): string =>
    tallyKnockouts(list).map((t) => {
      const causes = [...new Set(t.knockouts.map((k) => k.cause).filter(Boolean))].join(', ');
      return `${t.name}${t.knockouts.length > 1 ? ` ${t.knockouts.length}×` : ''}${causes ? ` (${causes})` : ''}`;
    }).join(' · ');

  const editable = (e: SharedEntry) =>
    !!authors.length && mayChronicle(chroniclers, joined.memberId, e.session) && published.some((p) => p.id && p.id === e.id);
  const change = (e: SharedEntry) => box?.editEntry(e, published.find((p) => p.id === e.id)!.text);
</script>

{#snippet entryView(e: SharedEntry)}
  <article class="entry" class:summary={e.kind === 'summary'}>
    <header>
      <span class="muted">{e.kind === 'summary' ? 'Zusammenfassung · ' : ''}{new Date(e.at).toLocaleDateString('de-DE')}{e.author ? ` · von ${e.author}` : ''}</span>
      {#if editable(e)}<button class="edit" title="Bearbeiten" aria-label="Eintrag bearbeiten" onclick={() => change(e)}>✎</button>{/if}
    </header>
    <div class="md">{@html renderUntrustedMarkdown(e.text)}</div>
  </article>
{/snippet}

<div class="journal">
  <section>
    {#key joined.campaignId}
      <ContributionBox bind:this={box} {joined} {authors} {sessions} {grant} {decisions} {published} journal={entries} onsent={reload} />
      <JoinedKnockouts {joined} {knockouts} published={bundle?.knockouts ?? []} {chroniclers} {characters} {sessions} onsent={reload} />
    {/key}
    <h3>Was geschah</h3>
    {#each groupBySession(entries, knockouts) as group (group.session)}
      {#if group.session}<h4>{group.session}</h4>{/if}
      {#each group.summaries as e, i (i)}{@render entryView(e)}{/each}
      {#if group.knockouts.length}<p class="knockouts"><strong>K.O.</strong> {knockoutLine(group.knockouts)}</p>{/if}
      {#each group.events as e, i (i)}{@render entryView(e)}{/each}
    {:else}
      <p class="muted">Noch nichts eingetragen.</p>
    {/each}
  </section>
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
</div>

<style>
  .journal { display: grid; grid-template-columns: 1fr minmax(200px, 280px); gap: 1.2rem; margin-top: 0.8rem; }
  h3 { font-size: 0.95rem; margin: 1rem 0 0.4rem; }
  h4 { font-size: 0.85rem; margin: 0.8rem 0 0.3rem; color: var(--ink-soft); }
  .muted { color: var(--ink-muted); font-size: 0.78rem; }
  .entry { border-left: 3px solid var(--border); padding: 0.3rem 0.7rem; margin-bottom: 0.6rem; }
  .entry.summary { border-left-color: var(--arcane); background: var(--surface); }
  .entry header { display: flex; justify-content: space-between; }
  .knockouts { border-left: 3px solid var(--red); padding: 0.2rem 0.7rem; margin: 0 0 0.6rem; font-size: 0.88rem; }
  .edit { border: none; background: none; padding: 0 0.2rem; cursor: pointer; }
  .threads { margin: 0; padding-left: 1.1rem; font-size: 0.88rem; }
  .place summary { cursor: pointer; font-size: 0.88rem; padding: 0.15rem 0; }
  .place .md { font-style: italic; font-size: 0.85rem; }
</style>
