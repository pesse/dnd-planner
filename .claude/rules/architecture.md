# Architecture tooling (Enola)

[Enola](https://github.com/enola-labs/enola) reads TS, Svelte and Rust itself; the Joern provider
from `~/dev/arch-tooling` is Kotlin-only and is not used here. There is no CI gate — only the
session hooks in `.claude/settings.json` and the `enola` MCP server in `.mcp.json`.

## Layers

`enola-intent.yaml` declares the layer order of `src/`, outermost first: `routes` › `components` ›
`editor` › `app` › `stores` › `print` › `services` › `libraries` › `platform` › `domain` ›
`schemas` › `utils` › `content` (`data`, `help`, `templates`). Every layer is one directory under
`src/lib/`; a module imports only its own layer and those below.

- **`domain` is the rules core and sits below `platform`**, so it cannot reach Tauri or a loader.
  Rule functions take a `RulesContext` (or a `Pick` of it); `libraries/loadRulesContext.ts` loads
  it, and the calling flow passes one context through all its steps.

- **No accepted breaches.** A wrong-way import is fixed by moving the code down or inverting the
  dependency — never by an `exempt:`, a suppression, or a file list in a rule.
- **No directory cycles either**, inside a layer included: a subfolder never imports its parent
  folder, siblings import each other one way only. Shared pieces get their own subfolder
  (`components/ui`, `domain/core`). Enola's `cycles` measure checks this per directory, without
  any declaration.
- A new top-level directory under `src/lib/` needs its layer in `enola-intent.yaml`;
  `enola constraints lint --fail-empty .` fails until it has one.

## Structure questions go to Enola, never to a text search

A search for `import`, `from '`, `$lib/` or a package name counts dependencies, and grep gets that
wrong: it misses transitive paths and re-exports and has to guess relative spellings.
The hook `arch-no-import-grep` refuses such searches every time; project patterns beyond
`import`/`from`/`require` sit in `.claude/import-patterns`.

| Question | Tool |
|---|---|
| Which files import X directly (file, directory, package) | `arch-reach X --direct` |
| Which files reach X transitively, counted per area | `arch-reach X [--from src/lib/services] [--depth 1]` |
| Through which imports a file reaches X | `arch-reach X --paths` |
| Module/package level: who depends on X, what breaks | `impact_analysis`, `traverse`, `query_facts kind=dependency` |
| Who calls a function, how A reaches B | `traverse`, `find_path`, `show_symbol` |
| What nothing uses | `find_orphans`, `query_insights(explainer='dead-code')` |

`arch-reach` and `arch-no-import-grep` come from `~/dev/arch-tooling/agent/` and must be on the
PATH, like `enola`. `arch-reach` reads `.enola/facts.jsonl` — after edits add `--fresh`. grep
stays for literal text: UI strings, comments, config keys.

## Hooks and tools

- **Layer and cycle breaches are fixed in the change that causes them** — `npm run check:arch`
  (part of `verify`) fails on them, and the fix is the move-down/inversion above. Other Enola
  findings (god class, dead code, hotspots, …) have no policy: report them, the user decides.
- `pre-tool` refuses the first two file searches of a session (Grep/Glob/grep-like Bash) with a
  pointer to the enola tools; a repeated search goes through — except for import searches, see above.
- `.claude/settings.json` deliberately differs from what `enola install` writes: plain
  `enola hook …` commands (no absolute path), a 120 s Stop timeout and the `arch-no-import-grep` hook.
  Re-run only as `enola install --hooks --targets claude .` and restore those three points afterwards.
- `enola dashboard --open` shows the snapshot. `~/dev/arch-tooling/viz/arch-view.sh .` reads
  `components:` from `enola-intent.yaml` and fails while only layers are declared.
