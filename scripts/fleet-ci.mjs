#!/usr/bin/env node
/**
 * Runs ci.yml's steps on the fleet against a commit, through `scripts/ci-run.mjs` on the node.
 *
 *   postbuild  the first build and every step after it, on `.nvmrc`'s Node: the manifest,
 *              tree-shake and React-free checks and both consumer smokes, which read `dist` and so
 *              are not in the gate project.
 *   unnameable  `check:unnameable` alone, over the packages the commit changes past local main, built first.
 *
 *   npm run test:fleet:postbuild                 # HEAD
 *   npm run test:fleet:postbuild -- <commit>     # any commit
 *   npm run test:fleet:postbuild -- HEAD --node studio   # the rest goes to `onto do`
 *   node scripts/fleet-ci.mjs unnameable <commit>        # half of `npm run test:landing`
 *
 * It builds in one of onto's pooled trees, which no running test job holds: their vitest runs resolve
 * source, but a `dist` they did not build would turn a skipped built-output check into a run against
 * stale output.
 */
import { fileURLToPath } from 'node:url';
import { openCommitTree, ontoWhenFree } from './lib/commit-tree.mjs';
import { killOnSignal } from './lib/fleet-parts.mjs';
import { armTree, changedFiles } from './lib/fleet-tree.mjs';
import { CRASHED_EXIT } from './lib/too-loaded.mjs';
import { cli } from './lib/help.mjs';
import { unnameableShell } from './lib/landing.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const say = (line) => console.log(`fleet-ci: ${line}`);
const NVM = 'export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"; . "$NVM_DIR/nvm.sh"';

const MODES = {
  postbuild: () => [{
    label: 'post-build steps', kind: 'build', icon: 'hammer', task: 'postbuild', expect: '5m',
    about: "Builds every package as ci.yml does and runs its post-build checks: manifests, tree-shaking, React-free subpaths, both consumer smokes, the site builds.",
    shell: `${NVM} && nvm use >/dev/null && exec env CI=1 node scripts/ci-run.mjs built`,
  }],
  unnameable: (changed) => {
    const shell = unnameableShell(changed);
    return shell ? [{
      label: 'unnameable types', kind: 'build', icon: 'hammer', task: 'unnameable', expect: '10m',
      about: 'Builds the packages a landing changes and checks that their public declarations name no type they leave unexported.',
      shell: `{ ${NVM} && nvm use >/dev/null; } || exit ${CRASHED_EXIT}; ${shell}`,
    }] : [];
  },
};

const { command: mode, positionals, rest: ontoArgs } = cli(import.meta.url, {
  summary: "Runs ci.yml's steps on the fleet against a commit (HEAD by default), through scripts/ci-run.mjs on the node.",
  commands: {
    postbuild: {
      summary: "The first build and every step after it, on .nvmrc's Node: the manifest, tree-shake and React-free checks and both consumer smokes.",
      positionals: '[<commit>]',
      passthrough: true,
      notes: 'Any other flag goes to `onto do` (e.g. --node studio).',
    },
    unnameable: {
      summary: 'check:unnameable over the packages the commit changes past local main, built first.',
      positionals: '[<commit>]',
      passthrough: true,
      notes: 'Any other flag goes to `onto do` (e.g. --node studio).',
    },
  },
});
const { commit, branch, tree, drop, git } = openCommitTree(ROOT, positionals[0] ?? 'HEAD', `${mode}-`);
const jobs = [];
killOnSignal(jobs);

let status = 0;
try {
  say(`${git('log', '-1', '--format=%h %s', commit)}${branch ? ` (${branch})` : ''}`);
  const base = git('merge-base', commit, 'origin/main');
  const commitEnv = armTree(tree, { commit, files: changedFiles(git('diff', '--raw', '--no-renames', '--no-abbrev', '-z', base, commit)) });
  const changed = git('diff', '--name-only', '--no-renames', '-z', git('merge-base', commit, 'main'), commit).split('\0').filter(Boolean);
  const steps = MODES[mode](changed);
  if (steps.length === 0) say(`nothing for ${mode} to check in what this commit changes`);
  for (const job of steps) {
    const started = Date.now();
    const result = await ontoWhenFree(
      ['do', '--kind', job.kind, '--icon', job.icon, '--ref', base, '--timeout', '90m',
        '--env', commitEnv,'--task', `${job.task}-${(branch || commit.slice(0, 9)).replace(/[^A-Za-z0-9.-]/g, '-')}`, '--about', job.about,
        '--expect', job.expect, ...ontoArgs, '--', 'bash', '-c', job.shell],
      { cwd: tree, say, onJob: (job) => {
        jobs.push(job.id);
        say(`placed ${mode} job ${job.id} on ${job.node}`);
      } },
    );
    say(`${job.label} ${result === 0 ? 'passed' : 'failed'} in ${((Date.now() - started) / 60000).toFixed(1)} min wall`);
    status ||= result;
  }
} finally {
  drop();
}
process.exit(status);
