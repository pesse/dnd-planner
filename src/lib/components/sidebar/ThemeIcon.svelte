<script lang="ts">
  import type { Theme } from '../../stores/theme';

  let { theme }: { theme: Theme } = $props();
</script>

<svg viewBox="0 0 24 24" aria-hidden="true">
  {#if theme === 'light'}
    <circle cx="12" cy="12" r="4.5" fill="currentColor" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
  {:else if theme === 'dark'}
    <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill="currentColor" />
  {:else}
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" />
  {/if}
</svg>

<style>
  svg {
    display: block;
    width: 1.25rem;
    height: 1.25rem;
    color: var(--gold);
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
