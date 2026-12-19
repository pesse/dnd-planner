import { describe, expect, it } from 'vitest';
import { adoptMatching, originStatus, planSync } from '$lib/services/templates/templateOrigin';

describe('Herkunftsvermerk', () => {
  it('teilt ein Pack-Update in still, neu, gelöscht und Konflikt', () => {
    const origin = { a: '1', b: '1', c: '1', d: '1', e: '1' };
    const pack = { a: '2', b: '2', c: '2', d: '1', e: '2', neu: '1' };
    const campaign = { a: '1', b: 'x', d: 'y', e: '2' };
    const plan = planSync(origin, pack, campaign);
    expect(plan).toMatchObject({ update: ['a'], conflicts: ['b'], discarded: ['c'], add: ['neu'] });
    expect(plan.origin).toEqual({ a: '2', b: '1', c: '2', d: '1', e: '2', neu: '1' });
  });

  it('nennt ohne Vermerk jede abweichende Datei einen Konflikt', () => {
    expect(planSync({}, { a: '2', b: '2' }, { a: '1', b: '2' })).toMatchObject({ conflicts: ['a'], update: [] });
  });

  it('räumt aus dem Pack entfernte Dateien nur weg, wenn sie unberührt sind', () => {
    const plan = planSync({ alt: '1', geaendert: '1', weg: '1' }, {}, { alt: '1', geaendert: '2' });
    expect(plan.retired).toEqual(['alt']);
    expect(plan.origin).toEqual({});
  });

  it('übernimmt nur byte-gleiche Dateien in den Vermerk', () => {
    expect(adoptMatching({ alt: '0' }, { a: '1', b: '1' }, { a: '1', b: '2' })).toEqual({ alt: '0', a: '1' });
  });

  it('kennt unberührt, verändert und verworfen', () => {
    expect(originStatus({ a: '1', b: '1', c: '1' }, { a: '1', b: '2' })).toEqual({ a: 'untouched', b: 'changed', c: 'discarded' });
  });
});
