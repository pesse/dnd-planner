<script lang="ts">
  /** Für wen eine Freigabe gedacht ist: alle Spieler oder einzelne Charaktere der geholten Gruppe. */
  import { loadPartyCards } from '../../services/sharing/gmShare';
  import type { CharacterCard } from '../../schemas/sharing';

  let { campaignDir, audience, onchange }: {
    campaignDir: string;
    audience: string[];
    onchange: (next: string[]) => void;
  } = $props();

  let cards = $state<CharacterCard[]>([]);

  $effect(() => {
    const slug = campaignDir.match(/campaigns\/([^/]+)/)?.[1];
    if (!slug) return;
    void loadPartyCards(slug).then((p) => (cards = p.members.flatMap((m) => m.cards)));
  });

  const nameOf = (uid: string) => cards.find((c) => c.uid === uid)?.name ?? 'unbekannter Charakter';
  const free = $derived(cards.filter((c) => !audience.includes(c.uid)));
</script>

{#if cards.length || audience.length}
  <span class="audience">
    <span class="label">für</span>
    {#each audience as uid (uid)}
      <span class="chip">{nameOf(uid)}<button aria-label="{nameOf(uid)} entfernen" onclick={() => onchange(audience.filter((u) => u !== uid))}>✕</button></span>
    {:else}
      <span class="all">alle</span>
    {/each}
    {#if free.length}
      <select aria-label="Nur für einen Charakter" onchange={(e) => { const uid = e.currentTarget.value; e.currentTarget.value = ''; if (uid) onchange([...audience, uid]); }}>
        <option value="">{audience.length ? '+ Charakter' : 'nur für …'}</option>
        {#each free as c (c.uid)}<option value={c.uid}>{c.name}</option>{/each}
      </select>
    {/if}
  </span>
{/if}

<style>
  .audience {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.78rem;
    color: var(--ink-muted);
  }
  .all {
    color: var(--green);
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0 0.4rem;
    border: 1px solid var(--green);
    border-radius: 999px;
    color: var(--green);
  }
  .chip button {
    border: none;
    background: none;
    padding: 0;
    color: inherit;
    cursor: pointer;
    font-size: 0.7rem;
  }
  select {
    font: inherit;
    font-size: 0.75rem;
    padding: 0 0.2rem;
  }
</style>
