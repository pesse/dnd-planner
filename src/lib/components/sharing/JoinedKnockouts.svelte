<script lang="ts">
  /** Die K.O.-Tafel aus Spielersicht; ein Chronist trägt hier auch ein. */
  import type { MemberKnockouts, SharedKnockout } from '../../schemas/knockout';
  import type { JoinedCampaign, PartyCards, PlayerBundle } from '../../schemas/sharing';
  import type { NewKnockout } from '../../services/knockouts';
  import { mayChronicle } from '../../services/sharing/contributions';
  import { knockoutsWithChroniclers, sendKnockoutChange, sendNewKnockouts } from '../../services/sharing/knockoutChanges';
  import { loadChroniclerKnockouts } from '../../services/sharing/playerShare';
  import { pushError } from '../../platform/toasts';
  import KnockoutForm from '../knockouts/KnockoutForm.svelte';
  import KnockoutTally from '../knockouts/KnockoutTally.svelte';

  let { joined, bundle, party, version }: {
    joined: JoinedCampaign;
    bundle: PlayerBundle | null;
    party: PartyCards;
    /** Zählt hoch, wenn ein neuer Stand geholt wurde. */
    version: number;
  } = $props();

  let changes = $state<MemberKnockouts>([]);
  let busy = $state(false);

  const reload = async () => {
    const id = joined.campaignId;
    const loaded = await loadChroniclerKnockouts(id);
    if (id === joined.campaignId) changes = loaded;
  };
  $effect(() => {
    void version;
    void joined.campaignId;
    void reload();
  });

  const chroniclers = $derived(bundle?.chroniclers ?? []);
  const grant = $derived(chroniclers.find((c) => c.memberId === joined.memberId));
  const published = $derived(bundle?.knockouts ?? []);
  const knockouts = $derived(knockoutsWithChroniclers(published, { chroniclers, applied: bundle?.knockoutsApplied ?? [] }, changes));
  const characters = $derived([
    ...new Map([
      ...knockouts.map((k) => ({ uid: k.character, name: k.name })),
      ...party.members.flatMap((m) => m.cards).map(({ uid, name }) => ({ uid, name })),
    ].map((c) => [c.uid, c])).values(),
  ]);
  const sessions = $derived(
    grant?.session ? [grant.session] : [...new Set([...(bundle?.journal.entries ?? []), ...knockouts].map((e) => e.session))].filter(Boolean),
  );

  async function run(task: () => Promise<void>) {
    busy = true;
    try {
      await task();
    } catch (e) {
      pushError(e instanceof Error ? e.message : String(e));
    } finally {
      await reload();
      busy = false;
    }
  }

  const add = async (entry: NewKnockout, count: number) => {
    await sendNewKnockouts(joined, entry, count);
    await reload();
  };
  const change = (k: SharedKnockout, patch: { cause?: string; removed?: boolean }) =>
    run(() => sendKnockoutChange(joined, k, published.find((p) => p.id === k.id), patch));
</script>

{#if grant || knockouts.length}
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
    {#key `${joined.campaignId}|${grant.session}`}
      <div class="add"><KnockoutForm {characters} {sessions} session={grant.session} freeSession={!grant.session} multiple onadd={add} /></div>
    {/key}
    <p class="hint">Du bist Chronist{grant.session ? ` für „${grant.session}"` : ''}: Eingetragenes wird sofort gesendet, die Mitspieler sehen es nach „Aktualisieren".</p>
  {/if}
{/if}

<style>
  h3 { font-size: 0.95rem; margin: 0.8rem 0 0.3rem; }
  .add { margin-top: 0.6rem; max-width: 46rem; }
  .hint { color: var(--ink-muted); font-size: 0.78rem; margin: 0.4rem 0 0; }
  input { font: inherit; color: var(--ink); background: transparent; border: 1px solid transparent; border-bottom-color: var(--border); padding: 0.1rem 0.3rem; width: min(22rem, 55%); }
  button { background: none; border: none; color: var(--ink-muted); cursor: pointer; padding: 0.1rem 0.3rem; }
  button:hover { color: var(--red); }
</style>
