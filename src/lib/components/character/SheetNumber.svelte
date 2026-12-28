<script lang="ts">
  /** Zahl zum Überschreiben; mit `steps` stehen − und + daneben. */
  import './sheet.css';

  let { value, label, min = 0, max, steps = false, size = '2.6rem', onchange }: {
    /** Leer = nichts eingetragen. */
    value: string;
    label: string;
    min?: number;
    max?: number;
    steps?: boolean;
    size?: string;
    onchange: (value: string) => void;
  } = $props();

  const clamp = (n: number): number => Math.max(min, max === undefined ? n : Math.min(max, n));
  const current = $derived(Number.parseInt(value, 10) || 0);

  function commit(input: HTMLInputElement) {
    const n = Number.parseInt(input.value, 10);
    const next = input.value.trim() === '' ? '' : Number.isNaN(n) ? value : String(clamp(n));
    if (next !== value) onchange(next);
    // Ein gedeckelter oder verworfener Wert ändert `value` nicht, das Feld zeigte sonst die Eingabe.
    input.value = next;
  }
</script>

<span class="num">
  {#if steps}<button type="button" aria-label="{label} verringern" disabled={current <= min} onclick={() => onchange(String(clamp(current - 1)))}>−</button>{/if}
  <input inputmode={min < 0 ? 'text' : 'numeric'} aria-label={label} placeholder="—" {value} style="width:{size}"
    onchange={(e) => commit(e.currentTarget)} onfocus={(e) => e.currentTarget.select()}
    onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
  {#if steps}<button type="button" aria-label="{label} erhöhen" disabled={max !== undefined && current >= max} onclick={() => onchange(String(clamp(current + 1)))}>+</button>{/if}
</span>

<style>
  .num { display: inline-flex; align-items: center; justify-content: center; gap: 0.15rem; font: inherit; }
  input {
    box-sizing: border-box;
    padding: 0;
    border: none;
    border-bottom: 1px dashed var(--border-strong);
    border-radius: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: center;
  }
  input:hover, input:focus { border-bottom-color: var(--arcane); outline: none; background: var(--surface); }
  button {
    min-width: 1.4rem;
    height: 1.4rem;
    padding: 0;
    border: 1px solid var(--border-strong);
    border-radius: 5px;
    background: var(--surface);
    color: var(--ink);
    font-size: 0.95rem;
    line-height: 1;
    cursor: pointer;
  }
  button:disabled { opacity: 0.4; cursor: default; }
  @media (pointer: coarse) { button { min-width: 2.2rem; height: 2.2rem; } }
</style>
