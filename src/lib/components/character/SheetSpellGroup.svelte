<script lang="ts">
  /** Ein Zauberkasten: Werte, Kontingente und die Zauber nach Graden. */
  import './sheet.css';
  import type { Snippet } from 'svelte';
  import { sign } from '../../utils/num';
  import { ABILITY_LABEL_BY_NAME } from '../../schemas/abilities';
  import { CLASS_NAME_DE_BY_SLUG } from '../../domain/core/classProgression';
  import type { SpellQuotaGroup } from '../../domain/spellcasting/grouped';
  import type { BlockedState } from '../../domain/spellcasting/resolve';
  import {
    byLevel, STATE_DE, stateMarking, waivedComponents,
    type ListedSpell, type SpellComponent, type StateMarking,
  } from '../../domain/spellcasting/sheetSpells';
  import { textTip } from '../ui/textTip.svelte';
  import GlossaryTerm from '../ui/GlossaryTerm.svelte';
  import SheetBox from './SheetBox.svelte';

  let { title, hint = '', values = null, spells, quotas = [], blocks = [], name }: {
    title: string;
    hint?: string;
    values?: { abilityDe: string; abilityOptions?: (keyof typeof ABILITY_LABEL_BY_NAME)[]; saveDC: number | null; attackBonus: number | null } | null;
    spells: ListedSpell[];
    quotas?: SpellQuotaGroup[];
    blocks?: BlockedState[];
    /** Der verlinkte Zaubername. */
    name: Snippet<[ListedSpell]>;
  } = $props();

  const COMPONENT_DE: Record<SpellComponent, string> = { verbal: 'verbale Komponente', somatic: 'Gestenkomponente', material: 'Materialkomponente' };

  const levels = $derived(byLevel(spells));
  const chosen = $derived(quotas.filter((q) => !q.fixed));
  const markings = $derived(blocks.map((b) => stateMarking(b, spells)));

  const stateNote = (m: StateMarking): string => `In ${STATE_DE[m.state]}: ${{
    none: 'kein Zaubern',
    all: 'alle diese Zauber wirkbar',
    marked: m.inverted ? 'alle Zauber außer den markierten wirkbar' : 'nur die markierten Zauber wirkbar',
  }[m.scope]}, ${m.concentrationDe}`;

  const quotaTip = (q: SpellQuotaGroup): string => [
    q.lists.length ? `Zauberliste: ${q.lists.map((l) => CLASS_NAME_DE_BY_SLUG[l] ?? l).join(', ')}` : q.from ? `Aus „${q.from.label}“` : '',
    `Wirken: ${q.castNote}`,
    q.swapNote && `Tauschen: ${q.swapNote}`,
  ].filter(Boolean).join('\n');

  const waiverNotes = (s: ListedSpell): string[] => [...new Set(waivedComponents(s.spell, s.riders.waivers)
    .map((w) => `${w.whenDe ? `${w.whenDe} ` : ''}ohne ${w.components.map((c) => COMPONENT_DE[c]).join(' und ')}`))];

  const preparedTip = (s: ListedSpell): string =>
    s.always ? 'Immer vorbereitet, zählt nicht gegen die Vorbereitung' : s.prepared ? 'Vorbereitet' : 'Nicht vorbereitet';
</script>

<SheetBox {title} {hint}>
  {#if values}
    <div class="values">
      {#if values.abilityDe}<span><span class="lbl">Zauberattribut</span> <strong>{values.abilityDe}</strong></span>{/if}
      {#if values.saveDC !== null}
        <span><span class="lbl term" use:textTip={'So hoch muss ein Ziel bei seinem Rettungswurf gegen diese Zauber mindestens kommen.'}>Schwierigkeitsgrad</span> <strong>{values.saveDC}</strong></span>
      {/if}
      {#if values.attackBonus !== null}
        <span><span class="lbl term" use:textTip={`Zauberangriff: 1W20 ${sign(values.attackBonus)} gegen die Rüstungsklasse des Ziels`}>Angriffsbonus</span> <strong>{sign(values.attackBonus)}</strong></span>
      {/if}
      {#if !values.abilityDe && values.abilityOptions?.length}
        <span class="note">Zauberattribut offen ({values.abilityOptions.map((a) => ABILITY_LABEL_BY_NAME[a]).join(' / ')})</span>
      {/if}
    </div>
  {/if}
  {#if chosen.length}
    <div class="quotas">
      {#each chosen as q (q.sourceId + q.quotaId)}
        <span class="term" class:open={q.open > 0} use:textTip={quotaTip(q)}>{q.label}: {q.spells.length} von {q.count}</span>
      {/each}
    </div>
  {/if}
  {#each markings as m (m.state)}<p class="note">{stateNote(m)}</p>{/each}

  <div class="levels" class:cols={levels.length > 1}>
    {#each levels as [level, list] (level)}
      <div class="level">
        <div class="level-head"><span class="crest">{level}</span><span class="lbl">{level === 0 ? 'Zaubertricks' : `Grad ${level}`}</span></div>
        {#each list as s (s.spell.key || s.spell.label)}
          {@const marked = markings.filter((m) => m.marked.has(s.spell.key))}
          {@const notes = [s.note, ...waiverNotes(s)].filter(Boolean)}
          <div class="spell">
            {#if level > 0}<i class="check" class:on={s.prepared} class:always={s.always} use:textTip={preparedTip(s)}></i>{/if}
            <div class="spell-main">
              {@render name(s)}
              {#if s.spell.concentration}<span class="badge"><GlossaryTerm term="Konzentration" /></span>{/if}
              {#if s.spell.castTime === 'bonus'}<span class="badge"><GlossaryTerm term="Bonusaktion" /></span>{/if}
              {#if s.spell.castTime === 'reaction'}<span class="badge"><GlossaryTerm term="Reaktion" /></span>{/if}
              {#if s.spell.ritual}<span class="badge"><GlossaryTerm term="Ritual" /></span>{/if}
              {#each marked as m (m.state)}<span class="badge state">{m.inverted ? 'nicht ' : ''}in {STATE_DE[m.state]}</span>{/each}
              {#if notes.length}<span class="spell-note">{notes.join(' · ')}</span>{/if}
            </div>
          </div>
        {/each}
      </div>
    {/each}
  </div>
</SheetBox>

<style>
  .values { display: flex; flex-wrap: wrap; gap: 0.2rem 1.4rem; padding-bottom: 0.35rem; border-bottom: 1px solid var(--border-strong); }
  .quotas { display: flex; flex-wrap: wrap; gap: 0.2rem 1.2rem; margin-top: 0.35rem; font-size: 0.76rem; color: var(--ink-soft); }
  .quotas .open { color: var(--copper); }
  .levels { margin-top: 0.5rem; }
  .cols { columns: 20rem 2; column-gap: 1.4rem; }
  .level { break-inside: avoid; margin-bottom: 0.6rem; }
  .level-head { display: flex; align-items: center; gap: 0.4rem; margin-bottom: 0.15rem; }
  .level-head .lbl { flex: 1; padding: 0.1rem 0.7rem; border: 1px solid var(--ink-soft); border-radius: 99px; }
  .crest {
    display: grid;
    place-items: center;
    width: 1.35rem;
    height: 1.5rem;
    background: var(--surface);
    clip-path: polygon(50% 0, 100% 22%, 100% 78%, 50% 100%, 0 78%, 0 22%);
    font-size: 0.75rem;
    font-weight: 700;
  }
  .spell { display: flex; gap: 0.45rem; padding: 0.16rem 0; border-bottom: 1px dotted var(--border-strong); break-inside: avoid; }
  .spell-main { min-width: 0; font-size: 0.86rem; }
  .spell-note { display: block; font-size: 0.72rem; font-style: italic; color: var(--ink-muted); }
  .check { flex: 0 0 auto; width: 0.8rem; height: 0.8rem; margin-top: 0.2rem; border: 1px solid var(--ink-soft); border-radius: 2px; padding: 2px; background-clip: content-box; cursor: help; }
  .check.on { background-color: var(--ink-soft); }
  .check.always { background-clip: border-box; }
  .state { color: var(--green); }
</style>
