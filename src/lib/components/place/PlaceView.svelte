<script lang="ts">
  /** Einen Ort ansehen und bearbeiten. */
  import { invalidateVault } from '../../stores/campaign';
  import { PLACE_SECTIONS, type Place } from '../../schemas/place';
  import { readPlace, writePlace } from '../../services/places';
  import PlaceSheet from './PlaceSheet.svelte';

  let { path }: { path: string } = $props();

  let place = $state<Place | null>(null);
  let editing = $state(false);
  let error = $state('');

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

  function addHint() {
    place?.hints.push('');
  }

  function removeHint(index: number) {
    place?.hints.splice(index, 1);
    void save();
  }
</script>

<div class="place">
  {#if place}
    <header>
      <input class="key" bind:value={place.key} onchange={() => save(true)} placeholder="Schlüssel" aria-label="Schlüssel" />
      <input class="name" bind:value={place.name} onchange={() => save(true)} aria-label="Name" />
      <button class:active={editing} onclick={() => (editing = !editing)}>{editing ? 'Fertig' : 'Bearbeiten'}</button>
    </header>
    {#if editing}
      <div class="form">
        {#each PLACE_SECTIONS as section (section.field)}
          <label>
            <span>{section.label}</span>
            <textarea bind:value={place[section.field]} onchange={() => save()} rows={section.field === 'readAloud' || section.field === 'notes' ? 6 : 3}></textarea>
          </label>
        {/each}
        <fieldset>
          <legend>Hinweise aus der Vorlage</legend>
          <p class="help">Was die Vorlage für bestimmte Fälle vorsieht („Falls die Hexe geflohen ist …“). Sie werden nur angezeigt.</p>
          {#each place.hints as _, i (i)}
            <div class="hint-row">
              <textarea bind:value={place.hints[i]} onchange={() => save()} rows="2" aria-label="Hinweis {i + 1}"></textarea>
              <button class="remove" onclick={() => removeHint(i)} aria-label="Hinweis entfernen">✕</button>
            </div>
          {/each}
          <button onclick={addHint}>Hinweis hinzufügen</button>
        </fieldset>
      </div>
    {:else}
      <PlaceSheet {place} />
    {/if}
  {/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</div>

<style>
  .place {
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
    height: 100%;
    max-width: 52rem;
    padding: 1rem;
    overflow: auto;
    box-sizing: border-box;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }
  .key {
    width: 6rem;
    font-family: var(--font-display);
    font-size: 1.2rem;
  }
  .name {
    flex: 1;
    font-family: var(--font-display);
    font-size: 1.2rem;
  }
  .form {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    font-size: 0.85rem;
  }
  textarea {
    font: inherit;
    resize: vertical;
  }
  fieldset {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    border: 1px dashed var(--border);
    border-radius: 4px;
  }
  legend {
    font-size: 0.85rem;
  }
  .help {
    margin: 0;
    font-size: 0.8rem;
    color: var(--ink-muted);
  }
  .hint-row {
    display: flex;
    gap: 0.4rem;
  }
  .hint-row textarea {
    flex: 1;
  }
  fieldset > button {
    align-self: flex-start;
  }
  button.active {
    border-color: var(--red);
    color: var(--red);
  }
  .error {
    color: var(--danger);
  }
</style>
