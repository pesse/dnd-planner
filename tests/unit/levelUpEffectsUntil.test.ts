/** Was die Vorschau an einem Checkpoint schon zeigt: alles, was bis zum nächsten Halt feststeht. */
import { describe, expect, it } from 'vitest';
import { effectsUntil, stepReached, type AdvanceCtx } from '../../src/lib/services/levelUp/steps';
import type { LevelUpDelta } from '../../src/lib/services/levelUp';

const ctx = (over: Partial<AdvanceCtx> = {}): AdvanceCtx => ({
  delta: { triggersSubclassChoice: false, subclassOptions: [] } as unknown as LevelUpDelta,
  featsToPick: 0, styleWork: 0, baseChoices: 0, featChoices: 0, ...over,
});

describe('effectsUntil', () => {
  it('zeigt die Attributserhöhung schon an der Talent-Wahl', () => {
    expect(stepReached(effectsUntil('feat-choices', ctx({ featsToPick: 1, featChoices: 2 })), 'feat-effects')).toBe(true);
  });

  it('zeigt ein Talent ohne eigene Wahl samt fortlaufender Wirkung an der Talentauswahl', () => {
    expect(stepReached(effectsUntil('feat-choice', ctx({ featsToPick: 1 })), 'ongoing-effects')).toBe(true);
  });

  it('greift einem noch offenen Checkpoint nicht vor', () => {
    expect(effectsUntil('feat-choice', ctx({ featsToPick: 1, featChoices: 1 }))).toBe('feat-links');
    expect(effectsUntil('new-features', ctx({ baseChoices: 1 }))).toBe('declared-choices');
    expect(effectsUntil('player-decisions', ctx({ featsToPick: 1 }))).toBe('assemble-decisions');
  });

  it('lässt einen laufenden Arbeitsschritt stehen', () => {
    expect(effectsUntil('feat-links', ctx())).toBe('feat-links');
  });
});
