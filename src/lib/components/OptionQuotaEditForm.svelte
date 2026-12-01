<script lang="ts">
  /**
   * Ein Zauber-Kontingent, das an einer Option hängt (`when.pick`): benannte Zauber und die
   * gängigen Wirkwege als Formular, alles Übrige im JSON darunter.
   */
  import { untrack } from 'svelte';
  import { quotaSchema, type CastOption, type Quota } from '$lib/schemas/casting';
  import JsonFieldEditor from './ui/JsonFieldEditor.svelte';

  let {
    quota,
    onupdate,
    onremove,
  }: {
    quota: Quota;
    onupdate: (next: Quota) => void;
    onremove: () => void;
  } = $props();

  const CAST_PRESETS: { id: string; de: string; cast: CastOption }[] = [
    { id: 'at-will', de: 'nach Belieben', cast: { kind: 'at-will' } },
    { id: 'long-rest', de: '1× je lange Rast', cast: { kind: 'uses', per: 'long-rest', count: 1 } },
    { id: 'short-rest', de: '1× je kurze Rast', cast: { kind: 'uses', per: 'short-rest', count: 1 } },
    { id: 'slots', de: 'Zauberplatz', cast: { kind: 'slots', pool: 'standard' } },
    { id: 'pact', de: 'Paktplatz', cast: { kind: 'slots', pool: 'pact' } },
  ];

  const sameCast = (a: CastOption, b: CastOption) => JSON.stringify(a) === JSON.stringify(b);
  const hasCast = (c: CastOption) => quota.cast.some((x) => sameCast(x, c));

  function toggleCast(c: CastOption, on: boolean) {
    onupdate({ ...quota, cast: on ? [...quota.cast, c] : quota.cast.filter((x) => !sameCast(x, c)) });
  }

  let namesText = $state(untrack(() => (quota.pool.names ?? []).join('; ')));

  function onNamesInput() {
    onupdate({ ...quota, pool: { ...quota.pool, names: namesText.split(';').map((s) => s.trim()).filter(Boolean) } });
  }

  function applyJson(q: Quota) {
    namesText = (q.pool.names ?? []).join('; ');
    onupdate(q);
  }
</script>

<div class="quota">
  <div class="quota-line">
    <span class="quota-label">Zauberwirken</span>
    <input class="ef names" bind:value={namesText} oninput={onNamesInput} placeholder="Zauber (EN), Semikolon-getrennt — z.B. Mage Armor" />
    <button type="button" class="rm" onclick={onremove} title="Kontingent entfernen">×</button>
  </div>
  <div class="casts">
    {#each CAST_PRESETS as p (p.id)}
      <label class="chk">
        <input type="checkbox" checked={hasCast(p.cast)} onchange={(e) => toggleCast(p.cast, (e.target as HTMLInputElement).checked)} />
        {p.de}
      </label>
    {/each}
  </div>
  <JsonFieldEditor label="Kontingent als JSON bearbeiten" value={quota} schema={quotaSchema} onapply={applyJson} />
</div>

<style>
  .quota {
    display: flex; flex-direction: column; gap: 0.2rem;
    border: 1px solid color-mix(in srgb, var(--arcane) 30%, var(--surface)); border-radius: 4px;
    padding: 0.3rem 0.5rem;
  }
  .quota-line { display: flex; align-items: center; gap: 0.4rem; }
  .quota-label { font-size: 0.75rem; font-weight: 700; color: var(--arcane); flex-shrink: 0; }
  .names { flex: 1; }
  .casts { display: flex; flex-wrap: wrap; gap: 0.2rem 0.8rem; }
  .chk { display: inline-flex; align-items: center; gap: 0.25rem; font-size: 0.78rem; color: var(--ink-soft); cursor: pointer; }
  .rm { background: none; border: none; cursor: pointer; color: var(--ink-muted); font-size: 1rem; }
  .rm:hover { color: var(--danger); }
</style>
