<script lang="ts">
  /** Eine Uhr als Tortenscheibe; ein Klick auf ein Feld füllt bis dorthin, auf das letzte gefüllte leert es. */
  import type { Clock } from '../../schemas/thread';

  let { clock, size = 48, onset, label = '' }: { clock: Clock; size?: number; onset?: (filled: number) => void; label?: string } = $props();

  const r = 45;
  function wedge(i: number): string {
    const a0 = (i / clock.segments) * 2 * Math.PI - Math.PI / 2;
    const a1 = ((i + 1) / clock.segments) * 2 * Math.PI - Math.PI / 2;
    const p = (a: number) => `${50 + r * Math.cos(a)} ${50 + r * Math.sin(a)}`;
    return `M50 50 L${p(a0)} A${r} ${r} 0 0 1 ${p(a1)} Z`;
  }

  const pick = (i: number) => onset?.(clock.filled === i + 1 ? i : i + 1);
</script>

<svg viewBox="0 0 100 100" width={size} height={size} role={onset ? 'group' : 'img'} aria-label="{label ? `${label}: ` : ''}{clock.filled} von {clock.segments}">
  {#each { length: clock.segments } as _, i (i)}
    {#if onset}
      <path
        d={wedge(i)}
        class:filled={i < clock.filled}
        role="button"
        tabindex="0"
        aria-label="Feld {i + 1}"
        onclick={() => pick(i)}
        onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && pick(i)}
      />
    {:else}
      <path d={wedge(i)} class:filled={i < clock.filled} />
    {/if}
  {/each}
</svg>

<style>
  svg {
    flex: none;
    overflow: visible;
  }
  path {
    fill: var(--clock-empty, var(--surface));
    stroke: var(--clock-line, var(--ink-soft));
    stroke-width: 2.5;
    stroke-linejoin: round;
  }
  path.filled {
    fill: var(--clock-fill, var(--red));
  }
  path[role='button'] {
    cursor: pointer;
  }
  path[role='button']:hover {
    opacity: 0.8;
  }
</style>
