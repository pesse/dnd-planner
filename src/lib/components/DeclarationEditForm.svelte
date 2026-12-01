<script module lang="ts">
  import { type FeatureChoiceGrant } from '$lib/schemas/featureChoice';
  import { type FeatureGrant, type SpellGrant } from '$lib/schemas/grants';
  import { type CastingGrant, type Quota } from '$lib/schemas/casting';
  import { type ResourceGrant } from '$lib/schemas/resource';
  export { kindOptions, type DeclarationCarrier } from './FeatureChoiceEditForm.svelte';

  /** Änderungen am Zauberwirken, die von einer Option ausgehen; geschrieben wird nur hier. */
  export interface CastingOps {
    add(pick: string): void;
    remove(id: string): void;
    rename(from: string, to: string): void;
    update(id: string, next: Quota): void;
  }

  export interface DeclarationTarget {
    grants?: FeatureGrant;
    grantsChoice?: FeatureChoiceGrant[];
    grantsSpells?: SpellGrant;
    grantsCasting?: CastingGrant;
    grantsResource?: ResourceGrant;
    grantsSubclass?: true;
    aiInterpretsRest?: boolean;
    sheetNoteDe?: string;
  }
</script>

<script lang="ts">
  /**
   * Editor der Deklarationen eines Merkmals (`featureDeclarationFields`); `kinds` ist
   * das einzige, was Klassenmerkmal, Trait und Talent unterschiedlich übergeben.
   *
   * Jede Checkbox schaltet zwischen FEHLENDEM Feld („nie angesehen", läuft weiter über die
   * KI-Kette) und geparstem Default („geprüft") — diese Unterscheidung darf die UI nicht
   * einebnen, sonst geht jede Abdeckungslücke still verloren. Bei den Wahlen ist die leere
   * LISTE die geprüfte Form.
   */
  import { featureGrantSchema, spellGrantSchema } from '$lib/schemas/grants';
  import { castingGrantSchema, quotaSchema } from '$lib/schemas/casting';
  import { resourceGrantSchema } from '$lib/schemas/resource';
  import { isEmptyFeatureGrant } from '$lib/services/declaration/grants';
  import { castingChips, resourceChips } from '$lib/services/declarationSummary';
  import { confirmAction } from '$lib/stores/confirmDialog';
  import SchemaField from './schemaForm/SchemaField.svelte';
  import SummaryChips from './ui/SummaryChips.svelte';
  import FeatureChoiceEditForm, { DEFAULT_CHOICE_KIND, newChoice, type DeclarationCarrier } from './FeatureChoiceEditForm.svelte';
  import FeatureGrantEditForm from './FeatureGrantEditForm.svelte';

  let {
    feature = $bindable<DeclarationTarget>(),
    carrier = 'feature',
    scope = 'full',
    onchange = () => void 0,
  }: {
    feature: DeclarationTarget;
    carrier?: DeclarationCarrier;
    scope?: 'full' | 'skills';
    onchange?: () => void;
  } = $props();

  const emptyChoice = () => newChoice({ kind: DEFAULT_CHOICE_KIND, options: [] });

  /** Abwählen löscht, was darin steht — bei Inhalt erst nach Rückfrage. */
  async function mayDrop(box: HTMLInputElement, filled: boolean, what: string): Promise<boolean> {
    if (box.checked || !filled) return true;
    const ok = await confirmAction({
      title: `${what} entfernen`,
      message: `Alles, was unter „${what}" eingetragen ist, geht dabei verloren.`,
      confirmLabel: 'Entfernen',
      danger: true,
    });
    if (!ok) box.checked = true;
    return ok;
  }

  const checkbox = (e: Event) => e.target as HTMLInputElement;

  async function toggleChoice(e: Event) {
    const box = checkbox(e);
    if (!(await mayDrop(box, !!feature.grantsChoice?.length, 'Gewährt Wahl'))) return;
    feature.grantsChoice = box.checked ? [emptyChoice()] : undefined;
    onchange();
  }
  const addChoice = () => {
    feature.grantsChoice = [...(feature.grantsChoice ?? []), emptyChoice()];
    onchange();
  };
  const removeChoice = (i: number) => {
    feature.grantsChoice = (feature.grantsChoice ?? []).filter((_, j) => j !== i);
    onchange();
  };
  async function toggleGrants(e: Event) {
    const box = checkbox(e);
    if (!(await mayDrop(box, !!feature.grants && !isEmptyFeatureGrant(feature.grants), 'Gewährt Mechanik'))) return;
    feature.grants = box.checked ? featureGrantSchema.parse({}) : undefined;
    onchange();
  }
  const toggleSpells = (on: boolean) => {
    feature.grantsSpells = on ? spellGrantSchema.parse({ kind: 'levelTable' }) : undefined;
    onchange();
  };
  async function toggleCasting(e: Event) {
    const box = checkbox(e);
    const c = feature.grantsCasting;
    if (!(await mayDrop(box, !!c && (c.quotas.length > 0 || c.patches.length > 0), 'Zauberwirken'))) return;
    feature.grantsCasting = box.checked ? castingGrantSchema.parse({}) : undefined;
    onchange();
  }
  async function toggleResource(e: Event) {
    const box = checkbox(e);
    const r = feature.grantsResource;
    if (!(await mayDrop(box, !!r && (r.pools.length > 0 || r.mods.length > 0), 'Vorräte'))) return;
    feature.grantsResource = box.checked ? resourceGrantSchema.parse({}) : undefined;
    onchange();
  }
  const toggleSubclass = (on: boolean) => {
    feature.grantsSubclass = on || undefined;
    onchange();
  };
  // Die Kurzbeschreibung ersetzt das alte Kennzeichen: beide sagen „das Merkmal bringt seine
  // Bogenzeile mit", aber nur sie legt den Wortlaut fest.
  function setSheetNote(text: string) {
    feature.sheetNoteDe = text.trim() ? text : undefined;
    if (feature.sheetNoteDe) feature.aiInterpretsRest = undefined;
    onchange();
  }
  const castingOps: CastingOps = {
    add(pick) {
      const c = (feature.grantsCasting ??= castingGrantSchema.parse({}));
      const base = `pick-${pick.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      let id = base;
      for (let n = 2; c.quotas.some((q) => q.id === id); n++) id = `${base}-${n}`;
      c.quotas = [...c.quotas, quotaSchema.parse({ id, when: { pick }, pool: { names: [] }, cast: [{ kind: 'at-will' }] })];
      onchange();
    },
    remove(id) {
      if (!feature.grantsCasting) return;
      feature.grantsCasting.quotas = feature.grantsCasting.quotas.filter((q) => q.id !== id);
      onchange();
    },
    rename(from, to) {
      for (const q of feature.grantsCasting?.quotas ?? []) if (q.when?.pick === from) q.when.pick = to;
    },
    update(id, next) {
      if (!feature.grantsCasting) return;
      feature.grantsCasting.quotas = feature.grantsCasting.quotas.map((q) => (q.id === id ? next : q));
      onchange();
    },
  };
  // Kontingente einer Option bearbeitet die Option selbst; hier stünden sie doppelt.
  const isOptionQuota = (q: CastingGrant['quotas'][number]) => !!q.when?.pick;
  const ownCasting = (c: CastingGrant): CastingGrant => ({ ...c, quotas: c.quotas.filter((q) => !isOptionQuota(q)) });
  function applyCasting(v: unknown) {
    const next = v as CastingGrant;
    const optionQuotas = feature.grantsCasting?.quotas.filter(isOptionQuota) ?? [];
    feature.grantsCasting = { ...next, quotas: [...next.quotas, ...optionQuotas] };
    onchange();
  }
  function applyResource(r: ResourceGrant) {
    feature.grantsResource = r;
    onchange();
  }
</script>

<div class="decl">
  <div class="row">
    <label class="lbl" class:off={!feature.grantsChoice}>
      <input type="checkbox" checked={!!feature.grantsChoice} onchange={toggleChoice} />
      Gewährt Wahl
    </label>
    {#if feature.grantsChoice}
      <button type="button" class="add" onclick={addChoice}>+ Wahl</button>
    {/if}
  </div>

  {#if feature.grantsChoice}
    {#each feature.grantsChoice as _, i (i)}
      <FeatureChoiceEditForm
        bind:grant={feature.grantsChoice[i]}
        {carrier}
        casting={feature.grantsCasting}
        {castingOps}
        {scope}
        {onchange}
        onremove={() => removeChoice(i)}
      />
    {/each}
    {#if !feature.grantsChoice.length}
      <span class="note">Geprüft: dieses Merkmal gewährt keine Wahl</span>
    {/if}
  {/if}

  <div class="row">
    <label class="lbl" class:off={!feature.grants}>
      <input type="checkbox" checked={!!feature.grants} onchange={toggleGrants} />
      Gewährt Mechanik
    </label>
    <label class="lbl" class:off={!feature.grantsSpells}>
      <input type="checkbox" checked={!!feature.grantsSpells} onchange={(e) => toggleSpells((e.target as HTMLInputElement).checked)} />
      Gewährt Zauberliste
    </label>
    {#if feature.grantsSpells}
      <span class="note">Die Zaubernamen stehen als Stufentabelle im Regeltext</span>
    {/if}
    {#if carrier === 'class'}
      <label class="lbl" class:off={!feature.grantsSubclass}>
        <input type="checkbox" checked={!!feature.grantsSubclass} onchange={(e) => toggleSubclass((e.target as HTMLInputElement).checked)} />
        Ist die Unterklassenwahl
      </label>
    {/if}
  </div>

  {#if feature.grants}
    <FeatureGrantEditForm bind:grant={feature.grants} {scope} {onchange} />
  {/if}

  <div class="row">
    <label class="lbl" class:off={!feature.grantsCasting}>
      <input type="checkbox" checked={!!feature.grantsCasting} onchange={toggleCasting} />
      Gewährt Zauberwirken
    </label>
    {#if feature.grantsCasting}<SummaryChips chips={castingChips(feature.grantsCasting)} />{/if}
  </div>
  {#if feature.grantsCasting}
    <div class="sub"><SchemaField schema={castingGrantSchema} value={ownCasting(feature.grantsCasting)} onchange={applyCasting} /></div>
  {/if}

  <div class="row">
    <label class="lbl" class:off={!feature.grantsResource}>
      <input type="checkbox" checked={!!feature.grantsResource} onchange={toggleResource} />
      Gewährt Vorräte
    </label>
    {#if feature.grantsResource}<SummaryChips chips={resourceChips(feature.grantsResource)} />{/if}
  </div>
  {#if feature.grantsResource}
    <div class="sub"><SchemaField schema={resourceGrantSchema} value={feature.grantsResource} onchange={(v) => applyResource(v as ResourceGrant)} /></div>
  {/if}

  <label class="note-block">
    <span class="lbl">Kurzbeschreibung für den Bogen (DE)</span>
    <input class="ef" value={feature.sheetNoteDe ?? ''} oninput={(e) => setSheetNote((e.target as HTMLInputElement).value)}
      placeholder="leer = erster Satz der Beschreibung" />
  </label>
</div>

<style>
  .decl { display: flex; flex-direction: column; gap: 0.35rem; }
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
  .lbl {
    display: inline-flex; align-items: center; gap: 0.3rem;
    font-size: 0.8rem; color: var(--ink-soft);
  }
  .lbl.off { opacity: 0.6; }
  .row :global(.chips) { flex: 1; }
  .sub { padding-left: 1.4rem; }
  .note-block { display: flex; flex-direction: column; gap: 0.15rem; margin-top: 0.2rem; }
  .note { font-size: 0.75rem; color: var(--ink-soft); font-style: italic; }
  .add {
    border: 1px solid var(--border); border-radius: 4px; background: none; cursor: pointer;
    font-size: 0.75rem; padding: 0.1rem 0.4rem; color: var(--ink-soft);
  }
</style>
