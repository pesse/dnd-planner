<script lang="ts">
  /** Was für diesen Abend bereitliegt; die Spielmappe druckt es für Spielleitung und Spieler. */
  import { PLAN_KINDS, sessionPlanSchema, type PlanKind, type SessionPlan } from '../../schemas/sessionPlan';
  import { listPlanTargets, readSessionPlan, writeSessionPlan, type PlanTarget } from '../../services/sessionPlan';
  import SessionFolderDialog from './SessionFolderDialog.svelte';
  import { invoke } from '@tauri-apps/api/core';

  let { sessionPath }: { sessionPath: string } = $props();

  const campaignDir = $derived(sessionPath.replace(/\/sessions\/[^/]+$/, ''));
  const session = $derived(sessionPath.replace(/^.*\//, '').replace(/\.md$/, ''));

  let plan = $state<SessionPlan>(sessionPlanSchema.parse({}));
  let targets = $state<Record<PlanKind, PlanTarget[]> | null>(null);
  let open = $state(true);
  let folderOpen = $state(false);

  $effect(() => {
    const dir = campaignDir;
    const s = session;
    void readSessionPlan(dir, s).then((p) => (plan = p));
    void listPlanTargets(dir).then((t) => (targets = t));
  });

  let title = $state('');
  $effect(() => {
    const path = sessionPath;
    title = session;
    void invoke<string>('read_file_content', { path }).then((md) => (title = md.match(/^#\s+(.+)$/m)?.[1].trim() || title), () => {});
  });

  const count = $derived(PLAN_KINDS.reduce((n, k) => n + plan[k.kind].length, 0));
  const labelOf = (kind: PlanKind, ref: string): string => targets?.[kind].find((t) => t.ref === ref)?.label ?? ref.replace(/^.*\//, '').replace(/\.json$/, '');

  async function save() {
    await writeSessionPlan(campaignDir, session, $state.snapshot(plan));
  }

  let notesTimer: ReturnType<typeof setTimeout> | undefined;
  function editNotes(value: string) {
    plan.notes = value;
    clearTimeout(notesTimer);
    const dir = campaignDir;
    const s = session;
    const snapshot = $state.snapshot(plan);
    notesTimer = setTimeout(() => void writeSessionPlan(dir, s, snapshot), 600);
  }

  function add(kind: PlanKind, ref: string) {
    if (!ref || plan[kind].includes(ref)) return;
    plan[kind] = [...plan[kind], ref];
    void save();
  }

  function remove(kind: PlanKind, ref: string) {
    plan[kind] = plan[kind].filter((r) => r !== ref);
    void save();
  }
</script>

<details class="session-plan" bind:open>
  <summary>
    <span>Plan für diesen Abend{count ? ` (${count})` : ''}</span>
    <button class="folder" onclick={(e) => { e.preventDefault(); folderOpen = true; }}>Spielmappe …</button>
  </summary>
  <textarea rows="2" placeholder="Einstieg, Erinnerungen, was heute anstehen könnte" value={plan.notes} oninput={(e) => editNotes(e.currentTarget.value)}></textarea>
  <div class="kinds">
    {#each PLAN_KINDS as { kind, label } (kind)}
      {@const free = (targets?.[kind] ?? []).filter((t) => !plan[kind].includes(t.ref))}
      <div class="kind">
        <span class="label">{label}</span>
        {#each plan[kind] as ref (ref)}
          <span class="chip">{labelOf(kind, ref)}<button aria-label="{labelOf(kind, ref)} aus dem Plan nehmen" onclick={() => remove(kind, ref)}>✕</button></span>
        {/each}
        {#if free.length}
          <select aria-label="{label} hinzufügen" onchange={(e) => { const v = e.currentTarget.value; e.currentTarget.value = ''; add(kind, v); }}>
            <option value="">+</option>
            {#each free as t (t.ref)}<option value={t.ref}>{t.label}</option>{/each}
          </select>
        {/if}
      </div>
    {/each}
  </div>
</details>

{#if folderOpen}
  <SessionFolderDialog {campaignDir} {title} plan={$state.snapshot(plan)} onclose={() => (folderOpen = false)} />
{/if}

<style>
  .session-plan {
    padding: 0.5rem 1rem;
    border-bottom: 1px solid var(--border);
  }
  summary {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    cursor: pointer;
    font-family: var(--font-display);
    margin-bottom: 0.4rem;
  }
  .folder {
    margin-left: auto;
    font-size: 0.8rem;
  }
  textarea {
    width: 100%;
    box-sizing: border-box;
    margin-bottom: 0.4rem;
    background: var(--bg-panel);
    border: 1px solid var(--surface);
    border-radius: 4px;
    color: var(--ink);
    font: inherit;
    font-size: 0.85rem;
    padding: 0.3rem 0.5rem;
    resize: vertical;
  }
  .kinds {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }
  .kind {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.3rem;
  }
  .label {
    width: 5.5rem;
    font-size: 0.68rem;
    font-weight: 600;
    color: var(--ink-muted);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .chip {
    display: flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0.05rem 0.2rem 0.05rem 0.5rem;
    border: 1px solid var(--border);
    border-radius: 999px;
    font-size: 0.8rem;
  }
  .chip button {
    border: none;
    background: none;
    padding: 0 0.2rem;
    font-size: 0.7rem;
    cursor: pointer;
  }
  select {
    font-size: 0.8rem;
  }
</style>
