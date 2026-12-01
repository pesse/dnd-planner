<script module lang="ts">
  /** Für `EditorPanel style`: Tab- und Speicherleiste so breit wie ein `wide`-Rahmen samt Polster. */
  export const WIDE_TAB = '; --ep-width: calc(var(--wide-edit-width) + 2.5rem + 2px)';
</script>

<script lang="ts">
  /** Der Rahmen um das Bearbeiten-Formular einer Bibliothekskarte. */
  import type { Snippet } from 'svelte';

  let { accent, wide = false, children }: { accent: string; wide?: boolean; children: Snippet } = $props();
</script>

<div class="edit-wrap" class:wide style="--mef-accent: {accent}">
  {@render children()}
</div>

<style>
  .edit-wrap {
    background: var(--bg);
    border: 1px solid color-mix(in srgb, var(--mef-accent) 25%, var(--surface));
    border-radius: 6px; padding: 1rem 1.25rem; max-width: 560px; width: 100%;
  }
  .edit-wrap.wide { max-width: var(--wide-edit-width); container-type: inline-size; }
</style>
