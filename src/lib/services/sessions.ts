/** Die Sessions einer Kampagne: je ein Dokument unter `sessions/`, die Reihenfolge in `sessions/order.json`. */
import { invoke } from '@tauri-apps/api/core';
import { slugKeepUmlauts } from '../utils/text';
import { orderSessions, resolveSession, sessionTitle, type SessionRef } from '../utils/session';

export const SESSIONS_SUBDIR = 'sessions';

export const sessionPath = (campaignDir: string, session: string): string => `${campaignDir}/${SESSIONS_SUBDIR}/${session}.md`;
const orderPath = (campaignDir: string): string => `${campaignDir}/${SESSIONS_SUBDIR}/order.json`;

const read = (path: string): Promise<string> => invoke<string>('read_file_content', { path });

export async function readSessionOrder(campaignDir: string): Promise<string[]> {
  try {
    const parsed: unknown = JSON.parse(await read(orderPath(campaignDir)));
    return Array.isArray(parsed) ? parsed.filter((e): e is string => typeof e === 'string') : [];
  } catch {
    return [];
  }
}

const listeners = new Set<() => void>();

/** Meldet neue, umbenannte und umsortierte Sessions; gibt die Abmeldung zurück. */
export function onSessionsChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function writeSessionOrder(campaignDir: string, order: string[]): Promise<void> {
  await invoke('write_file_content', { path: orderPath(campaignDir), content: `${JSON.stringify(order, null, 2)}\n` });
  for (const notify of listeners) notify();
}

/** Alle Sessions mit Dokument, neueste zuletzt. */
export async function listSessions(campaignDir: string): Promise<string[]> {
  const files = await invoke<string[]>('list_directory', { path: `${campaignDir}/${SESSIONS_SUBDIR}` }).catch(() => [] as string[]);
  const names = files.filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, ''));
  return orderSessions(names, await readSessionOrder(campaignDir));
}

export interface SessionDoc extends SessionRef {
  /** Der Abschnitt „Zusammenfassung" des Dokuments. */
  summary: string;
}

const SUMMARY = /^##[ \t]+(?:Summary|Zusammenfassung)[ \t]*\r?\n([\s\S]*?)(?=^#{1,2}[ \t]|(?![\s\S]))/im;

export function parseSessionDoc(name: string, markdown: string): SessionDoc {
  const heading = markdown.match(/^#[ \t]+(.+)$/m)?.[1].trim();
  return { name, title: heading ? sessionTitle(heading) : sessionTitle(name), summary: markdown.match(SUMMARY)?.[1].trim() ?? '' };
}

export const loadSessions = async (campaignDir: string): Promise<SessionDoc[]> =>
  Promise.all((await listSessions(campaignDir)).map(async (name) => parseSessionDoc(name, await read(sessionPath(campaignDir, name)).catch(() => ''))));

export function watchSessions(campaignDir: string, set: (sessions: SessionDoc[]) => void): () => void {
  let live = true;
  const load = () => void loadSessions(campaignDir).then((s) => { if (live) set(s); });
  load();
  const off = onSessionsChange(load);
  return () => {
    live = false;
    off();
  };
}

/** Reiht eine gerade angelegte Session ein: neben ihren Nummern-Nachbarn, sonst als neueste. */
export async function placeNewSession(campaignDir: string, name: string): Promise<void> {
  const others = (await listSessions(campaignDir)).filter((s) => s !== name);
  await writeSessionOrder(campaignDir, orderSessions([...others, name], others));
}

/** Der Name der Session; gibt es sie noch nicht, entsteht ihr Dokument. */
export async function ensureSession(campaignDir: string, input: string): Promise<string> {
  const wanted = input.replace(/\s+/g, ' ').trim();
  if (!wanted) return '';
  const sessions = await loadSessions(campaignDir);
  const known = resolveSession(wanted, sessions);
  if (sessions.some((s) => s.name === known)) return known;
  const title = sessionTitle(wanted);
  const name = slugKeepUmlauts(/^\d+$/.test(wanted) ? title : wanted).slice(0, 80);
  if (!name || sessions.some((s) => s.name === name)) return name;
  await invoke('write_file_content', { path: sessionPath(campaignDir, name), content: `# ${title}\n` });
  await placeNewSession(campaignDir, name);
  return name;
}

/** Übernimmt bei neuen oder geänderten Einträgen den Namen des Session-Dokuments und legt fehlende an. */
export async function linkSessions<T extends { session: string }>(campaignDir: string, before: readonly T[], after: T[]): Promise<T[]> {
  const result: T[] = [];
  for (const item of after) {
    const session = before.includes(item) ? item.session : await ensureSession(campaignDir, item.session);
    result.push(session === item.session ? item : { ...item, session });
  }
  return result;
}
