/** Sessions benennen, wiedererkennen und ordnen. */

export interface SessionRef {
  /** Dateiname ohne `.md`; so verweisen Chronik und K.O.s darauf. */
  name: string;
  title: string;
}

/** `session-07` und `7` lesen sich als „Session 7", alles andere bleibt, wie es benannt ist. */
export const sessionTitle = (session: string): string => session.trim().replace(/^(?:session[-_ ]*)?0*(\d+)$/i, 'Session $1');

export const sessionKey = (session: string): string => sessionTitle(session).toLowerCase();
export const sameSession = (a: string, b: string): boolean => sessionKey(a) === sessionKey(b);

const findSession = <S extends SessionRef>(sessions: readonly S[], input: string): S | undefined =>
  sessions.find((s) => sameSession(s.name, input)) ?? sessions.find((s) => sameSession(s.title, input));

/** Der Name einer bekannten Session, auch wenn jemand „7" oder ihren Titel eintippt; sonst die Eingabe. */
export const resolveSession = (input: string, sessions: readonly SessionRef[]): string =>
  input.trim() && (findSession(sessions, input)?.name ?? input.trim());

export const titleOfSession = (session: string, sessions: readonly SessionRef[]): string =>
  session && (findSession(sessions, session)?.title ?? sessionTitle(session));

const compare = new Intl.Collator('de', { numeric: true }).compare;
const pattern = (s: string): string => sessionKey(s).replace(/\d+/g, '#');

/**
 * Älteste zuerst. Was in `order` fehlt, rückt neben seine Nummern-Nachbarn („Session 8" hinter
 * „Session 7"), ohne solche ans Ende.
 */
export function orderSessions(names: readonly string[], order: readonly string[]): string[] {
  const open = new Map<string, string>();
  for (const name of names) if (!open.has(sessionKey(name))) open.set(sessionKey(name), name);
  const list: string[] = [];
  for (const key of order.map(sessionKey)) {
    const name = open.get(key);
    if (name !== undefined) list.push(name);
    open.delete(key);
  }
  for (const name of [...open.values()].sort((a, b) => compare(sessionKey(a), sessionKey(b)))) {
    const isPeer = (s: string) => pattern(s) === pattern(name);
    const before = list.findLastIndex((s) => isPeer(s) && compare(sessionKey(s), sessionKey(name)) < 0);
    const after = list.findIndex(isPeer);
    list.splice(before >= 0 ? before + 1 : after >= 0 ? after : list.length, 0, name);
  }
  return list;
}
