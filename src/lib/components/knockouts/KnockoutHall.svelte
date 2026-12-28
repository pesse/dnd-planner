<script lang="ts" generics="K extends SharedKnockout">
  /** Die Hall of Fame der K.O.s: wen es wie oft und wodurch erwischt hat, mit Bild. */
  import type { Snippet } from 'svelte';
  import type { SharedKnockout } from '../../schemas/knockout';
  import type { CharacterCard } from '../../schemas/sharing';
  import { causesOf, tallyKnockouts, type KnockoutTally } from '../../services/knockouts';
  import { portraitUrls } from '../../services/sharing/portraits';
  import { titleOfSession, type SessionRef } from '../../utils/session';

  let { knockouts, sessions, cards, row, form, sessionInRow = false }: {
    knockouts: K[];
    sessions: readonly SessionRef[];
    cards: CharacterCard[];
    /** Ersetzt den Text einer Zeile, etwa zum Bearbeiten. */
    row?: Snippet<[K]>;
    /** Zum Eintragen; erscheint erst auf Wunsch. */
    form?: Snippet;
    /** `row` zeigt die Session selbst. */
    sessionInRow?: boolean;
  } = $props();

  let adding = $state(false);
  let opened = $state('');
  let portraits = $state<Record<string, string>>({});

  const tallies = $derived(tallyKnockouts(knockouts));
  const most = $derived(tallies[0]?.knockouts.length ?? 0);
  const shown = $derived(tallies.find((t) => t.character === opened));
  // Als String, damit nicht jeder neue Eintrag die Bilder neu lädt.
  const uids = $derived(tallies.map((t) => t.character).sort().join('|'));

  $effect(() => {
    let live = true;
    void portraitUrls(uids ? uids.split('|') : [], cards).then((urls) => { if (live) portraits = urls; });
    return () => { live = false; };
  });

  const when = (k: K) => [!sessionInRow && titleOfSession(k.session, sessions), k.at && new Date(k.at).toLocaleDateString('de-DE', { dateStyle: 'short' })].filter(Boolean).join(' · ');
</script>

{#snippet hero(t: KnockoutTally<K>, leads: boolean)}
  {@const causes = causesOf(t.knockouts)}
  <button class="hero" class:leads aria-expanded={opened === t.character} title="Alle K.O.s zeigen" onclick={() => (opened = opened === t.character ? '' : t.character)}>
    <span class="picture">
      {#if portraits[t.character]}<img src={portraits[t.character]} alt="" />{:else}<span class="initial">{(t.name || '?').slice(0, 1)}</span>{/if}
    </span>
    <span class="text">
      <span class="name">{t.name || 'Unbenannter Charakter'}</span>
      <span class="count">{t.knockouts.length}<small>× K.O.</small></span>
      {#each causes.slice(0, leads ? 4 : 1) as c (c.cause)}
        <span class="cause">{c.cause}{c.count > 1 ? ` (${c.count}×)` : ''}</span>
      {/each}
      {#if leads && causes.length > 4}<span class="more">und {causes.length - 4} weitere Gründe</span>{/if}
    </span>
  </button>
{/snippet}

{#if form || tallies.length}
  <section class="hall" class:bare={!tallies.length}>
    <header>
      {#if tallies.length}<h3>K.O. Hall of Fame</h3>{:else}<span class="none">Noch ging niemand K.O.</span>{/if}
      {#if form}<button class="secondary-btn small add" aria-expanded={adding} onclick={() => (adding = !adding)}>{adding ? 'Fertig' : 'K.O. eintragen'}</button>{/if}
    </header>
    {#if adding && form}<div class="form">{@render form()}</div>{/if}

    {#if tallies.length}
      <div class="stage">
        <div class="leaders">{#each tallies.filter((t) => t.knockouts.length === most) as t (t.character)}{@render hero(t, true)}{/each}</div>
        {#if tallies.at(-1)!.knockouts.length < most}
          <div class="others">{#each tallies.filter((t) => t.knockouts.length < most) as t (t.character)}{@render hero(t, false)}{/each}</div>
        {/if}
      </div>
      {#if shown}
        <div class="all">
          <h4>{shown.name || 'Unbenannter Charakter'}: alle K.O.s</h4>
          <ol>
            {#each shown.knockouts as k (k.id)}
              <li>
                {#if row}{@render row(k)}{:else}{k.cause || 'Grund unbekannt'}{/if}
                {#if when(k)}<span class="when">{when(k)}</span>{/if}
              </li>
            {/each}
          </ol>
        </div>
      {/if}
    {/if}
  </section>
{/if}

<style>
  .hall {
    margin: 0.8rem 0 1.4rem;
    padding: 1rem 1.2rem 1.2rem;
    border: 3px double var(--border-strong);
    border-radius: 6px;
    background: linear-gradient(160deg, color-mix(in srgb, var(--red) 16%, var(--bg-raised)), var(--bg-raised) 65%);
  }
  .hall.bare { border: none; background: none; padding: 0; margin: 0.4rem 0; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 0.8rem; }
  h3 { margin: 0; font-size: 1.35rem; color: var(--red); }
  .none { color: var(--ink-muted); font-size: 0.85rem; }
  .add { margin-left: auto; }
  .form { margin-top: 0.7rem; font-size: 0.88rem; }

  .stage { display: flex; flex-direction: column; gap: 1.2rem; margin-top: 0.8rem; }
  .leaders { display: flex; flex-wrap: wrap; gap: 1.2rem; }
  .others { display: flex; flex-wrap: wrap; gap: 1rem; }
  .hero {
    display: flex; flex-direction: column; gap: 0.4rem; width: 7rem;
    padding: 0; border: none; background: none; color: var(--ink); font: inherit; text-align: left; cursor: pointer;
  }
  .hero.leads { flex-direction: row; gap: 1.1rem; width: auto; flex: 1 1 22rem; }
  .picture {
    flex-shrink: 0; display: block; width: 7rem; height: 7rem; overflow: hidden;
    border: 2px solid var(--border-strong); border-radius: 4px; background: var(--bg-deep);
  }
  .leads .picture { width: 11rem; height: 14rem; border-color: var(--red); }
  .hero:hover .picture, .hero:focus-visible .picture { border-color: var(--red-bright); }
  img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .initial { display: grid; place-items: center; height: 100%; font-family: var(--font-display); font-size: 3.5rem; color: var(--ink-faint); }
  .text { display: flex; flex-direction: column; min-width: 0; }
  .leads .text { justify-content: center; }
  .name { font-family: var(--font-display); font-weight: 600; font-size: 0.9rem; line-height: 1.25; overflow-wrap: anywhere; }
  .leads .name { font-size: 1.3rem; }
  .count { font-family: var(--font-display); font-weight: 700; font-size: 1.5rem; line-height: 1.1; color: var(--red); }
  .leads .count { font-size: 3.6rem; }
  .count small { font-size: 0.45em; margin-left: 0.1em; }
  .cause { font-size: 0.85rem; font-style: italic; color: var(--ink-soft); overflow-wrap: anywhere; }
  .leads .cause { font-size: 0.98rem; margin-top: 0.15rem; }
  .more { font-size: 0.8rem; color: var(--ink-muted); margin-top: 0.2rem; }

  .all { margin-top: 0.9rem; padding-top: 0.7rem; border-top: 1px solid var(--border); font-size: 0.9rem; }
  h4 { margin: 0 0 0.3rem; font-size: 0.9rem; }
  ol { margin: 0; padding-left: 1.6rem; }
  li { margin-bottom: 0.25rem; }
  .when { margin-left: 0.4rem; color: var(--ink-muted); font-size: 0.78rem; }
</style>
