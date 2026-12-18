import { beforeEach, describe, expect, it, vi } from 'vitest';

const files = new Map<string, string>();

const childrenOf = (dir: string) =>
  [...files.keys()].filter((p) => p.startsWith(`${dir}/`) && !p.slice(dir.length + 1).includes('/')).map((p) => p.slice(dir.length + 1));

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
      case 'list_json_files':
        return childrenOf(args.path).filter((f) => f.endsWith('.json'));
      case 'list_directory':
        return childrenOf(args.path);
      default:
        throw new Error(`unerwartet: ${cmd}`);
    }
  },
}));

const { addEntry, entriesAbout, entriesOfSession, listLinkTargets, listSessions, newEntry, onChronicleChange, readChronicle, removeEntry, updateEntry } =
  await import('$lib/services/chronicle');

const DIR = './vault/campaigns/test';

beforeEach(() => files.clear());

describe('Chronik', () => {
  it('liest eine fehlende Chronik als leer', async () => {
    expect(await readChronicle(DIR)).toEqual({ entries: [] });
  });

  it('hängt Einträge an, ändert und löscht sie', async () => {
    const heard = vi.fn();
    const off = onChronicleChange(heard);
    const first = newEntry('  Bavlorna ist geflohen.  ', 'session-03', ['npcs/bavlorna.json', 'npcs/bavlorna.json'], new Date('2026-12-18T20:00:00Z'));
    await addEntry(DIR, first);
    await addEntry(DIR, newEntry('Die Gruppe rastet.', 'session-03'));
    expect(first.text).toBe('Bavlorna ist geflohen.');
    expect(first.links).toEqual(['npcs/bavlorna.json']);

    await updateEntry(DIR, first.id, { text: 'Bavlorna ist nach Loomlurch geflohen.' });
    let chronicle = await readChronicle(DIR);
    expect(chronicle.entries.map((e) => e.text)).toEqual(['Bavlorna ist nach Loomlurch geflohen.', 'Die Gruppe rastet.']);
    expect(entriesAbout(chronicle, 'npcs/bavlorna.json')).toHaveLength(1);
    expect(entriesOfSession(chronicle, 'session-03')).toHaveLength(2);

    await removeEntry(DIR, first.id);
    chronicle = await readChronicle(DIR);
    expect(chronicle.entries).toHaveLength(1);
    expect(heard).toHaveBeenCalledTimes(4);
    off();
  });

  it('sortiert Sessions nach ihrer Nummer', async () => {
    for (const s of ['session-10.md', 'session-2.md', 'session-1.md', 'notiz.txt']) files.set(`${DIR}/sessions/${s}`, '');
    expect(await listSessions(DIR)).toEqual(['session-1', 'session-2', 'session-10']);
  });

  it('bietet Orte und NSCs als Verknüpfung an', async () => {
    files.set(`${DIR}/places/k3.json`, JSON.stringify({ name: 'Thronsaal', key: 'K3' }));
    files.set(`${DIR}/npcs/bavlorna.json`, JSON.stringify({ name: 'Bavlorna' }));
    expect(await listLinkTargets(DIR)).toEqual([
      { ref: 'places/k3.json', label: 'K3 · Thronsaal', kind: 'place' },
      { ref: 'npcs/bavlorna.json', label: 'Bavlorna', kind: 'npc' },
    ]);
  });
});
