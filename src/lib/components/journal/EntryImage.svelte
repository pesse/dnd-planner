<script lang="ts">
  /** Das Bild eines Eintrags; Klick zeigt es groß, Klick oder Escape schließt. */
  import { portal } from '../../utils/portal';

  let { src, text }: {
    src: string;
    /** Der Text daneben: Zu einem kurzen gehört ein kleineres Bild. */
    text?: string;
  } = $props();

  const CHARS_PER_LINE = 85;
  const lines = $derived((text ?? '').split(/\n+/).reduce((n, p) => n + Math.ceil(p.length / CHARS_PER_LINE), 0));
  const height = $derived(text === undefined ? 18 : Math.min(18, Math.max(9, lines * 2 + 1)));
  let open = $state(false);
</script>

<svelte:window onkeydown={(e) => { if (open && e.key === 'Escape') open = false; }} />

{#if src}
  <button type="button" class="entry-image" title="Vergrößern" aria-label="Bild vergrößern" onclick={() => (open = true)}><img style:max-height="{height}rem" {src} alt="Bild zum Eintrag" /></button>
{/if}
{#if open}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div class="image-lightbox" use:portal role="presentation" onclick={() => (open = false)}><img {src} alt="Bild zum Eintrag" /></div>
{/if}

<style>
  .entry-image { float: right; max-width: min(45%, 20rem); margin: 0.2rem 0 0.6rem 1.2rem; padding: 0.3rem; background: var(--bg-raised); border: 1px solid var(--gold); border-radius: 4px; box-shadow: 0 2px 6px rgba(60, 40, 10, 0.25); cursor: zoom-in; }
  .entry-image img { display: block; max-width: 100%; border-radius: 2px; }
  .image-lightbox { position: fixed; inset: 0; z-index: 10000; display: grid; place-items: center; background: rgba(20, 12, 4, 0.8); cursor: zoom-out; }
  .image-lightbox img { max-width: 94vw; max-height: 94vh; border: 2px solid var(--gold); border-radius: 4px; }
</style>
