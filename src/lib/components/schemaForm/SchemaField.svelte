<script lang="ts">
  /**
   * Ein Formularfeld, abgeleitet aus seinem Zod-Schema — rekursiv bis zu Text, Zahl, Häkchen
   * und Auswahl. Immutabel: jede Änderung geht als neuer Wert an `onchange`.
   */
  import type { ZodType } from 'zod';
  import Self from './SchemaField.svelte';
  import { initialValue, nodeOf, switchVariant, unwrap, variantIndex } from './introspect';
  import Modal from '../ui/Modal.svelte';
  import { MULTILINE, RECORD_KEYS, fieldLabel, summaryOf, valueLabel, variantLabel } from './labels';

  let {
    schema,
    value,
    onchange,
    name = '',
    hide = [],
    popups = true,
    title = '',
  }: {
    schema: ZodType;
    value: unknown;
    onchange: (next: unknown) => void;
    /** Schlüssel im Elternobjekt; bestimmt die Beschriftung. */
    name?: string;
    /** Felder dieses Objekts, die woanders bearbeitet werden. */
    hide?: string[];
    /** Listeneinträge mit eigenen Feldern als Zeile, bearbeitet im Dialog; im Dialog selbst aus. */
    popups?: boolean;
    /** Name der Liste, wenn der Aufrufer die Überschrift selbst zeichnet (Effektgruppen). */
    title?: string;
  } = $props();

  let editing = $state<number | null>(null);

  const u = $derived(unwrap(schema));
  const node = $derived(nodeOf(u.inner));
  const label = $derived(name ? fieldLabel(name) : '');
  const listLabel = $derived(label || title);
  const compound = $derived(['object', 'array', 'record'].includes(node.kind) ||
    (node.kind === 'union' && !!node.discriminator));
  const obj = $derived((value ?? {}) as Record<string, unknown>);
  const list = $derived((Array.isArray(value) ? value : []) as unknown[]);

  function setField(key: string, next: unknown) {
    const copy = { ...obj };
    if (next === undefined) delete copy[key];
    else copy[key] = next;
    onchange(copy);
  }

  const setItem = (i: number, next: unknown) => onchange(list.map((x, j) => (j === i ? next : x)));
  const removeItem = (i: number) => onchange(list.filter((_, j) => j !== i));
  const toggleIn = (v: unknown, on: boolean) => {
    const next = on ? [...list, v] : list.filter((x) => x !== v);
    onchange(u.optional && !next.length ? undefined : next);
  };

  const entries = $derived(Object.entries(obj));
  function setEntry(i: number, key: string, next: unknown) {
    onchange(Object.fromEntries(entries.map(([k, v], j) => (j === i ? [key, next] : [k, v]))));
  }
  const removeEntry = (i: number) => onchange(Object.fromEntries(entries.filter((_, j) => j !== i)));

  function readNumber(e: Event) {
    const input = e.target as HTMLInputElement;
    if (input.value === '') { if (u.optional) onchange(undefined); return; }
    if (!Number.isNaN(input.valueAsNumber)) onchange(input.valueAsNumber);
  }
  function readText(e: Event) {
    const text = (e.target as HTMLInputElement).value;
    onchange(u.optional && text === '' ? undefined : text);
  }

  /** Kleine Zahlenbereiche (Zaubergrade 0–9) als Häkchenreihe. */
  const smallRange = (s: ZodType): number[] | null => {
    const n = nodeOf(unwrap(s).inner);
    if (n.kind !== 'number' || n.min === undefined || n.max === undefined || n.max - n.min > 10) return null;
    return Array.from({ length: n.max - n.min + 1 }, (_, i) => n.min! + i);
  };
  const itemNode = $derived(node.kind === 'array' ? nodeOf(unwrap(node.item).inner) : null);
  const checkValues = $derived(
    node.kind !== 'array' ? null : itemNode?.kind === 'enum' ? itemNode.values : smallRange(node.item),
  );
  /** `E | E[]` (Tauschtakte): eine Häkchenreihe, ein Haken speichert den Einzelwert. */
  const oneOrMany = $derived.by(() => {
    if (node.kind !== 'union' || node.options.length !== 2) return null;
    const [one, many] = node.options.map((o) => nodeOf(unwrap(o).inner));
    if (one.kind !== 'enum' || many.kind !== 'array') return null;
    const item = nodeOf(unwrap(many.item).inner);
    return item.kind === 'enum' && item.values.join() === one.values.join() ? one.values : null;
  });
  const picked = $derived(value === undefined ? [] : Array.isArray(value) ? value : [value]);
  const togglePicked = (v: string, on: boolean) => {
    const next = on ? [...picked, v] : picked.filter((x) => x !== v);
    onchange(next.length > 1 ? next : next.length ? next[0] : u.optional ? undefined : value);
  };
  const variant = $derived(node.kind === 'union' ? variantIndex(node.options, value, node.discriminator) : 0);
  /** Trägt die Variante nur ein Feld, nennt schon die Auswahl darüber seinen Namen. */
  const soleField = $derived.by((): [string, ZodType] | null => {
    if (node.kind !== 'union' || node.discriminator || !node.options[variant]) return null;
    const v = nodeOf(unwrap(node.options[variant]).inner);
    return v.kind === 'object' && v.fields.length === 1 ? v.fields[0] : null;
  });
  function itemTitle(i: number): string {
    const n = list.length > 1 ? ` ${i + 1}` : '';
    const item = itemNode?.kind === 'union' ? itemNode : null;
    const kind = item ? `: ${variantLabel(item.options[variantIndex(item.options, list[i], item.discriminator)], item.discriminator)}` : '';
    return `${listLabel || 'Eintrag'}${n}${kind}`;
  }
</script>

{#snippet scalar()}
  {#if node.kind === 'string' && MULTILINE.has(name)}
    <textarea class="ef multi" rows="1" value={(value as string) ?? ''} oninput={readText}></textarea>
  {:else if node.kind === 'string'}
    <input class="ef" value={(value as string) ?? ''} oninput={readText} />
  {:else if node.kind === 'number'}
    <input class="ef num" type="number" min={node.min} max={node.max} value={value ?? ''} oninput={readNumber} />
  {:else if node.kind === 'enum'}
    <select class="ef" value={value ?? ''} onchange={(e) => onchange((e.target as HTMLSelectElement).value || undefined)}>
      {#if u.optional}<option value="">—</option>{/if}
      {#each node.values as v}<option value={v}>{valueLabel(v)}</option>{/each}
    </select>
  {/if}
{/snippet}

{#snippet variantSelect()}
  {#if node.kind === 'union' && node.options.length > 1}
    <select class="ef variant" value={variant}
      onchange={(e) => onchange(switchVariant(node.options[+(e.target as HTMLSelectElement).value], value, node.discriminator))}>
      {#each node.options as o, i}<option value={i}>{variantLabel(o, node.discriminator)}</option>{/each}
    </select>
  {/if}
{/snippet}

{#snippet body()}
  {#if node.kind === 'object'}
    <div class="sf-obj">
      {#each node.fields.filter(([k]) => !hide.includes(k)) as [k, s] (k)}
        <Self schema={s} value={obj[k]} name={k} onchange={(v) => setField(k, v)} {popups} />
      {/each}
    </div>
  {:else if oneOrMany}
    <div class="sf-checks">
      {#each oneOrMany as v}
        <label class="sf-check"><input type="checkbox" checked={picked.includes(v)}
          onchange={(e) => togglePicked(v, (e.target as HTMLInputElement).checked)} />{valueLabel(v)}</label>
      {/each}
    </div>
  {:else if node.kind === 'union' && node.discriminator && node.options[variant]}
    <div class="sf-row"><span class="sf-label">Art</span><span class="sf-ctl">{@render variantSelect()}</span></div>
    <Self schema={node.options[variant]} {value} {onchange} {popups} hide={[node.discriminator]} />
  {:else if soleField}
    {@render variantSelect()}
    <Self schema={soleField[1]} value={obj[soleField[0]]} onchange={(v) => setField(soleField[0], v)} {popups} />
  {:else if node.kind === 'union' && node.options[variant]}
    {@render variantSelect()}
    <Self schema={node.options[variant]} {value} {onchange} {popups} hide={node.discriminator ? [node.discriminator] : []} />
  {:else if node.kind === 'array' && checkValues}
    <div class="sf-checks">
      {#each checkValues as v}
        <label class="sf-check"><input type="checkbox" checked={list.includes(v)}
          onchange={(e) => toggleIn(v, (e.target as HTMLInputElement).checked)} />{valueLabel(v)}</label>
      {/each}
    </div>
  {:else if node.kind === 'array'}
    {@const boxed = itemNode?.kind === 'object' || itemNode?.kind === 'union'}
    {#each list as item, i}
      {#if boxed && popups}
        <div class="sf-item">
          <button type="button" class="sf-summary" onclick={() => (editing = i)} title="Bearbeiten">
            <span class="sf-sumtext">{summaryOf(node.item, item) || '(leer)'}</span><span class="sf-edit">✎</span>
          </button>
          <button type="button" class="sf-rm" onclick={() => removeItem(i)} title="Entfernen">×</button>
        </div>
      {:else}
        <div class="sf-item" class:boxed>
          <Self schema={node.item} value={item} onchange={(v) => setItem(i, v)} popups={false} />
          <button type="button" class="sf-rm" onclick={() => removeItem(i)} title="Entfernen">×</button>
        </div>
      {/if}
    {/each}
    <button type="button" class="sf-add" onclick={() => {
      onchange([...list, initialValue(node.item)]);
      if (boxed && popups) editing = list.length;
    }}>+ {listLabel || 'hinzufügen'}</button>
    {#if editing !== null && list[editing] !== undefined}
      {@const i = editing}
      <Modal title={itemTitle(i)} draggable={false} width="min(720px, 94vw)" onclose={() => (editing = null)}>
        <Self schema={node.item} value={list[i]} onchange={(v) => setItem(i, v)} popups={false} />
        <div class="sf-done"><button type="button" class="sf-add" onclick={() => (editing = null)}>Fertig</button></div>
      </Modal>
    {/if}
  {:else if node.kind === 'record'}
    {#each entries as [k, v], i}
      <div class="sf-item">
        {#if node.levelKeys}
          <label class="sf-inline">ab Stufe
            <input class="ef num" type="number" min="1" max="20" value={k}
              oninput={(e) => setEntry(i, (e.target as HTMLInputElement).value, v)} /></label>
        {:else if RECORD_KEYS[name]}
          <select class="ef key" value={k} onchange={(e) => setEntry(i, (e.target as HTMLSelectElement).value, v)}>
            {#each RECORD_KEYS[name] as opt}<option value={opt}>{valueLabel(opt)}</option>{/each}
          </select>
        {:else}
          <input class="ef key" value={k} oninput={(e) => setEntry(i, (e.target as HTMLInputElement).value, v)} />
        {/if}
        <Self schema={node.value} value={v} onchange={(next) => setEntry(i, k, next)} {popups} />
        <button type="button" class="sf-rm" onclick={() => removeEntry(i)} title="Entfernen">×</button>
      </div>
    {/each}
    <button type="button" class="sf-add"
      onclick={() => onchange({ ...obj, [node.levelKeys ? String(entries.length + 1) : (RECORD_KEYS[name]?.[0] ?? '')]: initialValue(node.value) })}>
      + Zeile
    </button>
  {/if}
{/snippet}

{#if node.kind === 'literal' || node.kind === 'unknown'}
  <!-- nichts zu bearbeiten -->
{:else if node.kind === 'boolean'}
  <label class="sf-check" title={u.description}>
    <input type="checkbox" checked={!!value}
      onchange={(e) => onchange((e.target as HTMLInputElement).checked || (u.optional ? undefined : false))} />
    {label}
  </label>
{:else if u.optional && value === undefined && compound}
  <button type="button" class="sf-add" title={u.description} onclick={() => onchange(initialValue(u.inner))}>+ {label}</button>
{:else if compound}
  <div class="sf-group" class:named={!!label}>
    {#if label}
      <div class="sf-head">
        <span title={u.description}>{label}</span>
        {#if u.optional}<button type="button" class="sf-rm" onclick={() => onchange(undefined)} title="Entfernen">×</button>{/if}
      </div>
    {/if}
    {@render body()}
  </div>
{:else if node.kind === 'union'}
  <div class="sf-row">
    {#if label}<span class="sf-label" title={u.description}>{label}</span>{/if}
    <span class="sf-ctl">{@render body()}</span>
  </div>
{:else if label}
  <label class="sf-row">
    <span class="sf-label" title={u.description}>{label}</span>
    <span class="sf-ctl">{@render scalar()}</span>
  </label>
{:else}
  {@render scalar()}
{/if}

<style>
  .sf-obj { display: flex; flex-direction: column; gap: 0.25rem; min-width: 0; flex: 1; }
  .sf-row { display: grid; grid-template-columns: 11rem 1fr; align-items: start; gap: 0.5rem; font-size: 0.78rem; }
  .sf-label { color: var(--ink-soft); padding-top: 0.2rem; }
  .sf-obj > :global(.sf-add), .sf-obj > :global(.sf-check) { margin-left: 11.5rem; }
  .sf-ctl { display: flex; flex-wrap: wrap; align-items: center; gap: 0.3rem; min-width: 0; }
  .sf-ctl > :global(.ef:not(.num):not(.variant)) { flex: 1; min-width: 8rem; }
  .sf-ctl > :global(.sf-group), .sf-ctl > :global(.sf-checks) { flex-basis: 100%; }
  .sf-group.named { border-left: 2px solid var(--surface); padding-left: 0.5rem; }
  .sf-head { display: flex; align-items: center; gap: 0.3rem; font-size: 0.78rem; font-weight: 600; color: var(--ink-soft); margin-bottom: 0.15rem; }
  .sf-checks { display: flex; flex-wrap: wrap; gap: 0.15rem 0.7rem; }
  .sf-check { display: inline-flex; align-items: center; gap: 0.25rem; font-size: 0.78rem; color: var(--ink-soft); cursor: pointer; }
  .sf-item { display: flex; align-items: flex-start; gap: 0.3rem; margin-bottom: 0.2rem; }
  .sf-item.boxed { border: 1px solid var(--surface); border-radius: 4px; padding: 0.3rem 0.4rem; }
  .sf-item > :global(.ef:not(.num)) { flex: 1; }
  .sf-inline { display: inline-flex; align-items: center; gap: 0.25rem; font-size: 0.75rem; color: var(--ink-soft); flex-shrink: 0; }
  .num { width: 4.5rem; }
  .key { width: 10rem; flex: 0 0 auto; }
  .variant { width: auto; }
  .multi { resize: vertical; field-sizing: content; min-height: 1.6em; font: inherit; }
  .sf-summary {
    flex: 1; min-width: 0; display: flex; align-items: center; gap: 0.4rem; text-align: left;
    background: var(--surface); border: 1px solid var(--border); border-radius: 4px; cursor: pointer;
    color: var(--ink); font: inherit; font-size: 0.78rem; padding: 0.2rem 0.5rem;
  }
  .sf-sumtext { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sf-summary:hover { border-color: var(--mef-accent, var(--arcane)); }
  .sf-edit { margin-left: auto; color: var(--ink-muted); }
  .sf-done { display: flex; justify-content: flex-end; }
  .sf-rm { background: none; border: none; cursor: pointer; color: var(--ink-muted); font-size: 1rem; line-height: 1; padding: 0 0.15rem; }
  .sf-rm:hover { color: var(--danger); }
  .sf-add {
    align-self: flex-start; background: var(--surface); border: 1px solid var(--border); border-radius: 4px;
    color: var(--ink-soft); cursor: pointer; font-family: inherit; font-size: 0.72rem; padding: 0.1rem 0.5rem;
  }
  .sf-add:hover { border-color: var(--mef-accent, var(--arcane)); color: var(--mef-accent, var(--arcane)); }
</style>
