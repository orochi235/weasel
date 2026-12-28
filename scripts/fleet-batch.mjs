#!/usr/bin/env node
/**
 * A batch's whole fleet run: `test:fleet` and `test:fleet:postbuild` on one commit at once, each on
 * its own node, with one exit status. Either failing stops the other. The status is 0 when both pass, 75 or 70 when a
 * run stopped short (`scripts/lib/too-loaded.mjs`) and none failed for another reason, and 1 otherwise.
 *
 *   npm run test:batch                 # HEAD
 *   npm run test:batch -- <commit>     # any commit; further flags go to test:fleet
 *
 * onto places the suite's jobs and the postbuild; neither is pinned to a node.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { batchStatus } from './lib/fleet-parts.mjs';
import { cli } from './lib/help.mjs';

const { positionals, rest } = cli(import.meta.url, {
  summary: "A batch's whole fleet run: test:fleet and test:fleet:postbuild on one commit (HEAD by default) at once, each on its own node, with one exit status. Either failing stops the other.",
  positionals: '[<commit>]',
  passthrough: true,
  notes: 'Any other flag goes to test:fleet (`node scripts/fleet-test.mjs --help`).',
});

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const say = (line) => console.log(`test-batch: ${line}`);

// Where each child finds why it was stopped, to pass on to the onto jobs it kills (killOnSignal).
const whyDir = mkdtempSync(join(tmpdir(), 'weasel-batch-'));
process.on('exit', () => rmSync(whyDir, { recursive: true, force: true }));
const stop = (part, why) => {
  writeFileSync(part.whyFile, why);
  part.child.kill('SIGTERM');
};

const ref = positionals[0] ?? 'HEAD';

/** Spawns a node script, relaying its lines with `prefix` and handing each to `onLine`. */
const start = (script, argv, { prefix = '', onLine = () => {} } = {}) => {
  const whyFile = join(whyDir, script.replaceAll('/', '-'));
  const env = { ...process.env, WEASEL_STOP_WHY: whyFile };
  const child = spawn(process.execPath, [script, ...argv], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const [stream, to] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
    let rest = '';
    stream.on('data', (chunk) => {
      const lines = (rest + chunk).split('\n');
      rest = lines.pop();
      for (const line of lines) {
        onLine(line);
        to.write(`${line.startsWith('fleet-fail:') ? '' : prefix}${line}\n`);
      }
    });
    stream.on('end', () => rest && to.write(`${prefix}${rest}\n`));
  }
  const exit = new Promise((done) => child.on('close', (code, signal) => done(signal ? 1 : (code ?? 1))));
  return { child, exit, whyFile };
};

const tests = start('scripts/fleet-test.mjs', [ref, ...rest]);

const outcome = { tests: undefined, postbuild: undefined };
let postbuild;
tests.exit.then((status) => {
  outcome.tests ??= status;
  if (status !== 0 && postbuild && outcome.postbuild === undefined) {
    say(`test:fleet failed (${status}); stopping the postbuild`);
    stop(postbuild, `test:fleet failed (${status})`);
    outcome.postbuild = 'stopped';
  }
});

// onto places the postbuild, as it does the suite: a node chosen here at launch can fill up while others sit idle.
if (outcome.tests !== undefined && outcome.tests !== 0) outcome.postbuild = 'not started';
else {
  say("postbuild on the node onto picks");
  postbuild = start('scripts/fleet-ci.mjs', ['postbuild', ref], { prefix: 'postbuild| ' });
  const status = await postbuild.exit;
  if (outcome.postbuild === undefined) outcome.postbuild = status;
  if (status !== 0 && outcome.tests === undefined) {
    say(`test:fleet:postbuild failed (${status}); stopping the suite`);
    stop(tests, `postbuild failed (${status})`);
    outcome.tests = 'stopped';
  }
}
await tests.exit;

const verdict = (v) => (v === 0 ? 'passed' : typeof v === 'number' ? `failed (${v})` : v);
say(`test:fleet ${verdict(outcome.tests)}, test:fleet:postbuild ${verdict(outcome.postbuild)}`);
process.exit(batchStatus([outcome.tests, outcome.postbuild]));
