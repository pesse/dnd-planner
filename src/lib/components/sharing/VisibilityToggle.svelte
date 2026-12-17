<script lang="ts">
  import EyeIcon from '../ui/EyeIcon.svelte';
  import type { Visibility } from '../../schemas/sharing';

  let { value, onchange, label = 'Spieler sehen das' }: {
    value: Visibility;
    onchange: (next: Visibility) => void;
    label?: string;
  } = $props();

  const shared = $derived(value === 'players');
</script>

<button
  type="button"
  class="visibility"
  class:shared
  title={shared ? 'Für Spieler freigegeben — klicken für „nur Spielleitung"' : 'Nur Spielleitung — klicken, um es für Spieler freizugeben'}
  onclick={() => onchange(shared ? 'gm' : 'players')}
>
  <EyeIcon closed={!shared} />
  <span>{shared ? label : 'Nur SL'}</span>
</button>

<style>
  .visibility {
    display: inline-flex;
    align-items: center;
    gap: 0.35em;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 4px;
    color: var(--ink-muted);
    padding: 0.15em 0.6em;
    font: inherit;
    font-size: 0.8rem;
    cursor: pointer;
  }
  .visibility.shared {
    color: var(--green);
    border-color: var(--green);
  }
  .visibility :global(.eye-icon) {
    width: 1.1em;
    height: 1.1em;
  }
</style>
