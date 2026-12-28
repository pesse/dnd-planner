/** Lesbarkeit der Farbtokens aus `src/app.css` in beiden Themes (WCAG AA). */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/app.css', 'utf8');
const tokens = new Map(
  [...css.matchAll(/--([a-z-]+):\s*light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)/g)].map((m) => [m[1], [m[2], m[3]]]),
);

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const ACCENTS = ['red', 'red-bright', 'gold', 'gold-bright', 'green', 'copper', 'steel', 'teal', 'arcane', 'magenta', 'danger'];

describe.each([['hell', 0], ['dunkel', 1]] as const)('Theme %s', (_name, i) => {
  const color = (name: string): string => tokens.get(name)![i];

  it.each(['ink', 'ink-soft', ...ACCENTS])('--%s ist auf --bg und --bg-panel lesbar', (name) => {
    for (const bg of ['bg', 'bg-panel']) expect(contrast(color(name), color(bg))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(ACCENTS)('--on-accent ist auf --%s lesbar', (name) => {
    expect(contrast(color('on-accent'), color(name))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['red-fill', 'red-fill-hover'])('--on-red-fill ist auf --%s lesbar', (name) => {
    expect(contrast(color('on-red-fill'), color(name))).toBeGreaterThanOrEqual(4.5);
  });
});
