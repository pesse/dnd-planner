<script lang="ts">
  /** Der Ort hinter einer Markierung: verknüpfen, anlegen, als Ortsblatt lesen und live bearbeiten. */
  import { invalidateVault } from '../../../stores/campaign';
  import { cockpit } from '../../../services/battleMap/cockpitTab.svelte';
  import type { Token } from '../../../schemas/battleMap';
  import { placeTitle, type Place, type PlaceSectionField } from '../../../schemas/place';
  import type { MapEditor } from '../../../services/battleMap/mapEditor.svelte';
  import { createPlace, listPlaces, placePath, placeRef, readPlace, writePlace, type PlaceEntry } from '../../../services/places';
  import { isReadAloudShown, plainText, toggleReadAloud } from '../../../services/handouts/readAloud';
  import { entriesAbout, watchChronicle } from '../../../services/chronicle';
  import { suggestEntry } from '../../../services/chronicleDraft.svelte';
  import type { Chronicle } from '../../../schemas/chronicle';
  import ChronicleList from '../../chronicle/ChronicleList.svelte';
  import NpcCheatCard from '../../npc/NpcCheatCard.svelte';
  import { createQuickNpc, listNpcs, npcsAt, type NpcEntry } from '../../../services/npcs';
  import { ROOM_CODE } from '../../../services/battleMap/tokenSources';
  import PlaceSheet from '../../place/PlaceSheet.svelte';
  import PlaceForm from '../../place/PlaceForm.svelte';

  let { editor, token: t, campaignDir }: { editor: MapEditor; token: Token; campaignDir: string } = $props();

  let place = $state<Place | null>(null);
  let missing = $state(false);
  let editing = $state(false);
  let editNext = false;
  let choices = $state<PlaceEntry[]>([]);
  let newKey = $state('');
  let newName = $state('');

  const title = $derived(place ? placeTitle(place) : '');
  let chronicle = $state<Chronicle>({ entries: [] });
  const history = $derived(t.place ? entriesAbout(chronicle, t.place) : []);

  $effect(() => watchChronicle(campaignDir, (c) => (chronicle = c)));

  let npcs = $state<NpcEntry[]>([]);
  let figureName = $state('');
  const present = $derived(t.place ? npcsAt(npcs, t.place) : []);

  $effect(() => {
    void t.place;
    void listNpcs(campaignDir).then((n) => (npcs = n));
  });

  async function addFigure() {
    if (!figureName.trim() || !t.place) return;
    await createQuickNpc(campaignDir, figureName, '', t.place);
    figureName = '';
    invalidateVault();
    npcs = await listNpcs(campaignDir);
  }

  function happened(field: PlaceSectionField) {
    if (!place) return;
    suggestEntry(`${place.name}: ${plainText(place[field])}`, [t.place]);
    cockpit.tab = 'play';
  }
  const readAloudShown = $derived(!!place && isReadAloudShown(place.name));

  $effect(() => {
    const ref = t.place;
    place = null;
    missing = false;
    editing = editNext;
    editNext = false;
    let live = true;
    if (ref) {
      void readPlace(placePath(campaignDir, ref)).then(
        (p) => { if (live) place = p; },
        () => { if (live) missing = true; },
      );
    } else {
      newKey = ROOM_CODE.test(t.name.trim()) ? t.name.trim() : '';
      newName = newKey ? '' : t.name.trim();
      void listPlaces(campaignDir).then((list) => { if (live) choices = list; });
    }
    return () => { live = false; };
  });

  function link(path: string, linked: Place) {
    editor.checkpoint();
    editor.updateToken(t.id, { place: placeRef(campaignDir, path), name: linked.key.trim() || linked.name });
  }

  async function linkExisting(path: string) {
    const entry = choices.find((c) => c.path === path);
    if (entry) link(entry.path, entry.place);
  }

  async function create() {
    const name = newName.trim() || newKey.trim();
    if (!name) return;
    const path = await createPlace(campaignDir, name, newKey.trim(), editor.map?.place ?? '');
    invalidateVault();
    editNext = true;
    link(path, await readPlace(path));
  }

  function unlink() {
    editor.checkpoint();
    editor.updateToken(t.id, { place: '' });
  }

  async function save() {
    if (!place) return;
    await writePlace(placePath(campaignDir, t.place), { ...place, hints: place.hints.filter((h) => h.trim()) });
  }
</script>

<section class="marker-place" aria-label="Ort">
  {#if place}
    <header>
      <h2>{title}</h2>
      {#if place.readAloud.trim()}
        <button class:active={readAloudShown} title="Vorlesetext im Spielerfenster" onclick={() => toggleReadAloud(place!.name, place!.readAloud)}>
          {readAloudShown ? 'Vom Beamer nehmen' : 'Auf den Beamer'}
        </button>
      {/if}
      <button class:active={editing} onclick={() => (editing = !editing)}>{editing ? 'Fertig' : 'Bearbeiten'}</button>
    </header>
    {#if editing}
      <PlaceForm {place} onsave={save} compact />
    {:else}
      <PlaceSheet {place}>
        {#snippet sectionActions(field)}
          <button class="happened" title="Als Vorschlag in die Chronik-Eingabe übernehmen" onclick={() => happened(field)}>Ist passiert</button>
        {/snippet}
      </PlaceSheet>
    {/if}
    <h3 class="history">Figuren hier</h3>
    {#each present as entry (entry.path)}
      <NpcCheatCard {entry} {campaignDir} open={present.length === 1} />
    {/each}
    <input class="figure" bind:value={figureName} placeholder="Figur hier anlegen …" aria-label="Neue Figur an diesem Ort" onkeydown={(e) => e.key === 'Enter' && addFigure()} />
    {#if history.length}
      <h3 class="history">Chronik</h3>
      <ChronicleList {campaignDir} entries={history} />
    {/if}
    {#if cockpit.tab === 'prep'}
      <button class="unlink" onclick={unlink}>Verknüpfung zum Ort lösen</button>
    {/if}
  {:else if missing}
    <p class="muted">Der Ort „{t.place}“ fehlt.</p>
    <button class="unlink" onclick={unlink}>Verknüpfung lösen</button>
  {:else if !t.place}
    <div class="link">
      {#if choices.length}
        <select aria-label="Ort verknüpfen" onchange={(e) => linkExisting(e.currentTarget.value)}>
          <option value="">Ort verknüpfen …</option>
          {#each choices as c (c.path)}<option value={c.path}>{placeTitle(c.place)}</option>{/each}
        </select>
      {/if}
      <div class="new">
        <input class="key" bind:value={newKey} placeholder="K1" aria-label="Schlüssel des neuen Orts" />
        <input bind:value={newName} placeholder="Neuer Ort" aria-label="Name des neuen Orts" onkeydown={(e) => e.key === 'Enter' && create()} />
        <button disabled={!newName.trim() && !newKey.trim()} onclick={create}>Anlegen</button>
      </div>
    </div>
  {/if}
</section>

<style>
  .marker-place {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    padding: 0.75rem 1rem;
    border-bottom: 1px solid var(--surface);
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }
  h2 {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-family: var(--font-display);
    font-size: 1rem;
  }
  header button,
  .unlink,
  .new button {
    font-size: 0.75rem;
    padding: 0.2rem 0.5rem;
  }
  button.active {
    border-color: var(--red);
    color: var(--red);
  }
  .unlink {
    align-self: flex-start;
  }
  .happened {
    margin-left: auto;
    padding: 0 0.4rem;
    font-size: 0.7rem;
    opacity: 0.6;
  }
  .happened:hover {
    opacity: 1;
  }
  .figure {
    font-size: 0.8rem;
  }
  .history {
    margin: 0.4rem 0 0;
    font-family: var(--font-display);
    font-size: 0.9rem;
  }
  .link {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  .new {
    display: flex;
    gap: 0.3rem;
  }
  .new input {
    flex: 1;
    min-width: 0;
  }
  .new .key {
    flex: none;
    width: 3.5rem;
  }
  .muted {
    margin: 0;
    color: var(--ink-muted);
    font-size: 0.8rem;
  }
</style>
