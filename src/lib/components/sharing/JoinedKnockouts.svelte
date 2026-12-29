<script lang="ts">
  /** Die Hall of Fame im Journal; ein Chronist trägt hier auch ein. */
  import type { Chronicler } from '../../schemas/contribution';
  import type { SharedKnockout } from '../../schemas/knockout';
  import type { CharacterCard, JoinedCampaign } from '../../schemas/sharing';
  import type { NewKnockout } from '../../services/knockouts';
  import { mayChronicle } from '../../services/sharing/contributions';
  import { sendKnockoutChange, sendNewKnockout } from '../../services/sharing/knockoutChanges';
  import { pushError } from '../../platform/toasts';
  import type { SessionRef } from '../../utils/session';
  import KnockoutForm from '../knockouts/KnockoutForm.svelte';
  import KnockoutHall from '../knockouts/KnockoutHall.svelte';

  let { joined, knockouts, published, chroniclers, cards, characters, sessions, onsent }: {
    joined: JoinedCampaign;
    knockouts: SharedKnockout[];
    /** Was die SL veröffentlicht hat, ohne das noch nicht Abgeholte der Chronisten. */
    published: SharedKnockout[];
    chroniclers: Chronicler[];
    cards: CharacterCard[];
    characters: { uid: string; name: string }[];
    sessions: SessionRef[];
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

  const add = async (entry: NewKnockout) => {
    await sendNewKnockout(joined, entry);
    await onsent();
  };
  const change = (k: SharedKnockout, patch: { cause?: string; removed?: boolean }) =>
    run(() => sendKnockoutChange(joined, k, published.find((p) => p.id === k.id), patch));
</script>

{#snippet row(k: SharedKnockout)}
  {#if mayChronicle(chroniclers, joined.memberId, k.session)}
    <input value={k.cause} disabled={busy} placeholder="Grund unbekannt" aria-label="Grund" onchange={(e) => change(k, { cause: e.currentTarget.value.trim() })} />
    <button title="K.O. löschen" aria-label="K.O. löschen" disabled={busy} onclick={() => change(k, { removed: true })}>✕</button>
  {:else}{k.cause || 'Grund unbekannt'}{/if}
{/snippet}

{#snippet form()}
  {#if !characters.length}<p class="hint">Wähle zuerst unter „Gruppe" den Charakter, mit dem du mitspielst.</p>{/if}
  {#key grant?.session}
    <KnockoutForm {characters} {sessions} session={grant?.session} fixedSession={!!grant?.session} past onadd={add} />
  {/key}
  <p class="hint">Wird sofort gesendet; die Mitspieler sehen es nach „Aktualisieren".</p>
{/snippet}

<KnockoutHall {knockouts} {sessions} {cards} row={grant ? row : undefined} form={grant ? form : undefined} />

<style>
  .hint { color: var(--ink-muted); font-size: 0.78rem; margin: 0.4rem 0 0; }
  input { font: inherit; color: var(--ink); background: transparent; border: 1px solid transparent; border-bottom-color: var(--border); padding: 0.1rem 0.3rem; flex: 1 1 8rem; min-width: 0; }
  button { background: none; border: none; color: var(--ink-muted); cursor: pointer; padding: 0.1rem 0.3rem; }
  button:hover { color: var(--red); }
</style>
