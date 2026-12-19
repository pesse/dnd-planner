<script lang="ts">
  /** Einen Ort der Kampagne wählen, eingerückt wie im Ortsbaum. */
  import { listPlaces, placeRef } from '../../services/places';
  import { buildPlaceTree, descendants, type PlaceItem, type PlaceNode } from '../../services/placeTree';
  import { placeTitle } from '../../schemas/place';

  let { campaignDir, value, onchange, label = 'Ort', none = 'kein Ort', exclude = '' }: {
    campaignDir: string;
    value: string;
    onchange: (ref: string) => void;
    label?: string;
    none?: string;
    /** Dieser Ort und alles darunter fehlen in der Auswahl. */
    exclude?: string;
  } = $props();

  let places = $state<PlaceItem[]>([]);

  $effect(() => {
    const dir = campaignDir;
    void listPlaces(dir).then((list) => {
      if (dir === campaignDir) places = list.map(({ path, place }) => ({ ref: placeRef(dir, path), name: placeTitle(place), key: '', parent: place.parent }));
    });
  });

  const options = $derived.by(() => {
    const skip = exclude ? descendants(exclude, places) : new Set<string>();
    const out: { ref: string; label: string }[] = [];
    const walk = (nodes: PlaceNode[], depth: number) => {
      for (const n of nodes) {
        if (skip.has(n.place.ref)) continue;
        out.push({ ref: n.place.ref, label: `${'\u00a0\u00a0'.repeat(depth)}${n.place.name}` });
        walk(n.children, depth + 1);
      }
    };
    walk(buildPlaceTree(places, [], []), 0);
    return out;
  });
</script>

<label class="place-picker">
  <span>{label}</span>
  <select {value} onchange={(e) => onchange(e.currentTarget.value)}>
    <option value="">{none}</option>
    {#each options as o (o.ref)}<option value={o.ref}>{o.label}</option>{/each}
    {#if value && !options.some((o) => o.ref === value)}<option value={value}>{value}</option>{/if}
  </select>
</label>

<style>
  .place-picker {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.8rem;
    color: var(--ink-muted);
  }
  select {
    font: inherit;
    max-width: 16rem;
  }
</style>
