<script lang="ts">
  /** Das Kopfband des Bogens: Name, Rüstungsklasse im Schild, Bewegungsrate, Kennfelder. */
  import './sheet.css';
  import { formatClassLevel, formatSpecies } from '../../schemas/classLevelText';
  import { SHIELD_OUTLINE } from '../../print/character/css/overview';
  import { textTip } from '../ui/textTip.svelte';
  import SheetBox from './SheetBox.svelte';
  import type { Character } from '../../schemas/characterSchema';
  import type { ArmorClassForm } from '../../domain/derived/armorClass';

  let { character: c, portraitUrl, acTipHtml, speedTipHtml, acForms, acSituational }: {
    character: Character;
    portraitUrl: string;
    /** Leer, solange die Bibliotheken laden. */
    acTipHtml: string;
    speedTipHtml: string;
    acForms: ArmorClassForm[];
    acSituational: { labelDe: string; line: string }[];
  } = $props();

  const ids = $derived([
    ['Klassen & Stufen', c.classLevel || formatClassLevel(c.classes ?? [])],
    ['Spieler*in', c.playerName],
    ['Hintergrund', c.background],
    ['Volk', c.race || formatSpecies(c.species)],
    ['Erfahrung', c.xp],
  ].filter(([, value]) => value?.trim()));
  const speed = $derived(/^[\d.,]+$/.test(c.speed.trim()) ? `${c.speed.trim()} m` : c.speed.trim());
</script>

<header class="head" style="--shield:{SHIELD_OUTLINE}">
  <section class="box name-box">
    {#if portraitUrl}<img src={portraitUrl} alt="Porträt von {c.name}" />{/if}
    <div class="name-col">
      <span class="name">{c.name}</span>
      <span class="lbl">Charaktername</span>
    </div>
  </section>

  <div class="shield" class:has-tip={acTipHtml}>
    <span class="lbl">Rüstungsklasse</span>
    <span class="big">{c.ac || '—'}</span>
    {#each acForms as f (f.whenDe)}<span class="alt" use:textTip={f.formulaDe}>{f.value} {f.whenDe}</span>{/each}
    {#each acSituational as s (s.labelDe + s.line)}<span class="alt" use:textTip={s.labelDe}>{s.line}</span>{/each}
    {#if acTipHtml}<span class="tip tip-below">{@html acTipHtml}</span>{/if}
  </div>

  <SheetBox title="Bewegungsrate" cls="speed-box">
    <div class="speed" class:has-tip={speedTipHtml}>
      <span class="big">{speed || '—'}</span>
      {#if speedTipHtml}<span class="tip tip-below">{@html speedTipHtml}</span>{/if}
    </div>
  </SheetBox>

  {#if ids.length}
    <section class="box id-box">
      {#each ids as [label, value] (label)}
        <div class="id" class:wide={value.length > 12}><span class="id-val">{value}</span><span class="lbl">{label}</span></div>
      {/each}
    </section>
  {/if}
</header>

<style>
  .head {
    grid-area: head;
    display: grid;
    grid-template-columns: 1.25fr 8.2rem 8rem 1fr;
    gap: 0.6rem;
  }
  .name-box { display: flex; gap: 0.7rem; }
  .name-box img {
    width: 5rem;
    height: 6.6rem;
    object-fit: cover;
    border: 1px solid var(--border-strong);
    border-radius: 5px;
  }
  .name-col { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; }
  .name { font-family: var(--font-display); font-size: 1.3rem; font-weight: 700; line-height: 1.15; color: var(--arcane); overflow-wrap: break-word; }

  .shield {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 8rem;
    padding: 0.7rem 0.6rem 1.4rem;
    text-align: center;
  }
  .shield::before {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--ink-soft);
    clip-path: var(--shield);
    pointer-events: none;
  }
  .big { font-size: 1.5rem; font-weight: 700; line-height: 1.15; }
  .alt { font-size: 0.7rem; line-height: 1.2; color: var(--ink-soft); cursor: help; }
  .head :global(.speed-box .box-cap) { letter-spacing: 0; padding-inline: 0.25rem; max-width: none; }
  .speed { height: 100%; display: flex; align-items: center; justify-content: center; }

  .id-box { display: grid; grid-template-columns: 1fr 1fr; gap: 0.35rem 0.6rem; grid-auto-flow: dense; align-content: center; }
  .id { min-width: 0; border-bottom: 1px solid var(--border-strong); }
  .id:first-child, .id.wide { grid-column: 1 / -1; }
  .id-val { display: block; font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; }

  @container card (max-width: 760px) {
    .head { grid-template-columns: 1fr 8.2rem 8rem; }
    .id-box { grid-column: 1 / -1; }
  }
  @container card (max-width: 480px) {
    .head { grid-template-columns: 1fr 1fr; }
    .name-box { grid-column: 1 / -1; }
    .shield { width: 8.2rem; justify-self: center; }
  }
  @container card (max-width: 360px) {
    .head { grid-template-columns: minmax(0, 1fr); }
    .head :global(.speed-box) { min-height: 4rem; }
  }
</style>
