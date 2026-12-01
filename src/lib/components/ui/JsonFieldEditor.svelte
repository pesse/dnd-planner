<script lang="ts" generics="T">
  /**
   * Roh-JSON eines Deklarationsteils, für den es (noch) kein Formular gibt. Übernommen wird
   * nur, was das Schema annimmt — ein halber Tippstand zerstört so nie die gespeicherte Mechanik.
   */
  import { onMount, untrack } from 'svelte';
  import type { ZodType } from 'zod';

  let {
    label,
    value,
    schema,
    startOpen = false,
    onapply,
  }: {
    label: string;
    value: unknown;
    schema: ZodType<T>;
    startOpen?: boolean;
    onapply: (parsed: T) => void;
  } = $props();

  let open = $state(false);
  let text = $state('');
  let errors = $state<string[]>([]);

  onMount(() => {
    if (startOpen) open = true;
  });

  // Nur beim Öffnen aus `value` befüllen: ein Neuschreiben bei jeder übernommenen Eingabe
  // setzte den Cursor zurück und formatierte unter dem Tippen um.
  $effect(() => {
    if (!open) return;
    untrack(() => {
      text = JSON.stringify(value, null, 2);
      errors = [];
    });
  });

  function oninput() {
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch (err) {
      errors = [`Kein gültiges JSON: ${(err as Error).message}`];
      return;
    }
    const r = schema.safeParse(raw);
    if (!r.success) {
      errors = r.error.issues.map((i) => `${i.path.join('.') || '(Wurzel)'}: ${i.message}`);
      return;
    }
    errors = [];
    onapply(r.data);
  }

  const rows = $derived(Math.min(24, Math.max(4, text.split('\n').length)));
</script>

<details class="json" bind:open>
  <summary>{label}</summary>
  {#if open}
    <textarea class="ef code" {rows} spellcheck="false" bind:value={text} {oninput}></textarea>
    {#if errors.length}
      <ul class="errors">
        {#each errors as e}<li>{e}</li>{/each}
      </ul>
      <span class="hint">Nicht übernommen — gespeichert bleibt der letzte gültige Stand.</span>
    {/if}
  {/if}
</details>

<style>
  .json summary { font-size: 0.72rem; color: var(--ink-muted); cursor: pointer; }
  .code {
    width: 100%; font-family: ui-monospace, monospace; font-size: 0.75rem; line-height: 1.4;
    resize: vertical; margin-top: 0.2rem;
  }
  .errors { margin: 0.2rem 0 0; padding-left: 1.1rem; color: var(--danger); font-size: 0.72rem; }
  .hint { font-size: 0.7rem; color: var(--ink-muted); font-style: italic; }
</style>
