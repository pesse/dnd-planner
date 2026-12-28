<script lang="ts">
  /** Ein K.O. eintragen, mit `multiple` auch mehrere von früher auf einmal. */
  import type { NewKnockout } from '../../services/knockouts';
  import { pushError } from '../../platform/toasts';

  let { characters, sessions, causes = [], initialCause = '', session: initialSession = '', freeSession = false, multiple = false, fixed = false, onadd }: {
    characters: { uid: string; name: string }[];
    sessions: string[];
    /** Vorschläge für den Grund. */
    causes?: string[];
    initialCause?: string;
    session?: string;
    /** Auch Sessions, die nicht in der Liste stehen. */
    freeSession?: boolean;
    /** Nachtragen: mit Anzahl, ohne Zeitpunkt. */
    multiple?: boolean;
    /** Der eine Charakter steht fest, keine Auswahl. */
    fixed?: boolean;
    onadd: (entry: NewKnockout, count: number) => Promise<void>;
  } = $props();

  const listId = $props.id();
  // svelte-ignore state_referenced_locally
  let cause = $state(initialCause);
  let picked = $state('');
  // svelte-ignore state_referenced_locally
  let session = $state(initialSession);
  let count = $state<number | null>(1);
  let busy = $state(false);

  const character = $derived(characters.find((c) => c.uid === picked) ?? (characters.length === 1 ? characters[0] : undefined));
  const valid = $derived(!!character && Number.isInteger(count) && count! >= 1 && count! <= 99);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (!valid || busy) return;
    busy = true;
    try {
      await onadd({ character: character!.uid, name: character!.name, session: session.trim(), cause, at: multiple ? '' : new Date().toISOString() }, count!);
      cause = '';
      count = 1;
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
  {#if freeSession}
    <input class="session" bind:value={session} list="{listId}-sessions" placeholder="Session" aria-label="Session" />
    <datalist id="{listId}-sessions">{#each sessions as s (s)}<option value={s}></option>{/each}</datalist>
  {:else if initialSession && multiple}
    <span>{initialSession}</span>
  {:else if sessions.length}
    <select bind:value={session} aria-label="Session">
      <option value="">Ohne Session</option>
      {#each sessions as s (s)}<option value={s}>{s}</option>{/each}
    </select>
  {/if}
  {#if multiple}<label>Anzahl <input class="count" type="number" min="1" max="99" bind:value={count} /></label>{/if}
  <button class="primary-btn" disabled={!valid || busy}>Eintragen</button>
</form>

<style>
  form { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; }
  input, select { font: inherit; color: var(--ink); background: var(--surface); border: 1px solid var(--border); border-radius: 4px; padding: 0.25rem 0.4rem; }
  .cause { flex: 1; min-width: 9rem; }
  .session { width: 8rem; }
  .count { width: 3.5rem; }
</style>
