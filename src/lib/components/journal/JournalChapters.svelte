<script lang="ts" generics="T extends { id: string }, K extends SharedKnockout">
  /** Die Sessions als Kapitel: Zusammenfassung, Ereignisse, K.O.s. */
  import type { Snippet } from 'svelte';
  import type { SharedKnockout } from '../../schemas/knockout';
  import { causesOf, tallyKnockouts } from '../../services/knockouts';
  import type { JournalGroup } from '../../services/sharing/contributions';

  let { groups, entry, heading, intro }: {
    groups: JournalGroup<T, K>[];
    entry: Snippet<[T]>;
    /** Ersetzt den Titel eines Kapitels, etwa mit Werkzeugen. */
    heading?: Snippet<[JournalGroup<T, K>]>;
    /** Steht vor den Einträgen eines Kapitels. */
    intro?: Snippet<[JournalGroup<T, K>]>;
  } = $props();

  const knockoutLine = (list: K[]): string =>
    tallyKnockouts(list).map((t) => {
      const causes = causesOf(t.knockouts).map((c) => c.cause).join(', ');
      return `${t.name}${t.knockouts.length > 1 ? ` ${t.knockouts.length}×` : ''}${causes ? ` (${causes})` : ''}`;
    }).join(' · ');
</script>

{#each groups as group (group.session)}
  <section class="chapter">
    {#if group.session || groups.length > 1}
      <h4><span>{#if heading && group.session}{@render heading(group)}{:else}{group.title || 'Zwischendurch'}{/if}</span></h4>
    {/if}
    {@render intro?.(group)}
    {#each [...group.summaries, ...group.events] as e, i (e.id || i)}{@render entry(e)}{/each}
    {#if group.knockouts.length}<p class="knockouts"><strong>K.O. gingen:</strong> {knockoutLine(group.knockouts)}</p>{/if}
  </section>
{:else}
  <p class="blank">Die erste Seite ist noch leer.</p>
{/each}

<style>
  .chapter { margin-top: 1.6rem; }
  h4 { display: flex; align-items: center; gap: 0.9rem; margin: 0 0 0.9rem; font-family: var(--font-display); font-size: 1.15rem; font-weight: 600; color: var(--red); }
  h4::before, h4::after { content: ''; flex: 1; height: 1px; background: var(--border-strong); }
  h4 > span { overflow-wrap: anywhere; }
  .knockouts { margin: 0; font-size: 0.92rem; color: var(--ink-soft); }
  .knockouts strong { color: var(--red); }
  .blank { color: var(--ink-muted); font-style: italic; }
</style>
