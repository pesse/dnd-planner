<script lang="ts">
  import { onMount } from 'svelte';
  import Modal from '../ui/Modal.svelte';
  import MarkedImage from './MarkedImage.svelte';
  import MarkedImageLightbox from './MarkedImageLightbox.svelte';
  import {
    STATUS_LABELS,
    clearImageMarks,
    imageMarks,
    imageMarksText,
    importImageMarks,
    recheckImageMarks,
    removeImageMark,
    updateImageMark,
  } from '$lib/stores/imageMarks';
  import { IMAGE_MARK_STATUSES, type ImageMark, type ImageMarkStatus } from '$lib/schemas/imageMark';
  import { confirmAction } from '$lib/platform/confirmDialog';
  import {
    copyImageToClipboard,
    exportImageMarks,
    replaceArtFromClipboard,
    replaceableArt,
  } from '$lib/services/imageMarks/exchange';
  import { pushError, pushNotice } from '$lib/platform/toasts';

  let { onclose }: { onclose: () => void } = $props();

  let checking = $state(false);
  let enlargedId = $state<string | null>(null);
  const enlarged = $derived($imageMarks.find((m) => m.id === enlargedId));
  const openCount = $derived($imageMarks.filter((m) => m.status === 'open').length);

  async function recheck() {
    checking = true;
    try {
      const fixed = await recheckImageMarks();
      if (fixed) pushNotice(`${fixed} Markierung(en) als korrigiert erkannt — das Bild hat sich geändert.`);
    } finally {
      checking = false;
    }
  }

  onMount(() => void recheck());

  async function copy(list: ImageMark[]) {
    try {
      await navigator.clipboard.writeText(imageMarksText(list));
      pushNotice(`${list.length} Markierung(en) in die Zwischenablage kopiert.`);
    } catch (e) {
      pushError(`Kopieren fehlgeschlagen: ${e}`);
    }
  }

  async function importFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const added = await importImageMarks(JSON.parse(await file.text()));
      pushNotice(`${added} Markierung(en) importiert.`);
    } catch (err) {
      pushError(`Import fehlgeschlagen: ${err}`);
    }
  }

  async function copyImage(url: string) {
    try {
      await copyImageToClipboard(url);
      pushNotice('Bild in die Zwischenablage kopiert.');
    } catch (e) {
      pushError(`Bild kopieren fehlgeschlagen: ${e}`);
    }
  }

  // Gleiche URL, neue Datei: ohne Zähler zeigt die Vorschau weiter das zwischengespeicherte alte Bild.
  let replaced = $state<Record<string, number>>({});
  let replacing = $state<string | null>(null);
  const shown = (mark: ImageMark) =>
    mark.url && replaced[mark.id] ? `${mark.url}${mark.url.includes('?') ? '&' : '?'}v=${replaced[mark.id]}` : mark.url;

  async function replaceImage(mark: ImageMark) {
    replacing = mark.id;
    try {
      await replaceArtFromClipboard(mark.address, mark.width, mark.height);
      replaced = { ...replaced, [mark.id]: (replaced[mark.id] ?? 0) + 1 };
      await recheckImageMarks();
      pushNotice('Bild aus der Zwischenablage übernommen.');
    } catch (e) {
      pushError(`Bild ersetzen fehlgeschlagen: ${e}`);
    } finally {
      replacing = null;
    }
  }

  async function exportAll() {
    try {
      if (await exportImageMarks($imageMarks)) pushNotice(`${$imageMarks.length} Markierung(en) exportiert.`);
    } catch (e) {
      pushError(`Export fehlgeschlagen: ${e}`);
    }
  }

  async function removeAll() {
    const ok = await confirmAction({
      title: 'Alle Markierungen entfernen',
      message: `${$imageMarks.length} Markierung(en) endgültig entfernen?`,
      confirmLabel: 'Alle entfernen',
      danger: true,
    });
    if (ok) clearImageMarks();
  }

  const percent = (v: number) => `${(v * 100).toFixed(1)} %`;
</script>

<Modal title="Bild-Fehlermarkierungen" draggable={false} width="min(760px, 94vw)" maxHeight="88vh" {onclose}>
  <div class="toolbar">
    <span class="count">{$imageMarks.length} Markierung(en), {openCount} offen</span>
    <button onclick={recheck} disabled={checking} title="Prüft, ob sich markierte Bilder geändert haben">
      {checking ? 'Prüfe…' : 'Auf Änderungen prüfen'}
    </button>
    <label class="import" title="Markierungen aus einer JSON-Datei anhängen">
      Importieren …
      <input type="file" accept=".json,application/json" onchange={importFile} hidden />
    </label>
    <button onclick={exportAll} disabled={!$imageMarks.length} title="Alle Markierungen als JSON-Datei speichern">Exportieren …</button>
    <button onclick={() => copy($imageMarks)} disabled={!$imageMarks.length}>Alle kopieren</button>
    <button class="danger" onclick={removeAll} disabled={!$imageMarks.length}>Alle entfernen</button>
  </div>

  {#if !$imageMarks.length}
    <p class="empty">Noch keine Markierungen. <kbd>Shift</kbd>+<kbd>M</kbd> drücken und ein Bild anklicken.</p>
  {/if}

  <ul>
    {#each $imageMarks as mark (mark.id)}
      <li class:fixed={mark.status === 'fixed'}>
        <button class="thumb" title="Groß anzeigen" onclick={() => (enlargedId = mark.id)}>
          <MarkedImage url={shown(mark)} width={mark.width} height={mark.height} pins={[{ ...mark, current: true }]} maxHeight="8rem" />
        </button>
        <div class="body">
          <div class="address" title="Adresse des Bilds">{mark.address}</div>
          <div class="meta">
            x {percent(mark.x)}, y {percent(mark.y)}
            {#if mark.width && mark.height}· Pixel {Math.round(mark.x * mark.width)}, {Math.round(mark.y * mark.height)} von {mark.width}×{mark.height}{/if}
          </div>
          <div class="meta">{mark.where}</div>
          <textarea
            rows="2"
            value={mark.text}
            placeholder="Beschreibung"
            oninput={(e) => updateImageMark(mark.id, { text: e.currentTarget.value })}
          ></textarea>
          <div class="row">
            <select
              value={mark.status}
              onchange={(e) => updateImageMark(mark.id, { status: e.currentTarget.value as ImageMarkStatus })}
            >
              {#each IMAGE_MARK_STATUSES as s (s)}<option value={s}>{STATUS_LABELS[s]}</option>{/each}
            </select>
            <span class="actions">
              {#if mark.url}
                {@const url = mark.url}
                <button onclick={() => copyImage(url)} title="Bild als PNG in die Zwischenablage">Bild kopieren</button>
              {/if}
              {#if replaceableArt(mark.address) && mark.width && mark.height}
                <button
                  onclick={() => replaceImage(mark)}
                  disabled={replacing !== null}
                  title="Ersetzt die Bilddatei im Vault durch das Bild aus der Zwischenablage"
                >
                  {replacing === mark.id ? 'Ersetze…' : 'Aus Zwischenablage ersetzen'}
                </button>
              {/if}
              <button onclick={() => copy([mark])}>Kopieren</button>
              <button class="danger" onclick={() => removeImageMark(mark.id)}>Entfernen</button>
            </span>
          </div>
        </div>
      </li>
    {/each}
  </ul>
</Modal>

{#if enlarged}
  <MarkedImageLightbox
    url={shown(enlarged)}
    width={enlarged.width}
    height={enlarged.height}
    pins={[{ ...enlarged, current: true }]}
    onpick={(p) => updateImageMark(enlarged.id, p)}
    onclose={() => (enlargedId = null)}
  />
{/if}

<style>
  .toolbar {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    flex-wrap: wrap;
  }
  .count { margin-right: auto; font-size: 0.8rem; color: var(--ink-muted); }
  button, select, label.import {
    font: inherit;
    font-size: 0.78rem;
    padding: 0.25rem 0.6rem;
    border-radius: 4px;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;
  }
  button:disabled { opacity: 0.5; cursor: default; }
  button.danger { color: var(--danger); }
  .empty { font-size: 0.85rem; color: var(--ink-muted); }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.6rem; }
  li {
    display: grid;
    grid-template-columns: 9rem 1fr;
    gap: 0.8rem;
    padding: 0.6rem;
    border: 1px solid var(--surface);
    border-left: 3px solid var(--danger);
    border-radius: 6px;
  }
  li.fixed { border-left-color: var(--gold); opacity: 0.75; }
  .thumb { display: flex; align-items: flex-start; justify-content: center; padding: 0; border: none; background: none; cursor: zoom-in; }
  .body { display: flex; flex-direction: column; gap: 0.3rem; min-width: 0; }
  .address {
    font-family: var(--font-mono, monospace);
    font-size: 0.75rem;
    overflow-wrap: anywhere;
    user-select: all;
  }
  .meta { font-size: 0.72rem; color: var(--ink-muted); overflow-wrap: anywhere; }
  textarea { width: 100%; box-sizing: border-box; font-family: inherit; font-size: 0.82rem; resize: vertical; }
  .row, .actions { display: flex; gap: 0.4rem; }
  .row { justify-content: space-between; }
</style>
