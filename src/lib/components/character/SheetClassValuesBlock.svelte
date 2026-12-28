<script lang="ts">
  import './sheet.css';
  import type { ClassValues } from '../../domain/derived/classValues';
  import { textTip } from '../ui/textTip.svelte';
  import SheetBox from './SheetBox.svelte';

  let { values }: { values: ClassValues[] } = $props();
  const classes = $derived([...new Set(values.map((v) => v.className))]);
</script>

<SheetBox title="Werte" hint={classes.length === 1 ? classes[0] : ''}>
  {#each values as cls (cls.className)}
    {#each cls.tracks as t (t.column)}
      <div class="row"><span class="lbl" class:term={classes.length > 1} use:textTip={classes.length > 1 ? cls.className : ''}>{t.label}</span> <strong>{t.text}</strong></div>
    {/each}
  {/each}
</SheetBox>
