/**
 * Generiert je Zod-Schema ein Beispiel-Objekt nach `src/lib/schemas/exampleObjects/`.
 * Die Werte sind Platzhalter, aber GÜLTIG — jedes Beispiel wird gegen sein Schema geparst.
 * Lädt die TS-Schemas über eine minimale Vite-Instanz, damit kein tsx/vitest nötig ist.
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createServer } from 'vite';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCHEMA_DIR = join(ROOT, 'src/lib/schemas');
const OUT_DIR = join(SCHEMA_DIR, 'exampleObjects');
const CHECK = process.argv.includes('--check');

/** Gültige Werte für die Regex-Vorgaben der Schemas; ein neues Pattern meldet der Selbsttest. */
const PATTERN_SAMPLES = { '^\\d+$': '1', '^d\\d+$': 'd6', '^\\d+d\\d+$': '1d4', '^\\d*d\\d+([+-]\\d+)?$': '1d8+1' };

function unionBranches(node) {
  const branches = node?.anyOf || node?.oneOf;
  if (!Array.isArray(branches)) return null;
  const objects = branches.filter((b) => b?.type === 'object' && b.properties);
  return objects.length > 1 ? objects : null;
}

/** `top`: nur die äußerste Ebene fächert eine Objekt-Union in alle Varianten auf. */
function example(node, top = false) {
  if (!node || typeof node !== 'object') return null;
  if (node.const !== undefined) return node.const;
  if (Array.isArray(node.enum)) return node.default ?? node.enum[0];

  const branches = node.anyOf || node.oneOf;
  if (Array.isArray(branches)) {
    const objects = unionBranches(node);
    if (objects && top) return objects.map((b) => example(b));
    // Sonst die erste sinnvolle Variante — `anyOf: [X, null]` ist auch nur X.
    return example(objects?.[0] ?? branches.find((b) => b?.type !== 'null') ?? branches[0]);
  }

  const type = Array.isArray(node.type) ? node.type.find((t) => t !== 'null') : node.type;

  if (type === 'object') {
    if (node.properties) {
      return Object.fromEntries(Object.entries(node.properties).map(([k, v]) => [k, example(v)]));
    }
    // z.record(): ein Beispiel-Eintrag zeigt die Wertform. Bei einem Enum-Schlüsselsatz
    // (z.partialRecord) muss es ein echter Schlüssel sein, sonst fällt das Beispiel durch.
    const values = node.additionalProperties;
    const key = node.propertyNames?.enum?.[0] ?? PATTERN_SAMPLES[node.propertyNames?.pattern] ?? '<key>';
    return values && typeof values === 'object' ? { [key]: example(values) } : (node.default ?? {});
  }

  if (type === 'array') {
    if (node.prefixItems) return node.prefixItems.map((p) => example(p));
    // Array einer Objekt-Union: alle Varianten als Elemente — vollständig UND gültig.
    const objects = unionBranches(node.items);
    const items = objects ? objects.map((b) => example(b)) : [example(node.items)];
    while (items.length < (node.minItems ?? 0)) items.push(items[0]);
    return items;
  }

  // Grenzen respektieren, sonst fällt das Beispiel durchs eigene Schema (z.B. `min(1)`).
  if (type === 'string') {
    const value = node.default || PATTERN_SAMPLES[node.pattern] || 'string';
    return node.maxLength !== undefined && value.length > node.maxLength ? value.slice(0, node.maxLength) : value;
  }
  if (type === 'integer' || type === 'number') {
    if (node.default !== undefined) return node.default;
    const min = node.minimum ?? (node.exclusiveMinimum !== undefined ? node.exclusiveMinimum + 1 : undefined);
    return min ?? (node.maximum !== undefined && node.maximum < 0 ? node.maximum : 0);
  }
  if (type === 'boolean') return node.default ?? false;
  return node.default ?? null;
}

/** `featSchema` → `feat.json`; alles ohne `Schema`-Suffix behält seinen Namen. */
function fileNameFor(exportName) {
  return exportName.replace(/Schema$/, '') + '.json';
}

const README = `# exampleObjects

Generiert aus den Zod-Schemas — \`npm run schema:examples\`. **Nicht von Hand editieren**,
Änderungen gehen beim nächsten Lauf verloren; \`npm run schema:examples:check\` meldet
veraltete Dateien.

Ein Beispiel-Objekt je exportiertem Schema (\`featSchema\` → \`feat.json\`), als scannbare
Sicht auf die Form. Die Werte sind gültige Platzhalter, keine echten Inhalte: Defaults wo
aussagekräftig, sonst \`"string"\` / \`0\` / \`false\`, bei Enums der erste Wert. Arrays zeigen
ein Element (oder so viele, wie \`min()\` verlangt), \`z.record()\` einen \`<key>\`-Eintrag,
Unions alle Varianten.
`;

const server = await createServer({
  configFile: false,
  // Ohne die Vite-Config gibt es keinen `$lib`-Alias; ein Schema, das über eine
  // Zwischenstufe darauf trifft (skills → `$lib/schemas/abilities`), lädt sonst nicht.
  resolve: { alias: { $lib: join(ROOT, 'src/lib') } },
  // Der Watcher liefe sonst durch alle Worktrees und Bilder und hielte das Laden bis zum Timeout auf.
  server: { middlewareMode: true, watch: null },
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
});
const { z } = await server.ssrLoadModule('zod');

const files = readdirSync(SCHEMA_DIR)
  .filter((f) => f.endsWith('.ts'))
  .sort();

/** @type {Map<string, {json: string, from: string}>} */
const wanted = new Map();
let invalid = 0;

for (const file of files) {
  const source = readFileSync(join(SCHEMA_DIR, file), 'utf8');
  const mod = await server.ssrLoadModule('/src/lib/schemas/' + file);

  const exported = [...source.matchAll(/export const (\w+)\s*=/g)].map((m) => m[1]);
  for (const name of exported) {
    const schema = mod[name];
    if (typeof schema?.safeParse !== 'function') continue;

    const json = z.toJSONSchema(schema, { target: 'draft-2020-12', io: 'input', unrepresentable: 'any' });
    const value = example(json, true);

    // Selbsttest: das Beispiel MUSS durchs eigene Schema gehen (Union → je Variante).
    for (const candidate of unionBranches(json) ? value : [value]) {
      const result = schema.safeParse(candidate);
      if (!result.success) {
        invalid++;
        console.warn(`⚠ ${name} (${file}): Beispiel validiert nicht — ${result.error.issues[0]?.message}`);
      }
    }

    const target = fileNameFor(name);
    const clash = wanted.get(target);
    if (clash) throw new Error(`Namenskollision: ${name} (${file}) und ${clash.from} → ${target}`);
    wanted.set(target, { json: JSON.stringify(value, null, 2) + '\n', from: `${name} (${file})` });
  }
}

await server.close();

if (wanted.size === 0) throw new Error('Kein Schema gefunden — Laden der Module fehlgeschlagen?');

const existing = existsSync(OUT_DIR) ? readdirSync(OUT_DIR).filter((f) => f.endsWith('.json')) : [];
const orphans = existing.filter((f) => !wanted.has(f));

let stale = 0;
let written = 0;

if (!CHECK) mkdirSync(OUT_DIR, { recursive: true });

for (const [name, { json }] of [...wanted].sort(([a], [b]) => a.localeCompare(b))) {
  const path = join(OUT_DIR, name);
  const current = existsSync(path) ? readFileSync(path, 'utf8') : null;
  if (current === json) continue;
  if (CHECK) {
    stale++;
    console.error(`✗ ${current === null ? 'fehlt' : 'veraltet'}: exampleObjects/${name}`);
  } else {
    writeFileSync(path, json);
    written++;
    console.log(`✓ ${name}`);
  }
}

for (const name of orphans) {
  if (CHECK) {
    stale++;
    console.error(`✗ verwaist: exampleObjects/${name}`);
  } else {
    rmSync(join(OUT_DIR, name));
    console.log(`✗ entfernt: ${name}`);
  }
}

const readmePath = join(OUT_DIR, 'README.md');
if (!CHECK && (!existsSync(readmePath) || readFileSync(readmePath, 'utf8') !== README)) {
  writeFileSync(readmePath, README);
}

if (CHECK) {
  if (stale > 0) {
    console.error(`\n${stale} Datei(en) veraltet — bitte \`npm run schema:examples\` laufen lassen.`);
  }
  if (invalid > 0) console.error(`\n${invalid} Beispiel(e) validieren nicht — Generator anpassen.`);
  if (stale > 0 || invalid > 0) process.exit(1);
  console.log(`Aktuell: ${wanted.size} Beispiel-Objekt(e).`);
} else {
  console.log(`\nFertig: ${written} von ${wanted.size} Datei(en) aktualisiert.`);
}
