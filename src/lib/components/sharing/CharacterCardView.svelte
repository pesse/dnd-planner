<script lang="ts">
  /** Das Haupt-Datenblatt eines Charakters, wie es alle in der Kampagne sehen. */
  import type { CharacterCard } from '../../schemas/sharing';
  import { imageDataUrl } from '../../services/sharing/sharedImages';

  let { card, onopen }: { card: CharacterCard; onopen?: () => void } = $props();

  const portrait = $derived(imageDataUrl(card.portrait));
  const classLine = $derived(
    card.classes.map((c) => `${c.name}${c.subclassName ? ` (${c.subclassName})` : ''} ${c.level}`).join(' / '),
  );
  const looks = $derived(
    [
      ['Alter', card.appearance.age], ['Größe', card.appearance.height], ['Gewicht', card.appearance.weight],
      ['Augen', card.appearance.eyes], ['Haare', card.appearance.hair], ['Haut', card.appearance.skin],
      ['Größenkategorie', card.appearance.size],
    ].filter(([, v]) => v),
  );
</script>

<article class="card">
  {#if portrait}<img class="portrait" src={portrait} alt="" />{/if}
  <div class="body">
    <header>
      {#if onopen}
        <button class="name link" onclick={onopen} title="Vollständigen Bogen öffnen">{card.name || 'Unbenannt'}</button>
      {:else}
        <span class="name">{card.name || 'Unbenannt'}</span>
      {/if}
      {#if card.playerName}<span class="player">gespielt von {card.playerName}</span>{/if}
    </header>
    <div class="line">{[card.species, classLine].filter(Boolean).join(' · ')}</div>
    {#if card.background}<div class="line muted">Hintergrund: {card.background}</div>{/if}
    {#if card.totalLevel}<div class="line muted">Stufe {card.totalLevel}</div>{/if}
    {#if looks.length}
      <dl>
        {#each looks as [k, v] (k)}<dt>{k}</dt><dd>{v}</dd>{/each}
      </dl>
    {/if}
    {#if card.appearance.description}<p class="desc">{card.appearance.description}</p>{/if}
  </div>
</article>

<style>
  .card {
    display: flex;
    gap: 0.8rem;
    padding: 0.7rem;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--surface);
  }
  .portrait {
    width: 84px;
    height: 112px;
    object-fit: cover;
    border-radius: 4px;
    flex-shrink: 0;
  }
  .body { min-width: 0; }
  header { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.5rem; }
  .name { font-weight: 700; font-size: 1rem; color: var(--ink); }
  .link { background: none; border: none; padding: 0; font-family: inherit; cursor: pointer; text-decoration: underline dotted; }
  .player, .muted { color: var(--ink-muted); font-size: 0.8rem; }
  .line { font-size: 0.85rem; margin-top: 0.15rem; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 0.05rem 0.6rem; margin: 0.4rem 0 0; font-size: 0.8rem; }
  dt { color: var(--ink-muted); }
  dd { margin: 0; }
  .desc { margin: 0.4rem 0 0; font-size: 0.82rem; white-space: pre-line; }
</style>
