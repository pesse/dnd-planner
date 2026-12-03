<script lang="ts">
  /**
   * EINE deklarierte Merkmalswahl, rein präsentierend: Frage, Antwort und Wirkung
   * beschafft der Aufrufer über `services/featurePanel/characterChoices.ts`.
   *
   * „Übernehmen" statt Auto-Anwendung, weil `applyChanges` additiv ist und ein Klick auf
   * eine Option Übungen, Zauber und Häkchen nicht im Vorbeigehen setzen darf. `diff`
   * blendet die Tönung selbst ein — eine `use:diffMark` des Aufrufers griffe hier nicht.
   */
  import TooltipSelect, { type TooltipOption } from '../ui/TooltipSelect.svelte';
  import LanguagePicker from './LanguagePicker.svelte';
  import Markdown from '../ui/Markdown.svelte';
  import { optionLabel, type AnalysisChoice } from '../../services/core/analysisTypes';
  import { isLanguageChoice } from '../../services/declaration/languages';
  import type { FeatureNote } from '../../services/featureText';
  import type { DiffDir } from '../../utils/diffHighlight';

  let {
    choice,
    answer,
    open,
    gainedAt,
    showLevel = false,
    pendingGrants = false,
    hint = '',
    note = null,
    title = '',
    knownLanguages = [],
    flagged = [],
    diff = 'none',
    onchange,
    onapply,
  }: {
    choice: AnalysisChoice;
    /** Kanonische (englische) Werte; leer = offen. */
    answer: string[];
    open: boolean;
    gainedAt: number;
    showLevel?: boolean;
    pendingGrants?: boolean;
    hint?: string;
    /** Das Merkmal, das die Wahl erzwingt — ohne seine Options-Absätze, die im Tooltip stehen. */
    note?: FeatureNote | null;
    /** Ersetzt die Frage als Überschrift, etwa ohne den Merkmalsnamen, den der Aufrufer schon zeigt. */
    title?: string;
    knownLanguages?: readonly string[];
    flagged?: string[];
    diff?: DiffDir;
    onchange: (next: string[]) => void;
    onapply: () => void;
  } = $props();

  const multiple = $derived(choice.type === 'multiselect');
  // Ohne Optionen wäre ein Picker eine Lüge: die Sprachwahl hat kein Vokabular, also ein
  // Eingabefeld. Übernommen wird beim Verlassen — pro Tastendruck ins Ledger zu schreiben
  // zerschnitte jede Eingabe am ersten Komma.
  const freeText = $derived(choice.type === 'text');
  const options = $derived<TooltipOption[]>(
    choice.options.map((value, i) => ({
      value,
      label: optionLabel(choice, i),
      tooltip: choice.optionHelpDe[value] || '',
    })),
  );
  const languages = $derived(isLanguageChoice(choice));
  const label = $derived(title || choice.questionDe?.trim() || choice.question);
  const help = $derived(choice.helpDe?.trim() ?? '');

  const splitText = (raw: string): string[] => raw.split(',').map((s) => s.trim()).filter(Boolean);
</script>

<div class="choice" class:open class:diff-up={diff === 'up'} class:diff-down={diff === 'down'}>
  <div class="ch-head">
    <span class="ch-label">{label}</span>
    {#if showLevel}<span class="ch-lvl">Stufe {gainedAt}</span>{/if}
    {#if open}
      <span class="ch-open" title="Diese Wahl ist noch nicht getroffen">offen</span>
    {:else if (multiple || freeText) && choice.max > 1 && !languages}
      <span class="ch-count" class:full={answer.length >= choice.max}>{answer.length} von {choice.max}</span>
    {/if}
  </div>

  {#if note}
    <details class="ch-note" open>
      <summary>{note.titleDe}</summary>
      <Markdown source={note.text} />
    </details>
  {/if}

  <div class="ch-body">
    <div class="ch-select">
      {#if languages}
        <LanguagePicker selected={answer} max={choice.max} known={knownLanguages} {onchange} />
      {:else if freeText}
        <input
          class="input"
          type="text"
          value={answer.join(', ')}
          placeholder={choice.max > 1 ? `${choice.max} Angaben, durch Komma getrennt` : '— offen —'}
          onchange={(e) => onchange(splitText(e.currentTarget.value))}
        />
      {:else}
        <TooltipSelect
          {options}
          selected={answer}
          {multiple}
          max={choice.max}
          placeholder="— offen —"
          onchange={(next) => onchange(next)}
        />
      {/if}
    </div>
    {#if pendingGrants}
      <button type="button" class="ch-apply" title="Übungen, Häkchen und Zauber dieser Wahl in den Bogen eintragen"
        onclick={onapply}>Übernehmen</button>
    {/if}
  </div>

  {#if help}<p class="ch-help">{help}</p>{/if}
  {#if hint}<p class="ch-hint">{hint}</p>{/if}
  {#if flagged.length}
    <p class="ch-warn">Nicht in der Zauberbibliothek: {flagged.join(', ')} — bitte als Zauberkarte anlegen.</p>
  {/if}
</div>

<style>
  .choice {
    border: 1px solid color-mix(in srgb, var(--copper) 35%, var(--surface));
    border-radius: 5px; background: color-mix(in srgb, var(--copper) 6%, var(--bg-panel));
    padding: 0.4rem 0.55rem; margin: 0.3rem 0;
    display: flex; flex-direction: column; gap: 0.3rem;
  }
  .choice.open {
    border-color: color-mix(in srgb, var(--gold) 45%, var(--bg));
    background: color-mix(in srgb, var(--gold) 8%, var(--bg-panel));
  }
  .ch-head { display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; }
  .ch-note { font-size: 0.72rem; color: var(--ink-muted); }
  .ch-note summary { color: var(--copper); cursor: pointer; }
  .ch-note :global(.md) { margin-top: 0.25rem; }
  .ch-label { font-size: 0.74rem; color: var(--copper); }
  .choice.open .ch-label { color: var(--gold); }
  .ch-lvl, .ch-count { font-size: 0.7rem; color: var(--ink-muted); }
  .ch-count.full { color: var(--copper); }
  .ch-open {
    font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.06em;
    color: var(--gold); border: 1px solid color-mix(in srgb, var(--gold) 45%, var(--bg));
    background: color-mix(in srgb, var(--gold) 12%, var(--bg)); border-radius: 3px;
    padding: 0.02rem 0.35rem;
  }
  .ch-body { display: flex; align-items: flex-start; gap: 0.4rem; }
  .ch-select { flex: 1 1 auto; min-width: 0; }
  .ch-apply {
    flex: 0 0 auto; background: var(--bg-panel); border: 1px solid var(--copper);
    border-radius: 5px; color: var(--copper); cursor: pointer; font: inherit;
    font-size: 0.76rem; padding: 0.4rem 0.6rem;
  }
  .ch-apply:hover { background: color-mix(in srgb, var(--copper) 20%, var(--bg-panel)); color: var(--ink); }
  .ch-help, .ch-hint { margin: 0; font-size: 0.72rem; color: var(--ink-muted); font-style: italic; }
  .ch-warn { margin: 0; font-size: 0.72rem; color: var(--danger); }
</style>
