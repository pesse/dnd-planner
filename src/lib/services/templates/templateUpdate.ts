/**
 * Pack-Update einer Vorlage in eine Kampagne nachziehen: unberührte Dateien still, von der
 * Spielleitung geänderte nur auf Nachfrage. Was die Kampagne gelöscht hat, bleibt gelöscht.
 */
import { invoke } from '@tauri-apps/api/core';
import type { CampaignProgress } from '../../schemas/campaignProgress';
import { readCampaignTemplate, readProgress, writeProgress } from './chapters';
import { CAMPAIGNS_PATH, templateFingerprint, templateSources, type CampaignTemplateRef } from './templates';
import { adoptMatching, copyPackFile, fileHashes, originStatus, packFiles, packHashes, planSync, type PackFile } from './templateOrigin';
import { readChronicle } from '../chronicle';

export interface TemplateConflict {
  /** Pfad relativ zur Kampagne. */
  rel: string;
  pack: PackFile;
}

export interface TemplateCheck {
  template: CampaignTemplateRef;
  /** Bei diesem Öffnen still nachgezogen. */
  added: string[];
  updated: string[];
  /** Vom Pack geändert, aber in der Kampagne gelöscht: bleibt gelöscht. */
  discarded: string[];
  /** Aus dem Pack entfernt und unberührt: gelöscht. */
  retired: string[];
  conflicts: TemplateConflict[];
}

const campaignDir = (slug: string): string => `${CAMPAIGNS_PATH}/${slug}`;

/**
 * Zieht ein Pack-Update nach und liefert, was zu melden ist; `null` ohne Vorlage oder ohne
 * Neuigkeiten. Eine Kampagne ohne Herkunftsvermerk bekommt ihn hier: bei unveränderter Vorlage
 * stammt jede Datei aus genau diesem Pack, sonst gilt das nur für die noch byte-gleichen.
 */
export async function checkTemplate(slug: string): Promise<TemplateCheck | null> {
  const progress = await readProgress(slug);
  const raw = progress && (await readCampaignTemplate(progress.template));
  if (!progress || !raw) return null;
  const template = { id: progress.template, ...raw };
  const [fingerprint, files, campaign] = await Promise.all([
    templateFingerprint(template),
    packFiles(templateSources(template, progress.completed)),
    fileHashes(campaignDir(slug)),
  ]);
  const pack = packHashes(files);
  const unchanged = !progress.templateFingerprint || progress.templateFingerprint === fingerprint;
  const origin = progress.origin ?? (unchanged ? { ...pack } : adoptMatching({}, pack, campaign));

  const plan = planSync(origin, pack, campaign);
  for (const rel of [...plan.add, ...plan.update]) await copyPackFile(files[rel].path, `${campaignDir(slug)}/${rel}`);
  for (const rel of plan.retired) await invoke('delete_path', { path: `${campaignDir(slug)}/${rel}` });
  const next: CampaignProgress = { ...progress, templateFingerprint: fingerprint, origin: plan.origin };
  if (JSON.stringify(next) !== JSON.stringify(progress)) await writeProgress(slug, next);

  const check = {
    template,
    added: plan.add,
    updated: plan.update,
    discarded: plan.discarded,
    retired: plan.retired,
    conflicts: plan.conflicts.map((rel) => ({ rel, pack: files[rel] })),
  };
  if (!(check.added.length || check.updated.length || check.discarded.length || check.retired.length || check.conflicts.length)) return null;
  recent.set(slug, check);
  return check;
}

const recent = new Map<string, TemplateCheck>();

/** Das letzte gemeldete Update dieser Sitzung, auch wenn die Seitenleiste es schon nachgezogen hat. */
export function recentCheck(slug: string): TemplateCheck | null {
  return recent.get(slug) ?? null;
}

export function forgetCheck(slug: string): void {
  recent.delete(slug);
}

/** `take`: die Pack-Fassung ersetzt die der Kampagne. Sonst bleibt sie, und erst die nächste Pack-Änderung fragt wieder. */
export async function resolveConflict(slug: string, conflict: TemplateConflict, take: boolean): Promise<void> {
  if (take) await copyPackFile(conflict.pack.path, `${campaignDir(slug)}/${conflict.rel}`);
  const progress = await readProgress(slug);
  if (!progress) return;
  await writeProgress(slug, { ...progress, origin: { ...progress.origin, [conflict.rel]: conflict.pack.hash } });
  const last = recent.get(slug);
  if (last) recent.set(slug, { ...last, conflicts: last.conflicts.filter((c) => c.rel !== conflict.rel) });
}

export type FileMark = 'untouched' | 'changed' | 'played';

/**
 * Stand der Vorlagen-Dateien einer Kampagne, Schlüssel relativ zu ihr. Gespielt ist, was die
 * Chronik nennt; selbst angelegte Dateien fehlen.
 */
export async function templateFileMarks(slug: string): Promise<Record<string, FileMark>> {
  const progress = await readProgress(slug);
  if (!progress?.origin) return {};
  const [hashes, chronicle] = await Promise.all([fileHashes(campaignDir(slug)), readChronicle(campaignDir(slug))]);
  const played = new Set(chronicle.entries.flatMap((e) => e.links));
  const marks: Record<string, FileMark> = {};
  for (const [rel, status] of Object.entries(originStatus(progress.origin, hashes))) {
    if (status === 'discarded') continue;
    marks[rel] = played.has(rel) ? 'played' : status;
  }
  return marks;
}
