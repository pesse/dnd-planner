/** Session-Plan lesen, schreiben und seine Verweise in Inhalte auflösen. */
import { invoke } from '@tauri-apps/api/core';
import { sessionPlanSchema, type PlanKind, type SessionPlan } from '../schemas/sessionPlan';
import { placeTitle, type Place } from '../schemas/place';
import type { Npc } from '../schemas/npc';
import type { Thread } from '../schemas/thread';
import type { Encounter } from '../schemas/encounter';
import { battleMapSchema, type BattleMap } from '../schemas/battleMap';
import { handoutSchema, type Handout } from '../schemas/handout';
import { normalizeEncounter, normalizeNpc } from '../schemas/schemaValidation';
import { readPlace } from './places';
import { readThread } from './threads';
import { listActDirs } from './actOrder';

export const SESSION_PLANS_SUBDIR = 'session-plans';

export const sessionPlanPath = (campaignDir: string, session: string): string => `${campaignDir}/${SESSION_PLANS_SUBDIR}/${session}.json`;

export async function readSessionPlan(campaignDir: string, session: string): Promise<SessionPlan> {
  try {
    return sessionPlanSchema.parse(JSON.parse(await invoke<string>('read_file_content', { path: sessionPlanPath(campaignDir, session) })));
  } catch {
    return sessionPlanSchema.parse({});
  }
}

export async function writeSessionPlan(campaignDir: string, session: string, plan: SessionPlan): Promise<void> {
  await invoke('write_file_content', { path: sessionPlanPath(campaignDir, session), content: `${JSON.stringify(plan, null, 2)}\n` });
}

export interface PlanTarget {
  ref: string;
  label: string;
}

const listJson = (path: string): Promise<string[]> => invoke<string[]>('list_json_files', { path }).catch(() => [] as string[]);
const readJson = async (path: string): Promise<Record<string, unknown>> => JSON.parse(await invoke<string>('read_file_content', { path }));

async function targetsIn(campaignDir: string, subdir: string, label: (raw: Record<string, unknown>, file: string) => string): Promise<PlanTarget[]> {
  const files = await listJson(`${campaignDir}/${subdir}`);
  const found = await Promise.all(
    files.map((f) => readJson(`${campaignDir}/${subdir}/${f}`).then((raw) => ({ ref: `${subdir}/${f}`, label: label(raw, f) }), () => null)),
  );
  return found.filter((t): t is PlanTarget => !!t).sort((a, b) => a.label.localeCompare(b.label, 'de', { numeric: true }));
}

const nameOr = (raw: Record<string, unknown>, file: string): string => (typeof raw.name === 'string' && raw.name) || file.replace(/\.json$/, '');

/** Alles, was in einen Plan kann, je Art. Encounter auch aus den Akten. */
export async function listPlanTargets(campaignDir: string): Promise<Record<PlanKind, PlanTarget[]>> {
  const actDirs = await listActDirs(`${campaignDir}/acts`).catch(() => [] as string[]);
  const [places, npcs, threads, handouts, maps, campaignEncounters, ...actEncounters] = await Promise.all([
    targetsIn(campaignDir, 'places', (raw, f) => placeTitle({ name: nameOr(raw, f), key: typeof raw.key === 'string' ? raw.key : '' })),
    targetsIn(campaignDir, 'npcs', nameOr),
    targetsIn(campaignDir, 'threads', nameOr),
    targetsIn(campaignDir, 'handouts', nameOr),
    targetsIn(campaignDir, 'maps', nameOr),
    targetsIn(campaignDir, 'encounters', nameOr),
    ...actDirs.map((d) => targetsIn(campaignDir, `acts/${d}/encounters`, nameOr)),
  ]);
  return { places, npcs, threads, handouts, maps, encounters: [...campaignEncounters, ...actEncounters.flat()] };
}

export interface FolderData {
  title: string;
  notes: string;
  places: Place[];
  npcs: Npc[];
  encounters: Encounter[];
  threads: Thread[];
  handouts: { handout: Handout; imagePath: string }[];
  maps: { map: BattleMap; path: string }[];
}

async function resolve<T>(refs: string[], load: (path: string) => Promise<T>, campaignDir: string): Promise<T[]> {
  const loaded = await Promise.all(refs.map((ref) => load(`${campaignDir}/${ref}`).catch(() => null)));
  return loaded.filter((x): x is Awaited<T> => x !== null) as T[];
}

const dirOf = (path: string): string => path.slice(0, path.lastIndexOf('/'));

/** Verweise, deren Datei fehlt, fallen still heraus. */
export async function loadFolderData(campaignDir: string, title: string, plan: SessionPlan): Promise<FolderData> {
  const [places, npcs, encounters, threads, handouts, maps] = await Promise.all([
    resolve(plan.places, readPlace, campaignDir),
    resolve(plan.npcs, async (p) => normalizeNpc(await readJson(p)), campaignDir),
    resolve(plan.encounters, async (p) => normalizeEncounter(await readJson(p)), campaignDir),
    resolve(plan.threads, readThread, campaignDir),
    resolve(plan.handouts, async (p) => {
      const handout = handoutSchema.parse(await readJson(p));
      return { handout, imagePath: handout.image ? `${dirOf(p)}/${handout.image}` : '' };
    }, campaignDir),
    resolve(plan.maps, async (p) => ({ map: battleMapSchema.parse(await readJson(p)), path: p }), campaignDir),
  ]);
  return { title, notes: plan.notes, places, npcs, encounters, threads, handouts, maps };
}
