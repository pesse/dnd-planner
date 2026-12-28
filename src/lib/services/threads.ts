/** Fäden einer Kampagne: `<kampagne>/threads/<slug>.json`; `campaignDir` wie bei Orten und Chronik. */
import { invoke } from '@tauri-apps/api/core';
import { threadSchema, type Thread } from '../schemas/thread';
import { freeName, slugKeepUmlauts } from '../utils/text';

export const THREADS_SUBDIR = 'threads';

export const threadsDir = (campaignDir: string): string => `${campaignDir}/${THREADS_SUBDIR}`;

export const newThread = (name: string, text = '', links: string[] = []): Thread => threadSchema.parse({ name, text, links });

export const serializeThread = (thread: Thread): string => `${JSON.stringify(thread, null, 2)}\n`;

export async function readThread(path: string): Promise<Thread> {
  return threadSchema.parse(JSON.parse(await invoke<string>('read_file_content', { path })));
}

export async function writeThread(path: string, thread: Thread): Promise<void> {
  await invoke('write_file_content', { path, content: serializeThread(thread) });
}

export interface ThreadEntry {
  path: string;
  thread: Thread;
}

/** Offene zuerst, dann nach Name. */
export async function listThreads(campaignDir: string): Promise<ThreadEntry[]> {
  const dir = threadsDir(campaignDir);
  const files = await invoke<string[]>('list_json_files', { path: dir }).catch(() => [] as string[]);
  const entries = await Promise.all(files.map((f) => readThread(`${dir}/${f}`).then((thread) => ({ path: `${dir}/${f}`, thread }), () => null)));
  return entries
    .filter((e): e is ThreadEntry => !!e)
    .sort((a, b) => Number(b.thread.status === 'open') - Number(a.thread.status === 'open') || a.thread.name.localeCompare(b.thread.name, 'de'));
}

/** Legt einen Faden an, ohne einen bestehenden zu überschreiben; gibt den Pfad zurück. */
export async function createThread(campaignDir: string, thread: Thread): Promise<string> {
  const dir = threadsDir(campaignDir);
  const taken = new Set((await invoke<string[]>('list_json_files', { path: dir }).catch(() => [] as string[])).map((f) => f.replace(/\.json$/, '')));
  const base = slugKeepUmlauts(thread.name).slice(0, 60).replace(/-+$/, '') || 'faden';
  const path = `${dir}/${freeName(base, taken)}.json`;
  await writeThread(path, thread);
  return path;
}

/**
 * Fäden, die zu dieser Szene gehören: verknüpft mit einem der `refs` (die Orte auf der Karte). Die
 * übrigen offenen folgen, damit ein Faden nie unsichtbar wird, nur weil er keinen Ort hat.
 */
export function threadsForScene(threads: ThreadEntry[], refs: ReadonlySet<string>): { here: ThreadEntry[]; elsewhere: ThreadEntry[] } {
  const open = threads.filter((t) => t.thread.status === 'open');
  const here = open.filter((t) => t.thread.links.some((l) => refs.has(l)));
  return { here, elsewhere: open.filter((t) => !here.includes(t)) };
}

/** Der erste Satz eines Texts als Name eines Fadens, ohne Markdown und gekürzt. */
export function threadNameFrom(text: string, max = 80): string {
  const plain = text.replace(/^\s*[-+]\s+/gm, '').replace(/[*_>#`]/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
  const first = plain.split(/(?<=[.!?])\s|\n/)[0].trim();
  return first.length > max ? `${first.slice(0, max - 1).trimEnd()}…` : first;
}
