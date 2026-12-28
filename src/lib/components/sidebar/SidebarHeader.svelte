<script lang="ts">
  import { updateState, updateDialogOpen } from '../../stores/update';
  import { libraries, libraryManagerOpen, updateCount, installing, installProgress } from '../../stores/libraries';
  import Logo from '../ui/Logo.svelte';
  import ThemeIcon from './ThemeIcon.svelte';
  import { nextTheme, theme, THEME_LABELS } from '../../stores/theme';
  import InstallProgressBar from '../library/InstallProgressBar.svelte';
  import { revealLogDir } from '../../platform/appLog';
  import { checkForNews, checkingForNews } from '../../app/checkForNews';
  import { pushError } from '../../platform/toasts';
  import { navigateHome } from '../../app/navigation';
  import { imageMarks, imageMarksOpen } from '../../stores/imageMarks';
  import { shareGroupsOpen } from '../../stores/sharing';

  let { onTransferClick }: { onTransferClick(): void } = $props();

  let libUpdates = $derived(updateCount($libraries));
  let openMarks = $derived($imageMarks.filter((m) => m.status === 'open').length);
  // Der Start installiert fehlende offene Bibliotheken ungefragt — ohne Balken hier liefe der
  // Bild-Download unsichtbar.
  let running = $derived([...$installing].map((id) => ({ id, name: $libraries.find((l) => l.id === id)?.name ?? id })));
</script>

<div class="sidebar-header ornament-top">
  <h2><button class="home" title="Startseite" onclick={() => void navigateHome()}><Logo width="10.45rem" /></button></h2>
  <div class="header-actions">
    {#if $updateState.status === 'available'}
      <button
        class="header-btn update-btn"
        title={`Update auf v${$updateState.version} verfügbar`}
        onclick={() => updateDialogOpen.set(true)}
      ><img src="/branding/icons/update.png" alt="" /></button>
    {:else}
      <button
        class="header-btn"
        class:checking={$checkingForNews}
        disabled={$checkingForNews}
        title={$checkingForNews ? 'Suche nach Neuerungen…' : 'Auf Neuerungen prüfen'}
        onclick={() => checkForNews()}
      ><img src="/branding/icons/reload.png" alt="" /></button>
    {/if}
    <button
      class="header-btn"
      class:library-update={libUpdates > 0}
      title={libUpdates > 0
        ? `${libUpdates} Bibliotheks-Update(s) verfügbar`
        : 'Bibliotheken verwalten'}
      onclick={() => libraryManagerOpen.set(true)}
    ><img src="/branding/icons/library.png" alt="" /></button>
    <button class="header-btn" title="Spielgruppen — Kampagnen mit Spielern teilen" onclick={() => shareGroupsOpen.set(true)}><img src="/branding/icons/groups.png" alt="" /></button>
    <button class="header-btn" title="Vault importieren / exportieren" onclick={onTransferClick}><img src="/branding/icons/transfer.png" alt="" /></button>
    <button
      class="header-btn"
      title={`Darstellung: ${THEME_LABELS[$theme]} — Klick wechselt zu „${THEME_LABELS[nextTheme($theme)]}“`}
      aria-label="Darstellung wechseln"
      onclick={() => theme.update(nextTheme)}
    ><ThemeIcon theme={$theme} /></button>
    <button
      class="header-btn"
      title="Fehlerprotokoll im Explorer zeigen"
      onclick={() => revealLogDir().catch((e) => pushError(`Log-Ordner nicht gefunden: ${e}`))}
    ><img src="/branding/icons/log.png" alt="" /></button>
    <button
      class="header-btn marks-btn"
      class:has-marks={openMarks > 0}
      title={openMarks > 0
        ? `${openMarks} offene Bild-Fehlermarkierung(en) — setzen mit Shift+M`
        : 'Bild-Fehlermarkierungen — setzen mit Shift+M'}
      onclick={() => imageMarksOpen.set(true)}
    ><img src="/branding/icons/marks.png" alt="" />{#if openMarks > 0}<span class="marks-count">{openMarks}</span>{/if}</button>
  </div>
  {#each running as lib (lib.id)}
    <button class="install-row" title="Bibliotheken öffnen" onclick={() => libraryManagerOpen.set(true)}>
      <span class="install-name">{lib.name}</span>
      <InstallProgressBar progress={$installProgress[lib.id]} compact />
    </button>
  {/each}
</div>

<style>
  .sidebar-header {
    padding: 0.75rem 1rem;
    border-bottom: 1px solid var(--surface);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    row-gap: 0.4rem;
  }

  .sidebar-header h2 {
    margin: 0;
    flex: 1 0 11rem;
    min-width: 0;
    display: flex;
    align-items: center;
  }
  .home {
    display: flex;
    min-width: 0;
    padding: 0;
    background: none;
    border: none;
    cursor: pointer;
  }

  .header-actions {
    margin-left: auto;
    display: flex;
    align-items: center;
  }

  .header-btn {
    background: none;
    border: none;
    cursor: pointer;
    padding: 0.1rem 0.2rem;
    opacity: 0.5;
    transition: opacity 0.1s, filter 0.1s;
  }
  .header-btn img {
    display: block;
    width: 1.25rem;
    height: 1.25rem;
  }

  .sidebar-header:hover .header-btn {
    opacity: 1;
  }

  .header-btn:hover {
    filter: brightness(1.25) drop-shadow(0 0 2px var(--gold));
  }

  .sidebar-header .update-btn { opacity: 1; }
  .header-btn.checking { cursor: progress; }
  .header-btn.checking img { animation: checking-pulse 1s ease-in-out infinite alternate; }
  @keyframes checking-pulse { to { opacity: 0.3; } }
  .header-btn.library-update { opacity: 1; filter: drop-shadow(0 0 3px var(--gold)); }

  .marks-btn { position: relative; }
  .sidebar-header .marks-btn.has-marks { opacity: 1; }
  .marks-count {
    position: absolute;
    right: -0.1rem;
    bottom: -0.2rem;
    min-width: 0.85rem;
    padding: 0 0.15rem;
    border-radius: 0.5rem;
    background: var(--danger);
    color: var(--bg);
    font-size: 0.58rem;
    font-weight: 700;
    line-height: 0.85rem;
  }

  .install-row {
    flex: 1 0 100%;
    display: flex; flex-direction: column; gap: 0.15rem;
    background: none; border: none; padding: 0; cursor: pointer; text-align: left;
  }
  .install-name { font-size: 0.68rem; color: var(--ink-muted); }
</style>
