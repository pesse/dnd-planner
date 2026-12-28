<script lang="ts">
  /** Ein Charakter geht K.O.: setzt „Bewusstlos“ und hält fest, warum. */
  import type { Token } from '../../../schemas/battleMap';
  import type { Knockout } from '../../../schemas/knockout';
  import type { MapEditor } from '../../../services/battleMap/mapEditor.svelte';
  import { loadSessions } from '../../../services/sessions';
  import type { SessionRef } from '../../../utils/session';
  import { addKnockouts, watchKnockouts, type NewKnockout } from '../../../services/knockouts';
  import KnockoutForm from '../../knockouts/KnockoutForm.svelte';

  let { editor, token: t, campaignDir }: { editor: MapEditor; token: Token; campaignDir: string } = $props();

  let open = $state(false);
  let knockouts = $state<Knockout[]>([]);
  $effect(() => watchKnockouts(campaignDir, (list) => (knockouts = list)));

  const count = $derived(knockouts.filter((k) => k.character === t.ref).length);
  const monsters = $derived((editor.map?.tokens ?? []).filter((x) => x.kind === 'monster'));
  const attacker = $derived(monsters.find((m) => m.id === editor.map?.combat.turn)?.name ?? '');

  let sessions = $state<SessionRef[]>([]);
  async function toggle() {
    if (!open) sessions = await loadSessions(campaignDir);
    open = !open;
  }

  async function add(entry: NewKnockout) {
    await addKnockouts(campaignDir, entry);
    open = false;
    if (!t.conditions.includes('unconscious')) editor.toggleCondition(t.id, 'unconscious');
  }
</script>

<div class="knockout">
  <button class="toggle" aria-expanded={open} title="K.O. eintragen und „Bewusstlos“ setzen" onclick={toggle}>K.O. gegangen{count ? ` · bisher ${count}×` : ''}</button>
  {#if open}
    <KnockoutForm fixed {sessions} session={sessions.at(-1)?.name} characters={[{ uid: t.ref, name: t.name }]} causes={[...new Set(monsters.map((m) => m.name))]} initialCause={attacker} onadd={add} />
  {/if}
</div>

<style>
  .knockout { display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.85rem; }
  .toggle { background: var(--bg-raised); border: 1px solid color-mix(in srgb, var(--danger) 45%, var(--border)); border-radius: 4px; color: var(--danger); cursor: pointer; font-size: 0.85rem; padding: 0.3rem 0.5rem; }
</style>
