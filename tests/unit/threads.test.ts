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
      default:
        throw new Error(`unerwartet: ${cmd}`);
    }
  },
}));

const { createThread, listThreads, newThread, threadNameFrom, threadsForScene } = await import('$lib/services/threads');
const { turnClock } = await import('$lib/schemas/thread');

const DIR = './vault/campaigns/test';

beforeEach(() => files.clear());

describe('Fäden', () => {
  it('legt an, ohne zu überschreiben, und listet offene zuerst', async () => {
    const a = await createThread(DIR, newThread('Bavlorna rächt sich'));
    const b = await createThread(DIR, newThread('Bavlorna rächt sich'));
    expect(a).not.toBe(b);
    await createThread(DIR, { ...newThread('Altes Versprechen'), status: 'fulfilled' });
    expect((await listThreads(DIR)).map((t) => [t.thread.name, t.thread.status])).toEqual([
      ['Bavlorna rächt sich', 'open'],
      ['Bavlorna rächt sich', 'open'],
      ['Altes Versprechen', 'fulfilled'],
    ]);
  });

  it('ordnet offene Fäden der Szene über ihre Orte zu', () => {
    const entry = (name: string, links: string[], status: 'open' | 'broken' = 'open') => ({ path: name, thread: { ...newThread(name, '', links), status } });
    const { here, elsewhere } = threadsForScene(
      [entry('Hier', ['places/k3.json']), entry('Woanders', ['npcs/x.json']), entry('Vorbei', ['places/k3.json'], 'broken')],
      new Set(['places/k3.json']),
    );
    expect(here.map((t) => t.path)).toEqual(['Hier']);
    expect(elsewhere.map((t) => t.path)).toEqual(['Woanders']);
  });

  it('dreht Uhren nur innerhalb ihrer Felder', () => {
    expect(turnClock({ segments: 4, filled: 3 }, 2)).toEqual({ segments: 4, filled: 4 });
    expect(turnClock({ segments: 4, filled: 0 }, -1)).toEqual({ segments: 4, filled: 0 });
  });

  it('nimmt den ersten Satz als Namen', () => {
    expect(threadNameFrom('**Bavlorna** ist geflohen. Sie schwört Rache.')).toBe('Bavlorna ist geflohen.');
    expect(threadNameFrom('x'.repeat(100))).toHaveLength(80);
  });
});
