<script lang="ts">
  /** Die Freigabe einer Kampagne aus Sicht der Spielleitung: Code, Veröffentlichen, Bögen der Gruppe. */
  import type { CampaignShare, PartyCards, ShareGroup } from '../../schemas/sharing';
  import { listGroups } from '../../services/sharing/groups';
  import {
    enableSharing, fetchParty, loadCampaignShare, loadPartyCards, partyDir, publishCampaign, shareCode,
  } from '../../services/sharing/gmShare';
  import { ownMemberId } from '../../services/sharing/playerShare';
  import { CAMPAIGNS_PATH } from '../../services/sharing/campaignSource';
  import { navigateTo } from '../../app/navigation';
  import { pushError, pushNotice } from '../../platform/toasts';
  import { shareGroupsOpen, sharingVersion } from '../../stores/sharing';
  import CharacterCardView from './CharacterCardView.svelte';
  import HandoverPanel from './HandoverPanel.svelte';
  import { memberLabelWithCode } from '../../services/sharing/members';
  import ChroniclerPanel from './ChroniclerPanel.svelte';

  let { campaignPath, campaignName }: { campaignPath: string; campaignName: string } = $props();

  let share = $state<CampaignShare | null>(null);
  let groups = $state<ShareGroup[]>([]);
  let groupId = $state('');
  let code = $state('');
  let party = $state<PartyCards>({ members: [] });
  let ownId = $state('');
  let busy = $state<'' | 'enable' | 'publish' | 'fetch'>('');

  const group = $derived(groups.find((g) => g.id === share?.groupId));
  const others = $derived(party.members.filter((m) => m.memberId !== ownId));
  const withoutCharacter = $derived(others.filter((m) => !m.cards.length));
  const cards = $derived(party.members.flatMap((m) => m.cards));

  $effect(() => {
    const path = campaignPath;
    void $sharingVersion;
    void (async () => {
      const [s, g, p] = await Promise.all([loadCampaignShare(path), listGroups(), loadPartyCards(path)]);
      const own = s ? await ownMemberId(s.campaignId) : '';
      if (path !== campaignPath) return;
      share = s;
      groups = g;
      ownId = own;
      party = p;
      groupId ||= g[0]?.id ?? '';
      code = s ? await shareCode(s).catch(() => '') : '';
    })();
  });

  async function run(kind: typeof busy, task: () => Promise<void>) {
    busy = kind;
    try {
      await task();
    } catch (e) {
      pushError(e instanceof Error ? e.message : String(e));
    } finally {
      busy = '';
    }
  }

  const enable = (inGroup = groupId) => run('enable', async () => {
    share = await enableSharing(campaignPath, inGroup);
    code = await shareCode(share);
  });

  const publish = () => run('publish', async () => {
    share = await publishCampaign(campaignPath, campaignName, share!);
    pushNotice('Für die Spieler veröffentlicht.');
  });

  const fetchCards = () => run('fetch', async () => {
    const r = await fetchParty(campaignPath, share!);
    share = r.share;
    party = r.party;
    if (r.adopted || r.waiting) pushNotice(`Beiträge zur Chronik: ${r.adopted} vom Chronisten übernommen, ${r.waiting} im Eingang.`);
    if (r.knockouts) pushNotice(`K.O.-Tafel: ${r.knockouts} ${r.knockouts === 1 ? 'Eintrag' : 'Einträge'} vom Chronisten übernommen.`);
  });

  async function copyCode() {
    await navigator.clipboard.writeText(code).then(() => pushNotice('Kampagnencode kopiert.'), (e) => pushError(String(e)));
  }

  function openSheet(uid: string, name: string) {
    const dirPath = `${partyDir(campaignPath)}/${uid}`;
    void navigateTo({ name, path: `${dirPath}/character.json`, type: 'character', dirPath });
  }

  const when = (iso: string) => (iso ? new Date(iso).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : 'noch nie');
</script>

<details class="share-panel" open={!!share}>
  <summary>Mit Spielern teilen{share ? ` · ${group?.name ?? 'Gruppe fehlt'}` : ''}</summary>

  {#if !share}
    {#if groups.length}
      <div class="row">
        <select bind:value={groupId}>
          {#each groups as g (g.id)}<option value={g.id}>{g.name}</option>{/each}
        </select>
        <button class="primary-btn" disabled={!groupId || !!busy} onclick={() => enable()}>Für Spieler freigeben</button>
      </div>
      <p class="hint">Erzeugt einen Kampagnencode. Veröffentlicht wird erst, wenn du es auslöst.</p>
    {:else}
      <p class="hint">Zum Teilen braucht es eine Spielgruppe. <button class="link" onclick={() => shareGroupsOpen.set(true)}>Spielgruppe einrichten</button></p>
    {/if}
  {:else}
    <div class="row">
      <span class="label">Kampagnencode</span>
      {#if code}
        <code class="code">{code}</code>
        <button class="secondary-btn small" onclick={copyCode}>Kopieren</button>
      {:else}
        <span class="hint">auf diesem Rechner nicht gespeichert</span>
        <button class="secondary-btn small" disabled={!!busy} onclick={() => enable(share!.groupId)} title="Die Spieler brauchen danach den neuen Code">Neuen Code erzeugen</button>
      {/if}
    </div>
    {#if !share.handover}
    <div class="row">
      <button class="primary-btn" disabled={!!busy || !code} onclick={publish}>{busy === 'publish' ? 'Veröffentliche…' : 'Für Spieler veröffentlichen'}</button>
      <span class="hint">zuletzt {when(share.publishedAt)}</span>
    </div>
    <p class="hint">Geht an alle Spieler: freigegebene Dokumente, NPCs und Handouts, dazu das Journal aus den Chronik-Einträgen mit 👁, den Orten, auf die sie verweisen (mit Vorlesetext), freigegebenen Fäden und dem, was NPCs erzählt haben. Was nur für einzelne Charaktere bestimmt ist, zeigt die App nur deren Spielern.</p>
    <div class="row">
      <button class="secondary-btn" disabled={!!busy || !code} onclick={fetchCards}>{busy === 'fetch' ? 'Hole…' : 'Bögen und Beiträge holen'}</button>
      <span class="hint">zuletzt {when(share.fetchedAt)}</span>
    </div>
    {#if cards.length}
      <div class="cards">
        {#each cards as card (card.uid)}
          <CharacterCardView {card} onopen={() => openSheet(card.uid, card.name)} />
        {/each}
      </div>
      <p class="hint">Die Bögen sind Kopien und werden beim nächsten Holen ersetzt.</p>
    {/if}
    {#if withoutCharacter.length}
      <p class="without">Ohne Charakter dabei: {withoutCharacter.map(memberLabelWithCode).join(', ')}</p>
    {/if}
    {#if party.members.length}
      <ChroniclerPanel campaignDir={`${CAMPAIGNS_PATH}/${campaignPath}`} {party} {ownId} publishedAt={share.publishedAt} />
    {/if}
    {/if}
    {#if code}<HandoverPanel {campaignPath} {campaignName} {share} members={others} onchange={(s) => (share = s)} />{/if}
  {/if}
</details>

<style>
  .share-panel {
    margin: 0.4rem 1rem;
    padding: 0.4rem 0.7rem;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: color-mix(in srgb, var(--surface) 60%, transparent);
    font-size: 0.85rem;
  }
  summary { cursor: pointer; font-weight: 600; color: var(--ink-soft); }
  .row { display: flex; align-items: center; gap: 0.6rem; margin-top: 0.5rem; flex-wrap: wrap; }
  .label { color: var(--ink-muted); }
  .code { font-size: 1.15rem; letter-spacing: 0.12em; padding: 0.1rem 0.5rem; background: var(--bg); border-radius: 4px; }
  .hint { color: var(--ink-muted); font-size: 0.78rem; margin: 0.4rem 0 0; }
  .row .hint { margin: 0; }
  .without { margin: 0.6rem 0 0; }
  .small { padding: 0.15rem 0.6rem; font-size: 0.78rem; }
  .link { background: none; border: none; padding: 0; color: var(--red); font: inherit; cursor: pointer; text-decoration: underline; }
  select { background: var(--bg); border: 1px solid var(--surface); color: var(--ink); border-radius: 4px; padding: 0.3rem; font: inherit; }
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 0.6rem; margin-top: 0.6rem; }
</style>
