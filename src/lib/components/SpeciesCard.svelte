<script lang="ts">
  import type { Species } from '$lib/schemas/types';
  import { parseSpecies } from '$lib/schemas/schemaValidation';
  import SpeciesEditForm from './SpeciesEditForm.svelte';
  import EditorPanel from './ui/EditorPanel.svelte';
  import CardParseError from './ui/CardParseError.svelte';
  import SpeciesCardView from './libraryView/SpeciesCardView.svelte';
  import EntryArtTab from './libraryView/EntryArtTab.svelte';
  import EntryArtStage from './libraryView/EntryArtStage.svelte';
  import CardEditWrap, { WIDE_TAB } from './ui/CardEditWrap.svelte';
  import CardTools from './ui/CardTools.svelte';
  import TranslateModal from './TranslateModal.svelte';
  import { translateRule } from '$lib/services/aiActions/translateAction';
  import type { RuleTranslation } from '$lib/schemas/translation';
  import { createLibraryCardEditor } from '$lib/editor/libraryCard';
  import { invalidateSpeciesCache } from '$lib/libraries/speciesLibrary';
  import { declarationCoverage, coverageBadge } from '$lib/services/declarationCoverage';
  import DeclarationBadge from './ui/DeclarationBadge.svelte';

  const ed = createLibraryCardEditor<Species>({
    type: 'species',
    label: 'Spezies',
    folder: 'species',
    validate: parseSpecies,
    fallbackName: 'spezies',
    invalidateCache: invalidateSpeciesCache,
  });

  let draft = $derived(ed.draft);

  let coverage = $derived(declarationCoverage(draft?.traits ?? []));
  let declBadge = $derived(coverageBadge(coverage));

  let showTranslate = $state(false);

  /** Baut den Übersetzungslauf; null, wenn es nichts zu übersetzen gibt. */
  function buildTranslationRun() {
    const s = ed.draft;
    if (!s) return null;
    const payload = {
      name: s.name,
      features: s.traits.map((t) => ({ name: t.name, desc: t.desc })),
    };
    if (!payload.name && !payload.features.length) return null;
    return translateRule(payload);
  }

  /** Übernimmt die Übersetzung; leere Felder bedeuten „nicht übersetzt" und bleiben unangetastet. */
  function applyTranslation(t: RuleTranslation) {
    const s = ed.draft;
    if (!s) return;
    if (t.name_de) s.nameDe = t.name_de;
    t.features.forEach((tf, i) => {
      if (!s.traits[i]) return;
      if (tf.nameDe) s.traits[i].nameDe = tf.nameDe;
      if (tf.descDe) s.traits[i].descDe = tf.descDe;
    });
  }
</script>

{#if draft}
  <EditorPanel
    bind:tab={ed.tab}
    dirty={ed.dirty}
    saveError={ed.saveError}
    onsave={() => ed.save()}
    ondiscard={() => ed.discard()}
    onsavejson={(json) => ed.saveJson(json)}
    getJson={() => draft ? JSON.stringify(draft, null, 2) : ed.lastSavedContent}
    extraTabs={[{ id: 'images', label: 'Bilder' }]}
    style="--ep-accent: var(--green){ed.tab === 'bearbeiten' ? WIDE_TAB : ''}"
  >
    {#snippet karte()}
      <EntryArtStage kind="species" entryKey={draft!.key ?? ''}>
        <SpeciesCardView species={draft!} />
      </EntryArtStage>
    {/snippet}

    {#snippet bearbeiten()}
      {#if ed.draft}
        <CardEditWrap accent="var(--green)" wide>
          {#if coverage.total}<DeclarationBadge badge={declBadge} hint />{/if}
          <SpeciesEditForm bind:species={ed.draft} />
        </CardEditWrap>
        <CardTools accent="var(--green)" actions={[{ label: '🌐 Übersetzen…', onclick: () => (showTranslate = true) }]} />
      {/if}
    {/snippet}

    {#snippet extra()}
      <EntryArtTab kind="species" entryKey={draft!.key ?? ''} />
    {/snippet}
  </EditorPanel>
{:else}
  <CardParseError bind:tab={ed.tab} noun="Spezies" json={ed.lastSavedContent} onsavejson={(json) => ed.saveJson(json)} />
{/if}

{#if showTranslate && ed.draft}
  <TranslateModal
    entityName={ed.draft.nameDe || ed.draft.name || 'Spezies'}
    build={buildTranslationRun}
    onresult={applyTranslation}
    onclose={() => (showTranslate = false)}
  />
{/if}
