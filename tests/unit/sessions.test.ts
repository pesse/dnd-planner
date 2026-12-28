import { beforeEach, describe, expect, it, vi } from 'vitest';
import { orderSessions, resolveSession, sessionTitle } from '../../src/lib/utils/session';

const files = new Map<string, string>();

vi.mock('@tauri-apps/api/core', () => ({
  invoke: async (cmd: string, args: Record<string, string>) => {
    switch (cmd) {
      case 'read_file_content': {
        const content = files.get(args.path);
        if (content === undefined) throw new Error(`fehlt: ${args.path}`);
        return content;
      }
      case 'write_file_content':
        files.set(args.path, args.content);
        return;
      case 'rename_file': {
        const content = files.get(args.oldPath);
        if (content === undefined) throw new Error(`fehlt: ${args.oldPath}`);
        files.delete(args.oldPath);
        files.set(args.newPath, content);
        return;
      }
      case 'list_directory':
        return [...files.keys()].filter((p) => p.startsWith(`${args.path}/`) && p.endsWith('.md')).map((p) => p.slice(args.path.length + 1));
      default:
        throw new Error(`unerwartet: ${cmd}`);
    }
  },
}));

const { ensureSession, listSessions, loadSessions, parseSessionDoc, writeSessionOrder } = await import('$lib/services/sessions');
const { addEntry, newEntry, readChronicle, updateEntry } = await import('$lib/services/chronicle');
const { addKnockouts, readKnockouts } = await import('$lib/services/knockouts');
const { receiveContributions, readContributions, setChroniclers } = await import('$lib/services/sharing/gmContributions');
const { renameSessionRefs } = await import('$lib/services/sharing/renameSession');

const DIR = './vault/campaigns/test';
const doc = (name: string, text = '') => files.set(`${DIR}/sessions/${name}.md`, text);

beforeEach(() => files.clear());

describe('Session-Namen', () => {
  it('macht aus Dateinamen lesbare Titel', () => {
    expect(['session-07', '7', 'Session 12', 'Das Fest', ''].map(sessionTitle)).toEqual(['Session 7', 'Session 7', 'Session 12', 'Das Fest', '']);
  });

  it('findet eine Session über Nummer oder Titel', () => {
    const known = [{ name: 'session-07', title: 'Das Fest' }];
    expect(['7', 'Session 7', 'das fest', ' 8 ', ''].map((s) => resolveSession(s, known))).toEqual(['session-07', 'session-07', 'session-07', '8', '']);
  });

  it('ordnet nach Vorgabe und reiht Neues bei seinen Nachbarn ein', () => {
    expect(orderSessions(['session-10', 'session-2', '1'], [])).toEqual(['1', 'session-2', 'session-10']);
    expect(orderSessions(['s-1', 's-2', 's-3', 's-4', 'Das Fest'], ['s-3', 's-1', 'weg'])).toEqual(['s-3', 's-1', 's-2', 's-4', 'Das Fest']);
    expect(orderSessions(['session-2', '1'], ['session-2'])).toEqual(['1', 'session-2']);
    expect(orderSessions(['7', 'session-07'], ['session-7'])).toEqual(['7']);
  });
});

describe('Session-Dokumente', () => {
  it('liest Titel und Zusammenfassung, sonst nichts', () => {
    expect(parseSessionDoc('session-07', '# Das Fest\n\n## Summary\n\nSie tanzten.\n\n### Später\nMehr.\n\n## Geheim\nNur SL.')).toEqual(
      { name: 'session-07', title: 'Das Fest', summary: 'Sie tanzten.\n\n### Später\nMehr.' });
    expect(parseSessionDoc('session-07', '')).toEqual({ name: 'session-07', title: 'Session 7', summary: '' });
  });

  it('legt eine fehlende Session einmal an und lässt vorhandene in Ruhe', async () => {
    doc('session-07', '# Das Fest');
    expect(await ensureSession(DIR, '7')).toBe('session-07');
    expect(await ensureSession(DIR, '8')).toBe('session-8');
    expect(await ensureSession(DIR, 'Session 8')).toBe('session-8');
    expect(await ensureSession(DIR, '../../Der  Turm')).toBe('der-turm');
    expect(files.get(`${DIR}/sessions/session-8.md`)).toBe('# Session 8\n');
    expect(files.get(`${DIR}/sessions/session-07.md`)).toBe('# Das Fest');
  });

  it('merkt sich die Reihenfolge', async () => {
    for (const s of ['a', 'b', 'c']) doc(s);
    await writeSessionOrder(DIR, ['c', 'a', 'b']);
    expect(await listSessions(DIR)).toEqual(['c', 'a', 'b']);
    expect((await loadSessions(DIR)).map((s) => s.title)).toEqual(['c', 'a', 'b']);
  });
});

describe('Chronik und Session-Dokumente', () => {
  it('verknüpft beim Eintragen und Umhängen', async () => {
    const entry = newEntry('Tanz', '3');
    await addEntry(DIR, entry);
    await updateEntry(DIR, entry.id, { session: 'Das Fest' });
    expect((await readChronicle(DIR)).entries[0].session).toBe('das-fest');
    expect(await listSessions(DIR)).toEqual(['session-3', 'das-fest']);
  });

  it('legt für Texte des Chronisten die Session an, ohne ältere Einträge anzufassen', async () => {
    files.set(`${DIR}/chronicle.json`, JSON.stringify({ entries: [{ id: 'alt', session: '1', at: '', text: 'Alt' }] }));
    await setChroniclers(DIR, [{ memberId: 'm', session: '' }]);
    const c = { id: 'c', updatedAt: '2026', kind: 'event' as const, session: '8', at: '2026', author: 'S', text: 'Neu', base: null };
    await receiveContributions(DIR, [{ memberId: 'm', contributions: [c] }]);
    expect((await readChronicle(DIR)).entries.map((e) => e.session)).toEqual(['1', 'session-8']);
    expect(await listSessions(DIR)).toEqual(['session-8']);
  });

  it('nimmt beim Umbenennen Einträge, K.O.s, Ernennung, Plan und Reihenfolge mit', async () => {
    for (const s of ['session-1', 'session-2']) doc(s);
    await writeSessionOrder(DIR, ['session-2', 'session-1']);
    await addEntry(DIR, newEntry('Tanz', 'session-2'));
    await addEntry(DIR, newEntry('Rast', ''));
    await addKnockouts(DIR, { character: 'a', name: 'A', session: '2', cause: '', at: '' });
    await setChroniclers(DIR, [{ memberId: 'm', session: 'session-2' }]);
    files.set(`${DIR}/session-plans/session-2.json`, '{}');
    files.set(`${DIR}/sessions/Das Fest.md`, '');
    files.delete(`${DIR}/sessions/session-2.md`);

    await renameSessionRefs(DIR, 'session-2', 'Das Fest');
    expect((await readChronicle(DIR)).entries.map((e) => e.session)).toEqual(['Das Fest', '']);
    expect((await readKnockouts(DIR))[0].session).toBe('Das Fest');
    expect((await readContributions(DIR)).chroniclers[0].session).toBe('Das Fest');
    expect(files.has(`${DIR}/session-plans/Das Fest.json`)).toBe(true);
    expect(await listSessions(DIR)).toEqual(['Das Fest', 'session-1']);
  });
});
