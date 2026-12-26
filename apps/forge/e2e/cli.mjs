import { parseArgs } from 'node:util';

/** Prints `message` and `usage`, and exits 2: the script was called wrongly. */
export function refuse(message, usage) {
  console.error(`${message}\n${usage}`);
  process.exit(2);
}

/**
 * Reads a script's arguments against `options` (`node:util` `parseArgs` shape). `--help` or `-h` prints `usage` and
 * exits 0; a flag it doesn't declare, or more than `maxPositionals` positionals, prints the error and `usage` and exits
 * 2, before anything runs.
 */
export function readArgs(argv, usage, { options = {}, maxPositionals = 0 } = {}) {
  let parsed;
  try {
    parsed = parseArgs({ args: argv, options: { ...options, help: { type: 'boolean', short: 'h' } }, allowPositionals: true, strict: true });
  } catch (error) {
    refuse(error instanceof Error ? error.message : error, usage);
  }
  if (parsed.values.help) {
    console.log(usage);
    process.exit(0);
  }
  if (parsed.positionals.length > maxPositionals) {
    refuse(`expected at most ${maxPositionals} positional argument(s), got ${parsed.positionals.length}: ${parsed.positionals.join(' ')}`, usage);
  }
  return parsed;
}
