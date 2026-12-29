#!/usr/bin/env node
/**
 * What one branch has to pass to land alone: `test:fleet`, and `check:unnameable` over the packages it changes, at once.
 * Neither stops the other, so a failing branch hears of everything at once. The status is `test:batch`'s: 0 when both
 * pass, 75 or 70 when one stopped short and none failed otherwise, and 1 for any other end.
 *
 *   npm run test:landing                 # HEAD
 *   npm run test:landing -- <commit>
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { batchStatus } from './lib/fleet-parts.mjs';
import { cli } from './lib/help.mjs';

const { positionals } = cli(import.meta.url, {
  summary: 'What one branch has to pass to land alone: test:fleet, and check:unnameable over the packages it changes, at once.',
  positionals: '[<commit>]',
});
const ref = positionals[0] ?? 'HEAD';
const ROOT = fileURLToPath(new URL('..', import.meta.url));

const children = [['scripts/fleet-test.mjs', ref], ['scripts/fleet-ci.mjs', 'unnameable', ref]]
  .map((argv) => spawn(process.execPath, argv, { cwd: ROOT, stdio: ['ignore', 'inherit', 'inherit'] }));
// Each child stops its own fleet jobs and removes its tree when signalled.
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => children.forEach((child) => child.kill(signal)));

const [tests, unnameable] = await Promise.all(children.map((child) =>
  new Promise((done) => child.on('close', (code) => done(code ?? 1)))));
console.log(`test-landing: test:fleet exited ${tests}, check:unnameable exited ${unnameable}`);
process.exit(batchStatus([tests, unnameable]));
