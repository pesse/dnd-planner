<script lang="ts">
  /** Die Hall of Fame in der Chronik: nachtragen, korrigieren, Gründe vor den Spielern verbergen. */
  import type { Knockout } from '../../schemas/knockout';
  import type { CharacterCard } from '../../schemas/sharing';
  import { listCharacterRefs } from '../../services/characterDirectory';
  import { addKnockouts, readKnockouts, removeKnockout, updateKnockout, watchKnockouts } from '../../services/knockouts';
  import { loadPartyCards } from '../../services/sharing/gmShare';
  import { sharingVersion } from '../../stores/sharing';
  import { pushError } from '../../platform/toasts';
  import type { SessionRef } from '../../utils/session';
  import EyeIcon from '../ui/EyeIcon.svelte';
  import SessionSelect from '../journal/SessionSelect.svelte';
  import KnockoutForm from './KnockoutForm.svelte';
  import KnockoutHall from './KnockoutHall.svelte';

  let { campaignDir, sessions }: { campaignDir: string; sessions: SessionRef[] } = $props();

  let knockouts = $state<Knockout[]>([]);
  let cards = $state<CharacterCard[]>([]);
  let characters = $state<{ uid: string; name: string }[]>([]);

  $effect(() => watchKnockouts(campaignDir, (list) => (knockouts = list)));

  $effect(() => {
    const dir = campaignDir;
    void $sharingVersion;
    void Promise.all([loadPartyCards(dir.split('/').at(-1)!), listCharacterRefs()]).then(([party, own]) => {
      if (dir !== campaignDir) return;
      cards = party.members.flatMap((m) => m.cards);
      const all = [...cards, ...own].map(({ uid, name }) => ({ uid, name }));
      characters = [...new Map(all.reverse().map((c) => [c.uid, c])).values()].reverse();
    });
  });

  async function run(task: Promise<void>) {
    try {
      await task;
    } catch {
      pushError('Die Änderung konnte nicht gespeichert werden.');
      knockouts = await readKnockouts(campaignDir);
    }
  }
</script>

{#snippet row(k: Knockout)}
  <input value={k.cause} placeholder="Grund unbekannt" aria-label="Grund" onchange={(e) => run(updateKnockout(campaignDir, k.id, { cause: e.currentTarget.value.trim() }))} />
  <SessionSelect value={k.session} {sessions} onchange={(session) => run(updateKnockout(campaignDir, k.id, { session }))} />
  <button
    title={k.causeHidden ? 'Grund für Spieler verborgen — zeigen' : 'Grund für Spieler sichtbar — verbergen'}
    aria-pressed={k.causeHidden}
    onclick={() => run(updateKnockout(campaignDir, k.id, { causeHidden: !k.causeHidden }))}
  ><EyeIcon closed={k.causeHidden} /></button>
  <button title="K.O. löschen" aria-label="K.O. löschen" onclick={() => run(removeKnockout(campaignDir, k.id))}>✕</button>
{/snippet}

{#snippet form()}
  <KnockoutForm {characters} {sessions} multiple onadd={(entry, count) => addKnockouts(campaignDir, entry, count)} />
  <p class="hint">Im Kampf trägst du ein K.O. am Token des Charakters ein. Ist die Kampagne geteilt, sehen es die Spieler nach dem nächsten Veröffentlichen.</p>
{/snippet}

{#key campaignDir}<KnockoutHall {knockouts} {sessions} sessionInRow {cards} {row} {form} />{/key}

<style>
  .hint { color: var(--ink-muted); font-size: 0.78rem; margin: 0.4rem 0 0; }
  input { font: inherit; color: var(--ink); background: transparent; border: 1px solid transparent; border-bottom-color: var(--border); padding: 0.1rem 0.3rem; width: min(22rem, 45%); }
  button { background: none; border: none; color: var(--ink-muted); cursor: pointer; padding: 0.1rem 0.3rem; vertical-align: middle; }
  button:hover { color: var(--red); }
</style>
