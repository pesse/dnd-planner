<script lang="ts">
  /** Ein Bild auswählen, ersetzen oder entfernen; es kommt verkleinert zurück. */
  import type { SharedImage } from '../../schemas/sharedImage';
  import { shrinkImage } from '../../services/chronicleImages';
  import { pushError } from '../../platform/toasts';

  let { src, onpick, onremove }: {
    /** Vorschau; leer = kein Bild. */
    src: string;
    onpick: (image: SharedImage) => void;
    onremove: () => void;
  } = $props();

  let input = $state<HTMLInputElement>();
  let busy = $state(false);

  async function pick(e: Event & { currentTarget: HTMLInputElement }) {
    const el = e.currentTarget;
    const file = el.files?.[0];
    if (!file) return;
    busy = true;
    try {
      onpick(await shrinkImage(file));
    } catch (err) {
      pushError(err instanceof Error ? err.message : String(err));
    } finally {
      busy = false;
      // Sonst löst dieselbe Datei beim nächsten Mal kein `change` aus.
      el.value = '';
    }
  }
</script>

<span class="pick">
  <input bind:this={input} type="file" accept="image/*" hidden onchange={pick} />
  {#if src}<img {src} alt="Bild zum Eintrag" />{/if}
  <button type="button" class="secondary-btn small" disabled={busy} onclick={() => input?.click()}>{busy ? 'Moment…' : src ? 'Bild ersetzen' : 'Bild hinzufügen'}</button>
  {#if src}<button type="button" class="secondary-btn small" title="Bild entfernen" aria-label="Bild entfernen" onclick={onremove}>✕</button>{/if}
</span>

<style>
  .pick { display: inline-flex; align-items: center; gap: 0.3rem; }
  img { height: 2.6rem; max-width: 5rem; object-fit: cover; border: 1px solid var(--border); border-radius: 3px; }
</style>
