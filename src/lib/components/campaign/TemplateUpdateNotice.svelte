<script lang="ts">
  /**
   * Meldet beim Öffnen, was ein Pack-Update in der Kampagne nachgezogen hat, und fragt bei
   * Dateien, die Pack und Spielleitung beide geändert haben, welche Fassung gilt.
   */
  import { invoke } from '@tauri-apps/api/core';
  import { invalidateVault } from '../../stores/campaign';
  import { checkTemplate, forgetCheck, recentCheck, resolveConflict, type TemplateCheck, type TemplateConflict } from '../../services/templates/templateUpdate';
  import { CAMPAIGNS_PATH } from '../../services/templates/templates';

  let { campaignPath }: { campaignPath: string } = $props();

  let check = $state<TemplateCheck | null>(null);
  let comparing = $state<{ conflict: TemplateConflict; ours: string; theirs: string } | null>(null);
  let busy = $state(false);
  let error = $state('');

  $effect(() => {
    const slug = campaignPath;
    check = null;
    comparing = null;
    error = '';
    void checkTemplate(slug)
      .then((c) => {
        if (slug !== campaignPath) return;
        check = c ?? recentCheck(slug);
        if (c && (c.added.length || c.updated.length || c.retired.length)) invalidateVault();
      })
      .catch((e) => console.error('Vorlagen-Abgleich fehlgeschlagen:', e));
  });

  const isText = (rel: string): boolean => /\.(md|json|txt)$/i.test(rel);
  const read = (path: string): Promise<string> => invoke<string>('read_file_content', { path }).catch(() => '');

  async function compare(conflict: TemplateConflict) {
    if (!isText(conflict.rel)) return;
    const [ours, theirs] = await Promise.all([read(`${CAMPAIGNS_PATH}/${campaignPath}/${conflict.rel}`), read(conflict.pack.path)]);
    comparing = { conflict, ours, theirs };
  }

  async function resolve(conflict: TemplateConflict, take: boolean) {
    if (!check) return;
    busy = true;
    error = '';
    try {
      await resolveConflict(campaignPath, conflict, take);
      check = { ...check, conflicts: check.conflicts.filter((c) => c.rel !== conflict.rel) };
      if (comparing?.conflict.rel === conflict.rel) comparing = null;
      if (take) invalidateVault();
    } catch (e) {
      console.error('Konflikt konnte nicht aufgelöst werden:', e);
      error = 'Die Datei konnte nicht übernommen werden.';
    }
    busy = false;
  }

  const synced = $derived(check ? check.added.length + check.updated.length : 0);
</script>

{#if check}
  <div class="legacy-banner notice" role="status">
    <div class="legacy-banner-text">
      <p>
        Die Vorlage <strong>{check.template.name}</strong> hat ein Pack-Update bekommen.
        {#if synced}{synced === 1 ? 'Eine unberührte Datei wurde' : `${synced} unberührte Dateien wurden`} aktualisiert.{/if}
        {#if check.discarded.length}{check.discarded.length === 1 ? 'Eine Datei, die ihr gelöscht habt, bleibt' : `${check.discarded.length} Dateien, die ihr gelöscht habt, bleiben`} gelöscht.{/if}
        {#if check.retired.length}{check.retired.length === 1 ? 'Eine unberührte Datei, die das Pack nicht mehr hat, wurde' : `${check.retired.length} unberührte Dateien, die das Pack nicht mehr hat, wurden`} entfernt.{/if}
      </p>
      {#if check.conflicts.length}
        <p>Diese Dateien habt ihr geändert, und das Pack auch. Welche Fassung soll gelten?</p>
        <ul class="conflicts">
          {#each check.conflicts as conflict (conflict.rel)}
            <li>
              <code>{conflict.rel}</code>
              {#if isText(conflict.rel)}<button class="link" onclick={() => compare(conflict)}>Vergleichen</button>{/if}
              <button class="legacy-banner-btn" disabled={busy} onclick={() => resolve(conflict, true)}>Neue übernehmen</button>
              <button class="legacy-banner-btn" disabled={busy} onclick={() => resolve(conflict, false)}>Unsere behalten</button>
            </li>
          {/each}
        </ul>
      {/if}
      {#if comparing}
        <div class="compare">
          <div><h4>Eure Fassung</h4><pre>{comparing.ours}</pre></div>
          <div><h4>Neue Fassung aus dem Pack</h4><pre>{comparing.theirs}</pre></div>
        </div>
      {/if}
      {#if error}<span class="error" role="alert">{error}</span>{/if}
    </div>
    <button type="button" class="dismiss" onclick={() => { forgetCheck(campaignPath); check = null; }} title="Offene Fragen kommen beim nächsten Öffnen wieder">Schließen</button>
  </div>
{/if}

<style>
  .notice {
    margin: 0.4rem 1rem;
    align-items: flex-start;
  }
  p {
    margin: 0 0 0.3rem;
  }
  .conflicts {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .conflicts li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
    margin-bottom: 0.25rem;
  }
  .link {
    border: none;
    background: none;
    padding: 0;
    font: inherit;
    font-size: 0.8rem;
    color: var(--arcane);
    cursor: pointer;
  }
  .compare {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.6rem;
    margin-top: 0.4rem;
  }
  .compare h4 {
    margin: 0 0 0.2rem;
    font-size: 0.8rem;
  }
  .compare pre {
    max-height: 18rem;
    overflow: auto;
    margin: 0;
    padding: 0.4rem;
    background: var(--bg-panel);
    border: 1px solid var(--surface);
    font-size: 0.75rem;
    white-space: pre-wrap;
  }
  .dismiss {
    flex-shrink: 0;
    cursor: pointer;
    font: inherit;
    font-size: 0.8rem;
    padding: 0.25rem 0.5rem;
    border: none;
    background: none;
    color: var(--ink-muted);
    text-decoration: underline;
  }
  .error {
    display: block;
    color: var(--danger);
  }
</style>
