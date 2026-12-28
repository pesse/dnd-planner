<script lang="ts">
  /** Kreise zum Abhaken: ein gefüllter wird verbraucht, ein leerer kommt zurück. */
  import './sheet.css';

  let { value, max, label, onTitle = 'zurückholen', offTitle = 'verbrauchen', onchange }: {
    value: number;
    max: number;
    label: string;
    /** Was ein Klick auf einen leeren bzw. gefüllten Kreis tut. */
    onTitle?: string;
    offTitle?: string;
    onchange: (value: number) => void;
  } = $props();
</script>

<span class="pips" role="group" aria-label="{label}: {value} von {max}">
  {#each { length: max } as _, i}
    {@const on = i < value}
    <button type="button" class="pip" aria-label="{label} {on ? offTitle : onTitle}" title={on ? offTitle : onTitle}
      onclick={() => onchange(value + (on ? -1 : 1))}><i class="ring" class:on></i></button>
  {/each}
</span>

<style>
  .pips { display: inline-flex; flex-wrap: wrap; justify-content: center; }
  .pip { display: grid; place-items: center; padding: 0.22rem 0.14rem; border: none; background: none; cursor: pointer; }
  .pip .ring { width: 0.85rem; height: 0.85rem; }
  .pip:hover .ring { outline: 1.5px solid var(--arcane); outline-offset: 1px; }
  @media (pointer: coarse) {
    .pip { padding: 0.5rem 0.35rem; }
    .pip .ring { width: 1.1rem; height: 1.1rem; }
  }
</style>
