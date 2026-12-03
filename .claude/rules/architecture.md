# Architecture tooling (Enola)

[Enola](https://github.com/enola-labs/enola) reads TS, Svelte and Rust itself; the Joern provider
from `~/dev/arch-tooling` is Kotlin-only and is not used here. There is no CI gate — only the
session hooks in `.claude/settings.json` and the `enola` MCP server in `.mcp.json`.

## Layers

`enola-intent.yaml` declares the layer order of `src/`, outermost first: `routes` › `components` ›
`editor` › `app` › `stores` › `print` › `services` › `libraries` › `domain` › `schemas` ›
`platform` › `utils` › `content` (`data`, `help`, `templates`). Every layer is one directory under
`src/lib/`; a module imports only its own layer and those below.

- **No accepted breaches.** A wrong-way import is fixed by moving the code down or inverting the
  dependency — never by an `exempt:`, a suppression, or a file list in a rule.
- **No directory cycles either**, inside a layer included: a subfolder never imports its parent
  folder, siblings import each other one way only. Shared pieces get their own subfolder
  (`components/ui`, `services/core`). Enola's `cycles` measure checks this per directory, without
  any declaration.
- A new top-level directory under `src/lib/` needs its layer in `enola-intent.yaml`;
  `enola constraints lint --fail-empty .` fails until it has one.

## Hooks and tools

- **Layer and cycle breaches are fixed in the change that causes them** — `npm run check:arch`
  (part of `verify`) fails on them, and the fix is the move-down/inversion above. Other Enola
  findings (god class, dead code, hotspots, …) have no policy: report them, the user decides.
- `pre-tool` refuses the first two file searches of a session (Grep/Glob/grep-like Bash) with a
  pointer to the enola tools; a repeated search goes through.
- `.claude/settings.json` deliberately differs from what `enola install` writes: plain
  `enola hook …` commands (no absolute path) and a 120 s Stop timeout. Re-run only as
  `enola install --hooks --targets claude .` and restore those two points afterwards.
- `enola dashboard --open` shows the snapshot. `~/dev/arch-tooling/viz/arch-view.sh .` reads
  `components:` from `enola-intent.yaml` and fails while only layers are declared.
