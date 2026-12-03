<script lang="ts">
  /**
   * Zauberwirken je Quelle: Kontingente mit ihrer Auswahl und quellenloser Bestand. Geschrieben
   * werden nur Entscheidungen (`domain/spellcasting/write.ts`) — SG und Angriffsbonus stehen
   * hier read-only. Die Plätze zeigt `ResourcePools`.
   */
  import { navigateTo } from '../../app/navigation';
  import { sign } from '../../utils/num';
  import { ABILITY_LABEL_BY_NAME } from '../../schemas/abilities';
  import { SCHOOL_COLORS } from '../../libraries/spellLibrary';
import { type SpellInfo } from '../../domain/spells';
  import { CLASS_NAME_DE_BY_SLUG } from '../../domain/core/classProgression';
  import { groupedSpellcasting, type SpellQuotaGroup } from '../../domain/spellcasting/grouped';
  import { NO_KNOWN_SPELLS } from '../../domain/spellcasting/known';
  import { pickerKnown, pickLevels, pickLibrary } from '../../domain/spellcasting/picker';
  import type { LoadedSpellcasting } from '../../domain/spellcasting/project';
  import { addExtra, pickedKeys, removeExtra, setPicks } from '../../domain/spellcasting/write';
  import type { CharacterFormFields } from '../../services/characterFormFields';
  import { createSpellHover } from '../ui/spellHover.svelte';
  import SpellTooltip from '../tooltips/SpellTooltip.svelte';
  import SpellPickModal from '../pickers/SpellPickModal.svelte';
  import SpellCreateModal from './SpellCreateModal.svelte';
  import type { Attack, Character } from '../../schemas/characterSchema';
  import type { WeaponAttackContext } from '../../services/attackCalc';
  import { spellAttackIndexOf, toggleRiderSpell, toggleSpellAttack, type SpellAttackOption } from '../../services/spellAttacks';
  import './form.css';

  let {
    form, casting, castingError = '', spellLibrary, saved, fixLabel, onfix, onlibraryreload,
    attacks, attackCtx, spellAttacks, riderSpells, chosenRiders = $bindable(),
  }: {
    form: CharacterFormFields;
    casting: LoadedSpellcasting | null;
    castingError?: string;
    spellLibrary: SpellInfo[];
    saved?: Character | null;
    fixLabel?: string;
    onfix: () => void;
    onlibraryreload: () => Promise<void> | void;
    attacks: Attack[];
    attackCtx: WeaponAttackContext;
    /** Zauber des Charakters mit `attack`-Block; leer, solange das Zauberwirken lädt. */
    spellAttacks: SpellAttackOption[];
    /** Zauber mit `attackEffects` (Fesselnder Schlag); ⚔ schaltet sie in `chosenRiders`. */
    riderSpells: SpellAttackOption[];
    chosenRiders: string[];
  } = $props();

  const block = $derived(form.spellcasting);
  const view = $derived(casting ? groupedSpellcasting(casting.state, casting.lookup) : null);

  const byKey = $derived(new Map(spellLibrary.filter((s) => s.key).map((s) => [s.key as string, s])));
  const infoOf = (key: string): SpellInfo | undefined => byKey.get(key);

  async function openSpellPage(key: string) {
    const info = infoOf(key);
    if (!info?.path) return;
    const name = info.path.split('/').pop()?.replace('.json', '') ?? key;
    await navigateTo({ name, path: info.path, type: 'spell' });
  }

  let picking = $state<SpellQuotaGroup | null>(null);
  let creating = $state<{ name: string; levels: number[] } | null>(null);
  let extraQuery = $state('');

  const listLabel = (lists: string[]): string =>
    lists.map((l) => CLASS_NAME_DE_BY_SLUG[l] ?? l).join(', ');

  const modalKnown = $derived(view && picking ? pickerKnown(view, picking) : NO_KNOWN_SPELLS);

  function applyPicks(quota: SpellQuotaGroup, keys: string[]) {
    const before = quotaPicks(quota);
    setPicks(block, quota.sourceId, quota.quotaId, keys);
    form.spellcasting = { ...block };
    for (const key of before) if (!keys.includes(key)) dropAttackIfGone(key);
  }

  const attackOptionOf = (key: string): SpellAttackOption | undefined => spellAttacks.find((o) => o.key === key);

  // Wie beim Inventar: wer den Zauber nicht mehr hat, verliert seine Angriffszeile.
  // Feste Kontingente zählen mit, sie stehen nicht in `picks`.
  function dropAttackIfGone(key: string) {
    const stillOwned = Object.values(block.sources).some((s) => Object.values(s.picks).some((l) => l.includes(key)))
      || (block.manual?.extra ?? []).includes(key)
      || (view?.sources ?? []).some((s) => s.quotas.some((q) => q.fixed && q.spells.some((x) => x.key === key)));
    if (stillOwned) return;
    const at = spellAttackIndexOf(attacks, key);
    if (at >= 0) attacks.splice(at, 1);
    if (chosenRiders.includes(key)) toggleRiderSpell(chosenRiders, key);
  }

  // Aus `block` und NICHT aus `quota.spells`: `picking` friert das Kontingent der damaligen
  // `view` ein, und `view` entsteht asynchron neu — der offene Dialog sähe seine eigenen
  // Schreibvorgänge nie und könnte nichts abwählen.
  const quotaPicks = (quota: SpellQuotaGroup): string[] =>
    pickedKeys(block, quota.sourceId, quota.quotaId);

  function addExtraSpell(info: SpellInfo | undefined) {
    if (!info?.key) return;
    addExtra(block, info.key);
    form.spellcasting = { ...block };
    extraQuery = '';
  }

  function dropExtra(key: string) {
    removeExtra(block, key);
    form.spellcasting = { ...block };
    dropAttackIfGone(key);
  }

  async function onSpellCreated(canonical: string) {
    creating = null;
    await onlibraryreload();
    addExtraSpell(spellLibrary.find((s) => s.name === canonical));
  }

  const extraMatches = $derived.by(() => {
    const q = extraQuery.trim().toLowerCase();
    if (!q) return [];
    return spellLibrary
      .filter((s) => s.name.toLowerCase().includes(q) || (s.name_en ?? '').toLowerCase().includes(q))
      .slice(0, 8);
  });

  const hover = createSpellHover(() => new Map(spellLibrary.map((s) => [s.name, s])));
  const spellColor = (key: string): string => SCHOOL_COLORS[infoOf(key)?.school ?? ''] ?? '';
  const savedKeys = $derived(
    new Set(
      Object.values(saved?.spellcasting?.sources ?? {}).flatMap((s) => Object.values(s.picks).flat()),
    ),
  );
</script>

{#snippet attackToggle(key: string)}
  {@const option = attackOptionOf(key)}
  {#if option}
    {@const inAttacks = spellAttackIndexOf(attacks, key) >= 0}
    <button type="button" class="atk-toggle" class:active={inAttacks}
      title={inAttacks ? 'Aus der Angriffe-Tabelle entfernen' : 'In die Angriffe-Tabelle eintragen'}
      onclick={() => toggleSpellAttack(attacks, option, attackCtx)}>⚔</button>
  {:else if riderSpells.some((o) => o.key === key)}
    {@const shown = chosenRiders.includes(key)}
    <button type="button" class="atk-toggle" class:active={shown}
      title={shown ? 'Nicht mehr bei den Angriffen anzeigen' : 'Bei den Angriffen als Zusatz anzeigen'}
      onclick={() => toggleRiderSpell(chosenRiders, key)}>⚔</button>
  {/if}
{/snippet}

{#if fixLabel}
  <button class="btn-link-all" onclick={onfix}
    title="Übernimmt den alten Zauberblock in Kontingente und quellenlosen Bestand. Wird beim Speichern geschrieben.">
    🔗 {fixLabel}
  </button>
{/if}

{#if !view}
  {#if castingError}
    <p class="casting-issue">Zauberquellen konnten nicht aufgelöst werden: {castingError}</p>
  {:else}
    <p class="auto-hint">Zauberquellen werden aufgelöst …</p>
  {/if}
{:else}
  <!-- Auch NEBEN vorhandenen Quellen: ein zweiter Fehlschlag bliebe sonst unsichtbar. -->
  {#each view.issues as issue (issue.kind + issue.text)}
    <p class="casting-issue">{issue.text}</p>
  {/each}

  {#if !view.sources.length && !view.issues.length}
    <p class="auto-hint">Keine Zauberquelle — Klasse, Volk oder Talent müssen mit der Bibliothek verknüpft sein.</p>
  {/if}

  {#each view.sources as source (source.id)}
    <div class="source-block">
      <div class="source-head">
        <div class="source-title">
          <span class="source-label">{source.label}</span>
          {#if source.featureDe}<span class="source-feature">{source.featureDe}</span>{/if}
        </div>
        {#if source.abilityOptions.length}
          <!-- Nur der Hinweis: die Wahl gehört zum MERKMAL und steht in der Merkmalsleiste. -->
          <span class="ability-open" title="Zauberattribut in der Merkmals-Leiste wählen">
            Zauberattribut offen ({source.abilityOptions.map((a) => ABILITY_LABEL_BY_NAME[a]).join('/')})
          </span>
        {:else if source.abilityDe}
          <span class="source-values">
            {source.abilityDe}{#if source.saveDC !== null} · SG {source.saveDC}{/if}{#if source.attackBonus !== null} · Angriff {sign(source.attackBonus)}{/if}
          </span>
        {/if}
      </div>

      {#each source.quotas as quota (quota.quotaId)}
        <div class="quota-row">
          <span class="quota-label">
            {quota.label}
            {#if !quota.fixed}<span class="quota-count" class:over={quota.spells.length > quota.count}>{quota.spells.length} / {quota.count}</span>{/if}
            {#if quota.lists.length}<span class="quota-lists">{listLabel(quota.lists)}</span>
            {:else if quota.from}<span class="quota-lists">aus „{quota.from.label}"</span>{/if}
            <span class="quota-cast">{quota.castNote}</span>
          </span>
          <div class="tag-editor">
            {#each quota.spells as spell (spell.key)}
              <span class="tag" style="color:{spellColor(spell.key) || 'inherit'}"
                class:fresh={!savedKeys.has(spell.key) && !quota.fixed}>
                {@render attackToggle(spell.key)}
                <span class="spell-link" class:linked={!!infoOf(spell.key)?.path}
                  role="button" tabindex="0"
                  onclick={() => openSpellPage(spell.key)}
                  onkeydown={(e) => e.key === 'Enter' && openSpellPage(spell.key)}
                  onmouseenter={(e) => hover.show(e, spell.label)}
                  onmousemove={hover.move}
                  onmouseleave={hover.hide}>{spell.label}</span>
                {#if !quota.fixed}
                  <button onclick={() => applyPicks(quota, quotaPicks(quota).filter((k) => k !== spell.key))}>✕</button>
                {/if}
              </span>
            {/each}
          </div>
          {#if !quota.fixed}
            <button type="button" class="btn-pick" disabled={!spellLibrary.length}
              title={quota.swapNote || 'Zauber dieses Kontingents wählen'}
              onclick={() => (picking = quota)}>
              📖 Wählen
            </button>
          {/if}
        </div>
      {/each}
    </div>
  {/each}

  <h3 style="margin-top:0.75rem">Ohne Quelle</h3>
  <div class="tag-editor">
    {#each view.extra as spell (spell.key)}
      <span class="tag" style="color:{spellColor(spell.key) || 'inherit'}">
        {@render attackToggle(spell.key)}
        <span class="spell-link" class:linked={!!infoOf(spell.key)?.path}
          role="button" tabindex="0"
          onclick={() => openSpellPage(spell.key)}
          onkeydown={(e) => e.key === 'Enter' && openSpellPage(spell.key)}
          onmouseenter={(e) => hover.show(e, spell.label)}
          onmousemove={hover.move}
          onmouseleave={hover.hide}>{spell.label}</span>
        <button onclick={() => dropExtra(spell.key)}>✕</button>
      </span>
    {/each}
  </div>
  <div class="extra-add">
    <input class="input" placeholder="Zauber suchen…" bind:value={extraQuery} />
    {#if extraMatches.length}
      <ul class="extra-list">
        {#each extraMatches as match (match.path)}
          <li><button type="button" onclick={() => addExtraSpell(match)}>{match.name}</button></li>
        {/each}
      </ul>
    {:else if extraQuery.trim()}
      <button type="button" class="create-btn" onclick={() => (creating = { name: extraQuery.trim(), levels: [] })}>
        ＋ „{extraQuery.trim()}" anlegen
      </button>
    {/if}
  </div>
{/if}

{#if picking}
  {@const quota = picking}
  <SpellPickModal title={quota.from ? `${quota.label} — aus „${quota.from.label}"` : quota.label}
    library={pickLibrary(quota, spellLibrary)}
    spellLevels={pickLevels(quota)} spellClass={quota.lists[0] ?? ''} max={quota.count} enforceMax={false}
    known={modalKnown}
    bind:picks={() => quotaPicks(quota), (keys) => applyPicks(quota, keys)}
    onclose={() => (picking = null)} />
{/if}

{#if creating}
  <SpellCreateModal name={creating.name} levels={creating.levels}
    onclose={() => (creating = null)} oncreated={onSpellCreated} />
{/if}

<SpellTooltip spell={hover.spell} x={hover.x} y={hover.y} />

<style>
  .casting-issue {
    font-size: 0.75rem; color: var(--danger);
    margin: 0.3rem 0 0; padding-left: 0.6rem;
    border-left: 2px solid var(--danger);
  }
  .source-block {
    border: 1px solid var(--border); border-radius: 6px;
    padding: 0.5rem 0.6rem; margin-bottom: 0.5rem;
    display: flex; flex-direction: column; gap: 0.4rem;
  }
  .source-head { display: flex; align-items: baseline; gap: 0.6rem; flex-wrap: wrap; }
  .source-title { display: flex; flex-direction: column; gap: 0.05rem; }
  .source-label { font-weight: 600; font-family: var(--font-display, inherit); }
  .source-feature { font-size: 0.72rem; color: var(--ink-muted); }
  .source-values { font-size: 0.78rem; color: var(--ink-muted); }
  .ability-open { font-size: 0.75rem; color: var(--ink-muted); font-style: italic; }
  .quota-row { display: flex; align-items: flex-start; gap: 0.5rem; flex-wrap: wrap; }
  .quota-label {
    font-size: 0.75rem; color: var(--ink-muted); min-width: 11rem;
    display: flex; flex-direction: column; gap: 0.1rem;
  }
  .quota-count { font-variant-numeric: tabular-nums; }
  .quota-count.over { color: var(--red); font-weight: 600; }
  .quota-lists { font-style: italic; }
  .quota-cast { font-size: 0.7rem; color: var(--ink-faint); }
  .tag-editor { flex: 1 1 12rem; }
  .tag.fresh { outline: 1px solid var(--gold); }
  .tag .atk-toggle { color: var(--ink-faint); border: 1px solid transparent; border-radius: 3px; padding: 0 0.15rem; font-size: 0.72rem; }
  .tag .atk-toggle:hover { color: var(--ink-soft); border-color: var(--border); }
  .tag .atk-toggle.active { color: var(--red); border-color: var(--border-strong); background: var(--bg-raised); }
  .extra-add { display: flex; flex-direction: column; gap: 0.25rem; max-width: 22rem; }
  .extra-list { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.25rem; }
  .extra-list button {
    background: var(--surface); border: 1px solid var(--border); border-radius: 999px;
    font-size: 0.78rem; padding: 0.15rem 0.55rem; cursor: pointer; color: var(--ink-soft);
  }
  .create-btn {
    background: none; border: none; cursor: pointer; font-style: italic;
    font-size: 0.78rem; color: var(--arcane, var(--red)); text-align: left; padding: 0;
  }
</style>
