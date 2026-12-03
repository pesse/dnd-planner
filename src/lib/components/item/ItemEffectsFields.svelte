<script lang="ts">
  /** Die mechanischen Deklarationen eines Gegenstands im Karten-Editor. */
  import { SvelteSet } from 'svelte/reactivity';
  import type { Item } from '$lib/schemas/types';
  import { EQUIPMENT_SLOTS, SLOT_LABEL_DE, type EquipmentSlot } from '$lib/schemas/equipmentSlot';
  import { itemDeclarationLines } from '$lib/services/itemDeclarations';
  import SchemaField from '../schemaForm/SchemaField.svelte';
  import { ITEM_EFFECT_GROUPS, isFilled, setEffect, startValue, type ItemEffectField, type ItemEffectGroup } from './itemEffectGroups';

  let { draft = $bindable() }: { draft: Item } = $props();

  /** Hinzugefügt, aber noch leer — bliebe sonst nach dem ersten Klick unsichtbar. */
  const added = new SvelteSet<ItemEffectField>();
  const visible = $derived(ITEM_EFFECT_GROUPS.filter((g) => isFilled(draft, g.field) || added.has(g.field)));
  const addable = $derived(ITEM_EFFECT_GROUPS.filter((g) => !visible.includes(g)));

  function addGroup(e: Event) {
    const select = e.target as HTMLSelectElement;
    const group = ITEM_EFFECT_GROUPS.find((g) => g.field === select.value);
    if (group) {
      added.add(group.field);
      if (!isFilled(draft, group.field)) setEffect(draft, group.field, startValue(group));
    }
    select.value = '';
  }

  function removeGroup(group: ItemEffectGroup) {
    setEffect(draft, group.field, undefined);
    added.delete(group.field);
  }

  function setSlot(raw: string) {
    draft.slot = raw ? (raw as EquipmentSlot) : undefined;
  }
</script>

<details class="edit-section edit-section-collapsible effects" open={itemDeclarationLines(draft).length > 0}>
  <summary class="edit-section-label">Mechanik</summary>

  {#each visible as group (group.field)}
    <div class="effect">
      <div class="effect-head">
        <span class="effect-title">{group.label}</span>
        <button type="button" class="effect-del" onclick={() => removeGroup(group)} title="Effekt entfernen">×</button>
      </div>
      <SchemaField schema={group.schema} title={group.label} value={draft[group.field]}
        onchange={(v) => setEffect(draft, group.field, v)} />
    </div>
  {/each}

  {#if addable.length}
    <select class="edit-select add-effect" onchange={addGroup}>
      <option value="">+ Effekt hinzufügen …</option>
      {#each addable as group}<option value={group.field}>{group.label}</option>{/each}
    </select>
  {/if}

  <div class="prop-row">
    <span class="prop-label">Platz</span>
    <select class="edit-select" value={draft.slot ?? ''} onchange={(e) => setSlot((e.target as HTMLSelectElement).value)}>
      <option value="">aus Kategorie und Name</option>
      {#each EQUIPMENT_SLOTS as s}<option value={s}>{SLOT_LABEL_DE[s]}</option>{/each}
    </select>
  </div>
</details>

<style>
  .effects { gap: 0.6rem; }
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
  .add-effect { align-self: flex-start; font-size: 0.78rem; cursor: pointer; color: var(--ink-soft); }
</style>
