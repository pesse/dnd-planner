/** Liest aus einem Kampagnenordner alles, was für Spieler freigegeben sein kann. */
import { invoke } from '@tauri-apps/api/core';
import { normalizeNpc } from '../../schemas/schemaValidation';
import { handoutSchema } from '../../schemas/handout';
import type { SharedImage } from '../../schemas/sharing';
import { listActDirs } from '../actOrder';
import { extractActTitle } from '../../utils/actExtract';
import type { CampaignSource } from './playerBundle';
import { readSharedImage } from './sharedImages';
import { readChronicle } from '../chronicle';
import { chronicleImagePath } from '../chronicleImages';
import { listPlaces, placeRef } from '../places';
import { listThreads } from '../threads';
import { loadSessions, SESSIONS_SUBDIR } from '../sessions';
import { readContributions } from './gmContributions';
import { readKnockoutsFile } from '../knockouts';

export const CAMPAIGNS_PATH = './vault/campaigns';

const MD_SECTIONS = [
  { subdir: SESSIONS_SUBDIR, kind: 'session' },
  { subdir: 'world', kind: 'world' },
  { subdir: 'notes', kind: 'notes' },
] as const;

const read = (path: string) => invoke<string>('read_file_content', { path });
const titleOf = (md: string, fallback: string) => md.match(/^#\s+(.+)$/m)?.[1].trim() ?? fallback;

async function listFiles(cmd: 'list_directory' | 'list_json_files', path: string): Promise<string[]> {
  return invoke<string[]>(cmd, { path }).catch(() => []);
}

export async function loadCampaignSource(campaignPath: string, campaignName: string): Promise<CampaignSource> {
  const base = `${CAMPAIGNS_PATH}/${campaignPath}`;
  const documents: CampaignSource['documents'] = [];

  const campaignMd = await read(`${base}/campaign.md`).catch(() => '');
  if (campaignMd) documents.push({ kind: 'campaign', title: campaignName, markdown: campaignMd });

  for (const dir of await listActDirs(`${base}/acts`).catch(() => [] as string[])) {
    const md = await read(`${base}/acts/${dir}/index.md`).catch(() => '');
    if (md) documents.push({ kind: 'act', title: extractActTitle(md, dir), markdown: md });
  }

  const sessions = await loadSessions(base);
  for (const { subdir, kind } of MD_SECTIONS) {
    const files = kind === 'session' ? sessions.map((s) => `${s.name}.md`) : await listFiles('list_directory', `${base}/${subdir}`);
    for (const file of files.filter((f) => f.endsWith('.md'))) {
      const md = await read(`${base}/${subdir}/${file}`).catch(() => '');
      if (md) documents.push({ kind, title: titleOf(md, file.replace(/\.md$/, '')), markdown: md });
    }
  }

  const npcs = [];
  for (const file of await listFiles('list_json_files', `${base}/npcs`)) {
    try {
      npcs.push(normalizeNpc(JSON.parse(await read(`${base}/npcs/${file}`))));
    } catch { /* ein kaputter NPC fehlt nur */ }
  }

  const handouts = [];
  for (const file of await listFiles('list_json_files', `${base}/handouts`)) {
    try {
      const handout = handoutSchema.parse(JSON.parse(await read(`${base}/handouts/${file}`)));
      const image = handout.visibility === 'players' && handout.image
        ? await readSharedImage(`${base}/handouts/${handout.image}`)
        : undefined;
      handouts.push({ handout, image });
    } catch { /* dito */ }
  }

  const [chronicle, places, threads, contributions, { knockouts, applied: knockoutsApplied }] = await Promise.all([
    readChronicle(base),
    listPlaces(base).then((list) => list.map(({ path, place }) => ({ ref: placeRef(base, path), place }))),
    listThreads(base).then((list) => list.map((t) => t.thread)),
    readContributions(base),
    readKnockoutsFile(base),
  ]);

  const images: Record<string, SharedImage> = {};
  for (const { shared, image } of chronicle.entries) {
    const read = shared && image && !images[image] ? await readSharedImage(chronicleImagePath(base, image)) : undefined;
    if (read) images[image] = read;
  }

  return { images, campaignName, documents, npcs, handouts, chronicle, places, threads, sessions, contributions, knockouts, knockoutsApplied };
}
