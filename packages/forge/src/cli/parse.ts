import { parseArgs } from 'node:util';
import { messageOf } from '../messageOf.ts';

export type Cli =
  | { command: 'dev'; config: string }
  | { command: 'build'; config: string; out?: string }
  | { command: 'help' }
  | { command: 'usage'; error: string };

export const USAGE = `usage: weaselforge dev [--config <vite config>]
       weaselforge build [--config <vite config>] [--out <dir>]

--config defaults to vite.config.ts in the current directory.
`;

const usage = (error: string): Cli => ({ command: 'usage', error });

export function parseCli(argv: string[]): Cli {
  const options = {
    config: { type: 'string' },
    out: { type: 'string' },
    help: { type: 'boolean', short: 'h' },
  } as const;
  const { tokens } = parseArgs({ args: argv, strict: false, tokens: true, options: { help: options.help } });
  if (tokens.some((token) => token.kind === 'option' && token.name === 'help' && token.value === undefined)) {
    return { command: 'help' };
  }
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      strict: true,
      options,
    });
  } catch (err) {
    return usage(messageOf(err));
  }
  const { values, positionals } = parsed;
  const [command, ...rest] = positionals;
  if (command === undefined) return usage('no command given');
  if (command !== 'dev' && command !== 'build') return usage(`unknown command: ${command}`);
  if (rest.length > 0) return usage(`unexpected argument: ${rest[0]}`);
  const config = values.config ?? 'vite.config.ts';
  if (command === 'dev') return values.out === undefined ? { command, config } : usage('--out applies only to build');
  return values.out === undefined ? { command, config } : { command, config, out: values.out };
}
