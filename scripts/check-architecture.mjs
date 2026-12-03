#!/usr/bin/env node
/**
 * Architektur-Prüfung für `npm run verify`: Schichtenordnung aus `enola-intent.yaml` und
 * Verzeichnis-Zyklen, absolut gegen den aktuellen Stand — `enola check` bewertet nur Deltas.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

function enola(args) {
  const r = spawnSync('enola', args, { encoding: 'utf-8' });
  if (r.error) {
    console.error('enola nicht gefunden — Installation: https://github.com/enola-labs/enola');
    process.exit(2);
  }
  return r;
}

const generated = enola(['--generate', '.']);
if (generated.status !== 0) {
  console.error(generated.stderr);
  process.exit(2);
}

const problems = [];

const lint = enola(['constraints', 'lint', '--fail-empty', '.']);
if (lint.status !== 0) problems.push(lint.stdout.trim());
const against = lint.stdout.match(/^Declared layer order against the snapshot: .*?(\d+) against\.\n((?:[ \t]+.*\n)*)/m);
if (!against) problems.push('Schichtenordnung nicht bewertet — fehlt `layers:` in enola-intent.yaml?');
else if (Number(against[1]) > 0) problems.push(`Importe gegen die Schichtenordnung:\n${against[2].trimEnd()}`);

const insights = JSON.parse(readFileSync('.enola/insights.json', 'utf-8'));
for (const c of insights.filter((i) => i.source === 'cycles')) problems.push(`${c.title}\n  ${c.description}`);

if (problems.length) {
  console.error(problems.join('\n\n'));
  console.error('\nBeheben durch Verschieben nach unten oder Umkehren der Abhängigkeit (.claude/rules/architecture.md).');
  process.exit(1);
}
console.log('Architektur: Schichtenordnung eingehalten, keine Verzeichnis-Zyklen.');
