<script lang="ts">
  /** Auftreten, Wissen und Orte einer Figur; ein Haken bei „erzählt“ schreibt in die Chronik. */
  import type { Npc } from '../../schemas/npc';
  import { newUid } from '../../utils/uid';
  import { placeTitle } from '../../schemas/place';
  import { listPlaces, placeRef, type PlaceEntry } from '../../services/places';
  import { recordTold } from '../../services/npcs';
  import { entriesAbout, watchChronicle } from '../../services/chronicle';
  import type { Chronicle } from '../../schemas/chronicle';
  import ChronicleList from '../chronicle/ChronicleList.svelte';
  import './npcCard.css';

  let { npc, path }: { npc: Npc; path: string } = $props();

  const campaignDir = $derived(path.replace(/\/npcs\/[^/]+$/, ''));
  const ref = $derived(path.slice(campaignDir.length + 1));

  let places = $state<PlaceEntry[]>([]);
  let chronicle = $state<Chronicle>({ entries: [] });
  let newText = $state('');

  $effect(() => {
    const dir = campaignDir;
    void listPlaces(dir).then((p) => (places = p));
  });
  $effect(() => watchChronicle(campaignDir, (c) => (chronicle = c)));

  const placeLabel = (r: string): string => {
    const p = places.find((e) => placeRef(campaignDir, e.path) === r);
    return p ? placeTitle(p.place) : r;
  };
  const freePlaces = $derived(places.filter((p) => !npc.places.includes(placeRef(campaignDir, p.path))));
  const history = $derived(entriesAbout(chronicle, ref));

  function add() {
    if (!newText.trim()) return;
    npc.knowledge = [...npc.knowledge, { id: newUid(), text: newText.trim(), told: false }];
    newText = '';
  }

  async function setTold(i: number, told: boolean) {
    npc.knowledge[i].told = told;
    if (told) await recordTold(campaignDir, ref, npc, npc.knowledge[i].text);
  }
</script>

<div class="section">
  <h3>Am Tisch</h3>
  <div class="npc-field">
    <label for="npc-voice">Stimme und Auftreten</label>
    <textarea id="npc-voice" bind:value={npc.voice} rows="2" placeholder="leise, lispelt, reibt sich ständig die Hände"></textarea>
  </div>

  <div class="npc-field">
    <span class="label">Weiß und kann erzählen</span>
    <ul class="knowledge">
      {#each npc.knowledge as k, i (k.id)}
        <li class:told={k.told}>
          <input type="checkbox" checked={k.told} onchange={(e) => setTold(i, e.currentTarget.checked)} title="Der Gruppe erzählt (schreibt in die Chronik)" aria-label="Der Gruppe erzählt" />
          <input class="text" bind:value={npc.knowledge[i].text} aria-label="Wissen {i + 1}" />
          <button class="remove" aria-label="Entfernen" onclick={() => (npc.knowledge = npc.knowledge.filter((x) => x.id !== k.id))}>✕</button>
        </li>
      {/each}
    </ul>
    <input class="text" bind:value={newText} placeholder="Neues Wissen, Enter zum Hinzufügen" onkeydown={(e) => e.key === 'Enter' && add()} />
  </div>

  <div class="npc-field">
    <span class="label">Anzutreffen</span>
    <div class="places">
      {#each npc.places as r (r)}
        <span class="chip">{placeLabel(r)}<button aria-label="Ort {placeLabel(r)} entfernen" onclick={() => (npc.places = npc.places.filter((x) => x !== r))}>✕</button></span>
      {/each}
      {#if freePlaces.length}
        <select aria-label="Ort hinzufügen" onchange={(e) => { const v = e.currentTarget.value; e.currentTarget.value = ''; if (v) npc.places = [...npc.places, v]; }}>
          <option value="">Ort hinzufügen …</option>
          {#each freePlaces as p (p.path)}<option value={placeRef(campaignDir, p.path)}>{placeTitle(p.place)}</option>{/each}
        </select>
      {/if}
    </div>
  </div>
</div>

{#if history.length}
  <div class="section">
    <h3>Chronik</h3>
    <ChronicleList {campaignDir} entries={history} />
  </div>
{/if}

<style>
  .npc-field {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    margin-bottom: 0.5rem;
  }
  .npc-field label,
  .label {
    font-size: 0.68rem;
    font-weight: 600;
    color: var(--ink-muted);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  textarea,
  .text,
  select {
    box-sizing: border-box;
    background: var(--bg-panel);
    border: 1px solid var(--surface);
    border-radius: 4px;
    color: var(--ink);
    font-size: 0.85rem;
    line-height: 1.5;
    padding: 0.2rem 0.5rem;
    outline: none;
    font-family: inherit;
  }
  textarea {
    resize: vertical;
  }
  textarea:focus,
  .text:focus {
    border-color: var(--red);
  }
  .knowledge {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    margin: 0 0 0.3rem;
    padding: 0;
    list-style: none;
  }
  .knowledge li {
    display: flex;
    gap: 0.35rem;
    align-items: center;
  }
  .told .text {
    color: var(--ink-muted);
    text-decoration: line-through;
  }
  .text {
    flex: 1;
    min-width: 0;
  }
  .knowledge li .text {
    border-color: transparent;
    background: none;
  }
  .remove,
  .chip button {
    border: none;
    background: none;
    padding: 0 0.2rem;
    font-size: 0.7rem;
    cursor: pointer;
  }
  .places {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    align-items: center;
  }
  .chip {
    display: flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0.05rem 0.2rem 0.05rem 0.5rem;
    border: 1px solid var(--border);
    border-radius: 999px;
    font-size: 0.8rem;
  }
</style>
