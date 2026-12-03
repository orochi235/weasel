import { parseArgs } from 'node:util';

/**
 * Reads a script's arguments against `options` (`node:util` `parseArgs` shape). `--help` or `-h` prints `usage` and
 * exits 0; a flag it doesn't declare prints the error and `usage` and exits 2, before anything runs.
 */
export function readArgs(argv, usage, options = {}) {
  let parsed;
  try {
    parsed = parseArgs({ args: argv, options: { ...options, help: { type: 'boolean', short: 'h' } }, allowPositionals: true, strict: true });
  } catch (error) {
    console.error(`${error instanceof Error ? error.message : error}\n${usage}`);
    process.exit(2);
  }
  if (parsed.values.help) {
    console.log(usage);
    process.exit(0);
  }
  return parsed;
}
