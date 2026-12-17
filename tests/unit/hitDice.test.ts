import { describe, expect, it } from 'vitest';
import {
  healedHp, hitDiceText, hitDieHealing, leftOf, returnHitDie, spendHitDie,
} from '../../src/lib/domain/derived/hitDice';

const stock = [{ die: 10, total: 5 }, { die: 8, total: 2 }];

describe('Trefferwürfel-Vorrat', () => {
  it('zeigt nur bei verbrauchten Würfeln verbleibend/gesamt', () => {
    expect(hitDiceText(stock)).toBe('5W10 + 2W8');
    expect(hitDiceText(stock, { 8: 1 })).toBe('5W10 + 1/2W8');
  });

  it('verbraucht je Würfelgröße und gibt zurück', () => {
    const spent = spendHitDie(spendHitDie({}, 10), 10);
    expect(spent).toEqual({ 10: 2 });
    expect(leftOf(stock[0], spent)).toBe(3);
    expect(returnHitDie(returnHitDie(spent, 10), 10)).toEqual({});
  });

  it('kappt Verbrauchtes am Vorrat, etwa nach einem Stufenverlust', () => {
    expect(leftOf(stock[1], { 8: 5 })).toBe(0);
    expect(hitDiceText(stock, { 8: 5 })).toBe('5W10 + 0/2W8');
  });

  it('heilt Wurf plus KON, mindestens 1, und deckelt am Maximum', () => {
    expect(hitDieHealing(1, -2)).toBe(1);
    expect(hitDieHealing(6, 2)).toBe(8);
    expect(healedHp('20', 25, 8)).toBe('25');
    expect(healedHp('10', null, 8)).toBe('18');
    expect(healedHp('', 25, 8)).toBe('');
  });
});
