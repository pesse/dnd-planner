<script lang="ts">
  import type { Species } from '$lib/schemas/types';
  import type { Trait } from '$lib/schemas/species';
  import DeclarationEditForm from './DeclarationEditForm.svelte';
  import FormSection from './ui/FormSection.svelte';
  import OriginalText from './ui/OriginalText.svelte';
  import LibraryFormHeader from './ui/LibraryFormHeader.svelte';
  import FeatureRow from './ui/FeatureRow.svelte';
  import MasterDetail from './ui/MasterDetail.svelte';
  import SummaryChips from './ui/SummaryChips.svelte';
  import { declarationChips } from '$lib/services/declarationSummary';

  let {
    species = $bindable<Species>(),
    onchange = () => void 0,
  }: {
    species: Species;
    onchange?: () => void;
  } = $props();

  function mark() { onchange(); }

  const firstLevel = (t: Trait) => t.gainedAt ?? 1;
  let selected = $state(0);

  function addTrait() {
    const trait: Trait = { key: '', name: '', desc: '' };
    species.traits = [...species.traits, trait];
    selected = species.traits.length - 1;
    onchange();
  }

  function removeTrait(i: number) {
    species.traits = species.traits.filter((_, idx) => idx !== i);
    onchange();
  }

  function setGainedAt(trait: Trait, raw: string) {
    const n = parseInt(raw);
    trait.gainedAt = Number.isNaN(n) || n <= 1 ? undefined : Math.min(n, 20);
    onchange();
  }
</script>

<!-- Grunddaten -->
<LibraryFormHeader bind:nameDe={species.nameDe} bind:name={species.name} onchange={mark}>
  {#snippet meta()}
    <label class="lbl-inline">Schlüssel
      <input class="ef key-input" bind:value={species.key} oninput={mark} placeholder="z.B. srd-2024_elf" />
    </label>
    <label class="lbl-inline">Größe
      <input class="ef med" bind:value={species.size} oninput={mark} placeholder="z.B. Mittelgroß" />
    </label>
    <label class="lbl-inline">Geschwindigkeit
      <input class="ef med" bind:value={species.speed} oninput={mark} placeholder="z.B. 9 m" />
    </label>
  {/snippet}
</LibraryFormHeader>

<!-- Merkmale -->
<FormSection title="Merkmale">
  <MasterDetail items={species.traits} bind:selected sortBy={firstLevel} addLabel="+ Merkmal" onadd={addTrait}>
    {#snippet item(trait)}
      <span class="li-head">
        <span class="li-name">{trait.nameDe || trait.name || 'Neues Merkmal'}</span>
        {#if trait.gainedAt}<span class="li-levels">ab {trait.gainedAt}</span>{/if}
      </span>
      <SummaryChips chips={declarationChips(trait)} limit={2} />
    {/snippet}
    {#snippet detail(trait, i)}
      <FeatureRow bind:nameDe={trait.nameDe} bind:name={trait.name}
        namePlaceholder="Merkmal (DE)" removeTitle="Merkmal entfernen"
        onchange={mark} onremove={() => removeTrait(i)}>
        {#snippet trail()}
          <input
            class="ef feat-levels"
            type="number" min="1" max="20"
            value={trait.gainedAt ?? ''}
            oninput={(e) => setGainedAt(trait, (e.target as HTMLInputElement).value)}
            placeholder="ab Stufe"
            title="Charakterstufe, ab der das Merkmal gilt — leer = ab Stufe 1"
          />
        {/snippet}
        <!-- Ohne Deklaration bleibt das Merkmal in der KI-Kette — das ist der Fallback, kein Fehler. -->
        <DeclarationEditForm bind:feature={species.traits[i]} scope="skills" {onchange} />
        <textarea class="ef feat-desc" rows={6} bind:value={trait.descDe} oninput={mark} placeholder="Beschreibung (DE)"></textarea>
        {#if trait.desc}
          <OriginalText text={trait.desc} />
        {/if}
      </FeatureRow>
    {/snippet}
  </MasterDetail>
</FormSection>

<style>
  .med { width: 130px; }
  .li-head { display: flex; align-items: baseline; gap: 0.4rem; min-width: 0; }
  .li-name { font-weight: 600; font-size: 0.85rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .li-levels { margin-left: auto; font-size: 0.72rem; color: var(--ink-muted); white-space: nowrap; }
  .feat-levels { width: 80px; text-align: center; font-size: 0.8rem; }
</style>
