<script lang="ts">
  /** Den letzten Stufenaufstieg zurücknehmen oder mit seinen Eingaben neu durchlaufen. */
  import Modal from '../ui/Modal.svelte';
  import type { Character } from '$lib/schemas/characterSchema';
  import type { LevelLogEntry } from '$lib/schemas/levelLog';
  import type { RulesContext } from '$lib/domain/rulesContext';
  import type { WornAbilityEffect } from '$lib/domain/derived/effectiveAbilities';
  import { lastLevelUp, undoLastLevelUp } from '$lib/domain/levelLog/levelLog';
  import type { Resolution } from '$lib/domain/levelLog/revert';
  import { fieldLabel, itemText, undoLines, valueText } from '$lib/services/levelUndoText';

  let { character, rules, abilityEffects, onundo, onredo, onclose }: {
    character: Character;
    rules: RulesContext | null;
    abilityEffects: readonly WornAbilityEffect[];
    onundo: (before: Character) => void;
    onredo: (before: Character, entry: LevelLogEntry) => void;
    onclose: () => void;
  } = $props();

  let resolutions = $state<Record<string, Resolution>>({});

  const current = $derived($state.snapshot(character) as Character);
  const entry = $derived(lastLevelUp(current));
  const result = $derived(undoLastLevelUp(current, { abilityEffects, resolutions }));
  const lines = $derived(entry && result ? undoLines(entry, new Set(result.conflicts.map((c) => c.id)), rules) : []);
</script>

<Modal title="Letzten Stufenaufstieg zurücknehmen" draggable={false} {onclose}>
  {#if entry && !result}
    <p>
      Dieser Aufstieg ({entry.className} {entry.fromLevel} → {entry.toLevel}) passt nicht mehr zum Charakter: Die Klasse
      steht nicht mehr auf Stufe {entry.toLevel}. Setze sie im Reiter „Bearbeiten“ auf Stufe {entry.toLevel}, um ihn
      zurückzunehmen.
    </p>
  {:else if entry && result}
    <ul>
      {#each lines as line, i (i)}<li>{line}</li>{/each}
    </ul>

    {#if result.conflicts.length}
      <h4>Seit dem Aufstieg geändert</h4>
      {#each result.conflicts as c (c.id)}
        <label class="conflict">
          <span>{fieldLabel(c.path)}</span>
          <select value={c.resolution} onchange={(e) => (resolutions[c.id] = e.currentTarget.value as Resolution)}>
            {#if c.subtracted !== undefined}<option value="subtract">Nur den Zuwachs abziehen ({c.subtracted})</option>{/if}
            <option value="keep">Behalten ({valueText(c.current)})</option>
            <option value="before">Stand vor dem Aufstieg ({valueText(c.before)})</option>
          </select>
        </label>
      {/each}
    {/if}

    {#if result.missing.length}
      <h4>Bitte selbst prüfen</h4>
      <p class="hint">Diese Einträge des Aufstiegs stehen nicht mehr am Charakter. Falls du sie ersetzt hast, bleibt der Ersatz stehen.</p>
      <ul>
        {#each result.missing as m, i (i)}<li>{fieldLabel(m.path)}: {itemText(m.path, m.value, rules)}</li>{/each}
      </ul>
    {/if}

    <p class="hint">Inventar, Geld, Notizen und alles andere seit dem Aufstieg bleibt. Geschrieben wird erst beim Speichern.</p>
  {/if}

  <div class="actions">
    <button class="secondary-btn" onclick={onclose}>Abbrechen</button>
    {#if entry && result}
      <button class="secondary-btn" onclick={() => onundo(result.character)}>Zurücknehmen</button>
      <button class="primary-btn" onclick={() => onredo(result.character, entry)}>Neu bearbeiten</button>
    {/if}
  </div>
</Modal>

<style>
  p, ul { margin: 0; font-size: 0.88rem; line-height: 1.5; }
  ul { padding-left: 1.2rem; }
  h4 { margin: 0.3rem 0 0; font-size: 0.9rem; color: var(--gold); }
  .hint { color: var(--ink-muted); font-size: 0.8rem; }
  .conflict { display: flex; align-items: center; justify-content: space-between; gap: 0.8rem; font-size: 0.88rem; }
  .actions { display: flex; justify-content: flex-end; gap: 0.5rem; }
</style>
