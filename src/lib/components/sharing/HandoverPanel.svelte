<script lang="ts">
  /** Die Spielleitung an einen Mitspieler übergeben, solange er nicht übernommen hat auch zurückziehen. */
  import type { CampaignShare, PartyCards } from '../../schemas/sharing';
  import { checkHandover, followAsPlayer, offerCampaign, withdrawHandover } from '../../services/sharing/handover';
  import { memberLabel, memberLabelWithCode } from '../../services/sharing/members';
  import { joinedFilePath } from '../../services/sharing/playerShare';
  import { navigateTo } from '../../app/navigation';
  import { confirmAction } from '../../platform/confirmDialog';
  import { pushError, pushNotice } from '../../platform/toasts';
  import { bumpSharing } from '../../stores/sharing';

  let { campaignPath, campaignName, share, party, onchange }: {
    campaignPath: string;
    campaignName: string;
    share: CampaignShare;
    party: PartyCards;
    onchange: (share: CampaignShare) => void;
  } = $props();

  let memberId = $state('');
  let busy = $state(false);
  const handover = $derived(share.handover);
  const chosen = $derived(party.members.find((m) => m.memberId === memberId));

  async function run(task: () => Promise<void>) {
    busy = true;
    try {
      await task();
    } catch (e) {
      pushError(e instanceof Error ? e.message : String(e));
    } finally {
      busy = false;
    }
  }

  const offer = () => run(async () => {
    const to = chosen!;
    if (!(await confirmAction({
      title: 'Kampagne übergeben?',
      message: `${memberLabelWithCode(to)} bekommt „${campaignName}" mit allem, auch deinen geheimen Notizen, und leitet sie danach. Vergleiche vorher das Kürzel: Es steht beim Empfänger unter „Gruppe". Was du ab jetzt änderst, geht nicht mehr mit.`,
      confirmLabel: 'Übergeben',
    }))) return;
    onchange(await offerCampaign(campaignPath, share, to));
    pushNotice(`Angeboten. ${memberLabel(to)} sieht es nach „Aktualisieren".`);
  });

  const withdraw = () => run(async () => {
    const next = await withdrawHandover(campaignPath, share);
    onchange(next);
    pushNotice(next.handover ? 'Zu spät: Die Kampagne wurde schon übernommen.' : 'Das Angebot ist zurückgezogen.');
  });

  const check = () => run(async () => {
    const next = await checkHandover(campaignPath, share);
    onchange(next);
    if (!next.handover?.done) pushNotice('Noch nicht übernommen.');
  });

  const follow = () => run(async () => {
    const joined = await followAsPlayer(share);
    bumpSharing();
    await navigateTo({ name: joined.campaignName, path: joinedFilePath(joined.campaignId), type: 'joined' });
  });

  const when = (iso: string) => new Date(iso).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
</script>

<div class="handover">
  {#if handover?.done}
    <p><strong>{handover.to}</strong> leitet diese Kampagne jetzt. Dieser Ordner ist deine Kopie vom {when(handover.at)}; Änderungen daran sieht niemand mehr.</p>
    <button class="primary-btn" disabled={busy} onclick={follow}>Als Spieler weiterlesen</button>
  {:else if handover}
    <p>Seit {when(handover.at)} <strong>{handover.to}</strong> zur Übernahme angeboten. Bis dahin ruht das Veröffentlichen, und was du jetzt änderst, geht nicht mit.</p>
    <div class="row">
      <button class="secondary-btn" disabled={busy} onclick={check}>Schon übernommen?</button>
      <button class="secondary-btn" disabled={busy} onclick={withdraw}>Angebot zurückziehen</button>
    </div>
  {:else}
    <span class="label">Spielleitung übergeben</span>
    {#if party.members.length}
      <div class="row">
        <select bind:value={memberId} aria-label="Empfänger">
          <option value="">an wen?</option>
          {#each party.members as m (m.memberId)}
            <option value={m.memberId} disabled={!m.publicKey}>{memberLabelWithCode(m)}{m.publicKey ? '' : ' – muss erst aktualisieren'}</option>
          {/each}
        </select>
        <button class="secondary-btn" disabled={busy || !chosen || !share.publishedAt} onclick={offer}>{busy ? 'Moment…' : 'Kampagne übergeben …'}</button>
      </div>
      <p class="hint">Der Empfänger bekommt die ganze Kampagne samt Notizen und Karten. Der Kampagnencode bleibt, niemand muss neu beitreten.</p>
    {:else}
      <p class="hint">Dafür muss jemand beigetreten sein. „Bögen und Beiträge holen" zeigt, wer dabei ist.</p>
    {/if}
  {/if}
</div>

<style>
  .handover { display: flex; flex-direction: column; align-items: flex-start; gap: 0.4rem; margin-top: 0.8rem; padding-top: 0.6rem; border-top: 1px solid var(--border); }
  .row { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
  p { margin: 0; max-width: 60rem; }
  .label { color: var(--ink-muted); }
  .hint { color: var(--ink-muted); font-size: 0.78rem; }
  select { font: inherit; color: var(--ink); background: var(--surface); border: 1px solid var(--border); border-radius: 4px; padding: 0.25rem 0.4rem; }
</style>
