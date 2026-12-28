<script lang="ts">
  /** Die K.O.-Tafel auf der Kampagnenseite: nachtragen, korrigieren, Gründe vor den Spielern verbergen. */
  import type { Knockout } from '../../schemas/knockout';
  import { listSessions } from '../../services/chronicle';
  import { listCharacterRefs } from '../../services/characterDirectory';
  import { addKnockouts, readKnockouts, removeKnockout, updateKnockout, watchKnockouts } from '../../services/knockouts';
  import { CAMPAIGNS_PATH } from '../../services/sharing/campaignSource';
  import { loadPartyCards } from '../../services/sharing/gmShare';
  import { sharingVersion } from '../../stores/sharing';
  import { pushError } from '../../platform/toasts';
  import EyeIcon from '../ui/EyeIcon.svelte';
  import KnockoutForm from './KnockoutForm.svelte';
  import KnockoutTally from './KnockoutTally.svelte';

  let { campaignPath }: { campaignPath: string } = $props();

  const campaignDir = $derived(`${CAMPAIGNS_PATH}/${campaignPath}`);
  let knockouts = $state<Knockout[]>([]);
  let sessions = $state<string[]>([]);
  let characters = $state<{ uid: string; name: string }[]>([]);

  $effect(() => watchKnockouts(campaignDir, (list) => (knockouts = list)));

  $effect(() => {
    const path = campaignPath;
    void $sharingVersion;
    void Promise.all([loadPartyCards(path), listCharacterRefs(), listSessions(campaignDir)]).then(([party, own, s]) => {
      if (path !== campaignPath) return;
      sessions = s;
      const all = [...party.members.flatMap((m) => m.cards), ...own].map(({ uid, name }) => ({ uid, name }));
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

<details class="panel">
  <summary>K.O.-Tafel{knockouts.length ? ` · ${knockouts.length}` : ''}</summary>
  <KnockoutTally {knockouts}>
    {#snippet row(k)}
      <input value={k.cause} placeholder="Grund unbekannt" aria-label="Grund" onchange={(e) => run(updateKnockout(campaignDir, k.id, { cause: e.currentTarget.value.trim() }))} />
      <button
        title={k.causeHidden ? 'Grund für Spieler verborgen — zeigen' : 'Grund für Spieler sichtbar — verbergen'}
        aria-pressed={k.causeHidden}
        onclick={() => run(updateKnockout(campaignDir, k.id, { causeHidden: !k.causeHidden }))}
      ><EyeIcon closed={k.causeHidden} /></button>
      <button title="K.O. löschen" aria-label="K.O. löschen" onclick={() => run(removeKnockout(campaignDir, k.id))}>✕</button>
    {/snippet}
  </KnockoutTally>
  {#key campaignDir}<div class="add"><KnockoutForm {characters} {sessions} multiple onadd={(entry, count) => addKnockouts(campaignDir, entry, count)} /></div>{/key}
  <p class="hint">Im Kampf trägst du ein K.O. am Token des Charakters ein. Ist die Kampagne geteilt, sehen die Spieler die Tafel nach dem nächsten Veröffentlichen.</p>
</details>

<style>
  .panel {
    margin: 0.4rem 1rem;
    padding: 0.4rem 0.7rem;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: color-mix(in srgb, var(--surface) 60%, transparent);
    font-size: 0.85rem;
  }
  .panel > summary { cursor: pointer; font-weight: 600; color: var(--ink-soft); }
  .add { margin-top: 0.6rem; }
  .hint { color: var(--ink-muted); font-size: 0.78rem; margin: 0.4rem 0 0; }
  input { font: inherit; color: var(--ink); background: transparent; border: 1px solid transparent; border-bottom-color: var(--border); padding: 0.1rem 0.3rem; width: min(22rem, 55%); }
  button { background: none; border: none; color: var(--ink-muted); cursor: pointer; padding: 0.1rem 0.3rem; vertical-align: middle; }
  button:hover { color: var(--red); }
</style>
