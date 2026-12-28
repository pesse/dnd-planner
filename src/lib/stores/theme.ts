/** Hell, dunkel oder wie das Betriebssystem. Gilt für diesen Rechner, daher localStorage. */
import { writable } from 'svelte/store';

export type Theme = 'system' | 'light' | 'dark';

export const THEME_LABELS: Record<Theme, string> = { system: 'wie System', light: 'hell', dark: 'dunkel' };

const ORDER: Theme[] = ['system', 'light', 'dark'];

export const nextTheme = (current: Theme): Theme => ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];

// app.html liest denselben Schlüssel vor dem ersten Zeichnen, sonst blitzt der Start hell auf.
const STORAGE_KEY = 'theme';

function storedTheme(): Theme {
  const saved = localStorage.getItem(STORAGE_KEY);
  return ORDER.find((t) => t === saved) ?? 'system';
}

export const theme = writable<Theme>(storedTheme());

theme.subscribe((value) => {
  localStorage.setItem(STORAGE_KEY, value);
  document.documentElement.dataset.theme = value;
});
