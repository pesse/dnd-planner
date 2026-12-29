<script lang="ts">
  /** Ein K.O. eintragen. */
  import type { NewKnockout } from '../../services/knockouts';
  import { pushError } from '../../platform/toasts';
  import { titleOfSession, type SessionRef } from '../../utils/session';
  import SessionSelect from '../journal/SessionSelect.svelte';

  let { characters, sessions, causes = [], initialCause = '', session: initialSession = '', fixedSession = false, past = false, fixed = false, onadd }: {
    characters: { uid: string; name: string }[];
    sessions: readonly SessionRef[];
    /** Vorschläge für den Grund. */
    causes?: string[];
    initialCause?: string;
    session?: string;
    /** Die Session steht fest, keine Auswahl. */
    fixedSession?: boolean;
    /** Nachtragen, ohne Zeitpunkt. */
    past?: boolean;
    /** Der eine Charakter steht fest, keine Auswahl. */
    fixed?: boolean;
    onadd: (entry: NewKnockout) => Promise<void>;
  } = $props();

  const listId = $props.id();
  // svelte-ignore state_referenced_locally
  let cause = $state(initialCause);
  let picked = $state('');
  // svelte-ignore state_referenced_locally
  let session = $state(initialSession);
  let busy = $state(false);

  const character = $derived(characters.find((c) => c.uid === picked) ?? (characters.length === 1 ? characters[0] : undefined));

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (!character || busy) return;
    busy = true;
    try {
      await onadd({ character: character.uid, name: character.name, session: session.trim(), cause, at: past ? '' : new Date().toISOString() });
      cause = '';
    } catch (e) {
      pushError(`Das K.O. konnte nicht eingetragen werden: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      busy = false;
    }
  }
</script>

<form onsubmit={submit}>
  {#if !fixed}
    <select value={character?.uid ?? ''} onchange={(e) => (picked = e.currentTarget.value)} aria-label="Charakter">
      <option value="">Wer?</option>
      {#each characters as c (c.uid)}<option value={c.uid}>{c.name || 'Unbenannter Charakter'}</option>{/each}
    </select>
  {/if}
  <input class="cause" bind:value={cause} list={listId} placeholder="Warum? (z. B. Feuerball)" aria-label="Grund" />
  <datalist id={listId}>{#each causes as c (c)}<option value={c}></option>{/each}</datalist>
  {#if fixedSession}
    <span>{titleOfSession(session, sessions)}</span>
  {:else}
    <SessionSelect value={session} {sessions} onchange={(s) => (session = s)} />
  {/if}
  <button class="primary-btn" disabled={!character || busy}>Eintragen</button>
</form>

<style>
  form { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; }
  input, select { font: inherit; color: var(--ink); background: var(--surface); border: 1px solid var(--border); border-radius: 4px; padding: 0.25rem 0.4rem; }
  .cause { flex: 1; min-width: 9rem; }
</style>
