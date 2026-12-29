import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createBuilder, createServer } from 'vite';
import { parseCli, USAGE } from './parse';
import { formatError, outDirPolicy } from './policy';

const cli = parseCli(process.argv.slice(2));

async function run(configFile: string): Promise<void> {
  if (cli.command === 'dev') {
    const server = await createServer({ configFile });
    await server.listen();
    server.printUrls();
    return;
  }
  if (cli.command !== 'build') return;
  const builder = await createBuilder({ configFile });
  if (cli.out !== undefined) {
    const environment = builder.config.build.ssr ? builder.environments.ssr : builder.environments.client;
    if (!environment) throw new Error('No primary build environment found');
    const { root, build: options } = environment.config;
    const output = options.rolldownOptions?.output;
    const outputs = Array.isArray(output) ? output : [output];
    if (outputs.some((option) => option?.dir !== undefined || option?.file !== undefined)) {
      console.error(`weaselforge: --out conflicts with an explicit bundler output destination\n\n${USAGE}`);
      process.exit(2);
    }
    const policy = outDirPolicy(cli.out, process.cwd(), root, options.emptyOutDir ?? undefined);
    if (!policy.ok) {
      console.error(`weaselforge: ${policy.reason}\n\n${USAGE}`);
      process.exit(2);
    }
    environment.config.build = { ...options, outDir: policy.outDir, emptyOutDir: policy.emptyOutDir };
  }
  await builder.buildApp();
}

if (cli.command === 'help') {
  console.log(USAGE);
} else if (cli.command === 'usage') {
  console.error(`weaselforge: ${cli.error}\n\n${USAGE}`);
  process.exit(2);
} else {
  const configFile = resolve(cli.config);
  if (!existsSync(configFile)) {
    console.error(`weaselforge: no vite config at ${configFile}`);
    process.exit(1);
  }
  try {
    await run(configFile);
  } catch (error) {
    console.error(formatError(error, process.env));
    process.exit(1);
  }
}
