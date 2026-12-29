<script lang="ts">
  /** Das Angebot an diesen Spieler, die Spielleitung zu übernehmen. */
  import type { JoinedCampaign } from '../../schemas/sharing';
  import { acceptHandover } from '../../services/sharing/handover';
  import { openCampaign } from '../../app/openCampaign';
  import { confirmAction } from '../../platform/confirmDialog';
  import { pushError, pushNotice } from '../../platform/toasts';
  import { invalidateVault } from '../../stores/campaign';
  import { bumpSharing } from '../../stores/sharing';

  let { joined }: { joined: JoinedCampaign } = $props();
  let busy = $state(false);

  async function accept() {
    if (!(await confirmAction({
      title: 'Spielleitung übernehmen?',
      message: `Du bekommst „${joined.campaignName}" mit allen Geheimnissen: Notizen, Pläne, Karten und NPCs. Das lässt sich nicht mehr ungelesen machen. Die bisherige Spielleitung kann danach nicht mehr veröffentlichen.`,
      confirmLabel: 'Übernehmen',
    }))) return;
    busy = true;
    try {
      const { campaignPath, published } = await acceptHandover(joined);
      invalidateVault();
      bumpSharing();
      pushNotice(published
        ? 'Du leitest die Kampagne jetzt. Hol als Nächstes „Bögen und Beiträge".'
        : 'Du leitest die Kampagne jetzt. Die Verbindung brach zuletzt ab, bitte einmal „Für Spieler veröffentlichen".');
      await openCampaign(campaignPath);
    } catch (e) {
      pushError(e instanceof Error ? e.message : String(e));
    } finally {
      busy = false;
    }
  }
</script>

<div class="offer">
  <p><strong>Du sollst die Spielleitung übernehmen.</strong> Die Kampagne liegt für dich bereit. Wenn du lieber weiter mitspielst, sag der Spielleitung Bescheid; sie kann das Angebot zurückziehen.</p>
  <button class="primary-btn" disabled={busy} onclick={accept}>{busy ? 'Übernehme…' : 'Spielleitung übernehmen'}</button>
</div>

<style>
  .offer { max-width: 72rem; box-sizing: border-box; display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; margin: 0 0 0.8rem; padding: 0.7rem 1rem; background: var(--bg-raised); border: 1px solid var(--gold); border-radius: 6px; }
  p { flex: 1 1 24rem; margin: 0; }
</style>
