<script lang="ts">
  /** Ein Kasten des Bogens: Zierrahmen, Beschriftung auf der oberen Linie, Hinweis auf der unteren. */
  import './sheet.css';
  import type { Snippet } from 'svelte';
  import { textTip } from '../ui/textTip.svelte';

  let { title, tip = '', hint = '', cls = '', children }: {
    title: string;
    /** Erklärung zur Beschriftung. */
    tip?: string;
    hint?: string;
    cls?: string;
    children: Snippet;
  } = $props();
</script>

<section class="box {cls}">
  <h3 class="box-cap" class:explained={tip} use:textTip={tip}>{title}</h3>
  {@render children()}
  {#if hint}<span class="box-hint">{hint}</span>{/if}
</section>
