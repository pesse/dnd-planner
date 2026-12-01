<script lang="ts">
  /**
   * Editor der unbedingten Mechanik einer Deklaration: nur die belegten Effekte, weitere über
   * „+ Effekt". Die Übungen übernimmt `ProficiencyGrantEditForm`, dieselbe Form wie an Klasse
   * und Hintergrund.
   *
   * „Gewährt überhaupt etwas?" gehört NICHT hierher — das ist die Unterscheidung zwischen
   * fehlendem Feld („nie angesehen") und `{}` („geprüft"), die nur der Aufrufer treffen
   * kann. Diese Komponente bekommt immer ein vorhandenes Objekt.
   */
  import { SvelteSet } from 'svelte/reactivity';
  import type { ZodType } from 'zod';
  import { MONSTER_SIZES, MONSTER_SIZE_KEYS, type MonsterSize } from '$lib/schemas/vocabulary';
  import { ABILITY_LABEL_BY_NAME, ABILITY_NAMES, type AbilityName } from '$lib/schemas/abilities';
  import { featureGrantSchema, type FeatureGrant } from '$lib/schemas/grants';
  import { characterPropertyLabelDe } from '$lib/services/characterProperties';
  import { EFFECT_GROUPS, clearGroup, filledGroups, type EffectGroup, type GroupId } from './featureGrant/effectGroups';
  import ProficiencyGrantEditForm from './ProficiencyGrantEditForm.svelte';
  import SchemaField from './schemaForm/SchemaField.svelte';
  import { initialValue, nodeOf, unwrap } from './schemaForm/introspect';

  let {
    grant = $bindable<FeatureGrant>(),
    scope = 'full',
    onchange = () => void 0,
  }: {
    grant: FeatureGrant;
    scope?: 'full' | 'skills';
    onchange?: () => void;
  } = $props();

  const mark = () => onchange();

  /** Hinzugefügt, aber noch leer — bliebe sonst nach dem ersten Klick unsichtbar. */
  const added = new SvelteSet<GroupId>();
  const visible = $derived.by(() => {
    const filled = filledGroups(grant);
    return EFFECT_GROUPS.filter((g) => filled.has(g.id) || added.has(g.id));
  });
  const addable = $derived(EFFECT_GROUPS.filter((g) => !visible.includes(g)));

  function addGroup(e: Event) {
    const select = e.target as HTMLSelectElement;
    const group = EFFECT_GROUPS.find((g) => g.id === select.value);
    if (group) {
      added.add(group.id);
      if (group.json) startJsonGroup(group);
    }
    select.value = '';
  }

  function removeGroup(group: EffectGroup) {
    clearGroup(grant, group);
    added.delete(group.id);
    onchange();
  }

  const fieldSchema = (group: EffectGroup) => featureGrantSchema.shape[group.fields[0]] as unknown as ZodType<unknown>;

  /** Ein neuer Listen-Effekt beginnt mit einem Eintrag, sonst stünde nur „+ hinzufügen" da. */
  function startJsonGroup(group: EffectGroup) {
    const field = group.fields[0];
    const node = nodeOf(unwrap(fieldSchema(group)).inner);
    const current = (grant as Record<string, unknown>)[field];
    if (node.kind === 'array' && !(current as unknown[] | undefined)?.length) applyField(group, [initialValue(node.item)]);
    else if (node.kind === 'object' && current === undefined) applyField(group, initialValue(fieldSchema(group)));
  }

  function applyField(group: EffectGroup, value: unknown) {
    (grant as Record<string, unknown>)[group.fields[0]] = value;
    onchange();
  }

  // Leere Auswahl heißt „legt die Eigenschaft nicht fest" — das Feld verschwindet dann, statt
  // einen Wert vorzutäuschen (dieselbe Unterscheidung wie fehlendes `grants` gegen `{}`).
  function setSize(value: string) {
    grant.properties.size = value ? (value as MonsterSize) : undefined;
    onchange();
  }

  const positiveOrUndefined = (value: string, min: number): number | undefined => {
    const n = parseInt(value, 10);
    return Number.isFinite(n) && n >= min ? n : undefined;
  };

  function setSpeed(value: string) {
    grant.properties.speedFeet = positiveOrUndefined(value, 1);
    onchange();
  }

  function setCritical(value: string) {
    grant.criticalHit = positiveOrUndefined(value, 2);
    onchange();
  }

  function setAttunement(value: string) {
    grant.attunementLimit = positiveOrUndefined(value, 4);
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

  // DEUTSCH: Sprachen haben kein Vokabular, der Wert steht so auf dem Bogen.
  let languagesText = $state(grant.languages.join('; '));

  function onLanguagesInput() {
    grant.languages = languagesText.split(';').map((s) => s.trim()).filter(Boolean);
    onchange();
  }
</script>

<div class="grant-block">
  {#each visible as group (group.id)}
    <div class="effect">
      <div class="effect-head">
        <span class="effect-title">{group.label}</span>
        <button type="button" class="effect-del" onclick={() => removeGroup(group)} title="Effekt entfernen">×</button>
      </div>

      {#if group.json}
        <SchemaField schema={fieldSchema(group)} title={group.label} value={grant[group.fields[0]]} onchange={(v) => applyField(group, v)} />
      {:else if group.id === 'proficiencies'}
        <ProficiencyGrantEditForm bind:grant={grant.proficiencies} {scope} {onchange} />
      {:else if group.id === 'languages'}
        <input class="ef" bind:value={languagesText} oninput={onLanguagesInput} placeholder="Deutsch, Semikolon-getrennt — z.B. Druidisch; Elfisch" />
      {:else if group.id === 'abilities'}
        <div class="num-row">
          {#each ABILITY_NAMES as ability}
            <label class="lbl-inline">{ABILITY_LABEL_BY_NAME[ability]} +
              <input class="ef num" type="number" min="0" value={amountOf(ability)}
                oninput={(e) => setAmount(ability, (e.target as HTMLInputElement).value)} />
            </label>
          {/each}
          <label class="lbl-inline" title="Obergrenze aus dem Regeltext; Epische Segen nennen 30.">Höchstens
            <input class="ef num" type="number" min="1" value={abilityMax}
              oninput={(e) => setAbilityMax((e.target as HTMLInputElement).value)} />
          </label>
        </div>
      {:else if group.id === 'spells'}
        <div class="num-row">
          <label class="lbl-inline" title="Zusätzlich FREI wählbare Zaubertricks">Zaubertricks +
            <input class="ef num" type="number" min="0" bind:value={grant.extraCantrips} oninput={mark} />
          </label>
          <label class="lbl-inline" title="Zusätzlich vorbereitbare Zauber über die Stufentabelle hinaus">Vorbereitet +
            <input class="ef num" type="number" min="0" bind:value={grant.extraPreparedCount} oninput={mark} />
          </label>
        </div>
      {:else if group.id === 'hp'}
        <div class="num-row">
          <label class="lbl-inline" title="Zunahme des TP-Maximums JE Charakterstufe (Zwergische Zähigkeit +1, Zäh +2)">TP je Stufe +
            <input class="ef num" type="number" min="0" bind:value={grant.perLevel.hpMax} oninput={mark} />
          </label>
          <label class="lbl-inline" title="Fester Zuschlag zum TP-Maximum, einmal statt je Stufe (Gabe der Standhaftigkeit +40)">TP +
            <input class="ef num" type="number" min="0" bind:value={grant.hpMaxBonus} oninput={mark} />
          </label>
        </div>
      {:else if group.id === 'halfProficiencySkills'}
        <label class="lbl-inline">
          <input type="checkbox" bind:checked={grant.halfProficiencySkills} onchange={mark} />
          Halber Übungsbonus auf Fertigkeitswürfe ohne Übung
        </label>
      {:else if group.id === 'properties'}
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
            <input class="ef num" type="number" min="0" step="5" value={grant.properties.speedFeet ?? ''}
              oninput={(e) => setSpeed((e.target as HTMLInputElement).value)} />
          </label>
        </div>
      {:else if group.id === 'criticalHit'}
        <label class="lbl-inline" title="Kleinster W20-Wurf, der kritisch trifft (Verbesserter kritischer Treffer: 19)">Kritisch ab
          <input class="ef num" type="number" min="2" max="19" value={grant.criticalHit ?? ''}
            oninput={(e) => setCritical((e.target as HTMLInputElement).value)} />
        </label>
      {:else if group.id === 'attunementLimit'}
        <label class="lbl-inline" title="Wie viele magische Gegenstände zugleich eingestimmt sein dürfen, statt drei">Einstimmungen
          <input class="ef num" type="number" min="4" value={grant.attunementLimit ?? ''}
            oninput={(e) => setAttunement((e.target as HTMLInputElement).value)} />
        </label>
      {/if}
    </div>
  {/each}

  {#if addable.length}
    <select class="ef add-effect" onchange={addGroup}>
      <option value="">+ Effekt hinzufügen …</option>
      {#each addable as group}
        <option value={group.id}>{group.label}{group.json ? ' (JSON)' : ''}</option>
      {/each}
    </select>
  {/if}
</div>

<style>
  .num { width: 56px; text-align: center; }

  .grant-block { display: flex; flex-direction: column; gap: 0.35rem; }
  .num-row { display: flex; flex-wrap: wrap; gap: 0.7rem; }

  .effect {
    border: 1px solid var(--surface); border-radius: 4px;
    padding: 0.3rem 0.5rem 0.45rem; background: var(--bg-raised);
    display: flex; flex-direction: column; gap: 0.25rem;
  }
  .effect-head { display: flex; align-items: center; }
  .effect-title {
    font-size: 0.75rem; font-weight: 700; color: var(--ink-soft);
    text-transform: uppercase; letter-spacing: 0.04em;
  }
  .effect-del {
    margin-left: auto; background: none; border: none; cursor: pointer;
    color: var(--ink-muted); font-size: 1rem; line-height: 1;
  }
  .effect-del:hover { color: var(--danger); }

  .add-effect { align-self: flex-start; width: auto; font-size: 0.78rem; cursor: pointer; color: var(--ink-soft); }
</style>
