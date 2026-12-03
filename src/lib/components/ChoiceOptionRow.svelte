<script lang="ts">
  /** Eine Option einer Zweigwahl; eingeklappt eine Zeile mit allem, was sie bewirkt. */
  import { featureGrantSchema } from '$lib/schemas/grants';
  import type { CastingGrant } from '$lib/schemas/casting';
  import type { CastingOps } from './DeclarationEditForm.svelte';
  import { type ChoiceOption } from '$lib/schemas/featureChoice';
  import { isEmptyFeatureGrant } from '$lib/services/declaration/grants';
  import { optionChips, prerequisiteText, quotasForPick } from '$lib/services/declarationSummary';
  import { confirmAction } from '$lib/platform/confirmDialog';
  import FeatureGrantEditForm from './FeatureGrantEditForm.svelte';
  import OptionQuotaEditForm from './OptionQuotaEditForm.svelte';
  import SummaryChips from './ui/SummaryChips.svelte';

  let {
    option = $bindable<ChoiceOption>(),
    index,
    last,
    open,
    pool,
    casting,
    scope,
    onchange,
    ontoggle,
    onmove,
    onremove,
    onrename,
    castingOps,
    siblings = [],
  }: {
    option: ChoiceOption;
    index: number;
    last: boolean;
    open: boolean;
    /** `prerequisite` gibt es nur im Options-Pool. */
    pool: boolean;
    casting: CastingGrant | undefined;
    scope: 'full' | 'skills';
    onchange: () => void;
    ontoggle: () => void;
    onmove: (delta: number) => void;
    onremove: () => void;
    /** Der Wert ist der Schlüssel von `when.pick` und `prerequisite.options` — beide ziehen mit. */
    onrename: (from: string, to: string) => void;
    castingOps: CastingOps | undefined;
    /** Werte der übrigen Optionen derselben Wahl — mögliche Voraussetzungen. */
    siblings?: { value: string; label: string }[];
  } = $props();

  let valueBeforeEdit = '';

  function onValueInput() {
    onrename(valueBeforeEdit, option.value);
    valueBeforeEdit = option.value;
    onchange();
  }

  /** Richtwert: die Zeile landet so auf dem Charakterbogen. */
  const HELP_MAX = 60;

  const mark = () => onchange();
  const prereq = $derived(prerequisiteText(option.prerequisite));
  const quotas = $derived(quotasForPick(casting, option.value));
  const chips = $derived(open ? [] : optionChips(option, casting));

  // EIN Zauber je Zeile statt einer Komma-Liste: `optionSpellsUpTo` vereinigt Zeilen gleicher
  // Stufe, und ein Textfeld ohne Trennzeichen-Parsing braucht keinen lokalen Zustand.
  function addSpellRow() {
    option.spells = [...option.spells, { level: 1, names: [''] }];
    onchange();
  }

  function removeSpellRow(i: number) {
    option.spells = option.spells.filter((_, idx) => idx !== i);
    onchange();
  }

  // An/aus statt Dauer-Block: eine Option ohne `grants` ist eine ohne mechanische Wirkung
  // (Drachenabstammung — die Farbe ist Bogenwert, kein Grant).
  async function toggleGrants(e: Event) {
    const box = e.target as HTMLInputElement;
    if (!box.checked && option.grants && !isEmptyFeatureGrant(option.grants)) {
      const ok = await confirmAction({
        title: 'Mechanik entfernen',
        message: `„${option.labelDe || option.value}" verliert damit alle eingetragene Mechanik.`,
        confirmLabel: 'Entfernen',
        danger: true,
      });
      if (!ok) {
        box.checked = true;
        return;
      }
    }
    option.grants = box.checked ? featureGrantSchema.parse({}) : undefined;
    onchange();
  }

  // Stufe 1 ohne Pflicht-Optionen ist dasselbe wie keine Voraussetzung — dann fehlt das Feld.
  function setPrerequisite(level: number, options: string[]) {
    option.prerequisite = level > 1 || options.length ? { level, options } : undefined;
    onchange();
  }
  const siblingLabel = (value: string) => siblings.find((s) => s.value === value)?.label || value;
  const setPrereqLevel = (level: number) =>
    setPrerequisite(Number.isFinite(level) ? Math.min(20, Math.max(1, level)) : 1, option.prerequisite?.options ?? []);
  function togglePrereqOption(value: string, on: boolean) {
    const current = option.prerequisite?.options ?? [];
    setPrerequisite(option.prerequisite?.level ?? 1, on ? [...current, value] : current.filter((x) => x !== value));
  }
</script>

<div class="opt-row" class:open>
  <div class="opt-line">
    <button type="button" class="opt-toggle" onclick={ontoggle} title={open ? 'Zuklappen' : 'Aufklappen'} aria-expanded={open}>
      {open ? '▾' : '▸'}
    </button>
    <span class="opt-idx">{index + 1}</span>
    {#if open}
      <input class="ef opt-value" bind:value={option.value} onfocus={() => (valueBeforeEdit = option.value)}
        oninput={onValueInput} placeholder="Wert (EN), z.B. Warden" />
      <input class="ef opt-label" bind:value={option.labelDe} oninput={mark} placeholder="Anzeige (DE), Zitat" />
    {:else}
      <button type="button" class="opt-head" onclick={ontoggle}>
        <span class="opt-label-ro">{option.labelDe || '—'}</span>
        <span class="opt-value-ro">{option.value}</span>
        {#if prereq}<span class="opt-prereq">{prereq}</span>{/if}
      </button>
    {/if}
    <button class="opt-move" disabled={index === 0} onclick={() => onmove(-1)} title="nach oben">↑</button>
    <button class="opt-move" disabled={last} onclick={() => onmove(1)} title="nach unten">↓</button>
    <button class="opt-del" onclick={onremove} title="Option entfernen">×</button>
  </div>

  {#if !open}
    {#if chips.length}<div class="opt-chips"><SummaryChips {chips} /></div>{/if}
  {:else}
    <label class="lbl-block">
      <span class="lbl-line">
        Konsequenz (DE, für den Bogen)
        <span class="count" class:over={option.helpDe.length > HELP_MAX}>{option.helpDe.length}/{HELP_MAX}</span>
      </span>
      <input class="ef" bind:value={option.helpDe} oninput={mark} placeholder="z.B. Übung mit Kriegswaffen, mittlere Rüstung" />
    </label>

    {#if pool}
      <div class="prereq">
        <label class="lbl-inline">Voraussetzung: ab Stufe
          <input class="ef num" type="number" min="1" max="20" value={option.prerequisite?.level ?? 1}
            oninput={(e) => setPrereqLevel((e.target as HTMLInputElement).valueAsNumber)} />
        </label>
        {#if siblings.length}
          <span class="prereq-opts">
            <span class="ro-label">erfordert</span>
            {#each option.prerequisite?.options ?? [] as s}
              <span class="req">{siblingLabel(s)}<button type="button" onclick={() => togglePrereqOption(s, false)} title="Entfernen">×</button></span>
            {/each}
            <select class="ef req-add" value="" onchange={(e) => { const sel = e.target as HTMLSelectElement; if (sel.value) togglePrereqOption(sel.value, true); sel.value = ''; }}>
              <option value="">+ Option …</option>
              {#each siblings.filter((s) => !option.prerequisite?.options.includes(s.value)) as s}<option value={s.value}>{s.label || s.value}</option>{/each}
            </select>
          </span>
        {/if}
      </div>
    {/if}

    <!-- Benannte Zauber DIESER Option (Elfenabstammung 1/3/5). Nicht `grantsSpells`: das
         zeigt auf eine Tabelle im desc des Trägers, den alle Zweige teilen. -->
    {#each option.spells as row, ri}
      <div class="spell-row">
        <label class="lbl-inline">ab Stufe
          <input class="ef num" type="number" min="1" max="20" bind:value={row.level} oninput={mark} />
        </label>
        <input class="ef spell-name" bind:value={row.names[0]} oninput={mark} placeholder="Zauber (EN), z.B. Misty Step" />
        <button class="opt-del" onclick={() => removeSpellRow(ri)} title="Zauberzeile entfernen">×</button>
      </div>
    {/each}
    <button class="add-spell" onclick={addSpellRow}>+ Zauber je Stufe</button>

    {#if castingOps}
      {#each quotas as q (q.id)}
        <OptionQuotaEditForm quota={q} onupdate={(next) => castingOps.update(q.id, next)} onremove={() => castingOps.remove(q.id)} />
      {/each}
      <button class="add-spell" onclick={() => castingOps.add(option.value)} disabled={!option.value}
      title={option.value ? 'Zauber, den diese Option zu wirken erlaubt (mit Wirkweg)' : 'Erst den Wert (EN) eintragen'}>
      + Zauberwirken für diese Option
      </button>
    {/if}

    <label class="chk" class:off={!option.grants}>
      <input type="checkbox" checked={!!option.grants} onchange={toggleGrants} />
      Gewährt Mechanik
      {#if option.grants && isEmptyFeatureGrant(option.grants) && !quotas.length && !option.spells.length}
        <span class="warn">— noch nichts eingetragen</span>
      {/if}
    </label>

    {#if option.grants}
      <div class="opt-grant">
        <FeatureGrantEditForm bind:grant={option.grants} {scope} {onchange} />
      </div>
    {/if}
  {/if}
</div>

<style>
  .ef { width: 100%; }

  .opt-row {
    display: flex; flex-direction: column; gap: 0.2rem;
    border-left: 2px solid var(--surface); padding: 0.2rem 0 0.25rem 0.4rem;
  }
  .opt-row.open { border-left-color: var(--mef-accent, var(--arcane)); padding-bottom: 0.5rem; }
  .opt-line { display: flex; align-items: center; gap: 0.3rem; }
  .opt-idx { font-size: 0.7rem; color: var(--ink-muted); width: 1.2rem; flex-shrink: 0; }
  .opt-value { flex: 1; font-style: italic; color: var(--ink-soft); }
  .opt-label { flex: 1; font-weight: 600; }

  .opt-head {
    flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 0.5rem;
    background: none; border: none; padding: 0.1rem 0; cursor: pointer; text-align: left;
    font-family: inherit; color: var(--ink);
  }
  .opt-label-ro { font-weight: 600; font-size: 0.85rem; white-space: nowrap; }
  .opt-value-ro {
    font-style: italic; color: var(--ink-muted); font-size: 0.78rem;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0;
  }
  .opt-prereq { font-size: 0.72rem; color: var(--gold); margin-left: auto; white-space: nowrap; }
  .opt-chips { padding-left: 2.6rem; }

  .opt-toggle, .opt-move, .opt-del {
    background: none; border: none; color: var(--ink-muted); cursor: pointer;
    font-size: 0.9rem; line-height: 1; flex-shrink: 0; padding: 0 0.15rem;
  }
  .opt-move:disabled { opacity: 0.3; cursor: default; }
  .opt-toggle:hover, .opt-move:hover:not(:disabled) { color: var(--mef-accent, var(--arcane)); }
  .opt-del { font-size: 1.1rem; }
  .opt-del:hover { color: var(--danger); }

  .lbl-block {
    display: flex; flex-direction: column; gap: 0.1rem;
    font-size: 0.78rem; color: var(--ink-soft);
  }
  .lbl-line { display: flex; align-items: baseline; gap: 0.4rem; }
  .count { font-size: 0.68rem; color: var(--ink-muted); }
  .count.over { color: var(--danger); }

  .prereq { display: flex; flex-wrap: wrap; align-items: center; gap: 0.3rem 0.8rem; font-size: 0.78rem; }
  .prereq-opts { display: flex; flex-wrap: wrap; align-items: center; gap: 0.15rem 0.6rem; }
  .req { display: inline-flex; align-items: center; gap: 0.15rem; padding: 0 0.1rem 0 0.4rem; border: 1px solid var(--border); border-radius: 3px; font-size: 0.75rem; }
  .req button { background: none; border: none; cursor: pointer; color: var(--ink-muted); }
  .req-add { width: auto; font-size: 0.75rem; }
  .ro-label { font-weight: 600; }

  .chk {
    display: inline-flex; align-items: center; gap: 0.25rem;
    font-size: 0.78rem; color: var(--ink-soft); cursor: pointer; margin-top: 0.25rem;
  }
  .chk.off { color: var(--ink-muted); opacity: 0.7; }
  .warn { color: var(--danger); font-style: italic; }

  .opt-grant { border-left: 1px dashed var(--border); padding-left: 0.5rem; margin-top: 0.1rem; }

  .spell-row { display: flex; align-items: center; gap: 0.4rem; margin-top: 0.15rem; }
  .lbl-inline { gap: 0.25rem; font-size: 0.75rem; flex-shrink: 0; }
  .num { width: 48px; text-align: center; }
  .spell-name { flex: 1; }

  .add-spell {
    align-self: flex-start; background: var(--surface); border: 1px solid var(--border);
    border-radius: 4px; color: var(--ink-soft); cursor: pointer;
    font-family: inherit; font-size: 0.72rem; padding: 0.2rem 0.55rem; margin-top: 0.15rem;
  }
  .add-spell:disabled { opacity: 0.5; cursor: default; }
  .add-spell:hover:not(:disabled) { border-color: var(--mef-accent, var(--arcane)); color: var(--mef-accent, var(--arcane)); }
</style>
