<script lang="ts">
  /** Mit einem Kampagnencode beitreten und die eigenen Charaktere dafür wählen. */
  import Modal from '../ui/Modal.svelte';
  import type { ShareGroup } from '../../schemas/sharing';
  import { listGroups } from '../../services/sharing/groups';
  import { joinCampaign, joinedFilePath } from '../../services/sharing/playerShare';
  import { characterLabel, listCharacterRefs, type CharacterRef } from '../../services/characterDirectory';
  import { CODE_LENGTH, isValidCode, normalizeCode } from '../../services/sharing/shareCrypto';
  import { navigateTo } from '../../app/navigation';
  import { bumpSharing, shareGroupsOpen } from '../../stores/sharing';

  let { onclose }: { onclose: () => void } = $props();

  let groups = $state<ShareGroup[]>([]);
  let displayName = $state('');
  let characters = $state<CharacterRef[]>([]);
  let groupId = $state('');
  let code = $state('');
  let chosen = $state<string[]>([]);
  let busy = $state(false);
  let error = $state('');

  void (async () => {
    [groups, characters] = await Promise.all([listGroups(), listCharacterRefs()]);
    groupId = groups[0]?.id ?? '';
  })();

  const ready = $derived(!!groupId && isValidCode(normalizeCode(code)));

  function toggle(uid: string) {
    chosen = chosen.includes(uid) ? chosen.filter((u) => u !== uid) : [...chosen, uid];
  }

  async function join() {
    busy = true;
    error = '';
    try {
      const joined = await joinCampaign(groupId, code, chosen, chosen.length ? '' : displayName);
      bumpSharing();
      onclose();
      await navigateTo({ name: joined.campaignName, path: joinedFilePath(joined.campaignId), type: 'joined' });
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    } finally {
      busy = false;
    }
  }
</script>

<Modal title="Kampagne beitreten" contentClass="ai-modal" draggable={false} {onclose}>
  <div class="body">
    {#if !groups.length}
      <p class="hint">Zuerst eine Spielgruppe einrichten — Adresse und Token bekommst du von dem, der den Gruppenserver betreibt.</p>
      <div class="actions"><button class="primary-btn" onclick={() => { onclose(); shareGroupsOpen.set(true); }}>Spielgruppe einrichten</button></div>
    {:else}
      {#if groups.length > 1}
        <label class="row"><span>Spielgruppe</span>
          <select bind:value={groupId}>{#each groups as g (g.id)}<option value={g.id}>{g.name}</option>{/each}</select>
        </label>
      {/if}
      <label class="row"><span>Kampagnencode von der Spielleitung</span>
        <input class="code" bind:value={code} maxlength={CODE_LENGTH + 2} placeholder="z. B. Tq7mXa2K" spellcheck="false" autocomplete="off" />
      </label>
      <div class="row"><span>Deine Charaktere in dieser Kampagne</span>
        {#if characters.length}
          <ul class="chars">
            {#each characters as c (c.uid)}
              <li><label><input type="checkbox" checked={chosen.includes(c.uid)} onchange={() => toggle(c.uid)} /> {characterLabel(c)} <span class="muted">{c.classLevel}</span></label></li>
            {/each}
          </ul>
        {:else}
          <p class="hint">Du hast noch keine Charaktere — du kannst sie später wählen.</p>
        {/if}
      </div>
      {#if !chosen.length}
        <label class="row"><span>Dein Name für die Gruppe (freiwillig)</span>
          <input bind:value={displayName} maxlength="40" placeholder="z. B. Sam oder Zuschauer" autocomplete="off" />
        </label>
        <p class="hint">Alle in der Kampagne sehen ihn. Ohne Namen erscheinst du als „Gast" mit einem Kürzel.</p>
      {/if}
      <p class="hint">Gewählte Charaktere werden beim Beitreten einmal gesendet; danach nur, wenn du „Senden" drückst.</p>
      {#if error}<p class="hint err">{error}</p>{/if}
      <div class="actions">
        <button class="cancel-btn secondary-btn" onclick={onclose}>Abbrechen</button>
        <button class="primary-btn" disabled={!ready || busy} onclick={join}>{busy ? 'Trete bei…' : 'Beitreten'}</button>
      </div>
    {/if}
  </div>
</Modal>

<style>
  .body { display: flex; flex-direction: column; gap: 0.7rem; }
  .row span { font-size: 0.78rem; color: var(--ink-muted); }
  input, select {
    background: var(--bg); border: 1px solid var(--surface); border-radius: 4px; color: var(--ink);
    padding: 0.35rem 0.5rem; font: inherit; font-size: 0.85rem;
  }
  .code { font-size: 1.2rem; letter-spacing: 0.15em; max-width: 12em; }
  .chars { list-style: none; margin: 0.2rem 0 0; padding: 0; max-height: 220px; overflow-y: auto; }
  .chars li { padding: 0.15rem 0; font-size: 0.85rem; }
  .muted { color: var(--ink-muted); font-size: 0.78rem; }
</style>
