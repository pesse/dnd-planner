<script lang="ts">
  /** Einen Ort ansehen und bearbeiten. */
  import { invalidateVault } from '../../stores/campaign';
  import { PLACE_SECTIONS, type Place } from '../../schemas/place';
  import { readPlace, writePlace } from '../../services/places';
  import PlaceSheet from './PlaceSheet.svelte';
  import PlaceForm from './PlaceForm.svelte';
  import PlacePicker from './PlacePicker.svelte';
  import '../campaign/campaignDoc.css';
  import ChronicleList from '../chronicle/ChronicleList.svelte';
  import { entriesAbout, watchChronicle } from '../../services/chronicle';
  import type { Chronicle } from '../../schemas/chronicle';

  let { path }: { path: string } = $props();

  let place = $state<Place | null>(null);
  let editing = $state(false);
  let error = $state('');
  let chronicle = $state<Chronicle>({ entries: [] });

  const campaignDir = $derived(path.replace(/\/places\/[^/]+$/, ''));
  const history = $derived(entriesAbout(chronicle, path.slice(campaignDir.length + 1)));

  $effect(() => watchChronicle(campaignDir, (c) => (chronicle = c)));

  const isEmpty = (p: Place): boolean => PLACE_SECTIONS.every((s) => !p[s.field].trim()) && !p.hints.some((h) => h.trim());

  $effect(() => {
    const p = path;
    place = null;
    error = '';
    void readPlace(p).then(
      (loaded) => {
        if (p !== path) return;
        place = loaded;
        editing = isEmpty(loaded);
      },
      () => {
        if (p === path) error = 'Der Ort konnte nicht gelesen werden.';
      },
    );
  });

  async function save(refreshTree = false) {
    if (!place) return;
    try {
      await writePlace(path, { ...place, hints: place.hints.filter((h) => h.trim()) });
      if (refreshTree) invalidateVault();
    } catch {
      error = 'Der Ort konnte nicht gespeichert werden.';
    }
  }
</script>

<div class="place doc-page campaign-doc">
  {#if place}
    <header class="doc-header">
      <input class="key doc-title" bind:value={place.key} onchange={() => save(true)} placeholder="Schlüssel" aria-label="Schlüssel" />
      <input class="doc-title" bind:value={place.name} onchange={() => save(true)} aria-label="Name" />
      <button class:active={editing} onclick={() => (editing = !editing)}>{editing ? 'Fertig' : 'Bearbeiten'}</button>
    </header>
    <div class="doc-content">
    <PlacePicker {campaignDir} value={place.parent} label="Liegt in" none="– oberste Ebene –" exclude={path.slice(campaignDir.length + 1)} onchange={(ref) => { place!.parent = ref; void save(true); }} />
    {#if editing}
      <PlaceForm {place} onsave={() => save()} />
    {:else}
      <PlaceSheet {place} />
    {/if}
    {#if history.length}
      <h2 class="doc-section">Chronik</h2>
      <ChronicleList {campaignDir} entries={history} />
    {/if}
    </div>
  {/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</div>

<style>
  .key {
    flex: 0 0 5rem;
    min-width: 0;
  }
  button.active {
    border-color: var(--red);
    color: var(--red);
  }
  .error {
    color: var(--danger);
    padding: 0 1.5rem;
  }
</style>
