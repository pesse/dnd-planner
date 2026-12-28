<script lang="ts">
  /** Wer ohne Prüfung an der Chronik schreiben darf: Spieler ernennen, auf eine Session begrenzen, entlassen. */
  import type { Chronicler } from '../../schemas/contribution';
  import type { PartyCards } from '../../schemas/sharing';
  import { listSessions } from '../../services/chronicle';
  import { readContributions, setChroniclers } from '../../services/sharing/gmContributions';

  let { campaignDir, party, publishedAt }: { campaignDir: string; party: PartyCards; publishedAt: string } = $props();

  let chroniclers = $state<Chronicler[]>([]);
  let sessions = $state<string[]>([]);
  let changed = $state(false);

  $effect(() => {
    const dir = campaignDir;
    void publishedAt;
    void Promise.all([readContributions(dir), listSessions(dir)]).then(([state, s]) => {
      if (dir !== campaignDir) return;
      chroniclers = state.chroniclers;
      sessions = s;
      changed = false;
    });
  });

  const nameOf = (memberId: string) =>
    party.members.find((m) => m.memberId === memberId)?.cards.map((c) => c.name).join(', ') || 'unbekannter Spieler';
  const free = $derived(party.members.filter((m) => m.cards.length && !chroniclers.some((c) => c.memberId === m.memberId)));

  async function set(next: Chronicler[]) {
    chroniclers = (await setChroniclers(campaignDir, next)).chroniclers;
    changed = true;
  }
</script>

<div class="chroniclers">
  <span class="label">Chronisten</span>
  {#each chroniclers as c (c.memberId)}
    <div class="row">
      <span>{nameOf(c.memberId)}</span>
      <select value={c.session} aria-label="Ernennung gilt für" onchange={(e) => set(chroniclers.map((x) => (x.memberId === c.memberId ? { ...x, session: e.currentTarget.value } : x)))}>
        <option value="">bis auf Widerruf</option>
        {#each [...new Set([...sessions, c.session])].filter(Boolean) as s (s)}<option value={s}>nur für {s}</option>{/each}
      </select>
      <button class="secondary-btn small" onclick={() => set(chroniclers.filter((x) => x.memberId !== c.memberId))}>Entlassen</button>
    </div>
  {/each}
  {#if free.length}
    <select aria-label="Chronisten ernennen" onchange={(e) => { const memberId = e.currentTarget.value; e.currentTarget.value = ''; if (memberId) void set([...chroniclers, { memberId, session: '' }]); }}>
      <option value="">Ernennen …</option>
      {#each free as m (m.memberId)}<option value={m.memberId}>{nameOf(m.memberId)}</option>{/each}
    </select>
  {/if}
  <p class="hint">Chronisten schreiben ohne Prüfung ins Spieler-Journal und dürfen dort Einträge ändern, ebenso in der K.O.-Tafel. Beiträge der übrigen Spieler landen im Eingang der Chronik.</p>
  {#if changed}<p class="hint changed">Die Änderung gilt für die Spieler nach dem nächsten Veröffentlichen.</p>{/if}
</div>

<style>
  .chroniclers { display: flex; flex-direction: column; align-items: flex-start; gap: 0.3rem; margin-top: 0.6rem; font-size: 0.85rem; }
  .row { display: flex; align-items: center; gap: 0.5rem; }
  select { font: inherit; color: var(--ink); background: var(--surface); border: 1px solid var(--border); border-radius: 4px; padding: 0.25rem 0.4rem; }
  .label { color: var(--ink-muted); }
  .hint { margin: 0; color: var(--ink-muted); font-size: 0.78rem; }
  .changed { color: var(--red); }
</style>
