/** Beim Umbenennen eines Session-Dokuments alles mitnehmen, was auf die Session verweist. */
import { invoke } from '@tauri-apps/api/core';
import { sameSession } from '../../utils/session';
import { notifyChronicle, readChronicle, writeChronicle } from '../chronicle';
import { changeKnockouts, readKnockouts } from '../knockouts';
import { sessionPlanPath } from '../sessionPlan';
import { readSessionOrder, writeSessionOrder } from '../sessions';
import { readContributions, setChroniclers } from './gmContributions';

export async function renameSessionRefs(campaignDir: string, from: string, to: string): Promise<void> {
  const hit = (x: { session: string }) => !!x.session && sameSession(x.session, from);
  const rename = <T extends { session: string }>(list: T[]): T[] => list.map((x) => (hit(x) ? { ...x, session: to } : x));

  const chronicle = await readChronicle(campaignDir);
  if (chronicle.entries.some(hit)) await writeChronicle(campaignDir, { ...chronicle, entries: rename(chronicle.entries) });
  if ((await readKnockouts(campaignDir)).some(hit)) await changeKnockouts(campaignDir, (file) => ({ ...file, knockouts: rename(file.knockouts) }));
  const { chroniclers } = await readContributions(campaignDir);
  if (chroniclers.some(hit)) await setChroniclers(campaignDir, rename(chroniclers));
  // Ohne Plan gibt es nichts umzubenennen.
  await invoke('rename_file', { oldPath: sessionPlanPath(campaignDir, from), newPath: sessionPlanPath(campaignDir, to) }).catch(() => {});
  await writeSessionOrder(campaignDir, (await readSessionOrder(campaignDir)).map((s) => (sameSession(s, from) ? to : s)));
  notifyChronicle();
}
