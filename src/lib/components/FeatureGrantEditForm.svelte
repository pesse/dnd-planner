<script lang="ts">
  /**
   * Editor der unbedingten Mechanik einer Deklaration; die Übungen übernimmt
   * `ProficiencyGrantEditForm`, es ist dieselbe Form wie an Klasse und Hintergrund.
   *
   * „Gewährt überhaupt etwas?" gehört NICHT hierher — das ist die Unterscheidung zwischen
   * fehlendem Feld („nie angesehen") und `{}` („geprüft"), die nur der Aufrufer treffen
   * kann. Diese Komponente bekommt immer ein vorhandenes Objekt.
   */
  import { MONSTER_SIZES, MONSTER_SIZE_KEYS, type MonsterSize } from '$lib/schemas/vocabulary';
  import { ABILITY_LABEL_BY_NAME, ABILITY_NAMES, type AbilityName } from '$lib/schemas/abilities';
  import { type FeatureGrant } from '$lib/schemas/grants';
  import { characterPropertyLabelDe } from '$lib/services/characterProperties';
  import { featureGrantSchema } from '$lib/schemas/grants';
  import { filledGrantFields } from '$lib/services/declaration/grants';
  import { GRANT_FIELD_DE } from '$lib/services/declarationSummary';
  import ProficiencyGrantEditForm from './ProficiencyGrantEditForm.svelte';
  import JsonFieldEditor from './ui/JsonFieldEditor.svelte';

  let {
    grant = $bindable<FeatureGrant>(),
    scope = 'full',
    onchange = () => void 0,
  }: {
    grant: FeatureGrant;
    scope?: 'full' | 'skills';
    onchange?: () => void;
  } = $props();

  function mark() {
    onchange();
  }

  /** Über `keyof FeatureGrant` total: ein neues Feld ohne Formular landet im JSON-Block statt im Nichts. */
  const HAS_FORM: { [K in keyof FeatureGrant]-?: boolean } = {
    proficiencies: true, abilities: true, extraCantrips: true, extraPreparedCount: true,
    perLevel: true, hpMaxBonus: true, halfProficiencySkills: true, properties: true,
    languages: false, armorClass: false, attack: false, savingThrow: false, aura: false,
    defenses: false, speeds: false, senses: false, initiative: false, checks: false,
    criticalHit: false, attunementLimit: false,
  };
  const JSON_FIELDS = (Object.keys(HAS_FORM) as (keyof FeatureGrant)[]).filter((k) => !HAS_FORM[k]);
  const jsonSchema = featureGrantSchema.pick(
    Object.fromEntries(JSON_FIELDS.map((k) => [k, true])) as { [K in keyof FeatureGrant]?: true },
  );

  const jsonFilled = $derived(filledGrantFields(grant).filter((k) => !HAS_FORM[k]));
  // Nur belegte Felder: die übrigen füllt das Schema beim Übernehmen mit ihrer Vorgabe.
  const jsonValue = $derived(Object.fromEntries(jsonFilled.map((k) => [k, grant[k]])));

  function applyJson(parsed: Partial<FeatureGrant>) {
    for (const k of JSON_FIELDS) (grant as Record<string, unknown>)[k] = parsed[k];
    onchange();
  }

  // Leere Auswahl heißt „legt die Eigenschaft nicht fest" — das Feld verschwindet dann, statt
  // einen Wert vorzutäuschen (dieselbe Unterscheidung wie fehlendes `grants` gegen `{}`).
  function setSize(value: string) {
    grant.properties.size = value ? (value as MonsterSize) : undefined;
    onchange();
  }

  function setSpeed(value: string) {
    const feet = parseInt(value, 10);
    grant.properties.speedFeet = Number.isFinite(feet) && feet > 0 ? feet : undefined;
    onchange();
  }

  const amountOf = (ability: AbilityName): number =>
    grant.abilities.find((a) => a.ability === ability)?.amount ?? 0;

  // EINE Grenze für alle sechs: der Regeltext nennt sie je Merkmal, nicht je Attribut.
  const abilityMax = $derived(grant.abilities[0]?.max ?? 20);

  function setAmount(ability: AbilityName, value: string) {
    const amount = Math.max(0, parseInt(value, 10) || 0);
    const kept = grant.abilities.filter((a) => a.ability !== ability);
    const next = amount ? [...kept, { ability, amount, max: abilityMax }] : kept;
    grant.abilities = next.sort((a, b) => ABILITY_NAMES.indexOf(a.ability) - ABILITY_NAMES.indexOf(b.ability));
    onchange();
  }

  function setAbilityMax(value: string) {
    const max = Math.max(1, parseInt(value, 10) || 20);
    grant.abilities = grant.abilities.map((a) => ({ ...a, max }));
    onchange();
  }
</script>

<div class="grant-block">
  <div class="num-row">
    <label class="lbl-inline" title="Zusätzlich FREI wählbare Zaubertricks">Zaubertricks +
      <input class="ef num" type="number" min="0" bind:value={grant.extraCantrips} oninput={mark} />
    </label>
    <label class="lbl-inline" title="Zusätzlich vorbereitbare Zauber über die Stufentabelle hinaus">Vorbereitet +
      <input class="ef num" type="number" min="0" bind:value={grant.extraPreparedCount} oninput={mark} />
    </label>
    <label class="lbl-inline" title="Zunahme des TP-Maximums JE Charakterstufe (Zwergische Zähigkeit +1, Zäh +2)">TP je Stufe +
      <input class="ef num" type="number" min="0" bind:value={grant.perLevel.hpMax} oninput={mark} />
    </label>
    <label class="lbl-inline" title="Fester Zuschlag zum TP-Maximum, einmal statt je Stufe (Gabe der Standhaftigkeit +40)">TP +
      <input class="ef num" type="number" min="0" bind:value={grant.hpMaxBonus} oninput={mark} />
    </label>
    <label class="lbl-inline" title="Halber Übungsbonus auf Fertigkeitswürfe ohne Übung">
      <input type="checkbox" bind:checked={grant.halfProficiencySkills} onchange={mark} /> Alleskönner
    </label>
  </div>

  <div class="sub-title">Grundeigenschaften</div>
  <div class="num-row">
    <label class="lbl-inline" title="Größenkategorie, die dieses Merkmal FESTLEGT. Zur Wahl gestellt wird sie über „Gewährt Wahl“ → Grundeigenschaft.">
      {characterPropertyLabelDe('size')}
      <select class="ef sel" value={grant.properties.size ?? ''} onchange={(e) => setSize((e.target as HTMLSelectElement).value)}>
        <option value="">—</option>
        {#each MONSTER_SIZE_KEYS as size}
          <option value={size}>{MONSTER_SIZES[size]}</option>
        {/each}
      </select>
    </label>
    <label class="lbl-inline" title="Grundbewegungsrate in Fuß (Regeltext-Einheit); der Bogen zeigt Meter.">
      {characterPropertyLabelDe('speedFeet')} (ft)
      <input
        class="ef num" type="number" min="0" step="5"
        value={grant.properties.speedFeet ?? ''}
        oninput={(e) => setSpeed((e.target as HTMLInputElement).value)}
      />
    </label>
  </div>

  <div class="sub-title">Attributserhöhung</div>
  <div class="num-row">
    {#each ABILITY_NAMES as ability}
      <label class="lbl-inline">{ABILITY_LABEL_BY_NAME[ability]} +
        <input
          class="ef num" type="number" min="0"
          value={amountOf(ability)}
          oninput={(e) => setAmount(ability, (e.target as HTMLInputElement).value)}
        />
      </label>
    {/each}
    <label class="lbl-inline" title="Obergrenze aus dem Regeltext; Epische Segen nennen 30.">Höchstens
      <input
        class="ef num" type="number" min="1"
        value={abilityMax}
        oninput={(e) => setAbilityMax((e.target as HTMLInputElement).value)}
      />
    </label>
  </div>

  <div class="sub-title">Übungen</div>
  <ProficiencyGrantEditForm bind:grant={grant.proficiencies} {scope} {onchange} />

  <div class="sub-title">Weitere Effekte</div>
  <div class="more">
    {#if jsonFilled.length}
      {jsonFilled.map((k) => GRANT_FIELD_DE[k]).join(' · ')}
    {:else}
      <span class="none">keine — Schlüssel: {JSON_FIELDS.join(', ')}</span>
    {/if}
  </div>
  <JsonFieldEditor label="Weitere Effekte als JSON bearbeiten" value={jsonValue} schema={jsonSchema} onapply={applyJson} />
</div>

<style>
  .num { width: 56px; text-align: center; }
  .more { font-size: 0.8rem; color: var(--green); }
  .none { color: var(--ink-muted); font-style: italic; font-size: 0.75rem; }

  .grant-block { display: flex; flex-direction: column; gap: 0.3rem; }
  .num-row { display: flex; flex-wrap: wrap; gap: 0.7rem; }
  .sub-title {
    font-size: 0.78rem; font-weight: 700; color: var(--ink-soft);
    text-transform: uppercase; letter-spacing: 0.04em; margin-top: 0.45rem;
  }
</style>
