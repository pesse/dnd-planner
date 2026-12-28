<script lang="ts">
  /** Persönliches, Gefährte und die Freitext-Merkmale. */
  import './sheet.css';
  import { PERSONAL_ROWS, PERSONALITY_ROWS } from '../../print/character/pages/details';
  import type { Character } from '../../schemas/characterSchema';
  import SheetBox from './SheetBox.svelte';

  let { character: c, companionImageUrl }: { character: Character; companionImageUrl: string } = $props();

  const rows = $derived(PERSONAL_ROWS.map(([label, key]) => [label, String(c.personal?.[key] ?? '').trim()]).filter(([, v]) => v));
  const prose = $derived([
    ['Aussehen', c.personal?.aussehen ?? ''],
    ...PERSONALITY_ROWS.map(([label, key]) => [label, String(c[key] ?? '')]),
  ].filter(([, text]) => text.trim()));
  const features = $derived([
    ['Volksmerkmale', c.personal?.rassenmerkmale ?? ''],
    ['Klassenmerkmale', c.classFeatures ?? ''],
  ].filter(([, text]) => text.trim()));
  const companionText = $derived(c.companion?.text?.trim() ?? '');
</script>

{#if rows.length || prose.length || companionText || companionImageUrl}
  <div class="pair">
    {#if rows.length || prose.length}
      <SheetBox title="Persönliches">
        {#if rows.length}
          <dl>
            {#each rows as [label, value] (label)}<dt class="lbl">{label}</dt><dd>{value}</dd>{/each}
          </dl>
        {/if}
        {#each prose as [label, text] (label)}
          <div class="prose"><strong>{label}</strong><p class="preformatted">{text}</p></div>
        {/each}
      </SheetBox>
    {/if}
    {#if companionText || companionImageUrl}
      <SheetBox title="Gefährte">
        {#if companionImageUrl}<img src={companionImageUrl} alt="Gefährte von {c.name}" />{/if}
        {#if companionText}<p class="preformatted">{companionText}</p>{/if}
      </SheetBox>
    {/if}
  </div>
{/if}

{#each features as [title, text] (title)}
  <SheetBox {title}><p class="preformatted cols">{text.trim()}</p></SheetBox>
{/each}

<style>
  .pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(20rem, 100%), 1fr)); gap: 0.8rem; align-items: start; }
  dl { display: grid; grid-template-columns: auto 1fr; margin: 0; }
  dt, dd { margin: 0; padding: 0.15rem 0; border-bottom: 1px dotted var(--border-strong); }
  dt { padding-right: 1rem; align-content: center; }
  dd { font-weight: 600; font-size: 0.85rem; }
  .prose { margin-top: 0.5rem; }
  p { margin: 0; }
  .cols { columns: 22rem 2; column-gap: 1.4rem; }
  img { float: left; width: 7.5rem; margin: 0 0.7rem 0.3rem 0; border: 1px solid var(--border-strong); border-radius: 6px; }
</style>
