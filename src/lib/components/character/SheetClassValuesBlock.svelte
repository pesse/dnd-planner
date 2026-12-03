<script lang="ts">
  import './sheet.css';
  import type { ClassValues } from '../../domain/derived/classValues';

  let { values }: { values: ClassValues[] } = $props();
  const classes = $derived([...new Set(values.map((v) => v.className))]);
</script>

<div class="section">
  <h3>Klassenwerte{#if classes.length === 1} <small>{classes[0]}</small>{/if}</h3>
  <ul class="values">
    {#each values as cls (cls.className)}
      {#each cls.tracks as t (t.column)}
        <li><strong>{t.label}</strong> {t.text}{#if classes.length > 1}{' '}<span class="source">({cls.className})</span>{/if}</li>
      {/each}
    {/each}
  </ul>
</div>

<style>
  h3 small { text-transform: none; letter-spacing: 0; font-weight: normal; }
  .values { margin: 0; padding-left: 1.1rem; font-size: 0.85rem; color: var(--ink); }
  strong { font-weight: 600; }
  .source { color: var(--ink-soft); font-size: 0.78rem; }
</style>
