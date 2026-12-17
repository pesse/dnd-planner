/**
 * Bündelt den Gruppenserver zu einer Datei, die man im Cloudflare-Dashboard einfügt
 * („Server-Code kopieren" in der App). `--check` meldet einen veralteten Stand.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { build } from 'esbuild';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'src/lib/help/shareWorker.js.txt');

const result = await build({
  entryPoints: [join(ROOT, 'share-server/src/index.ts')],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  legalComments: 'none',
  write: false,
});
const code = `// DnD-Planner Gruppenserver — im Cloudflare-Dashboard als Worker-Code einfügen.\n${result.outputFiles[0].text}`;

if (process.argv.includes('--check')) {
  if (!existsSync(OUT) || readFileSync(OUT, 'utf8') !== code) {
    console.error('Server-Code veraltet — `npm run share:worker` ausführen.');
    process.exit(1);
  }
  console.log('Server-Code aktuell.');
} else {
  writeFileSync(OUT, code);
  console.log(`Geschrieben: ${OUT}`);
}
