/** Eine Kampagne von außerhalb der Seitenleiste öffnen, etwa nach einer Übernahme. */
import { invoke } from '@tauri-apps/api/core';
import { activeCampaign } from '../stores/campaign';
import { slugToName } from '../utils/text';
import { navigateTo } from './navigation';

export async function openCampaign(folder: string): Promise<void> {
  const path = `./vault/campaigns/${folder}/campaign.md`;
  if (!(await navigateTo({ name: 'campaign', path, type: 'campaign' }))) return;
  const entries = await invoke<{ name: string; is_dir: boolean }[]>('list_entries', { path: './vault/campaigns' });
  // Dieselbe Id wie in der Seitenleiste: die Stelle in der Ordnerliste.
  const id = String(entries.filter((e) => e.is_dir).findIndex((e) => e.name === folder));
  activeCampaign.set({ id, name: slugToName(folder), path: folder });
}
