/**
 * weasel's scour config (scour's README, "Adopting it"): the nightly audit weasel's own `scripts/skulk` ran up to
 * round 49, and the scour since. Its adapter, briefs and guided-run steps are in `scripts/audit/`. Moved here from
 * scour's `examples/` on 2026-12-19; scour keeps a frozen copy there for its tests.
 */
import { icons } from '../scripts/audit/icons.mjs';
import { rerunStep } from '../scripts/audit/steps.mjs';
import { sweep } from '../scripts/audit/sweep.mjs';
import { packageDirs, packagePath } from '../scripts/lib/package-dirs.mjs';

/** A regex source matching `packages/` and the family directory after it, if the path goes through one. */
const PACKAGES = String.raw`^packages\/(?:(?:${[...new Set(packageDirs().map((p) => p.path.split('/')).filter((p) => p.length === 3).map((p) => p[1]))].join('|')})\/)?`;

/** The root vitest config's projects that run in Chromium: `browser`, `browser (webgpu)`, and `forge-stories`. */
const BROWSER_PROJECTS = ['browser*', 'forge-stories'];

/**
 * What a failed `npm run lint -w @weasel-js/<name>` (one of `ci-checks.gate.ts`'s tests, named for the step) blames: the
 * files biome's report in vitest's failure summary marks with an error (`×`), else the package's directory; null for
 * any other step.
 */
const blameLint = (lines, step) => {
  const name = /\bnpm run lint -w @weasel-js\/([\w.-]+)$/.exec(step)?.[1];
  if (!name) return null;
  const dir = packagePath(name);
  const plain = lines.map((l) => l.replace(/\x1b\[[0-9;]*m/g, ''));
  const at = plain.findIndex((l) => /^\s*FAIL\b/.test(l) && l.trimEnd().endsWith(step));
  const files = [];
  for (let i = at + 1; at >= 0 && i < plain.length && !/^\s*FAIL\b|⎯⎯⎯/.test(plain[i]); i++) {
    const head = /^(?:\w*Error: )?(\S+\.\w+)(?::\d+:\d+)? [\w/]+(?:\s+FIXABLE)?\s+━/.exec(plain[i]);
    if (!head || !plain.slice(i + 1).find((l) => l.trim())?.trim().startsWith('×')) continue;
    const at2 = head[1].lastIndexOf(`${dir}/`);
    files.push(at2 >= 0 ? head[1].slice(at2) : `${dir}/${head[1]}`);
  }
  return files.length ? [...new Set(files)] : [dir];
};

/**
 * The packages a failed post-build step blames: its output, after its `fleet-fail:` line and up to the next step,
 * names each as `@weasel-js/<name>: …` (`check:unnameable`'s report), as the package declaring a dependency it never
 * imports (`check:idle-deps`'s), or on a line saying it failed (the build's
 * `[build] 31/65 FAIL … @weasel-js/<name>`).
 */
export const blameStep = (text, step) => {
  const lines = text.split('\n');
  const lint = blameLint(lines, step);
  if (lint) return lint;
  const at = lines.findIndex((l) => l.startsWith('fleet-fail:') && l.endsWith(step));
  if (at < 0) return [];
  const end = lines.findIndex((l, i) => i > at && /\bci-run:|^fleet-fail:/.test(l));
  const section = lines.slice(at + 1, end < 0 ? undefined : end);
  // `check:idle-deps` lists `@weasel-js/<package>   @weasel-js/<dependency it never imports>`: the package declaring it.
  const idle = (l) => (step.endsWith('check:idle-deps') ? [...l.matchAll(/@weasel-js\/([\w.-]+)\s+@weasel-js\//g)] : []);
  const named = (l) => [...l.matchAll(/@weasel-js\/([\w.-]+):\s/g), ...idle(l), ...(/\bFAIL\b|\bfailed\b/.test(l) ? l.matchAll(/@weasel-js\/([\w.-]+)/g) : [])];
  return [...new Set(section.flatMap((l) => named(l).map((m) => packagePath(m[1]))))];
};

/** vitest run through `onto adapt` where onto is on PATH, so onto's bar counts tests rather than time (2026-11-27). */
// CI=1, as `.onto/tests` runs the suite: alpo then resolves the libraries npm installed rather than a node's own
// checkout of them, which a stale ~/src/blits on a node turned into a red verify of every area (run 1693, 2026-12-24).
const VITEST = 'env CI=1 $(command -v onto >/dev/null && echo onto adapt vitest -- node_modules/.bin/vitest || echo npx vitest)';

/** ci.yml's checks as vitest tests, three at once (the `gate` project's `maxConcurrency`). */
// Tests that read core's exports through the compiler rather than importing them, so `related` never reaches them
// from a change that adds an export; each is quick. Batches 9 and 10 of 2026-12-23 went red on the inventory.
const READS_EXPORTS = ['scripts/core-inventory.test.ts'];
const CHECKS = `${VITEST} run --project=gate scripts/ci-checks.gate.ts`;

/** The changed files `{files}` lists matching `re`, one a line, with `strip` cut from each. */
const pick = (re, strip = '') => `$(printf '%s\\n' {files} | grep -E '${re}'${strip ? ` | sed 's#^${strip}##'` : ''})`;
const FIXUP = [
  `L=${pick(String.raw`^packages/labkit/.*\.(tsx?|jsx?|mjs|css|json)$`, 'packages/labkit/')}`,
  '[ -z "$L" ] || (cd packages/labkit && npx biome check --write --no-errors-on-unmatched $L)',
  `E=${pick(String.raw`^(packages|apps|tests)/.*\.(tsx?|jsx?|mjs)$`)}`,
  '[ -z "$E" ] || npx eslint --fix $E',
  'true',
].join('; ');

// `nvm use` swaps its own PATH entry in place, so a Node earlier on PATH (Homebrew's, on this Mac) still won.
const NVM = 'export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"; . "$NVM_DIR/nvm.sh" >/dev/null; nvm use >/dev/null; export PATH="$NVM_BIN:$PATH"';

const config = {
  name: 'weasel',
  state: '~/.local/state/weasel-scour',
  keepNights: 30,

  partition: {
    roots: ['packages/*/src', 'packages/*/*/src', 'apps/*'],
    extensions: ['ts', 'tsx', 'mts', 'mjs', 'js', 'jsx', 'css', 'less'],
    // `generated/` is build output (theme's token emitter): a reviewer finds nothing to fix at its source.
    exclude: [/\.test\.[^/]+$/, /\.pbt\.fixture\.ts$/, /\.d\.ts$/, /(^|\/)(fixtures|vendor|__tests__|generated)\//],
    maxFiles: 50,
    minFiles: 10,
    // Each holds a folder per topic, and each folder is an area; new files go in one of them (Mike, 2026-12-30).
    splitDirs: [
      'packages/core/src/canvas', 'packages/core/src/canvas/renderWorker', 'packages/core/src/core/scene',
      'packages/core/src/interactions/actions', 'packages/editing/src/actions', 'packages/font/src/outline',
      'packages/kernel3d/src', 'packages/labkit/src/annotations', 'packages/path-tools/src',
      'packages/prefs/prefs-editor/src/PrefSchemaEditor', 'packages/registry/src', 'packages/routing/src/interactions/dispatcher',
      'packages/text/src/layout', 'packages/text-dom/src', 'packages/theme/src/engine', 'packages/ui/src/components/Bar',
      'packages/ui/src/components/Prefs', 'packages/ui/src/components/Properties',
    ],
    // `packages/core/src/canvas` → `core.canvas`; `packages/prefs/prefs-kernel/src` → `prefs-kernel`; `apps/draw/src` → `apps.draw.src`.
    areaId: (dir) => dir.replace(new RegExp(String.raw`${PACKAGES}([^/]+)\/src`), '$1').replace(/\//g, '.'),
  },

  // A landing is tested only narrowly, so it is not pushed: `onto promote` pushes what passed whole (`.onto/promote`; Mike, 2026-12-29).
  git: { main: 'main', remote: 'origin', push: false },
  // Each fix branch lands alone on the tests and checks it reaches (scour's docs/scour.md "Single mode"; Mike, 2026-12-29).
  land: { mode: 'single', narrow: { command: 'node scripts/link-workspaces.mjs || exit 70; npm run test:landing -- HEAD' } },
  naming: { prefix: 'audit', batchPrefix: 'batch' },

  record: {
    dir: '.scour',
    formerDirs: ['docs/audits'],
    intro: [
      'Blind pairs at `{{commit}}` ({{date}}), run by scour. Each area\'s directory holds its file',
      'list (`files.txt`), both reviewers\' findings (`A.md`, `B.md`), the matching (`match.json`), the fixer\'s',
      'report (`fix.md`) and the numbers below (`area.json`). The method is `docs/hardening.md`, "Blind pairs".',
      '',
      '"Read" is how many listed files each reviewer says it read. "Est." is Chapman\'s estimate of what the area held,',
      '"left" that less the distinct findings, and "last left" the previous pass\'s figure, which this pass tests.',
      '"New code" counts findings citing a file changed since that pass. "Commits" is what the fixer committed.',
      '"Weighted tokens" counts each kind of token at its price against an input token (`TOKEN_WEIGHTS` in scour\'s `src/usage.mjs`); "cost" is list price.',
      'One record per job is in `usage.jsonl`. The shas in `fix.md` are the fixer\'s, on its node; the same commits',
      'as applied here are `fixCommits` in `area.json`.',
    ],
    ledger: {
      path: 'docs/hardening.md',
      section: 'Record',
      row: ({ round, date, areas }) => {
        const found = areas.reduce((s, a) => s + a.distinct, 0);
        const fixed = areas.reduce((s, a) => s + a.patches, 0);
        const each = areas.map((a) => `${a.id} ${a.a}/${a.b}/${a.m}, ${a.chapman === undefined ? 'incomplete' : `est. ${a.chapman.toFixed(1)}`}`).join('; ');
        return `| ${date} | ${areas.map((a) => a.id).join(', ')} (audit round ${round}, nightly) | blind pairs | 0 | ${found} / ${fixed} commits | `
          + `Run by scour with one file list per area; raw lists in \`.scour/round-${round}/\`. A/B/shared and Chapman's estimate per area: ${each}. |`;
      },
    },
    trailer: 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>',
  },

  // Added to scour's own reviewer brief, which every agent gets.
  rules: {
    reviewer: [
      '`CLAUDE.md` has a traps table: read the `docs/traps/*.md` file for your area if it names one. `docs/unruled.md` lists',
      'calls already made, and a behavior ruled there is not a defect (search it; it is large). These are defects here too:',
      'a GPU resource leaked, precision lost far from the origin, a prototype-chain lookup on a user-keyed table, and a timer',
      'with a computed delay that bypasses `after`.',
    ].join('\n'),
  },

  // weasel's matcher and fixer briefs name its own rules (docs/unruled.md, changesets, checks:gate) outright; `caller`
  // is the one part of scour's reviewer brief it rules on differently.
  briefs: {
    caller: 'scripts/audit/briefs/caller.md',
    matcher: 'scripts/audit/briefs/matcher.md',
    fixer: 'scripts/audit/briefs/fixer.md',
  },

  // How the fixer brief's checks show in its stream: one vitest file, a package's lint, and `checks:gate`.
  checks: {
    tally: {
      test: String.raw`\bvitest run\b.*?\s([\w./@-]+\.test\.[cm]?[jt]sx?)\b`,
      testPath: String.raw`^(?!.*\.browser\.test\.).*\.test\.[cm]?[jt]sx?$`,
      lint: String.raw`\bnpm run(?: -s)? lint -w (?:@weasel-js\/)?([\w.-]+)`,
      lintOf: String.raw`${PACKAGES}([^/]+)\/`,
      final: String.raw`\bnpm run(?: -s)? checks:gate\b`,
    },
    // Every test file whose imports reach what the fixer changed, under the root config's projects: all but the checks
    // (`gate`) and the projects that need a browser, which run on a GUI node. Then the checks themselves, ci.yml's
    // typecheck, lint, `check:*` and `audit:*` (`scripts/ci-checks.gate.ts`, a vitest file whose tests are the
    // steps), so the fleet gate runs only tests (2026-11-22). Last, `check:unnameable` on the packages the changes are
    // in, built first: it reads `dist`, so it otherwise first ran at the gate's full build (2026-11-23).
    verify: {
      // In front of every verify command and the GUI probe, so the probe resolves libraries as the verify does.
      env: { CI: '1' },
      // The checks are skipped where the fixer's own `checks:gate`, the same checks, passed at this commit (2026-11-24).
      // `check:size` is advisory and no longer fails the verify (Mike, 2026-12-03).
      command: `WEASEL_RELATED_AS_SOURCE=1 ${VITEST} related --run --maxWorkers=4 ${['!gate', ...BROWSER_PROJECTS.map((p) => `!${p}`)].map((p) => `--project='${p}'`).join(' ')} {files} ${READS_EXPORTS.join(' ')}; s=$?; if [ -n "$VERIFY_PROVEN" ]; then echo "scour: checks:gate passed at this commit in the fixer's own run; not run again"; else ${CHECKS} || s=1; fi; npm run -s check:unnameable -- --build {files} || { echo "scour: failed step: check:unnameable"; s=1; }; exit $s`,
      // A repair of a failing verify: what failed and the tests its own changes reach, and of ci.yml's checks only those
      // that failed, by name. The landing's gate runs every check (Mike, 2026-12-22).
      repair: {
        command: `WEASEL_RELATED_AS_SOURCE=1 ${VITEST} related --run --maxWorkers=4 ${['!gate', ...BROWSER_PROJECTS.map((p) => `!${p}`)].map((p) => `--project='${p}'`).join(' ')} {files}; s=$?; case " {files} " in *" scripts/ci-checks.gate.ts "*) ${CHECKS} \${VERIFY_TESTS:+-t "$VERIFY_TESTS"} || s=1 ;; esac; exit $s`,
      },
      // A conflict repair's resolution: the tests reached from what it changed and the conflicting paths, and the
      // typecheck, which catches two sides that merge as text and not as types. The landing's gate runs the rest.
      conflict: {
        command: `WEASEL_RELATED_AS_SOURCE=1 ${VITEST} related --run --maxWorkers=4 ${['!gate', ...BROWSER_PROJECTS.map((p) => `!${p}`)].map((p) => `--project='${p}'`).join(' ')} {files}; s=$?; ${CHECKS} -t 'npm run typecheck$' || s=1; exit $s`,
      },
      // Whether a failing test file fails without the fixer's commits too: that file alone, not the checks and the
      // build after the tests (a 36-check gate and a build to ask about one test file, 2026-12-19). The gate's file
      // still runs its checks where it is the one failing.
      baseline: { command: `${VITEST} run --maxWorkers=4 ${BROWSER_PROJECTS.map((p) => `--project='!${p}'`).join(' ')} {files}` },
      gui: {
        // vitest 5's `list` has no `--related`; `--changed` takes the same files from git (2026-11-30).
        probe: `npx vitest list --filesOnly ${BROWSER_PROJECTS.map((p) => `--project='${p}'`).join(' ')} --changed {base}`,
        // No --maxWorkers: weasel sizes its browser projects to the node, and a cap here overrides that. Capped at 2,
        // 436 files took 242 s on teitou; uncapped, 122 s at 6 cores and 24 GB (2026-11-27). onto places by both.
        command: `WEASEL_RELATED_AS_SOURCE=1 ${VITEST} related --run ${BROWSER_PROJECTS.map((p) => `--project='${p}'`).join(' ')} {files}`,
      },
      timeoutMin: 30,
    },
    // Lint's safe fixes committed before a fixer's work is handed back, so a fixable finding (an import order) is fixed
    // rather than failed: biome from labkit, the one package it lints, on labkit's files; eslint on the rest.
    fixup: { command: FIXUP, message: 'apply the linters\' safe fixes' },
    // The checks once on the batch's tip, and on main's tip over a red result's failures, beside the last red gate's
    // test files outside the browser projects (and its browser ones in a GUI job beside it); the reporter prints the gate's `fleet-fail:` lines. The gate is then
    // told the checks ran (`test:fleet --no-checks`).
    preflight: {
      command: `env CI=1 npx vitest run --maxWorkers=4 --reporter=default --reporter=./scripts/vitest-fleet-fail.mjs ${BROWSER_PROJECTS.map((p) => `--project='!${p}'`).join(' ')} scripts/ci-checks.gate.ts {tests}`,
      // The last red gate's browser tests, at once on a GUI node.
      gui: {
        command: `env CI=1 npx vitest run --reporter=default --reporter=./scripts/vitest-fleet-fail.mjs ${BROWSER_PROJECTS.map((p) => `--project='${p}'`).join(' ')} {tests}`,
        project: '^(browser|forge-stories)',
      },
      gateArgs: ['--no-checks'],
      // A failed postbuild step, run alone on main's tip, so one main fails too is set aside (2026-12-05).
      steps: rerunStep,
      timeoutMin: 20,
    },
  },

  // `test:batch` checks the ref out into a throwaway worktree itself, so it runs from the main checkout.
  // Its two parallel runs: the tests, with unprefixed progress lines, and test:fleet:postbuild, prefixed `postbuild| `,
  // whose onto jobs are `postbuild-…`; each closes its log with `<script> passed|failed`.
  gate: {
    name: 'test:batch', command: ['npm', 'run', 'test:batch', '--', '{ref}'], cwd: 'root',
    progress: { tests: '', build: 'postbuild\\| ' },
    outcome: { tests: 'test:fleet', build: 'test:fleet:postbuild' },
    jobs: { build: '^postbuild-' },
    labels: { tests: 'fleet tests', build: 'postbuild' },
    failPrefix: 'fleet-fail:',
    failRun: { build: 'postbuild' },
    // What `test:fleet` prints as it gives up on a placement (too loaded, or vitest crashed), and for each file that timed
    // out and then passed alone: neither's failures are the branch's (docs/fleet.md).
    voided: String.raw`^fleet-test: .*; (?:placing the run again|the run was already placed again)`,
    passedAlone: String.raw`^(?:browser\| )?weasel: load-failure (\S+)`,
    blame: blameStep,
  },

  setup: {
    prelude: NVM,
    install: { lockfile: 'package-lock.json', command: 'npm ci --no-audit --no-fund' },
    worktree: 'node scripts/link-workspaces.mjs',
  },

  runner: 'onto',
  // onto places each job on whichever node has room as it starts; what a node takes is its own onto policy (orochi,
  // this Mac, refuses `kind:fix` and is weighted low, and onto holds no job there while someone is using it).
  concurrency: { review: 18, fix: 18 },

  claude: {
    configDir: '~/.claude-msb',
    timeoutMin: 45,
  },

  areasPerRound: 8,
  budget: { review: 8, match: 1, fix: 15, areaCapUsd: 10, areaGuessUsd: 10 },
  schedule: { startAt: '23:00', stopAt: '07:00' },
  // Local mode: the brief runs the whole gate through {{onFleet}}; run bare, several fixers' gates pegged this machine.
  local: { fleetOnly: ['npm run checks:gate'] },

  // Scour cuts each area past its arm's target into parts; the arms measure which size finds the most per dollar
  // (docs/scour.md "Subareas", Mike 2026-11-28). Rounds read the partition alone.
  // A defect a delve keeps finding holds its area for a fix by hand in batches, not a spot fix run (Mike 2026-11-30).
  saturate: { landRepair: 'capstone', subareas: { arms: [1000, 1600, 2600, null] }, verifyPool: { hold: 600, lanes: 2 }, spotFix: 'hand', handFixes: { branch: 'inline-spot-fixes', merges: 'inline[ -]spot[ -]fix', per: 12 } },

  sweep,
  icons,
};

// Local mode keeps the fleet gate: only model calls need to stay on this machine.
export default config;
