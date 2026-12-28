import { beforeEach, describe, expect, it, vi } from 'vitest';

const files = new Map<string, string>();
let failing = false;
vi.mock('@tauri-apps/api/core', () => ({
  invoke: async (cmd: string, a: { path: string; content?: string }) => {
    if (failing) throw new Error('gesperrt');
    if (cmd === 'read_file_content') return files.get(a.path);
    files.set(a.path, a.content!);
  },
}));
vi.mock('$lib/platform/toasts', () => ({ pushError: vi.fn() }));

const { flushPlayState, savePlayState } = await import('$lib/services/playStateFile');
const read = () => JSON.parse(files.get('c.json')!);

describe('Spielstand in der Charakterdatei', () => {
  beforeEach(() => {
    failing = false;
    files.set('c.json', JSON.stringify({ name: 'Prüfling', hpCurrent: '9', altesFeld: 1, _version: 4 }));
  });

  it('schreibt nur die geänderten Felder und lässt Version und Unbekanntes stehen', async () => {
    savePlayState('c.json', { hpCurrent: '5' });
    savePlayState('c.json', { hpTemp: '3' });
    await flushPlayState();
    expect(read()).toEqual({ name: 'Prüfling', hpCurrent: '5', hpTemp: '3', altesFeld: 1, _version: 4 });
  });

  it('entfernt ein Feld, das auf undefined gesetzt wird', async () => {
    files.set('c.json', JSON.stringify({ deathSaves: { successes: 1, failures: 0 } }));
    savePlayState('c.json', { deathSaves: undefined });
    await flushPlayState();
    expect(read()).toEqual({});
  });

  it('holt einen fehlgeschlagenen Schreibvorgang nach', async () => {
    failing = true;
    savePlayState('c.json', { hpCurrent: '5' });
    await flushPlayState();
    failing = false;
    savePlayState('c.json', { hpTemp: '2' });
    await flushPlayState();
    expect(read()).toMatchObject({ hpCurrent: '5', hpTemp: '2' });
  });
});
