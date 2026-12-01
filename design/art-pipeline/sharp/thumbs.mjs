// node thumbs.mjs [vault] — Vorschaubilder für die Listen der App: art/<serie>/<slug>.avif → art/thumbs/<serie>/<slug>.avif (96 px, q60).
// Erzeugt fehlende und veraltete, löscht verwaiste. Nach jedem neuen oder geänderten Icon erneut laufen lassen.
import sharp from 'sharp';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SERIES = ['spells', 'items', 'monsters', 'feats', 'traps'];
const SIZE = 96;
const art = join(resolve(process.argv[2] ?? 'vault'), 'art');
const avifs = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.avif')) : []);

let made = 0, removed = 0;
for (const series of SERIES) {
  const src = join(art, series), dst = join(art, 'thumbs', series);
  mkdirSync(dst, { recursive: true });
  const names = avifs(src);
  for (const name of names) {
    const from = join(src, name), to = join(dst, name);
    if (existsSync(to) && statSync(to).mtimeMs >= statSync(from).mtimeMs) continue;
    await sharp(from).resize(SIZE, SIZE, { fit: 'inside' }).avif({ quality: 60, effort: 6 }).toFile(to);
    made++;
  }
  const keep = new Set(names);
  for (const name of avifs(dst)) if (!keep.has(name)) { rmSync(join(dst, name)); removed++; }
}
console.log(`${made} Vorschaubilder erzeugt, ${removed} verwaiste gelöscht.`);
