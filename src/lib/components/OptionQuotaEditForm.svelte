<script lang="ts">
  /** Ein Zauber-Kontingent, das an einer Option hängt; `when` und `id` setzt die Option selbst. */
  import { quotaSchema, type Quota } from '$lib/schemas/casting';
  import SchemaField from './schemaForm/SchemaField.svelte';

  let {
    quota,
    onupdate,
    onremove,
  }: {
    quota: Quota;
    onupdate: (next: Quota) => void;
    onremove: () => void;
  } = $props();
</script>

<div class="quota">
  <div class="quota-line">
    <span class="quota-label">Zauberwirken</span>
    <button type="button" class="rm" onclick={onremove} title="Kontingent entfernen">×</button>
  </div>
  <SchemaField schema={quotaSchema} value={quota} hide={['id', 'when']} onchange={(v) => onupdate(v as Quota)} />
</div>

<style>
  .quota {
    display: flex; flex-direction: column; gap: 0.2rem;
    border: 1px solid color-mix(in srgb, var(--arcane) 30%, var(--surface)); border-radius: 4px;
    padding: 0.3rem 0.5rem;
  }
  .quota-line { display: flex; align-items: center; justify-content: space-between; gap: 0.4rem; }
  .quota-label { font-size: 0.75rem; font-weight: 700; color: var(--arcane); }
  .rm { background: none; border: none; cursor: pointer; color: var(--ink-muted); font-size: 1rem; }
  .rm:hover { color: var(--danger); }
</style>
