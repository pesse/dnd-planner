<script lang="ts">
  /** Die K.O.-Tafel im Journal; ein Chronist trägt hier auch ein. */
  import type { Chronicler } from '../../schemas/contribution';
  import type { SharedKnockout } from '../../schemas/knockout';
  import type { JoinedCampaign } from '../../schemas/sharing';
  import type { NewKnockout } from '../../services/knockouts';
  import { mayChronicle } from '../../services/sharing/contributions';
  import { sendKnockoutChange, sendNewKnockouts } from '../../services/sharing/knockoutChanges';
  import { pushError } from '../../platform/toasts';
  import KnockoutForm from '../knockouts/KnockoutForm.svelte';
  import KnockoutTally from '../knockouts/KnockoutTally.svelte';

  let { joined, knockouts, published, chroniclers, characters, sessions, onsent }: {
    joined: JoinedCampaign;
    knockouts: SharedKnockout[];
    /** Was die SL veröffentlicht hat, ohne das noch nicht Abgeholte der Chronisten. */
    published: SharedKnockout[];
    chroniclers: Chronicler[];
    characters: { uid: string; name: string }[];
    sessions: string[];
    onsent: () => void | Promise<void>;
  } = $props();

  let busy = $state(false);
  const grant = $derived(chroniclers.find((c) => c.memberId === joined.memberId));

  async function run(task: () => Promise<void>) {
    busy = true;
    try {
      await task();
    } catch (e) {
      pushError(e instanceof Error ? e.message : String(e));
    } finally {
      await onsent();
      busy = false;
    }
  }

  const add = async (entry: NewKnockout, count: number) => {
    await sendNewKnockouts(joined, entry, count);
    await onsent();
  };
  const change = (k: SharedKnockout, patch: { cause?: string; removed?: boolean }) =>
    run(() => sendKnockoutChange(joined, k, published.find((p) => p.id === k.id), patch));
</script>

{#if grant || knockouts.length}
  <section>
    <h3>K.O.-Tafel</h3>
    <KnockoutTally {knockouts}>
      {#snippet row(k)}
        {#if mayChronicle(chroniclers, joined.memberId, k.session)}
          <input value={k.cause} disabled={busy} placeholder="Grund unbekannt" aria-label="Grund" onchange={(e) => change(k, { cause: e.currentTarget.value.trim() })} />
          <button title="K.O. löschen" aria-label="K.O. löschen" disabled={busy} onclick={() => change(k, { removed: true })}>✕</button>
        {:else}{k.cause || 'Grund unbekannt'}{/if}
      {/snippet}
    </KnockoutTally>
    {#if grant}
      {#if !characters.length}<p class="hint">Wähle zuerst unter „Gruppe" den Charakter, mit dem du mitspielst.</p>{/if}
      {#key grant.session}
        <div class="add"><KnockoutForm {characters} {sessions} session={grant.session} freeSession={!grant.session} multiple onadd={add} /></div>
      {/key}
      <p class="hint">Du bist Chronist{grant.session ? ` für „${grant.session}"` : ''}: Eingetragenes wird sofort gesendet, die Mitspieler sehen es nach „Aktualisieren".</p>
    {/if}
  </section>
{/if}

<style>
  section { border: 1px solid var(--border); border-radius: 4px; padding: 0.6rem 0.8rem; margin-top: 0.6rem; font-size: 0.88rem; }
  h3 { font-size: 0.95rem; margin: 0 0 0.3rem; }
  .add { margin-top: 0.6rem; }
  .hint { color: var(--ink-muted); font-size: 0.78rem; margin: 0.4rem 0 0; }
  input { font: inherit; color: var(--ink); background: transparent; border: 1px solid transparent; border-bottom-color: var(--border); padding: 0.1rem 0.3rem; width: min(22rem, 55%); }
  button { background: none; border: none; color: var(--ink-muted); cursor: pointer; padding: 0.1rem 0.3rem; }
  button:hover { color: var(--red); }
</style>
