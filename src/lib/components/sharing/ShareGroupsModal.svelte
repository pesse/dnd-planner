<script lang="ts">
  /** Spielgruppen einrichten: einmal Adresse und Gruppen-Token von dem, der den Server betreibt. */
  import Modal from '../ui/Modal.svelte';
  import type { ShareGroup } from '../../schemas/sharing';
  import {
    addGroup, groupInvitation, groupToken, invitationText, invitationWithText, listGroups, normalizeServerUrl, parseGroupInvitation, removeGroup,
  } from '../../services/sharing/groups';
  import { pingGroup } from '../../services/sharing/shareClient';
  import { randomId } from '../../services/sharing/shareCrypto';
  import HelpButton from '../help/HelpButton.svelte';
  import { SHARE_WORKER_CODE } from '../../help/topics';
  import { pushError, pushNotice } from '../../platform/toasts';
  import { bumpSharing } from '../../stores/sharing';

  let { onclose }: { onclose: () => void } = $props();

  let groups = $state<ShareGroup[]>([]);
  let invitation = $state('');
  let name = $state('');
  let serverUrl = $state('');
  let token = $state('');
  let busy = $state(false);
  let error = $state('');

  async function reload() { groups = await listGroups(); }
  void reload();

  $effect(() => {
    const parsed = parseGroupInvitation(invitation);
    if (!parsed) return;
    name = parsed.name;
    serverUrl = parsed.serverUrl;
    token = parsed.token;
  });

  const ready = $derived(!!normalizeServerUrl(serverUrl) && !!token.trim());

  async function add() {
    busy = true;
    error = '';
    try {
      await pingGroup(normalizeServerUrl(serverUrl), token.trim());
      await addGroup(name, serverUrl, token);
      invitation = name = serverUrl = token = '';
      await reload();
      bumpSharing();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    } finally {
      busy = false;
    }
  }

  async function test(g: ShareGroup) {
    try {
      await pingGroup(g.serverUrl, await groupToken(g.id));
      pushNotice(`„${g.name}" ist erreichbar.`);
    } catch (e) {
      pushError(e instanceof Error ? e.message : String(e));
    }
  }

  let inviting = $state<string | null>(null);
  let inviteText = $state('');

  function toggleInvite(g: ShareGroup) {
    inviting = inviting === g.id ? null : g.id;
    inviteText = invitationText(g.name);
  }

  async function copyInvitation(g: ShareGroup, withText: boolean) {
    const invitation = groupInvitation(g.name, g.serverUrl, await groupToken(g.id));
    await copy(withText ? invitationWithText(inviteText, invitation) : invitation,
      'Einladung kopiert — sie enthält das Gruppen-Token, nur an die Gruppe weitergeben.');
    inviting = null;
  }

  async function copy(text: string, notice: string) {
    try {
      await navigator.clipboard.writeText(text);
      pushNotice(notice);
    } catch (e) {
      pushError(`Kopieren fehlgeschlagen: ${e}`);
    }
  }

  function newToken() {
    token = randomId();
    void copy(token, 'Neues Gruppen-Token kopiert — in Cloudflare als Secret GROUP_TOKEN einfügen.');
  }

  async function remove(g: ShareGroup) {
    await removeGroup(g.id);
    await reload();
    bumpSharing();
  }
</script>

<Modal title="Spielgruppen" contentClass="ai-modal" draggable={false} width="min(620px, 94vw)" {onclose}>
  <div class="body">
    {#if groups.length}
      <ul class="groups">
        {#each groups as g (g.id)}
          <li>
            <div class="g-head"><strong>{g.name}</strong><span class="url">{g.serverUrl}</span></div>
            <div class="g-actions">
              <button class="secondary-btn" onclick={() => test(g)}>Prüfen</button>
              <button class="secondary-btn" class:open={inviting === g.id} onclick={() => toggleInvite(g)}>Einladung kopieren…</button>
              <button class="secondary-btn" onclick={() => remove(g)}>Entfernen</button>
            </div>
            {#if inviting === g.id}
              <div class="invite">
                <label class="row"><span>Begleittext — die Einladung wird darunter angehängt</span>
                  <textarea bind:value={inviteText} rows="9"></textarea>
                </label>
                <div class="g-actions">
                  <button class="primary-btn small" onclick={() => copyInvitation(g, true)}>Mit Text kopieren</button>
                  <button class="secondary-btn small" onclick={() => copyInvitation(g, false)}>Nur Einladung kopieren</button>
                </div>
              </div>
            {/if}
          </li>
        {/each}
      </ul>
    {:else}
      <p class="hint">Noch keine Spielgruppe. Wer den Gruppenserver betreibt, gibt dir eine Einladung oder Adresse und Gruppen-Token.</p>
    {/if}

    <h4>Spielgruppe hinzufügen</h4>
    <label class="row">
      <span>Einladung einfügen</span>
      <input bind:value={invitation} placeholder="dndp-gruppe:…" spellcheck="false" />
    </label>
    <div class="manual">
      <label class="row"><span>Name</span><input bind:value={name} placeholder="Donnerstagsrunde" /></label>
      <label class="row"><span>Server-Adresse</span><input bind:value={serverUrl} placeholder="https://….workers.dev" spellcheck="false" /></label>
      <label class="row"><span>Gruppen-Token</span>
        <div class="token">
          <input bind:value={token} type="password" spellcheck="false" />
          <button type="button" class="secondary-btn small" onclick={newToken} title="Zufälliges Token erzeugen und kopieren — beim Einrichten eines eigenen Servers">Neues Token</button>
        </div>
      </label>
    </div>
    {#if error}<p class="hint err">{error}</p>{/if}
    <div class="actions">
      <div class="own-server">
        Eigenen Server betreiben:
        <HelpButton topic="shareServer" label="Anleitung" />
        <button type="button" class="secondary-btn small" onclick={() => copy(SHARE_WORKER_CODE, 'Server-Code kopiert — im Cloudflare-Editor einfügen und Deploy drücken.')}>Server-Code kopieren</button>
      </div>
      <button class="primary-btn" disabled={!ready || busy} onclick={add}>{busy ? 'Prüfe…' : 'Prüfen und hinzufügen'}</button>
    </div>
  </div>
</Modal>

<style>
  .token { display: flex; gap: 0.4rem; }
  .small { padding: 0.15rem 0.6rem; font-size: 0.78rem; white-space: nowrap; }
  .token input { flex: 1; }
  .own-server { display: flex; align-items: center; gap: 0.4rem; margin-right: auto; font-size: 0.8rem; color: var(--ink-muted); }
  .body { display: flex; flex-direction: column; gap: 0.6rem; }
  h4 { margin: 0.6rem 0 0; font-size: 0.9rem; }
  .groups { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.5rem; }
  .groups li { border: 1px solid var(--border); border-radius: 6px; padding: 0.5rem 0.6rem; }
  .g-head { display: flex; gap: 0.6rem; align-items: baseline; flex-wrap: wrap; }
  .url { color: var(--ink-muted); font-size: 0.78rem; word-break: break-all; }
  .g-actions { display: flex; gap: 0.4rem; margin-top: 0.4rem; flex-wrap: wrap; }
  .g-actions button { padding: 0.15rem 0.6rem; font-size: 0.78rem; }
  .manual { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; }
  .manual .row:first-child { grid-column: 1 / -1; }
  .invite { margin-top: 0.5rem; display: flex; flex-direction: column; gap: 0.4rem; }
  textarea { resize: vertical; line-height: 1.4; }
  .g-actions button.open { background: var(--surface); }
  input, textarea {
    background: var(--bg); border: 1px solid var(--surface); border-radius: 4px; color: var(--ink);
    padding: 0.35rem 0.5rem; font: inherit; font-size: 0.85rem;
  }
  .row span { font-size: 0.78rem; color: var(--ink-muted); }
</style>
