#!/usr/bin/env node
/**
 * PreToolUse: lehnt Textsuchen nach Importen ab — „wer importiert/erreicht X" beantwortet Enola.
 * Anders als `enola hook pre-tool` ohne Durchlass beim zweiten Versuch: genau der wurde mit
 * „ist nur eine Textsuche" umgangen, und die gezählten Abhängigkeiten stimmten nicht.
 */
import { readFileSync } from 'node:fs';

const SEARCH_COMMAND = /(^|[\s|;&(])(grep|egrep|rg|ag|ack|git\s+grep)\s/;
const IMPORT_PATTERN = /\bimport\b|\bfrom\s*\\?['"`]|\brequire\s*\(|\$lib\/|@tauri-apps|@sveltejs/;

const input = JSON.parse(readFileSync(0, 'utf-8'));
const tool = input.tool_name;
const args = input.tool_input ?? {};

const searched =
  tool === 'Grep' ? args.pattern ?? '' : tool === 'Bash' && SEARCH_COMMAND.test(args.command ?? '') ? args.command : '';

if (searched && IMPORT_PATTERN.test(searched)) {
  const reason = [
    'Import search refused: which files import or reach X is a structure question (.claude/rules/architecture.md).',
    '- direct or transitive, per file: node scripts/arch-reach.mjs <file|dir|package> [--direct] [--from <prefix>] [--paths] [--fresh]',
    '- per module / symbol: mcp__enola__query_facts (kind=dependency), impact_analysis, find_path, traverse',
    'Repeating the search will be refused again.',
  ].join('\n');
  process.stdout.write(
    JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }),
  );
}
