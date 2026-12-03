<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import type { ClassProgression, ClassFeature } from '$lib/schemas/types';
  import { featureChoiceGrantSchema, type FeatureChoiceGrant } from '$lib/schemas/featureChoice';
  import { isEmptyProficiencyGrant } from '$lib/schemas/grants';
  import { getClasses, classDisplayName, type ClassInfo } from '$lib/libraries/classLibrary';
  import ProficiencyGrantEditForm from './ProficiencyGrantEditForm.svelte';
  import SkillGrantEditForm from './SkillGrantEditForm.svelte';
  import DeclarationEditForm from './DeclarationEditForm.svelte';
  import FormSection from './ui/FormSection.svelte';
  import OriginalText from './ui/OriginalText.svelte';
  import LibraryFormHeader from './ui/LibraryFormHeader.svelte';
  import FeatureRow from './ui/FeatureRow.svelte';
  import MasterDetail from './ui/MasterDetail.svelte';
  import SummaryChips from './ui/SummaryChips.svelte';
  import { declarationChips } from '$lib/services/declarationSummary';

  let {
    klass = $bindable<ClassProgression>(),
    onchange = () => void 0,
  }: {
    klass: ClassProgression;
    onchange?: () => void;
  } = $props();

  const CASTER_TYPES = ['NONE', 'FULL', 'HALF', 'THIRD', 'PACT'];

  // Basisklassen für die „Subklasse von"-Auswahl (ohne sich selbst, nur mit v2-Key).
  let baseClasses = $state<ClassInfo[]>([]);
  onMount(async () => {
    const all = await getClasses();
    baseClasses = all.filter((c) => !c.subclassOf && c.key && c.key !== klass.key);
  });

  function setParent(value: string) {
    klass.subclassOf = value || undefined;
    onchange();
  }

  function mark() { onchange(); }

  const firstLevel = (f: ClassFeature) => Math.min(...f.gainedAt, 99);
  let selected = $state(0);

  // Nur der Anfangszustand: tippt man hinein, klappt der Abschnitt nicht unter der Hand zu.
  const coreEmpty = untrack(() =>
    isEmptyProficiencyGrant(klass.proficiencyGrant) && !klass.startingEquipment?.trim() && !klass.startingEquipmentDe?.trim());
  const multiclassEmpty = untrack(() => {
    const g = klass.skillGrantMulticlass;
    return !g || (!g.fixed.length && !g.choose && !g.from.length);
  });

  function addFeature() {
    const feat: ClassFeature = { key: '', name: '', gainedAt: [], desc: '' };
    klass.features = [...klass.features, feat];
    selected = klass.features.length - 1;
    onchange();
  }

  function removeFeature(i: number) {
    klass.features = klass.features.filter((_, idx) => idx !== i);
    onchange();
  }

  function setGainedAt(f: ClassFeature, text: string) {
    f.gainedAt = text.split(',').map((s) => parseInt(s.trim())).filter((n) => !isNaN(n));
    onchange();
  }

</script>

<!-- Grunddaten -->
<LibraryFormHeader bind:nameDe={klass.nameDe} bind:name={klass.name} onchange={mark}>
  {#snippet meta()}
    <label class="lbl-inline">Schlüssel
      <input class="ef key-input" bind:value={klass.key} oninput={mark} placeholder="z.B. srd-2024_wizard" />
    </label>
    <label class="lbl-inline">Zaubertyp
      <select class="ef meta-sel" bind:value={klass.casterType} onchange={mark}>
        {#each CASTER_TYPES as ct}<option value={ct}>{ct}</option>{/each}
      </select>
    </label>
    <label class="lbl-inline">Trefferwürfel W
      <input class="ef num" type="number" bind:value={klass.hitDie} oninput={mark} />
    </label>
    <label class="lbl-inline">Subklasse von
      <select
        class="ef meta-sel"
        value={klass.subclassOf ?? ''}
        onchange={(e) => setParent((e.target as HTMLSelectElement).value)}
      >
        <option value="">— (eigenständige Klasse)</option>
        {#each baseClasses as b}
          <option value={b.key}>{classDisplayName(b)}</option>
        {/each}
        {#if klass.subclassOf && !baseClasses.some((b) => b.key === klass.subclassOf)}
          <option value={klass.subclassOf}>{klass.subclassOf}</option>
        {/if}
      </select>
    </label>
  {/snippet}
</LibraryFormHeader>

<!-- Kerntabelle: Übungen (englische Werte, deutsche Beschriftung) -->
<FormSection title="Kerntabelle" collapsed={coreEmpty}>
  <ProficiencyGrantEditForm bind:grant={klass.proficiencyGrant} {onchange} />

  <!-- Englisch ist der Prompt-Input des Wizards, Deutsch nur Anzeige (darf leer bleiben). -->
  <label class="lbl-block">Anfangsausrüstung (Prosa, englisch)
    <textarea class="ef equip" rows={2} bind:value={klass.startingEquipment} oninput={mark}
      placeholder="Choose A or B: (A) …; or (B) 75 GP"></textarea>
  </label>

  <label class="lbl-block">Anfangsausrüstung (Prosa, deutsch)
    <textarea class="ef equip" rows={2} bind:value={klass.startingEquipmentDe} oninput={mark}
      placeholder="Wähle A oder B aus: (A) … oder (B) 75 GM"></textarea>
  </label>
</FormSection>

<!-- Mehrklassen-Zeile: steht nicht in Open5e, wird hier gepflegt -->
<FormSection title="Bei Klassenkombination" collapsed={multiclassEmpty}>
  {#snippet hint()}
    Fertigkeiten, die diese Klasse gewährt, wenn sie als ZWEITE Klasse dazukommt.
    Im SRD 5.2 nur Barde, Schurke und Waldläufer — alle übrigen gewähren keine.
  {/snippet}
  <SkillGrantEditForm bind:grant={klass.skillGrantMulticlass} {onchange} />
</FormSection>

<!-- Merkmale -->
<FormSection title="Merkmale">
  {#snippet hint()}
    „Gewährt Wahl" deklariert die Wahl eines Merkmals — der Aufstieg führt sie dann aus
    Bibliothek bzw. Deklaration statt aus der KI-Deutung der Beschreibung. Ohne Deklaration
    bleibt das Merkmal in der KI-Kette; das ist der Fallback, kein Fehler.
  {/snippet}
  <MasterDetail items={klass.features} bind:selected sortBy={firstLevel} addLabel="+ Merkmal" onadd={addFeature}>
    {#snippet item(feature)}
      <span class="li-head">
        <span class="li-name">{feature.nameDe || feature.name || 'Neues Merkmal'}</span>
        <span class="li-levels">{feature.gainedAt.join(', ')}</span>
      </span>
      <SummaryChips chips={declarationChips(feature)} limit={2} />
    {/snippet}
    {#snippet detail(feature, i)}
      <FeatureRow bind:nameDe={feature.nameDe} bind:name={feature.name}
        namePlaceholder="Merkmal (DE)" removeTitle="Merkmal entfernen"
        onchange={mark} onremove={() => removeFeature(i)}>
        {#snippet trail()}
          <input
            class="ef feat-levels"
            value={feature.gainedAt.join(', ')}
            oninput={(e) => setGainedAt(feature, (e.target as HTMLInputElement).value)}
            placeholder="Stufen"
            title="Stufen, z.B. 1, 4, 8"
          />
        {/snippet}
        <DeclarationEditForm bind:feature={klass.features[i]} carrier="class" {onchange} />
        <textarea class="ef feat-desc" rows={6} bind:value={feature.descDe} oninput={mark} placeholder="Beschreibung (DE)"></textarea>
        <OriginalText>
          <textarea class="ef orig-text" rows={3} bind:value={feature.desc} oninput={mark} placeholder="Beschreibung (EN)"></textarea>
        </OriginalText>
      </FeatureRow>
    {/snippet}
  </MasterDetail>
</FormSection>

<style>
  .meta-sel { cursor: pointer; }
  .num { width: 56px; text-align: center; }

  .lbl-block {
    display: flex; flex-direction: column; gap: 0.15rem;
    font-size: 0.8rem; color: var(--ink-soft); margin-top: 0.5rem;
  }
  .equip { width: 100%; resize: vertical; line-height: 1.5; font-size: 0.85rem; }

  .li-head { display: flex; align-items: baseline; gap: 0.4rem; min-width: 0; }
  .li-name { font-weight: 600; font-size: 0.85rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .li-levels { margin-left: auto; font-size: 0.72rem; color: var(--ink-muted); white-space: nowrap; }

  .feat-levels { width: 80px; text-align: center; font-size: 0.8rem; }

  .orig-text {
    background: var(--bg-deep); border: 1px solid var(--surface); border-radius: 4px;
    color: var(--ink-muted); font-size: 0.8rem; line-height: 1.6;
    padding: 0.4rem 0.6rem; white-space: pre-wrap; font-style: italic; margin-top: 0.2rem;
    width: 100%; resize: vertical; font-family: inherit;
  }
</style>
