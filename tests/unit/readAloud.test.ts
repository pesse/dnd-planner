import { describe, expect, it, vi } from 'vitest';

vi.mock('$lib/services/handouts/playerHandout.svelte', () => ({
  playerHandout: { current: null },
  showHandout: vi.fn(),
  hideHandout: vi.fn(),
}));

const { plainText } = await import('$lib/services/handouts/readAloud');

describe('plainText', () => {
  it('entfernt Markdown-Auszeichnung und behält Absätze', () => {
    expect(plainText('> **Moos** überzieht die _Treppen_.\n>\n> Ein [Hebel](place:x) ragt heraus.')).toBe(
      'Moos überzieht die Treppen.\n\nEin Hebel ragt heraus.',
    );
  });

  it('entfernt Überschriften', () => {
    expect(plainText('## Halle\nStille.')).toBe('Halle\nStille.');
  });
});
