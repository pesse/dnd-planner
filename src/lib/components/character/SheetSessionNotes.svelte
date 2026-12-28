<script lang="ts">
  /** Die Schreiblinien des Bogens. */
  import './sheet.css';
  import type { PlayPatch } from '../../domain/derived/playState';
  import SheetBox from './SheetBox.svelte';

  let { notes, onPlay }: { notes: string; onPlay: (patch: PlayPatch) => void } = $props();
</script>

<SheetBox title="Sitzungsnotizen" cls="session-notes" tip="Speichert sich von selbst und steht nicht auf dem Ausdruck.">
  <textarea aria-label="Sitzungsnotizen" placeholder="Zustände, Namen, offene Fragen …" value={notes}
    oninput={(e) => onPlay({ sessionNotes: e.currentTarget.value || undefined })}></textarea>
</SheetBox>

<style>
  textarea {
    box-sizing: border-box;
    width: 100%;
    min-height: 7.5rem;
    flex: 1;
    padding: 0;
    border: none;
    resize: vertical;
    background: repeating-linear-gradient(transparent 0 calc(1.5rem - 1px), var(--border-strong) calc(1.5rem - 1px) 1.5rem) local;
    color: var(--ink);
    font: inherit;
    font-size: 0.85rem;
    line-height: 1.5rem;
  }
  textarea:focus { outline: none; }
</style>
