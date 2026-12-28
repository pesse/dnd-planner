<script lang="ts" generics="K extends SharedKnockout">
  /** Die Hall of Fame der K.O.s: wen es wie oft und wodurch erwischt hat, mit Bild. */
  import type { Snippet } from 'svelte';
  import type { SharedKnockout } from '../../schemas/knockout';
  import type { CharacterCard } from '../../schemas/sharing';
  import { causesOf, tallyKnockouts, type KnockoutTally } from '../../services/knockouts';
  import { portraitUrls } from '../../services/sharing/portraits';
  import { groupBySession } from '../../services/sharing/contributions';
  import type { SessionRef } from '../../utils/session';

  let { knockouts, sessions, cards, row, form }: {
    knockouts: K[];
    sessions: readonly SessionRef[];
    cards: CharacterCard[];
    /** Felder einer Zeile beim Bearbeiten; fehlt es, ist die Liste nur zum Lesen. */
    row?: Snippet<[K]>;
    /** Zum Eintragen; erscheint erst auf Wunsch. */
    form?: Snippet;
  } = $props();

  let adding = $state(false);
  let editing = $state(false);
  let opened = $state('');
  let portraits = $state<Record<string, string>>({});

  const tallies = $derived(tallyKnockouts(knockouts));
  const most = $derived(tallies[0]?.knockouts.length ?? 0);
  const shown = $derived(tallies.find((t) => t.character === opened));
  const listed = $derived(shown?.knockouts ?? knockouts);
  const chapters = $derived([
    ...groupBySession([], listed, sessions).map((g) => ({ title: g.title, knockouts: g.knockouts })),
    { title: 'Ohne Session', knockouts: listed.filter((k) => !k.session) },
  ].filter((c) => c.knockouts.length));
  // Als String, damit nicht jeder neue Eintrag die Bilder neu lädt.
  const uids = $derived(tallies.map((t) => t.character).sort().join('|'));

  $effect(() => {
    let live = true;
    void portraitUrls(uids ? uids.split('|') : [], cards).then((urls) => { if (live) portraits = urls; });
    return () => { live = false; };
  });

  const when = (k: K) => k.at && new Date(k.at).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });
</script>

{#snippet face(character: string, name: string)}
  {#if portraits[character]}<img src={portraits[character]} alt="" />{:else}<span class="initial">{(name || '?').slice(0, 1)}</span>{/if}
{/snippet}

{#snippet hero(t: KnockoutTally<K>, leads: boolean)}
  {@const causes = causesOf(t.knockouts)}
  <button class="hero" class:leads class:picked={opened === t.character} aria-pressed={opened === t.character} title="Nur diese K.O.s zeigen" onclick={() => (opened = opened === t.character ? '' : t.character)}>
    <span class="picture">{@render face(t.character, t.name)}</span>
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
      {#if tallies.length}
        <img class="emblem" src="/branding/ko-emblem.webp" alt="" />
        <div>
          <h3>K.O. Hall of Fame</h3>
          <p class="total">Insgesamt {knockouts.length}× zu Boden gegangen</p>
        </div>
      {:else}<span class="none">Noch ging niemand K.O.</span>{/if}
      {#if form}<button class="secondary-btn small add" aria-expanded={adding} onclick={() => (adding = !adding)}>{adding ? 'Fertig' : 'K.O. eintragen'}</button>{/if}
    </header>
    {#if adding && form}<div class="form">{@render form()}</div>{/if}

    {#if tallies.length}
      <div class="stage">
        <div class="heroes">
          <div class="leaders">{#each tallies.filter((t) => t.knockouts.length === most) as t (t.character)}{@render hero(t, true)}{/each}</div>
          {#if tallies.at(-1)!.knockouts.length < most}
            <div class="others">{#each tallies.filter((t) => t.knockouts.length < most) as t (t.character)}{@render hero(t, false)}{/each}</div>
          {/if}
        </div>
        <div class="log">
          <div class="log-head">
            <h4>{shown ? shown.name || 'Unbenannter Charakter' : 'Alle K.O.s'}</h4>
            {#if shown}<button class="link" onclick={() => (opened = '')}>Alle zeigen</button>{/if}
            {#if row}<button class="link" aria-pressed={editing} onclick={() => (editing = !editing)}>{editing ? 'Fertig' : 'Bearbeiten'}</button>{/if}
          </div>
          <div class="scroll">
            {#each chapters as c (c.title)}
              <h5>{c.title}</h5>
              <ul>
                {#each c.knockouts as k (k.id)}
                  <li>
                    {#if !shown}<span class="face" title={k.name}>{@render face(k.character, k.name)}</span>{/if}
                    {#if editing && row}
                      <span class="edit">{@render row(k)}</span>
                    {:else}
                      <span class="what">
                        {#if !shown}<span class="who">{k.name || 'Unbenannter Charakter'}</span><br />{/if}
                        <span class="why" class:unknown={!k.cause}>{k.cause || 'Grund unbekannt'}</span>
                      </span>
                    {/if}
                    {#if when(k)}<span class="when">{when(k)}</span>{/if}
                  </li>
                {/each}
              </ul>
            {/each}
          </div>
        </div>
      </div>
    {/if}
  </section>
{/if}

<style>
  .hall {
    container-type: inline-size;
    margin: 0.8rem 0 1.4rem;
    padding: 1rem 1.2rem 1.2rem;
    border: 3px double var(--border-strong);
    border-radius: 6px;
    background: linear-gradient(160deg, color-mix(in srgb, var(--red) 16%, var(--bg-raised)), var(--bg-raised) 65%);
  }
  .hall.bare { border: none; background: none; padding: 0; margin: 0.4rem 0; }
  header { display: flex; align-items: center; gap: 1rem; }
  .emblem { flex-shrink: 0; width: 5.5rem; height: auto; }
  h3 { margin: 0; font-size: 1.6rem; line-height: 1.2; color: var(--red); }
  .total { margin: 0.15rem 0 0; font-style: italic; color: var(--ink-soft); font-size: 0.92rem; }
  .none { color: var(--ink-muted); font-size: 0.85rem; }
  .add { margin-left: auto; }
  .form { margin-top: 0.7rem; font-size: 0.88rem; }

  .stage { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 1.4rem; margin-top: 0.9rem; }
  .heroes { display: flex; flex-direction: column; gap: 1.2rem; }
  .leaders { display: flex; flex-wrap: wrap; gap: 1.2rem; }
  .others { display: flex; flex-wrap: wrap; gap: 1rem; }
  .hero {
    display: flex; flex-direction: column; gap: 0.4rem; width: 7rem;
    padding: 0; border: none; background: none; color: var(--ink); font: inherit; text-align: left; cursor: pointer;
  }
  .hero.leads { flex-direction: row; gap: 1.1rem; width: auto; flex: 1 1 100%; }
  .picture {
    flex-shrink: 0; display: block; width: 7rem; height: 7rem; overflow: hidden;
    border: 2px solid var(--border-strong); border-radius: 4px; background: var(--bg-deep);
  }
  .leads .picture { width: 11rem; height: 14rem; border-color: var(--red); }
  .hero:hover .picture, .hero:focus-visible .picture, .hero.picked .picture { border-color: var(--red-bright); }
  .hero.picked .picture { box-shadow: 0 0 0 3px color-mix(in srgb, var(--red) 30%, transparent); }
  .picture img, .face img { width: 100%; height: 100%; object-fit: cover; display: block; }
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

  .log { min-width: 0; border-left: 1px solid var(--border-strong); padding-left: 1.4rem; }
  .log-head { display: flex; align-items: baseline; gap: 0.8rem; margin-bottom: 0.6rem; }
  h4 { flex: 1; margin: 0; font-family: var(--font-display); font-size: 1rem; overflow-wrap: anywhere; }
  .link { flex-shrink: 0; padding: 0; border: none; background: none; color: var(--red); font: inherit; font-size: 0.8rem; cursor: pointer; }
  .link:hover { text-decoration: underline; }
  .scroll { max-height: 25rem; overflow-y: auto; }
  h5 { display: flex; align-items: center; gap: 0.6rem; margin: 0.9rem 0 0.45rem; font-family: var(--font-display); font-size: 0.8rem; font-weight: 600; color: var(--red); }
  h5:first-child { margin-top: 0; }
  h5::after { content: ''; flex: 1; border-top: 1px solid var(--border); }
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.45rem; font-size: 0.88rem; }
  .face { flex-shrink: 0; width: 2rem; height: 2rem; overflow: hidden; border: 1px solid var(--border-strong); border-radius: 50%; background: var(--bg-deep); }
  .face .initial { font-size: 0.95rem; }
  .face img { object-position: top; }
  .what { flex: 1; min-width: 0; line-height: 1.3; overflow-wrap: anywhere; }
  .who { font-weight: 600; }
  .why { font-style: italic; color: var(--ink-soft); }
  .why.unknown { color: var(--ink-muted); }
  .edit { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 0.2rem 0.3rem; }
  .when { flex-shrink: 0; color: var(--ink-muted); font-size: 0.75rem; }

  @container (max-width: 40rem) {
    .stage { grid-template-columns: minmax(0, 1fr); }
    .log { border-left: none; border-top: 1px solid var(--border-strong); padding: 1rem 0 0; }
    .scroll { max-height: none; }
  }
</style>
