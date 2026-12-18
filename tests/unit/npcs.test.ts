import { beforeEach, describe, expect, it, vi } from 'vitest';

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
      case 'list_json_files':
        return [...files.keys()].filter((p) => p.startsWith(`${args.path}/`)).map((p) => p.slice(args.path.length + 1));
      case 'list_directory':
        return [...new Set([...files.keys()].filter((p) => p.startsWith(`${args.path}/`)).map((p) => p.slice(args.path.length + 1).split('/')[0]))];
      default:
        throw new Error(`unerwartet: ${cmd}`);
    }
  },
}));

const { createQuickNpc, listNpcs, npcsAt, recordTold } = await import('$lib/services/npcs');
const { readChronicle } = await import('$lib/services/chronicle');
const { normalizeNpc } = await import('$lib/schemas/schemaValidation');

const DIR = './vault/campaigns/test';

beforeEach(() => files.clear());

describe('Figuren', () => {
  it('legt eine Schnell-Figur an einem Ort an, ohne eine andere zu überschreiben', async () => {
    const a = await createQuickNpc(DIR, 'Zybilna', 'schläft', 'places/palast.json');
    const b = await createQuickNpc(DIR, 'Zybilna');
    expect(a.ref).not.toBe(b.ref);
    const npcs = await listNpcs(DIR);
    expect(npcsAt(npcs, 'places/palast.json').map((n) => n.npc.role)).toEqual(['schläft']);
  });

  it('liest alte Figuren ohne Wissen und Orte', () => {
    const npc = normalizeNpc({ name: 'Alt' });
    expect(npc.knowledge).toEqual([]);
    expect(npc.places).toEqual([]);
    expect(npc.voice).toBe('');
  });

  it('schreibt Erzähltes in die Chronik der letzten Session', async () => {
    files.set(`${DIR}/sessions/session-02.md`, '');
    files.set(`${DIR}/sessions/session-10.md`, '');
    await recordTold(DIR, 'npcs/kael.json', { name: 'Kael' }, ' Varga hat den Schlüssel. ');
    const [entry] = (await readChronicle(DIR)).entries;
    expect(entry.text).toBe('Kael hat der Gruppe erzählt: Varga hat den Schlüssel.');
    expect(entry.session).toBe('session-10');
    expect(entry.links).toEqual(['npcs/kael.json']);
  });
});
