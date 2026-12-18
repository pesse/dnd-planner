<script lang="ts">
  /** Eine Kampagne aus Spielersicht: der zuletzt geholte Stand, auch offline lesbar. */
  import type { JoinedCampaign, PartyCards, PlayerBundle } from '../../schemas/sharing';
  import {
    leaveCampaign, loadJoined, loadJoinedBundle, loadJoinedParty, refreshJoined, sendCharacters, setJoinedCharacters,
  } from '../../services/sharing/playerShare';
  import { characterLabel, listCharacterRefs, type CharacterRef } from '../../services/characterDirectory';
  import { imageDataUrl } from '../../services/sharing/sharedImages';
  import { renderUntrustedMarkdown } from '../../utils/markdown';
  import { closeActive } from '../../app/navigation';
  import { pushError, pushNotice } from '../../platform/toasts';
  import { confirmAction } from '../../platform/confirmDialog';
  import { bumpSharing } from '../../stores/sharing';
  import CharacterCardView from './CharacterCardView.svelte';
  import { isForCharacters } from '../../services/sharing/playerBundle';
  import SegmentedToggle from '../ui/SegmentedToggle.svelte';
  import '../../utils/ruleText.css';

  let { campaignId }: { campaignId: string } = $props();

  type Tab = 'journal' | 'documents' | 'npcs' | 'handouts' | 'party';
  let joined = $state<JoinedCampaign | null>(null);
  let bundle = $state<PlayerBundle | null>(null);
  let party = $state<PartyCards>({ members: [] });
  let ownCharacters = $state<CharacterRef[]>([]);
  let tab = $state<Tab>('journal');
  let docIndex = $state(0);
  let busy = $state<'' | 'refresh' | 'send'>('');
  let picking = $state(false);

  $effect(() => {
    const id = campaignId;
    void (async () => {
      const [j, b, p, own] = await Promise.all([
        loadJoined(id).catch(() => null), loadJoinedBundle(id), loadJoinedParty(id), listCharacterRefs(),
      ]);
      if (id !== campaignId) return;
      joined = j;
      bundle = b;
      party = p;
      ownCharacters = own;
      docIndex = 0;
    })();
  });

  const forMe = (audience: string[]) => isForCharacters(audience, joined?.characters ?? []);
  const doc = $derived(bundle?.documents[docIndex] ?? null);
  const others = $derived(party.members.filter((m) => m.memberId !== joined?.memberId).flatMap((m) => m.cards));
  const mine = $derived(party.members.find((m) => m.memberId === joined?.memberId)?.cards ?? []);
  const tabs = $derived<{ id: Tab; label: string }[]>([
    { id: 'journal', label: 'Journal' },
    { id: 'documents', label: `Dokumente (${bundle?.documents.length ?? 0})` },
    { id: 'npcs', label: `NPCs (${bundle?.npcs.length ?? 0})` },
    { id: 'handouts', label: `Handouts (${bundle?.handouts.filter((h) => forMe(h.audience)).length ?? 0})` },
    { id: 'party', label: 'Gruppe' },
  ]);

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

  const refresh = () => run('refresh', async () => {
    joined = await refreshJoined(joined!);
    [bundle, party] = await Promise.all([loadJoinedBundle(campaignId), loadJoinedParty(campaignId)]);
    docIndex = Math.min(docIndex, Math.max(0, (bundle?.documents.length ?? 1) - 1));
  });

  const send = () => run('send', async () => {
    joined = await sendCharacters(joined!);
    party = await loadJoinedParty(campaignId);
    pushNotice('Charaktere an die Spielleitung gesendet.');
  });

  async function toggleCharacter(uid: string) {
    const list = joined!.characters.includes(uid) ? joined!.characters.filter((u) => u !== uid) : [...joined!.characters, uid];
    joined = await setJoinedCharacters(joined!, list);
  }

  async function leave() {
    if (!joined || !(await confirmAction({ title: 'Kampagne verlassen?', message: `„${joined.campaignName}" verschwindet aus deiner Liste. Mit dem Code kannst du wieder beitreten.`, confirmLabel: 'Verlassen' }))) return;
    await leaveCampaign(joined);
    bumpSharing();
    closeActive();
  }

  const when = (iso: string) => (iso ? new Date(iso).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : 'noch nie');
  const KIND_LABEL: Record<string, string> = { campaign: 'Kampagne', act: 'Akt', session: 'Session', world: 'Welt', notes: 'Notiz' };
</script>

<div class="joined">
  {#if !joined}
    <p class="empty">Diese Kampagne ist nicht mehr da.</p>
  {:else}
    <header class="toolbar">
      <h2>{joined.campaignName}</h2>
      <div class="toolbar-sep"></div>
      <button class="secondary-btn" disabled={!!busy} onclick={refresh} title="Neuesten Stand der Spielleitung und der Mitspieler holen">{busy === 'refresh' ? 'Hole…' : 'Aktualisieren'}</button>
      <button class="primary-btn" disabled={!!busy || !joined.characters.length} onclick={send} title="Den aktuellen Stand deiner Charaktere an die Spielleitung senden">{busy === 'send' ? 'Sende…' : 'Charaktere senden'}</button>
      <button class="secondary-btn leave" onclick={leave}>Verlassen</button>
    </header>
    <p class="status">Stand: {when(bundle?.publishedAt ?? '')} veröffentlicht · zuletzt geholt {when(joined.fetchedAt)} · Charaktere zuletzt gesendet {when(joined.sentAt)}</p>

    <SegmentedToggle options={tabs} value={tab} onselect={(t) => (tab = t)} />

    {#if tab === 'journal'}
      {@const journal = bundle ? { entries: bundle.journal.entries.filter((e) => forMe(e.audience)), places: bundle.journal.places.filter((p) => forMe(p.audience)), threads: bundle.journal.threads.filter((t) => forMe(t.audience)) } : null}
      {#if journal && (journal.entries.length || journal.threads.length || journal.places.length)}
        <div class="journal">
          <section>
            <h3>Was geschah</h3>
            {#each [...journal.entries].reverse() as e, i (i)}
              <article class="entry">
                <span class="muted">{e.session ? `${e.session} · ` : ''}{new Date(e.at).toLocaleDateString('de-DE')}</span>
                <div class="md">{@html renderUntrustedMarkdown(e.text)}</div>
              </article>
            {:else}
              <p class="empty">Noch nichts eingetragen.</p>
            {/each}
          </section>
          <aside>
            {#if journal.threads.length}
              <h3>Offene Fäden</h3>
              <ul class="threads">
                {#each journal.threads as t, i (i)}
                  <li>{t.name} <span class="muted">· {t.status}{t.deadline ? ` · ${t.deadline}` : ''}</span></li>
                {/each}
              </ul>
            {/if}
            {#if journal.places.length}
              <h3>Besuchte Orte</h3>
              {#each journal.places as p, i (i)}
                <details class="place">
                  <summary>{p.name}</summary>
                  {#if p.readAloud}<div class="md">{@html renderUntrustedMarkdown(p.readAloud)}</div>{/if}
                </details>
              {/each}
            {/if}
          </aside>
        </div>
      {:else}
        <p class="empty">Die Spielleitung hat noch nichts ins Journal übernommen.</p>
      {/if}
    {:else if tab === 'documents'}
      {#if bundle?.documents.length}
        <div class="docs">
          <nav>
            {#each bundle.documents as d, i (i)}
              <button class:active={i === docIndex} onclick={() => (docIndex = i)}><span class="kind">{KIND_LABEL[d.kind]}</span>{d.title}</button>
            {/each}
          </nav>
          {#if doc}<div class="md doc">{@html renderUntrustedMarkdown(doc.markdown)}</div>{/if}
        </div>
      {:else}
        <p class="empty">Die Spielleitung hat noch keine Dokumente freigegeben.</p>
      {/if}
    {:else if tab === 'npcs'}
      {#each bundle?.npcs ?? [] as n (n.name)}
        <article class="npc">
          <strong>{n.name}</strong>{#if n.role} <span class="muted">· {n.role}</span>{/if}{#if n.status !== 'lebendig'} <span class="muted">· {n.status}</span>{/if}
          {#if n.appearance}<p>{n.appearance}</p>{/if}
          {#if n.facts.length}<ul class="facts">{#each n.facts as f, i (i)}<li>{f}</li>{/each}</ul>{/if}
        </article>
      {:else}
        <p class="empty">Keine NPCs freigegeben.</p>
      {/each}
    {:else if tab === 'handouts'}
      <div class="handouts">
        {#each (bundle?.handouts ?? []).filter((h) => forMe(h.audience)) as h (h.name)}
          <figure>
            {#if imageDataUrl(h.image)}<img src={imageDataUrl(h.image)} alt={h.name} />{/if}
            <figcaption><strong>{h.name}</strong>{#if h.text}<p>{h.text}</p>{/if}</figcaption>
          </figure>
        {:else}
          <p class="empty">Keine Handouts freigegeben.</p>
        {/each}
      </div>
    {:else}
      <h3>Deine Charaktere <button class="link" onclick={() => (picking = !picking)}>{picking ? 'fertig' : 'ändern'}</button></h3>
      {#if picking}
        <ul class="pick">
          {#each ownCharacters as c (c.uid)}
            <li><label><input type="checkbox" checked={joined.characters.includes(c.uid)} onchange={() => toggleCharacter(c.uid)} /> {characterLabel(c)}</label></li>
          {/each}
        </ul>
        <p class="muted">Erst „Charaktere senden" übermittelt die Auswahl.</p>
      {:else if mine.length}
        <div class="cards">{#each mine as card (card.uid)}<CharacterCardView {card} />{/each}</div>
      {:else}
        <p class="empty">{joined.characters.length ? 'Noch nicht gesendet.' : 'Keine Charaktere gewählt.'}</p>
      {/if}
      <h3>Mitspieler</h3>
      {#if others.length}
        <div class="cards">{#each others as card (card.uid)}<CharacterCardView {card} />{/each}</div>
      {:else}
        <p class="empty">Noch keine Mitspieler — „Aktualisieren" holt den neuesten Stand.</p>
      {/if}
    {/if}
  {/if}
</div>

<style>
  .leave { border-color: var(--danger); color: var(--danger); }
  .leave:hover { background: var(--danger); color: var(--bg); }
  .joined { padding: 0 1.2rem 1.5rem; overflow-y: auto; height: 100%; }
  .toolbar { display: flex; align-items: center; gap: 0.5rem; }
  h2 { margin: 0.6rem 0; font-size: 1.15rem; }
  h3 { font-size: 0.95rem; margin: 1rem 0 0.4rem; }
  .status, .muted { color: var(--ink-muted); font-size: 0.78rem; }
  .status { margin: 0 0 0.6rem; }
  .empty { color: var(--ink-muted); font-style: italic; margin-top: 1rem; }
  .docs { display: grid; grid-template-columns: minmax(160px, 220px) 1fr; gap: 1rem; margin-top: 0.8rem; }
  nav { display: flex; flex-direction: column; gap: 0.15rem; }
  nav button {
    text-align: left; background: none; border: none; border-radius: 4px; padding: 0.3rem 0.5rem;
    font: inherit; font-size: 0.85rem; color: var(--ink-soft); cursor: pointer;
  }
  nav button.active, nav button:hover { background: var(--surface); color: var(--ink); }
  .kind { display: block; font-size: 0.68rem; color: var(--ink-muted); text-transform: uppercase; letter-spacing: 0.04em; }
  .doc { min-width: 0; }
  .npc { border-bottom: 1px solid var(--surface); padding: 0.6rem 0; }
  .npc p { margin: 0.3rem 0 0; font-size: 0.88rem; white-space: pre-line; }
  .handouts { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 1rem; margin-top: 0.8rem; }
  figure { margin: 0; }
  figure img { width: 100%; border-radius: 4px; }
  figcaption p { margin: 0.3rem 0 0; font-size: 0.85rem; white-space: pre-line; }
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 0.7rem; }
  .journal { display: grid; grid-template-columns: 1fr minmax(200px, 280px); gap: 1.2rem; }
  .entry { border-left: 3px solid var(--border); padding: 0.3rem 0.7rem; margin-bottom: 0.6rem; }
  .threads, .facts { margin: 0; padding-left: 1.1rem; font-size: 0.88rem; }
  .facts { margin-top: 0.3rem; }
  .place summary { cursor: pointer; font-size: 0.88rem; padding: 0.15rem 0; }
  .place .md { font-style: italic; font-size: 0.85rem; }
  .pick { list-style: none; padding: 0; margin: 0; }
  .link { background: none; border: none; padding: 0; color: var(--red); font: inherit; font-size: 0.78rem; cursor: pointer; text-decoration: underline; }
</style>
