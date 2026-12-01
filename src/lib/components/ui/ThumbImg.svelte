<script lang="ts">
  /** Listenbild: erst das Vorschaubild, ohne eins (eigene Bilder, ältere Bild-Packs) das volle. */
  let { thumb, full, class: cls = '', onfail }: {
    thumb: string | null | undefined;
    full: string;
    class?: string;
    onfail?: () => void;
  } = $props();

  let useFull = $state(false);
  $effect(() => {
    void thumb;
    useFull = false;
  });
  const src = $derived(useFull || !thumb ? full : thumb);
</script>

<img class={cls} {src} alt="" loading="lazy" onerror={() => (src === full ? onfail?.() : (useFull = true))} />
