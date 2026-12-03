<script lang="ts">
  import type { Character } from '../../schemas/characterSchema';
  import { previewFacts } from '../../services/wizard/previewFacts';
  import FactList from '../tooltips/FactList.svelte';
  import type { FactGroup } from '../../services/factList';
  import type { RulesContext } from '../../domain/rulesContext';

  let { character, rules }: { character: Character | null; rules: Promise<RulesContext> } = $props();

  let groups = $state<FactGroup[]>([]);
  $effect(() => {
    const c = character;
    if (!c) { groups = []; return; }
    let cancelled = false;
    void rules.then((r) => previewFacts(c, r)).then((g) => { if (!cancelled) groups = g; }, () => {});
    return () => { cancelled = true; };
  });
</script>

{#if character}
  <FactList title="Was du mitbringst" {groups} />
{/if}
