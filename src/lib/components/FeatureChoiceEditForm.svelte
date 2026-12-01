<script module lang="ts">
  import { CHOICE_KIND_DE } from '$lib/services/declarationSummary';
  import { CLASS_TABLE_CHOICE_KINDS, FEATURE_CHOICE_KINDS, featureChoiceGrantSchema, type FeatureChoiceGrant, type FeatureChoiceKind } from '$lib/schemas/featureChoice';

  export type DeclarationCarrier = 'class' | 'feature';

  /** `fightingStyle` und `feat` sind beide `featCategory` — der Kampfstil hat seinen eigenen Picker. */
  const KIND_UI: Record<FeatureChoiceKind, { value: string; de: string }> = Object.fromEntries(
    FEATURE_CHOICE_KINDS.map((k) => [k, { value: k, de: CHOICE_KIND_DE[k] }]),
  ) as Record<FeatureChoiceKind, { value: string; de: string }>;
  KIND_UI.featCategory = { value: 'fightingStyle', de: 'Kampfstil' };
  const FEAT_UI = { value: 'feat', de: 'Talent aus Kategorie' };

  /**
   * Aus der SENKE des `kind` abgeleitet, nicht je Artefakt gepflegt: nur was die Klassen-
   * Stufentabelle braucht, kann ein Trait/Talent nicht auflösen. Eine Hand-Liste je Träger
   * brachte prompt die Asymmetrie zurück, die die eine Deklaration gerade löscht.
   */
  export function kindOptions(carrier: DeclarationCarrier): { value: string; de: string }[] {
    return FEATURE_CHOICE_KINDS.filter(
      (k) => carrier === 'class' || !CLASS_TABLE_CHOICE_KINDS.includes(k),
    ).flatMap((k) => (k === 'featCategory' ? [KIND_UI[k], FEAT_UI] : [KIND_UI[k]]));
  }

  export const DEFAULT_CHOICE_KIND = 'optionList';

  // Die Listenfelder (`spellLists` & Co.) füllt das Schema — hand-gesetzte Literale fehlten
  // sonst bei jedem neuen Feld.
  export const newChoice = (g: Partial<FeatureChoiceGrant>): FeatureChoiceGrant => featureChoiceGrantSchema.parse(g);
</script>

<script lang="ts">
  /** EINE Wahl eines Merkmals; die Liste darüber führt `DeclarationEditForm`. */
  import { ABILITY_LABEL_BY_NAME, ABILITY_NAMES, type AbilityName } from '$lib/schemas/abilities';
  import type { CastingGrant } from '$lib/schemas/casting';
  import type { CastingOps } from './DeclarationEditForm.svelte';
  import CharacterPropertyEditForm from './CharacterPropertyEditForm.svelte';
  import ChoiceOptionEditForm from './ChoiceOptionEditForm.svelte';
  import SpellAccessEditForm from './SpellAccessEditForm.svelte';
  import FeatCategoryEditForm from './FeatCategoryEditForm.svelte';
  import SchemaField from './schemaForm/SchemaField.svelte';

  let {
    grant = $bindable<FeatureChoiceGrant>(),
    carrier = 'feature',
    casting,
    castingOps,
    scope = 'full',
    onchange = () => void 0,
    onremove,
  }: {
    grant: FeatureChoiceGrant;
    casting?: CastingGrant;
    castingOps?: CastingOps;
    carrier?: DeclarationCarrier;
    scope?: 'full' | 'skills';
    onchange?: () => void;
    onremove: () => void;
  } = $props();

  const mark = () => onchange();

  function toggleAbility(value: AbilityName, checked: boolean) {
    grant.abilities = checked ? [...grant.abilities, value] : grant.abilities.filter((v) => v !== value);
    onchange();
  }

  let kinds = $derived(kindOptions(carrier));

  /** 'other' = hand-editiert, das Roh-JSON bleibt autoritativ. */
  let kind = $derived.by(() => {
    if (grant.kind === 'featCategory' && grant.featCategory !== 'Fighting Style') return 'feat';
    const value = KIND_UI[grant.kind].value;
    return kinds.some((k) => k.value === value) ? value : 'other';
  });

  function setSwap(on: boolean) {
    grant.swap = on ? 'level-up-one' : undefined;
    onchange();
  }

  function setKind(value: string) {
    const prev = grant;
    // Beim Wechsel Optionen bzw. Anzahl mitnehmen: ein Fehlgriff im Dropdown soll keine
    // Redaktionsarbeit löschen.
    if (value === 'fightingStyle')
      grant = newChoice({ kind: 'featCategory', featCategory: 'Fighting Style', count: prev.count });
    else if (value === 'feat') grant = newChoice({ kind: 'featCategory', featCategory: 'General', count: prev.count });
    else if (value === 'optionList') grant = newChoice({ kind: 'optionList', options: prev.options });
    else if (value === 'optionPool')
      grant = newChoice({ kind: 'optionPool', options: prev.options, count: prev.count, column: prev.column });
    else if (value === 'characterProperty')
      grant = newChoice({
        kind: 'characterProperty',
        property: prev.property ?? 'size',
        propertyValues: prev.propertyValues,
      });
    else if (value === 'abilityIncrease')
      grant = newChoice({
        kind: 'abilityIncrease',
        count: prev.count,
        abilities: prev.abilities,
        abilityMax: prev.abilityMax,
      });
    else if (value === 'savingThrowProficiency')
      grant = newChoice({ kind: 'savingThrowProficiency', count: prev.count, abilities: prev.abilities });
    else if (value === 'spellAccess')
      grant = newChoice({
        kind: 'spellAccess',
        spellLists: prev.spellLists,
        spellAbilities: prev.spellAbilities,
        spellPicks: prev.spellPicks,
      });
    else if (value !== 'other') grant = newChoice({ kind: value as FeatureChoiceKind, count: prev.count });
    onchange();
  }
</script>

<div class="choice">
  <div class="row">
    <select class="ef sel" value={kind} onchange={(e) => setKind((e.target as HTMLSelectElement).value)}>
      {#each kinds as k}
        <option value={k.value}>{k.de}</option>
      {/each}
      {#if kind === 'other'}
        <option value="other" disabled selected>
          Aus JSON: {grant.kind}{grant.featCategory ? ` / ${grant.featCategory}` : ''}
        </option>
      {/if}
    </select>
    {#if kind === 'fightingStyle'}
      <span class="lbl">Anzahl
        <input class="ef num" type="number" min="1" bind:value={grant.count} oninput={mark} />
      </span>
      <label class="lbl" title="Mit jeder Stufe dieser Klasse darf der gewählte Kampfstil getauscht werden (Kämpfer).">
        <input type="checkbox" checked={grant.swap === 'level-up-one'} onchange={(e) => setSwap((e.target as HTMLInputElement).checked)} />
        tauschbar je Klassenstufe
      </label>
    {/if}
    {#if kind === 'weaponMastery' && carrier === 'feature'}
      <span class="lbl">Waffenarten
        <input class="ef num" type="number" min="1" bind:value={grant.count} oninput={mark} />
      </span>
    {:else if kind === 'weaponMastery'}
      <span class="note">Anzahl aus der Stufentabelle der Klasse</span>
    {/if}
    {#if kind === 'feat'}
      <FeatCategoryEditForm bind:grant {onchange} />
    {/if}
    {#if kind === 'expertise'}
      <span class="lbl">Fertigkeiten
        <input class="ef num" type="number" min="1" bind:value={grant.count} oninput={mark} />
      </span>
      <span class="note">Optionen zur Laufzeit: die geübten Fertigkeiten des Charakters</span>
    {/if}
    {#if kind === 'skillProficiency'}
      <span class="lbl">Fertigkeiten
        <input class="ef num" type="number" min="1" bind:value={grant.count} oninput={mark} />
      </span>
      <span class="note">Optionen zur Laufzeit: die noch NICHT geübten Fertigkeiten</span>
    {/if}
    {#if kind === 'optionPool'}
      <span class="lbl">Je Vergabe-Stufe
        <input class="ef num" type="number" min="1" bind:value={grant.count} oninput={mark} />
      </span>
      <span class="lbl">Tabellenspalte
        <input class="ef" type="text" placeholder="leer = kumulativ" bind:value={grant.column} oninput={mark} />
      </span>
      <span class="note">Gewählt wird im Charakter-Editor, nicht im Fragebogen</span>
    {/if}
    {#if kind === 'languages'}
      <span class="lbl">Sprachen
        <input class="ef num" type="number" min="1" bind:value={grant.count} oninput={mark} />
      </span>
      <span class="note">Freitext — Sprachen haben kein Vokabular</span>
    {/if}
    {#if kind === 'toolProficiency'}
      <span class="lbl">Werkzeuge
        <input class="ef num" type="number" min="1" bind:value={grant.count} oninput={mark} />
      </span>
      <span class="note">Freitext — Werkzeuge haben kein Vokabular</span>
    {/if}
    {#if kind === 'abilityIncrease'}
      <span class="lbl">Attribute
        <input class="ef num" type="number" min="1" max="6" bind:value={grant.count} oninput={mark} />
      </span>
      <span class="lbl">Höchstens
        <input class="ef num" type="number" min="1" bind:value={grant.abilityMax} oninput={mark} />
      </span>
      <span class="note">je +1; leere Auswahl = alle sechs Attribute</span>
    {/if}
    {#if kind === 'savingThrowProficiency'}
      <span class="lbl">Rettungswürfe
        <input class="ef num" type="number" min="1" max="6" bind:value={grant.count} oninput={mark} />
      </span>
      <span class="lbl">nur wenn schon geübt in
        <select class="ef sel" bind:value={grant.onlyIfProficient} onchange={mark}>
          <option value={undefined}>— immer fragen —</option>
          {#each ABILITY_NAMES as ability}
            <option value={ability}>{ABILITY_LABEL_BY_NAME[ability]}</option>
          {/each}
        </select>
      </span>
      <span class="note">leere Auswahl = alle sechs; schon geübte fallen zur Laufzeit weg</span>
    {/if}
    <button type="button" class="rm" onclick={onremove} title="Diese Wahl entfernen">×</button>
  </div>

  {#if kind === 'feat' || kind === 'fightingStyle'}
    <SchemaField schema={featureChoiceGrantSchema.shape.when} name="when" value={grant.when}
      onchange={(v) => { grant.when = v as FeatureChoiceGrant['when']; onchange(); }} />
  {/if}

  {#if kind === 'optionList' || kind === 'optionPool'}
    <ChoiceOptionEditForm bind:options={grant.options} pool={kind === 'optionPool'} {casting} {castingOps} {scope} {onchange} />
  {/if}

  {#if kind === 'spellAccess'}
    <SpellAccessEditForm bind:grant {onchange} />
  {/if}

  {#if kind === 'characterProperty'}
    <CharacterPropertyEditForm bind:grant {onchange} />
  {/if}

  {#if kind === 'abilityIncrease' || kind === 'savingThrowProficiency'}
    <div class="flag-grid">
      {#each ABILITY_NAMES as ability}
        <label class="chk">
          <input
            type="checkbox"
            checked={grant.abilities.includes(ability)}
            onchange={(e) => toggleAbility(ability, (e.target as HTMLInputElement).checked)}
          />
          {ABILITY_LABEL_BY_NAME[ability]}
        </label>
      {/each}
    </div>
  {/if}
</div>

<style>
  .choice { display: flex; flex-direction: column; gap: 0.35rem; }
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
  .lbl {
    display: inline-flex; align-items: center; gap: 0.3rem;
    font-size: 0.8rem; color: var(--ink-soft);
  }
  .note { font-size: 0.75rem; color: var(--ink-soft); font-style: italic; }
  .flag-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.2rem 0.5rem; }
  .chk {
    display: inline-flex; align-items: center; gap: 0.25rem;
    font-size: 0.8rem; color: var(--ink-soft); cursor: pointer;
  }
  .sel { font-size: 0.8rem; }
  .num { width: 56px; text-align: center; }
  .rm {
    margin-left: auto; border: none; background: none; cursor: pointer;
    font-size: 1rem; line-height: 1; color: var(--ink-soft);
  }
  .rm:hover { color: var(--danger); }
</style>
