<script lang="ts">
  /** Schnelleingabe der Chronik im Spiel-Tab; „Ist passiert“ am Ortsblatt füllt sie vor. */
  import PanelSection from './PanelSection.svelte';
  import ChronicleComposer from '../chronicle/ChronicleComposer.svelte';
  import { chronicleDraft } from '../../services/chronicleDraft.svelte';

  let { campaignDir }: { campaignDir: string } = $props();
</script>

<PanelSection title="Chronik">
  <ChronicleComposer {campaignDir} bind:draft={() => chronicleDraft, (v) => Object.assign(chronicleDraft, v)} compact />
</PanelSection>
