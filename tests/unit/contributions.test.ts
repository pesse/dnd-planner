import { describe, expect, it } from 'vitest';
import { chronicleEntrySchema } from '../../src/lib/schemas/chronicle';
import { contributionSchema, contributionStateSchema, type Contribution } from '../../src/lib/schemas/contribution';
import { chronicleImageName } from '../../src/lib/services/chronicleImages';
import { sharedEntrySchema } from '../../src/lib/schemas/sharing';
import {
  authorLabel, groupBySession, journalWithChroniclers, mayChronicle, recordDecision, statusOf, triage,
} from '../../src/lib/services/sharing/contributions';

const T = (n: number) => `2026-12-28T1${n}:00:00.000Z`;
const contribution = (patch: Partial<Contribution> = {}) =>
  contributionSchema.parse({ id: 'c1', updatedAt: T(0), at: T(0), session: 's7', author: 'Silvy', text: 'Wir tanzten.', ...patch });
const entry = (patch: object = {}) =>
  chronicleEntrySchema.parse({ id: 'e1', at: T(0), session: 's7', text: 'Alt', shared: true, ...patch });
const from = (memberId: string, ...contributions: Contribution[]) => [{ memberId, contributions }];
const state = (session?: string) => contributionStateSchema.parse(session === undefined ? {} : { chroniclers: [{ memberId: 'm', session }] });

describe('authorLabel', () => {
  it('nimmt den Spielernamen, sonst den Charakternamen', () => {
    expect(authorLabel({ name: 'Silvy', playerName: ' Sam ' })).toBe('Sam');
    expect(authorLabel({ name: 'Silvy', playerName: '' })).toBe('Silvy');
  });
});

describe('triage', () => {
  it('legt Beiträge ohne Ernennung in den Eingang, auch Änderungen', () => {
    const r = triage(state(), [entry()], from('m', contribution(), contribution({ id: 'e1', base: 'Alt' })));
    expect(r.entries).toEqual([entry()]);
    expect(r.state.inbox).toHaveLength(2);
  });

  it('übernimmt Neues und Änderungen des Chronisten, aber jeden Stand nur einmal', () => {
    const members = from('m', contribution({ kind: 'summary' }), contribution({ id: 'e1', base: 'Alt', text: 'Neu' }));
    const r = triage(state(''), [entry()], members);
    expect(r.adopted).toBe(2);
    expect(r.entries.map((e) => [e.id, e.text, e.author, e.editedBy, e.shared, e.kind])).toEqual([
      ['e1', 'Neu', '', 'Silvy', true, 'event'], ['c1', 'Wir tanzten.', 'Silvy', '', true, 'summary'],
    ]);
    expect(triage(r.state, r.entries, members)).toMatchObject({ adopted: 0, state: { inbox: [] } });
  });

  it('begrenzt die Ernennung auf ihre Session, auch beim Umhängen fremder Einträge', () => {
    const r = triage(state('s7'), [entry({ session: 's6' })], from('m', contribution({ session: 's6' }), contribution({ id: 'e1', base: 'Alt' })));
    expect(r.adopted).toBe(0);
    expect(r.state.inbox).toHaveLength(2);
  });

  it('überschreibt nichts, was die SL geändert, zurückgezogen oder gelöscht hat', () => {
    const change = contribution({ id: 'e1', base: 'Alt', text: 'Neu' });
    for (const entries of [[entry({ text: 'SL-Fassung' })], [entry({ shared: false })], []]) {
      const r = triage(state(''), entries, from('m', change));
      expect(r.entries).toEqual(entries);
      expect(r.state.inbox).toHaveLength(1);
    }
    const first = triage(state(''), [], from('m', contribution()));
    expect(triage(first.state, [], from('m', contribution({ updatedAt: T(1), text: 'Neuer' }))).state.inbox).toHaveLength(1);
  });

  it('nimmt eine Überarbeitung an, die vor der Kenntnis der Übernahme entstand', () => {
    const first = triage(state(''), [], from('m', contribution()));
    const second = triage(first.state, first.entries, from('m', contribution({ updatedAt: T(1), text: 'Neuer' })));
    expect(second.entries.map((e) => e.text)).toEqual(['Neuer']);
  });

  it('erkennt die Vorlage trotz entschärfter Klammern', () => {
    const r = triage(state(''), [entry({ text: 'a < b' })], from('m', contribution({ id: 'e1', base: 'a ＜ b', text: 'c' })));
    expect(r.adopted).toBe(1);
  });

  it('fragt nach einer Ablehnung erst bei einem neuen Stand wieder', () => {
    const rejected = recordDecision(state(), contribution(), 'rejected');
    expect(triage(rejected, [], from('m', contribution())).state.inbox).toEqual([]);
    expect(triage(rejected, [], from('m', contribution({ updatedAt: T(1) }))).state.inbox).toHaveLength(1);
  });
});

describe('Journal der Spieler', () => {
  const published = sharedEntrySchema.parse({ id: 'e1', session: 's7', at: T(0), text: 'Alt', audience: ['silvy'] });
  const chroniclers = [{ memberId: 'm', session: '' }];

  it('zeigt Texte des Chronisten sofort und behält die Zielgruppe', () => {
    const r = journalWithChroniclers([published], { chroniclers, decisions: [] }, from('m', contribution(), contribution({ id: 'e1', base: 'Alt', text: 'Neu' })));
    expect(r.map((e) => [e.text, e.audience])).toEqual([['Neu', ['silvy']], ['Wir tanzten.', []]]);
  });

  it('zeigt nach Entzug, Entscheidung oder neuer SL-Fassung nur das Veröffentlichte', () => {
    const c = contribution();
    expect(journalWithChroniclers([published], { chroniclers: [], decisions: [] }, from('m', c))).toEqual([published]);
    expect(journalWithChroniclers([published], { chroniclers, decisions: [{ id: 'c1', updatedAt: T(0), state: 'accepted' }] }, from('m', c))).toEqual([published]);
    expect(journalWithChroniclers([published], { chroniclers, decisions: [] }, from('m', contribution({ id: 'e1', base: 'Uralt' })))).toEqual([published]);
  });

  it('stellt die Zusammenfassung über die Ereignisse ihrer Session, neueste Session zuerst', () => {
    const e = (id: string, session: string, at: string, kind = 'event') => sharedEntrySchema.parse({ id, session, at, text: id, kind });
    const groups = groupBySession([e('a', 's1', T(0)), e('b', 's2', T(1), 'summary'), e('c', 's2', T(2))]);
    expect(groups.map((g) => [g.session, g.summaries.map((x) => x.id), g.events.map((x) => x.id)])).toEqual([['s2', ['b'], ['c']], ['s1', [], ['a']]]);
  });

  it('ordnet K.O.s ihrer Session zu, auch wenn dort sonst nichts steht, und lässt solche ohne Session weg', () => {
    const e = sharedEntrySchema.parse({ id: 'a', session: 's1', at: T(1), text: 'a' });
    const k = (id: string, session: string, at = '') => ({ id, character: 'c', name: 'C', session, at, cause: '' });
    const groups = groupBySession([e], [k('k1', 's1'), k('k2', 's2', T(2)), k('k3', '')]);
    expect(groups.map((g) => [g.session, g.events.length, g.knockouts.map((x) => x.id)])).toEqual([['s2', 0, ['k2']], ['s1', 1, ['k1']]]);
  });

  it('folgt Reihenfolge und Titeln der Spielleitung und erkennt anders geschriebene Sessions', () => {
    const e = (id: string, session: string, at: string) => sharedEntrySchema.parse({ id, session, at, text: id });
    const sessions = [{ name: 'session-02', title: 'Das Fest' }, { name: 'session-01', title: 'Session 1' }, { name: 'session-03', title: 'Session 3' }];
    const entries = [e('c', '', T(3)), e('b', '2', T(2)), e('a', 'session-02', T(1)), e('d', '1', T(0))];
    expect(groupBySession(entries, [], sessions).map((g) => [g.session, g.title, g.events.map((x) => x.id)])).toEqual([
      ['session-01', 'Session 1', ['d']], ['session-02', 'Das Fest', ['a', 'b']], ['', '', ['c']],
    ]);
    expect(groupBySession(entries, [], sessions, true)[0]).toMatchObject({ session: 'session-03', events: [] });
  });

  it('erkennt die Session einer Ernennung auch in anderer Schreibweise', () => {
    expect(mayChronicle([{ memberId: 'm', session: 'session-07' }], 'm', '7')).toBe(true);
    expect(mayChronicle([{ memberId: 'm', session: 'session-07' }], 'm', '')).toBe(false);
  });

  it('meldet den Stand eines eigenen Beitrags', () => {
    const own = { ...contribution(), sentVersion: T(0) };
    expect(statusOf({ ...own, sentVersion: '' }, [], [])).toBe('draft');
    expect(statusOf(own, [], [])).toBe('pending');
    expect(statusOf(own, [], [{ ...published, id: 'c1', text: own.text }])).toBe('live');
    expect(statusOf(own, [{ id: 'c1', updatedAt: T(0), state: 'rejected' }], [])).toBe('rejected');
  });
});

describe('Bilder an Beiträgen', () => {
  const image = { mime: 'image/jpeg', data: 'AAAA' };
  const name = chronicleImageName(image);
  const adopt = (patch: Partial<Contribution>) => triage(state(''), [entry({ image: 'alt.jpg' })], from('m', contribution({ id: 'e1', base: 'Alt', ...patch }))).entries[0].image;

  it('lässt das Bild stehen, ersetzt oder entfernt es', () => {
    expect(name).toMatch(/^[0-9a-z]+\.jpg$/);
    expect([adopt({}), adopt({ image }), adopt({ image: null })]).toEqual(['alt.jpg', name, '']);
    expect(triage(state(''), [], from('m', contribution({ image }))).entries[0].image).toBe(name);
  });

  it('zeigt Mitspielern das neue Bild sofort', () => {
    const old = { mime: 'image/jpeg', data: 'BBBB' };
    const journal = [sharedEntrySchema.parse({ id: 'e1', session: 's7', at: T(0), text: 'Alt', image: old })];
    const seen = (patch: Partial<Contribution>) =>
      journalWithChroniclers(journal, { chroniclers: [{ memberId: 'm', session: '' }], decisions: [] }, from('m', contribution({ id: 'e1', base: 'Alt', ...patch })))[0].image;
    expect([seen({}), seen({ image }), seen({ image: null })]).toEqual([old, image, undefined]);
  });

  it('hält ein nur geändertes Bild für offen, bis es im Journal steht', () => {
    const own = { ...contribution({ id: 'e1', base: 'Alt', text: 'Alt', image }), sentVersion: T(0) };
    const shown = sharedEntrySchema.parse({ id: 'e1', session: 's7', at: T(0), text: 'Alt' });
    expect(statusOf(own, [], [shown])).toBe('pending');
    expect(statusOf(own, [], [{ ...shown, image }])).toBe('live');
  });

  it('nimmt keine Formate an, die Skripte enthalten können', () => {
    expect(chronicleImageName({ mime: 'image/svg+xml', data: 'AAAA' })).toBe('');
  });
});
