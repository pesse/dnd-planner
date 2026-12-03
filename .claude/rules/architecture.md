# Architecture tooling (Enola)

[Enola](https://github.com/enola-labs/enola) reads TS, Svelte and Rust itself; the Joern provider
from `~/dev/arch-tooling` is Kotlin-only and is not used here. There is no CI gate — only the
session hooks in `.claude/settings.json` and the `enola` MCP server in `.mcp.json`.

- **No `enola-intent.yaml` yet.** Components and layer rules are architecture policy and get
  decided with the user, never written to make a finding go away. Until then the hooks grade only
  what Enola finds without policy (cycles, dead code, …).
- **A reported regression is the user's decision**: show it, do not revert or "fix" it unasked.
  The `src/lib ↔ src/lib/services` cycle (19 modules) predates the tooling.
- `pre-tool` refuses the first two file searches of a session (Grep/Glob/grep-like Bash) with a
  pointer to the enola tools; a repeated search goes through.
- `.claude/settings.json` deliberately differs from what `enola install` writes: plain
  `enola hook …` commands (no absolute path) and a 120 s Stop timeout. Re-run only as
  `enola install --hooks --targets claude .` and restore those two points afterwards.
- `enola dashboard --open` shows the snapshot. `~/dev/arch-tooling/viz/arch-view.sh .` needs the
  components from `enola-intent.yaml` and fails until it exists.
