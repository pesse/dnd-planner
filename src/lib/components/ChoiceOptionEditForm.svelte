<script lang="ts">
  /**
   * Editor der Optionen einer deklarierten Zweigwahl (`optionList`/`optionPool`),
   * artefakt-neutral: nur `ChoiceOption[]`, damit dieselbe Komponente an Klassenmerkmal,
   * Trait und Talent hängt.
   *
   * Zwei Dinge, die still brechen, wenn die Oberfläche sie nicht zeigt: `value` ist der
   * stabile Schlüssel der gespeicherten Antwort und der `when.pick`-Kontingente — ein
   * „verbessertes" Label findet seinen Zweig nie wieder; `labelDe` ist ein ZITAT aus
   * `descDe` (**Wächter.**), keine Übersetzung.
   */
  import { SvelteSet } from 'svelte/reactivity';
  import type { CastingGrant } from '$lib/schemas/casting';
  import type { CastingOps } from './DeclarationEditForm.svelte';
  import { type ChoiceOption } from '$lib/schemas/featureChoice';
  import ChoiceOptionRow from './ChoiceOptionRow.svelte';

  let {
    options = $bindable<ChoiceOption[]>(),
    pool = false,
    casting,
    castingOps,
    scope = 'full',
    onchange = () => void 0,
  }: {
    /** Muss mit `bind:` übergeben werden — Hinzufügen/Entfernen/Ordnen ersetzt das Array. */
    options: ChoiceOption[];
    pool?: boolean;
    /** Das Zauberwirken des Merkmals; seine `when.pick`-Kontingente gehören zu den Optionen. */
    casting?: CastingGrant;
    castingOps?: CastingOps;
    scope?: 'full' | 'skills';
    onchange?: () => void;
  } = $props();

  const opened = new SvelteSet<ChoiceOption>();

  const orphanPicks = $derived(
    [...new Set((casting?.quotas ?? []).map((q) => q.when?.pick).filter((p): p is string => !!p))].filter(
      (p) => !options.some((o) => o.value === p),
    ),
  );

  function toggle(option: ChoiceOption) {
    if (opened.has(option)) opened.delete(option);
    else opened.add(option);
  }

  function setAllOpen(open: boolean) {
    opened.clear();
    if (open) for (const o of options) opened.add(o);
  }

  function addOption() {
    options = [...options, { value: '', labelDe: '', helpDe: '', spells: [] }];
    opened.add(options[options.length - 1]);
    onchange();
  }

  function removeOption(i: number) {
    opened.delete(options[i]);
    options = options.filter((_, idx) => idx !== i);
    onchange();
  }

  function renamePick(from: string, to: string) {
    if (!from || from === to) return;
    castingOps?.rename(from, to);
    for (const o of options) {
      const pre = o.prerequisite;
      if (pre?.options?.includes(from)) pre.options = pre.options.map((x) => (x === from ? to : x));
    }
  }

  function moveOption(i: number, delta: number) {
    const j = i + delta;
    if (j < 0 || j >= options.length) return;
    const next = [...options];
    [next[i], next[j]] = [next[j], next[i]];
    options = next;
    onchange();
  }
</script>

<div class="opt-block">
  <div class="opt-bar">
    <p class="hint">
      <strong>Wert (EN)</strong> ist der Schlüssel, gegen den die gespeicherte Antwort matcht —
      wörtlich aus dem englischen Regeltext. <strong>Anzeige (DE)</strong> ist ein Zitat aus der
      deutschen Beschreibung, keine Übersetzung.
    </p>
    {#if options.length > 1}
      <span class="bulk">
        <button type="button" onclick={() => setAllOpen(true)}>alle auf</button>
        <button type="button" onclick={() => setAllOpen(false)}>alle zu</button>
      </span>
    {/if}
  </div>

  {#each orphanPicks as pick}
    <p class="orphan">Ein Zauber-Kontingent hängt an „{pick}", aber keine Option hat diesen Wert mehr.</p>
  {/each}

  <!-- Nach Options-IDENTITÄT gekeyed, nicht nach Index: sonst tauscht das Ordnen nur die
       Props der bestehenden Zeilen, und der lokale Zustand der Unter-Editoren
       (`weaponsOther`-Textzeile in ProficiencyGrantEditForm) landete an der falschen Option. -->
  {#each options as option, i (option)}
    <ChoiceOptionRow
      bind:option={options[i]}
      index={i}
      last={i === options.length - 1}
      open={opened.has(option)}
      {pool}
      {casting}
      {scope}
      {onchange}
      ontoggle={() => toggle(option)}
      onmove={(d) => moveOption(i, d)}
      onremove={() => removeOption(i)}
      onrename={renamePick}
      {castingOps}
      siblings={pool ? options.filter((o) => o !== option && o.value).map((o) => ({ value: o.value, label: o.labelDe })) : []}
    />
  {/each}

  <button class="add-opt" onclick={addOption}>+ Option</button>
</div>

<style>
  .opt-block { display: flex; flex-direction: column; gap: 0.2rem; }
  .opt-bar { display: flex; align-items: flex-start; gap: 0.6rem; }
  .hint { flex: 1; font-size: 0.75rem; color: var(--ink-muted); font-style: italic; margin: 0 0 0.1rem; line-height: 1.45; }
  .hint strong { color: var(--ink-soft); font-weight: 600; }
  .bulk { display: inline-flex; gap: 0.3rem; flex-shrink: 0; }
  .bulk button {
    background: none; border: 1px solid var(--border); border-radius: 4px; cursor: pointer;
    font-family: inherit; font-size: 0.7rem; color: var(--ink-soft); padding: 0.05rem 0.4rem;
  }
  .orphan { margin: 0; font-size: 0.75rem; color: var(--danger); }

  .add-opt {
    align-self: flex-start; background: var(--surface); border: 1px solid var(--border);
    border-radius: 4px; color: var(--ink-soft); cursor: pointer;
    font-family: inherit; font-size: 0.78rem; padding: 0.2rem 0.55rem; margin-top: 0.2rem;
  }
  .add-opt:hover { border-color: var(--mef-accent, var(--arcane)); color: var(--mef-accent, var(--arcane)); }
</style>
