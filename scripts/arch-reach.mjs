#!/usr/bin/env node
/**
 * Welche Dateien erreichen ein Ziel (Datei, Verzeichnis oder Paket) über Importe — direkt oder
 * transitiv, je Bereich gezählt. Liest die Dateikanten aus `.enola/facts.jsonl`; die
 * Enola-MCP-Werkzeuge werten Importe nur je Verzeichnis aus.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const USAGE = `Aufruf: node scripts/arch-reach.mjs <ziel> [--direct] [--from <präfix>] [--depth <n>] [--paths] [--fresh]

  <ziel>          Datei, Verzeichnis-Präfix oder Paket: src/lib/platform, @tauri-apps
  --direct        nur direkte Importe statt transitiver Erreichbarkeit
  --from <präfix> nur Dateien unter diesem Präfix auswerten (Standard: src)
  --depth <n>     Gruppierung nach n Pfadteilen unterhalb von --from (Standard: 3)
  --paths         je Datei einen Importweg zum Ziel zeigen
  --fresh         vorher \`enola --generate .\` laufen lassen`;

function parseArgs(argv) {
  const opts = { help: false, target: null, direct: false, from: 'src', depth: 3, paths: false, fresh: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--direct') opts.direct = true;
    else if (a === '--paths') opts.paths = true;
    else if (a === '--fresh') opts.fresh = true;
    else if (a === '--from') opts.from = argv[++i];
    else if (a === '--depth') opts.depth = Number(argv[++i]);
    else if (a === '-h' || a === '--help') opts.help = true;
    else opts.target = a.replace(/\/+$/, '');
  }
  return opts;
}

/** Kanten Datei → Datei bzw. Datei → Paket; `files` sind alle Quellen und internen Ziele. */
function loadEdges() {
  const edges = new Map();
  const files = new Set();
  for (const line of readFileSync('.enola/facts.jsonl', 'utf-8').split('\n')) {
    if (!line.includes('"kind":"dependency"')) continue;
    const fact = JSON.parse(line);
    if (fact.kind !== 'dependency' || !fact.file) continue;
    files.add(fact.file);
    for (const rel of fact.relations ?? []) {
      if (rel.kind !== 'imports') continue;
      const to = rel.target_file ?? rel.target;
      if (rel.target_file) files.add(rel.target_file);
      if (!edges.has(fact.file)) edges.set(fact.file, new Set());
      edges.get(fact.file).add(to);
    }
  }
  return { edges, files };
}

const matches = (node, target) => node === target || node.startsWith(`${target}/`);

/** Rückwärtssuche ab den Zielknoten; `next` hält je Datei den nächsten Schritt Richtung Ziel. */
function reach(edges, target, direct) {
  const reverse = new Map();
  for (const [from, tos] of edges)
    for (const to of tos) {
      if (!reverse.has(to)) reverse.set(to, new Set());
      reverse.get(to).add(from);
    }
  const next = new Map();
  const queue = [...reverse.keys()].filter((n) => matches(n, target));
  for (const t of queue) next.set(t, null);
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    if (direct && next.get(node) !== null) continue;
    for (const from of reverse.get(node) ?? []) {
      if (next.has(from)) continue;
      next.set(from, node);
      queue.push(from);
    }
  }
  return next;
}

function chain(next, file) {
  const steps = [file];
  for (let n = next.get(file); n !== null && n !== undefined; n = next.get(n)) steps.push(n);
  return steps.join(' → ');
}

function groupOf(file, from, depth) {
  const rest = file.slice(from.length).replace(/^\//, '').split('/');
  return [from, ...rest.slice(0, Math.min(depth, rest.length - 1))].join('/');
}

const opts = parseArgs(process.argv.slice(2));
if (opts.help || !opts.target) {
  console.error(USAGE);
  process.exit(2);
}
if (opts.fresh) {
  const r = spawnSync('enola', ['--generate', '.'], { stdio: 'inherit' });
  if (r.error || r.status !== 0) process.exit(2);
}
if (!existsSync('.enola/facts.jsonl')) {
  console.error('.enola/facts.jsonl fehlt — mit --fresh oder `enola --generate .` erzeugen.');
  process.exit(2);
}

const { edges, files } = loadEdges();
const next = reach(edges, opts.target, opts.direct);
const groups = new Map();
for (const file of files) {
  if (!matches(file, opts.from) || matches(file, opts.target)) continue;
  const g = groupOf(file, opts.from, opts.depth);
  if (!groups.has(g)) groups.set(g, { total: 0, hits: [] });
  const entry = groups.get(g);
  entry.total++;
  if (next.has(file)) entry.hits.push(file);
}

const mode = opts.direct ? 'direkt' : 'transitiv';
console.log(`Dateien unter ${opts.from}, die ${opts.target} ${mode} importieren:\n`);
let hitCount = 0;
for (const [g, { total, hits }] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
  if (!hits.length) continue;
  hitCount += hits.length;
  console.log(`${g}  ${hits.length}/${total}`);
  for (const f of hits.sort()) console.log(`  ${opts.paths ? chain(next, f) : f}`);
}
const clean = [...groups].filter(([, e]) => !e.hits.length).map(([g, e]) => `${g} (${e.total})`);
if (clean.length) console.log(`\nOhne Treffer: ${clean.sort().join(', ')}`);
console.log(`\n${hitCount} Treffer.`);
