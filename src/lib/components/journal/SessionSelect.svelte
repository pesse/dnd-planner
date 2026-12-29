<script lang="ts">
  /** Eine Session wählen oder eine neue benennen. */
  import { tick } from 'svelte';
  import { resolveSession, titleOfSession, type SessionRef } from '../../utils/session';

  let { value, sessions, onchange, empty = 'Ohne Session' }: {
    value: string;
    /** Älteste zuerst. */
    sessions: readonly SessionRef[];
    onchange: (session: string) => void;
    /** Beschriftung, wenn keine gewählt ist. */
    empty?: string;
  } = $props();

  const NEW = '\0neu';
  let naming = $state(false);
  let input = $state<HTMLInputElement>();

  const current = $derived(resolveSession(value, sessions));
  const known = $derived(sessions.some((s) => s.name === current));

  async function pick(e: Event & { currentTarget: HTMLSelectElement }) {
    const next = e.currentTarget.value;
    if (next !== NEW) return onchange(next);
    e.currentTarget.value = current;
    naming = true;
    await tick();
    input?.focus();
  }

  function commit(text: string) {
    if (!naming) return;
    naming = false;
    if (text.trim()) onchange(resolveSession(text, sessions));
  }

  function onkeydown(e: KeyboardEvent & { currentTarget: HTMLInputElement }) {
    if (e.key !== 'Enter' && e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    commit(e.key === 'Enter' ? e.currentTarget.value : '');
  }
</script>

{#if naming}
  <input bind:this={input} placeholder="z. B. 8 oder Das Fest" aria-label="Name der neuen Session" maxlength="80" {onkeydown} onblur={(e) => commit(e.currentTarget.value)} />
{:else}
  <select value={current} aria-label="Session" onchange={pick}>
    <option value="">{empty}</option>
    {#if current && !known}<option value={current}>{titleOfSession(current, sessions)}</option>{/if}
    {#each [...sessions].reverse() as s (s.name)}<option value={s.name}>{s.title}</option>{/each}
    <option value={NEW}>Neue Session …</option>
  </select>
{/if}

<style>
  select, input { font: inherit; color: var(--ink); background: var(--surface); border: 1px solid var(--border); border-radius: 4px; padding: 0.25rem 0.4rem; max-width: 14rem; }
</style>
