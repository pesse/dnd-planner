/** Hell oder dunkel: folgt dem Betriebssystem, bis jemand umschaltet. Gilt für diesen Rechner, daher localStorage. */
import { derived, get, readable, writable } from 'svelte/store';

export type Theme = 'light' | 'dark';

// app.html liest denselben Schlüssel vor dem ersten Zeichnen, sonst blitzt der Start hell auf.
const STORAGE_KEY = 'theme';

const prefersDark = matchMedia('(prefers-color-scheme: dark)');
const themeOf = (dark: boolean): Theme => (dark ? 'dark' : 'light');

const systemTheme = readable<Theme>(themeOf(prefersDark.matches), (set) => {
  const update = () => set(themeOf(prefersDark.matches));
  update();
  prefersDark.addEventListener('change', update);
  return () => prefersDark.removeEventListener('change', update);
});

function storedChoice(): Theme | 'system' {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'system';
}

const choice = writable<Theme | 'system'>(storedChoice());

choice.subscribe((value) => {
  localStorage.setItem(STORAGE_KEY, value);
  document.documentElement.dataset.theme = value;
});

/** Was gerade zu sehen ist. */
export const theme = derived([choice, systemTheme], ([$choice, $system]) => ($choice === 'system' ? $system : $choice));

/** Zurück auf den Systemwert heißt: wieder dem System folgen, statt ihn festzuschreiben. */
export function toggleTheme(): void {
  const next: Theme = get(theme) === 'dark' ? 'light' : 'dark';
  choice.set(next === get(systemTheme) ? 'system' : next);
}
