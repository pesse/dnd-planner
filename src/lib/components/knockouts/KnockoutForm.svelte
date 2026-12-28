<script lang="ts">
  /** Ein K.O. eintragen, mit `backfill` auch mehrere von früher auf einmal. */
  import { listSessions } from '../../services/chronicle';
  import { addKnockouts } from '../../services/knockouts';
  import { pushError } from '../../platform/toasts';

  let { campaignDir, characters, causes = [], initialCause = '', backfill = false, onsaved }: {
    campaignDir: string;
    characters: { uid: string; name: string }[];
    /** Vorschläge für den Grund. */
    causes?: string[];
    initialCause?: string;
    backfill?: boolean;
    onsaved?: () => void;
  } = $props();

  const listId = $props.id();
  // svelte-ignore state_referenced_locally
  let cause = $state(initialCause);
  let picked = $state('');
  let session = $state('');
  let sessions = $state<string[]>([]);
  let count = $state<number | null>(1);
  let busy = $state(false);

  const character = $derived(characters.find((c) => c.uid === picked) ?? (characters.length === 1 ? characters[0] : undefined));
  const valid = $derived(!!character && Number.isInteger(count) && count! >= 1 && count! <= 99);

  $effect(() => {
    let live = true;
    void listSessions(campaignDir).then((s) => {
      if (!live) return;
      sessions = s;
      session = backfill ? '' : (s.at(-1) ?? '');
    });
    return () => { live = false; };
  });

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (!valid || busy) return;
    busy = true;
    try {
      await addKnockouts(campaignDir, { character: character!.uid, name: character!.name, session, cause, at: backfill ? '' : new Date().toISOString() }, count!);
      cause = '';
      count = 1;
      onsaved?.();
    } catch {
      pushError('Das K.O. konnte nicht gespeichert werden.');
    } finally {
      busy = false;
    }
  }
</script>

<form onsubmit={submit}>
  {#if characters.length > 1}
    <select bind:value={picked} aria-label="Charakter">
      <option value="">Wer?</option>
      {#each characters as c (c.uid)}<option value={c.uid}>{c.name || 'Unbenannter Charakter'}</option>{/each}
    </select>
  {/if}
  <input class="cause" bind:value={cause} list={listId} placeholder="Warum? (z. B. Feuerball)" aria-label="Grund" />
  <datalist id={listId}>{#each causes as c (c)}<option value={c}></option>{/each}</datalist>
  {#if sessions.length}
    <select bind:value={session} aria-label="Session">
      <option value="">Ohne Session</option>
      {#each sessions as s (s)}<option value={s}>{s}</option>{/each}
    </select>
  {/if}
  {#if backfill}<label>Anzahl <input class="count" type="number" min="1" max="99" bind:value={count} /></label>{/if}
  <button class="primary-btn" disabled={!valid || busy}>Eintragen</button>
</form>

<style>
  form { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; }
  input, select { font: inherit; color: var(--ink); background: var(--surface); border: 1px solid var(--border); border-radius: 4px; padding: 0.25rem 0.4rem; }
  .cause { flex: 1; min-width: 9rem; }
  .count { width: 3.5rem; }
</style>
