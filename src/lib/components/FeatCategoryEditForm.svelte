<script lang="ts">
  /** Talentwahl aus einer Kategorie außer Kampfstil: Attributswerterhöhung, Epische Gabe. */
  import { onMount } from 'svelte';
  import { FEAT_CATEGORY_DE, getFeats } from '$lib/libraries/featsLibrary';
import { featDisplayName, type FeatEntry } from '$lib/domain/feats';
  import { FEAT_CATEGORIES, type FeatCategory } from '$lib/schemas/vocabulary';
  import type { FeatureChoiceGrant } from '$lib/schemas/featureChoice';

  let { grant = $bindable<FeatureChoiceGrant>(), onchange }: { grant: FeatureChoiceGrant; onchange: () => void } = $props();

  const CATEGORIES = FEAT_CATEGORIES.filter((c) => c !== 'Fighting Style');

  let feats = $state<FeatEntry[]>([]);
  onMount(async () => { feats = await getFeats(); });

  const nameOf = (key: string): string => {
    const f = feats.find((x) => x.sourceKey === key);
    return f ? featDisplayName(f) : key;
  };
  const candidates = $derived(
    feats
      .filter((f) => f.category === grant.featCategory && f.sourceKey && !grant.recommended.includes(f.sourceKey))
      .sort((a, b) => featDisplayName(a).localeCompare(featDisplayName(b), 'de')),
  );

  function setCategory(c: FeatCategory) {
    grant.featCategory = c;
    grant.recommended = [];
    onchange();
  }
  function setRecommended(keys: string[]) {
    grant.recommended = keys;
    onchange();
  }
</script>

<span class="lbl">Kategorie
  <select class="ef sel" value={grant.featCategory} onchange={(e) => setCategory((e.target as HTMLSelectElement).value as FeatCategory)}>
    {#each CATEGORIES as c}<option value={c}>{FEAT_CATEGORY_DE[c]}</option>{/each}
  </select>
</span>
<span class="lbl">Anzahl
  <input class="ef num" type="number" min="1" bind:value={grant.count} oninput={onchange} />
</span>
<span class="lbl">Empfohlen
  {#each grant.recommended as key (key)}
    <span class="chip">{nameOf(key)}
      <button type="button" title="Entfernen" onclick={() => setRecommended(grant.recommended.filter((k) => k !== key))}>×</button>
    </span>
  {/each}
  {#if candidates.length}
    <select class="ef sel" value="" onchange={(e) => {
      const key = (e.target as HTMLSelectElement).value;
      if (key) setRecommended([...grant.recommended, key]);
      (e.target as HTMLSelectElement).value = '';
    }}>
      <option value="">+ Talent …</option>
      {#each candidates as f (f.sourceKey)}<option value={f.sourceKey}>{featDisplayName(f)}</option>{/each}
    </select>
  {/if}
</span>
<span class="note">oder ein anderes Talent, für das die Figur qualifiziert ist</span>

<style>
  .lbl { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.3rem; font-size: 0.8rem; color: var(--ink-soft); }
  .note { font-size: 0.75rem; color: var(--ink-soft); font-style: italic; }
  .sel { font-size: 0.8rem; }
  .num { width: 56px; text-align: center; }
  .chip {
    display: inline-flex; align-items: center; gap: 0.2rem; padding: 0 0.4rem;
    border: 1px solid var(--border); border-radius: 999px; background: var(--surface); font-size: 0.75rem;
  }
  .chip button { border: none; background: none; cursor: pointer; color: var(--ink-muted); padding: 0; }
  .chip button:hover { color: var(--danger); }
</style>
