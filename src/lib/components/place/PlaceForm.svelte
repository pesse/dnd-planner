<script lang="ts">
  /** Die Abschnitte und Hinweise eines Orts bearbeiten; gespeichert wird beim Verlassen eines Felds. */
  import { PLACE_SECTIONS, type Place } from '../../schemas/place';

  let { place, onsave, compact = false }: { place: Place; onsave: () => void; compact?: boolean } = $props();

  function removeHint(index: number) {
    place.hints.splice(index, 1);
    onsave();
  }
</script>

<div class="form" class:compact>
  {#each PLACE_SECTIONS as section (section.field)}
    <label>
      <span>{section.label}</span>
      <textarea bind:value={place[section.field]} onchange={onsave} rows={section.field === 'readAloud' || section.field === 'notes' ? 6 : 3}></textarea>
    </label>
  {/each}
  <fieldset>
    <legend>Hinweise aus der Vorlage</legend>
    <p class="help">Was die Vorlage für bestimmte Fälle vorsieht („Falls die Hexe geflohen ist …“). Sie werden nur angezeigt.</p>
    {#each place.hints as _, i (i)}
      <div class="hint-row">
        <textarea bind:value={place.hints[i]} onchange={onsave} rows="2" aria-label="Hinweis {i + 1}"></textarea>
        <button class="remove" onclick={() => removeHint(i)} aria-label="Hinweis entfernen">✕</button>
      </div>
    {/each}
    <button onclick={() => place.hints.push('')}>Hinweis hinzufügen</button>
  </fieldset>
</div>

<style>
  .form {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }
  .compact {
    gap: 0.5rem;
    font-size: 0.85em;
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
</style>
