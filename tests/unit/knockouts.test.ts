import { beforeEach, describe, expect, it, vi } from 'vitest';

const files = new Map<string, string>();
vi.mock('@tauri-apps/api/core', () => ({
  invoke: async (cmd: string, { path, content }: { path: string; content: string }) => {
    if (cmd === 'write_file_content') return void files.set(path, content);
    if (!files.has(path)) throw new Error('fehlt');
    return files.get(path);
  },
}));

import { addKnockout, causesOf, playerKnockouts, readKnockouts, removeKnockout, tallyKnockouts, updateKnockout } from '../../src/lib/services/knockouts';

const dir = './vault/campaigns/test';
const ko = (character: string, cause = '') => ({ character, name: character.toUpperCase(), session: '', at: '', cause });

describe('knockouts', () => {
  beforeEach(() => files.clear());

  it('trägt jedes K.O. einzeln ein und ändert nur das gemeinte', async () => {
    for (let i = 0; i < 3; i++) await addKnockout(dir, ko('a'));
    const [first, second] = await readKnockouts(dir);
    await updateKnockout(dir, first.id, { cause: 'Feuerball' });
    await removeKnockout(dir, second.id);
    const list = await readKnockouts(dir);
    expect(list.map((k) => k.cause)).toEqual(['Feuerball', '']);
  });

  it('stellt den Charakter mit den meisten K.O.s nach oben', async () => {
    await addKnockout(dir, ko('a'));
    await addKnockout(dir, ko('b'));
    await addKnockout(dir, ko('b'));
    expect(tallyKnockouts(await readKnockouts(dir)).map((t) => [t.name, t.knockouts.length])).toEqual([['B', 2], ['A', 1]]);
  });

  it('zählt ein K.O. mit verborgenem Grund für die Spieler mit, verrät ihn aber nicht', async () => {
    await addKnockout(dir, ko('a', 'Der Verräter'));
    await updateKnockout(dir, (await readKnockouts(dir))[0].id, { causeHidden: true });
    const shared = playerKnockouts(await readKnockouts(dir));
    expect(shared).toHaveLength(1);
    expect(JSON.stringify(shared)).not.toMatch(/Verräter|causeHidden/);
  });

  it('zählt gleiche Gründe zusammen, der häufigste zuerst, und lässt unbekannte weg', () => {
    const list = ['Sturz', 'Feuerball', '', 'Feuerball'].map((cause, i) => ({ id: `${i}`, character: 'a', name: 'A', session: '', at: '', cause }));
    expect(causesOf(list)).toEqual([{ cause: 'Feuerball', count: 2 }, { cause: 'Sturz', count: 1 }]);
  });

  it('überschreibt eine beschädigte Datei nicht', async () => {
    files.set(`${dir}/knockouts.json`, '{kaputt');
    await expect(addKnockout(dir, ko('a'))).rejects.toThrow();
    expect(files.get(`${dir}/knockouts.json`)).toBe('{kaputt');
  });
});
