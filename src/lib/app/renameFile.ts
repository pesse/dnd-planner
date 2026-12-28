/**
 * Umbenennen der offenen Datei. Vier Wege, weil vier Dinge im Vault verschieden
 * heißen: Kampagne und Akt sind Verzeichnisse, Gegenstände JSON, der Rest Markdown.
 */
import { invoke } from '@tauri-apps/api/core';
import { get } from 'svelte/store';
import { activeCampaign, activeFile, fileContent, invalidateVault, replaceContent } from '../stores/campaign';
import { replaceActive } from './navigation';
import { confirmAction } from '../platform/confirmDialog';
import { pushError } from '../platform/toasts';
import { invalidateItemCache } from '../libraries/itemLibrary';
import type { FileEntry } from '../schemas/types';
import { slugKeepUmlauts } from '../utils/text';
import { sameSession, sessionTitle } from '../utils/session';
import { listSessions, parseSessionDoc } from '../services/sessions';
import { renameSessionRefs } from '../services/sharing/renameSession';

/** Startwert des Eingabefelds: der Name ohne die Endung, die der Typ mitbringt. */
export function renameStartValue(file: FileEntry | null): string {
  if (file?.type === 'campaign') return get(activeCampaign)?.name ?? '';
  if (file?.type === 'item') return file.name?.replace(/\.json$/, '') ?? '';
  return file?.name?.replace('.md', '') ?? '';
}

export async function renameFile(file: FileEntry, value: string): Promise<void> {
  if (file.type === 'campaign') {
    const newName = value.trim();
    const newSlug = slugKeepUmlauts(newName);
    const campaign = get(activeCampaign);
    if (!campaign || newSlug === campaign.path) return;

    const oldFolder = `./vault/campaigns/${campaign.path}`;
    const newFolder = `./vault/campaigns/${newSlug}`;
    const newFilePath = `${newFolder}/campaign.md`;

    try {
      await invoke('rename_file', { oldPath: oldFolder, newPath: newFolder });
      activeCampaign.set({ ...campaign, path: newSlug, name: newName });
      replaceActive({ ...file, path: newFilePath });
      invalidateVault();
    } catch (e) {
      await confirmAction({
        title: 'Umbenennen fehlgeschlagen',
        message: `${e}`,
        confirmLabel: 'OK',
      });
    }
    return;
  }

  if (file.type === 'item') {
    const slug = slugKeepUmlauts(value);
    const newName = `${slug}.json`;
    if (!slug || newName === file.name) return;

    const dir = file.path.substring(0, file.path.lastIndexOf('/'));
    const newPath = `${dir}/${newName}`;
    const itemDir = dir.split('/').pop() ?? '';

    try {
      await invoke('rename_file', { oldPath: file.path, newPath });
      replaceActive({ ...file, name: newName, path: newPath });
      if (itemDir) invalidateItemCache(itemDir);
      invalidateVault();
    } catch (e) {
      pushError(`Umbenennen fehlgeschlagen: ${e instanceof Error ? e.message : e}`);
    }
    return;
  }

  if (file.type === 'act') {
    // Akte sind Verzeichnisse — das Verzeichnis umbenennen, index.md bleibt
    const newSlug = slugKeepUmlauts(value);
    const oldActDir = file.path.substring(0, file.path.lastIndexOf('/index.md'));
    const actsDir = oldActDir.substring(0, oldActDir.lastIndexOf('/'));
    const newActDir = `${actsDir}/${newSlug}`;
    if (newActDir === oldActDir) return;

    try {
      await invoke('rename_file', { oldPath: oldActDir, newPath: newActDir });
      replaceActive({ ...file, name: newSlug, path: `${newActDir}/index.md` });
      invalidateVault();
    } catch (e) {
      console.error('Umbenennen fehlgeschlagen:', e);
    }
    return;
  }

  const newName = value.trim() + '.md';
  if (newName === file.name) return;

  const dir = file.path.substring(0, file.path.lastIndexOf('/'));
  const newPath = `${dir}/${newName}`;

  if (file.type === 'session') {
    await renameSession(file, value.trim());
    return;
  }

  try {
    await invoke('rename_file', { oldPath: file.path, newPath });
    replaceActive({ ...file, name: newName, path: newPath });
    invalidateVault();
  } catch (e) {
    console.error('Umbenennen fehlgeschlagen:', e);
  }
}

async function renameSession(file: FileEntry, to: string): Promise<void> {
  const from = file.path.replace(/^.*\//, '').replace(/\.md$/, '');
  const campaignDir = file.path.replace(/\/sessions\/[^/]+$/, '');
  if (!to || to === from) return;
  try {
    if (/[\\/]/.test(to)) throw new Error('Der Name darf keinen Schrägstrich enthalten.');
    if ((await listSessions(campaignDir)).some((s) => s !== from && sameSession(s, to))) throw new Error(`Die Session „${to}“ gibt es schon.`);
    const newPath = `${campaignDir}/sessions/${to}.md`;
    await invoke('rename_file', { oldPath: file.path, newPath });
    replaceActive({ ...file, name: `${to}.md`, path: newPath });
    // Eine eigens vergebene Überschrift bleibt.
    const content = get(fileContent);
    const { title } = parseSessionDoc(from, content);
    if (sameSession(title, from) || slugKeepUmlauts(title) === from) replaceContent(content.replace(/^#[ \t]+.+$/m, () => `# ${sessionTitle(to)}`));
    await renameSessionRefs(campaignDir, from, to);
  } catch (e) {
    pushError(`Umbenennen fehlgeschlagen: ${e instanceof Error ? e.message : e}`);
  }
  invalidateVault();
}
