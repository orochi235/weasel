#!/usr/bin/env node
/**
 * Pushes `stable` to origin's `main`, by fast-forward only. `onto promote` runs it after each run, red ones included
 * (`.onto/promote`), so it sends the last commit that passed and never `main`'s tip.
 */
import { fileURLToPath } from 'node:url';
import { gitIn } from './lib/commit-tree.mjs';
import { cli } from './lib/help.mjs';
import { pushTested } from './lib/landing.mjs';

cli(import.meta.url, { summary: "Pushes stable, the last commit of main that passed whole, to origin's main by fast-forward." });
try {
  console.log(`push-stable: ${pushTested(gitIn(fileURLToPath(new URL('..', import.meta.url))))}`);
} catch (error) {
  console.error(`push-stable: ${error.message}`);
  process.exit(1);
}
