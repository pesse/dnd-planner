/** Eine ganze Kampagne zum Weitergeben: der Ordner samt Bildern und den eigenen Monstern, die darin vorkommen. */
import { invoke } from '@tauri-apps/api/core';
import { z } from 'zod';
import { invalidateMonsterPaths } from '../contextLoad';
import { CAMPAIGNS_PATH } from './campaignSource';
import { fromBase64 } from './shareCrypto';

const MONSTERS_PATH = './vault/monsters';

const fileSchema = z.object({ path: z.string(), data: z.string() });
export const campaignPackageSchema = z.object({
  format: z.literal(1),
  folder: z.string(),
  writer: z.string(),
  files: z.array(fileSchema).min(1),
  monsters: z.array(fileSchema).default([]),
});
export type CampaignPackage = z.infer<typeof campaignPackageSchema>;

const listFiles = async (dir: string) => Object.keys(await invoke<Record<string, string>>('file_hashes', { path: dir })).sort();
const readAll = (dir: string, paths: string[]) =>
  Promise.all(paths.map(async (path) => ({ path, data: await invoke<string>('read_file_base64', { path: `${dir}/${path}` }) })));

/** Freigabe und geholte Bögen gehören zur Installation, nicht zur Kampagne. */
const isLocal = (path: string) => path === 'share.json' || path.startsWith('party/');

async function ownMonsters(files: CampaignPackage['files']): Promise<CampaignPackage['monsters']> {
  const texts = files.filter((f) => f.path.endsWith('.json')).map((f) => new TextDecoder().decode(fromBase64(f.data)));
  const used = (await listFiles(MONSTERS_PATH)).filter((path) => {
    const slug = path.split('/').pop()!.replace(/\.json$/, '');
    return path.endsWith('.json') && texts.some((t) => t.includes(JSON.stringify(slug)));
  });
  return (await readAll(MONSTERS_PATH, used)).filter(({ data }) => {
    const { source } = JSON.parse(new TextDecoder().decode(fromBase64(data))) as { source?: string };
    return !source || source.startsWith('homebrew');
  });
}

export async function packCampaign(campaignPath: string, writer: string): Promise<CampaignPackage> {
  const dir = `${CAMPAIGNS_PATH}/${campaignPath}`;
  const files = await readAll(dir, (await listFiles(dir)).filter((p) => !isLocal(p)));
  return { format: 1, folder: campaignPath, writer, files, monsters: await ownMonsters(files) };
}

/** Das Paket kommt von einem fremden Rechner: kein Pfad darf aus dem Zielordner herausführen. */
export function isSafePath(path: string): boolean {
  return path.split('/').every((part) => !!part && !part.startsWith('.') && !/[\\:\0]/.test(part));
}

export async function freeFolder(wanted: string): Promise<string> {
  const entries = await invoke<{ name: string }[]>('list_entries', { path: CAMPAIGNS_PATH }).catch(() => []);
  const taken = new Set(entries.map((e) => e.name.toLowerCase()));
  let name = wanted;
  for (let i = 2; taken.has(name.toLowerCase()); i++) name = `${wanted}-${i}`;
  return name;
}

/** Legt die Kampagne in einem neuen Ordner ab und nennt ihn; Vorhandenes bleibt unberührt. */
export async function unpackCampaign(pack: CampaignPackage): Promise<string> {
  if (pack.folder.includes('/') || ![pack.folder, ...pack.files.map((f) => f.path), ...pack.monsters.map((m) => m.path)].every(isSafePath)) {
    throw new Error('Das Übergabe-Paket enthält ungültige Dateinamen.');
  }
  const folder = await freeFolder(pack.folder);
  const dir = `${CAMPAIGNS_PATH}/${folder}`;
  try {
    for (const f of pack.files.filter((f) => !isLocal(f.path))) await invoke('write_file_base64', { path: `${dir}/${f.path}`, data: f.data });
    const known = new Set((await listFiles(MONSTERS_PATH)).map((p) => p.split('/').pop()));
    for (const m of pack.monsters.filter((m) => !known.has(m.path.split('/').pop()))) {
      await invoke('write_file_base64', { path: `${MONSTERS_PATH}/${m.path}`, data: m.data });
    }
  } catch (e) {
    await invoke('delete_path', { path: dir }).catch(() => undefined);
    throw e;
  }
  invalidateMonsterPaths();
  return folder;
}
