<script lang="ts">
  /** Die Würfel-Box der SL über der Karte; Schaden und Heilung gehen an die gewählte Figur. */
  import { isFighter } from '../../schemas/battleMap';
  import { diceTray } from '../../services/dice/diceTray.svelte';
  import type { MapEditor } from '../../services/battleMap/mapEditor.svelte';
  import { hpAfter } from '../../services/battleMap/tokenDetails';
  import DiceTray from '../dice/DiceTray.svelte';
  import { pinnableTip } from './tips/pinnableTip';

  let { editor, campaignDir }: { editor: MapEditor; campaignDir: string } = $props();

  const fighter = $derived(editor.selected && isFighter(editor.selected) ? editor.selected : null);

  async function apply(sign: 1 | -1, amount: number) {
    if (!fighter) return;
    if (fighter.kind === 'character') return editor.showHp(fighter.id, sign * amount);
    const next = await hpAfter(fighter, campaignDir, sign * amount);
    if (next) editor.setHp(fighter.id, next);
  }
</script>

{#if diceTray.open}
  <div class="lay">
    <DiceTray target={fighter && { name: fighter.name, apply }} sharable tip={pinnableTip} onclose={() => (diceTray.open = false)} />
  </div>
{/if}

<style>
  .lay { display: contents; --dice-right: calc(clamp(20rem, 26vw, 28rem) + 0.75rem); }
</style>
