/**
 * A vitest reporter printing one `fleet-fail:` line the moment a test fails, so a session watching a
 * fleet run's log can start on the first failure while the rest still run (format: docs/fleet.md).
 * A gate check prints as `fleet-fail: gate <npm script>`; a file that fails with no failing test,
 * such as one that does not load, as `<project> <file> :: (file)`.
 *
 * A file the tree's marker lists as failing last run (`scripts/lib/fleet-first.mjs`) that fails again
 * cancels the run, with one `fleet-abort:` line: the rerun has already said what it would. Failing again only by a
 * timeout does not, where `scripts/vitest-overlap.mjs` will run the file again alone and take that verdict.
 *
 * At the end it prints `fleet-pass:` lines naming each file that passed under every project it ran in,
 * for `test:fleet` to record in the pass ledger.
 */
import { relative } from 'node:path';
import { firstInTree } from './lib/fleet-first.mjs';
import { LAST_RUN_ENV, onlyTimedOut, RERUNS_ENV } from './lib/load-reruns.mjs';

/** A project as one word: a browser instance's, `browser (chromium)`, prints as `browser:chromium`. */
const projectWord = (name) => name.replace(/ \(([^)]+)\)/g, ':$1').replace(/\s+/g, '-');

/** The line for one failure. */
export const failLine = (name, file, test) => {
  const project = projectWord(name);
  if (project === 'gate' && test?.startsWith('npm run ')) return `fleet-fail: gate ${test.slice('npm run '.length)}`;
  return `fleet-fail: ${project} ${file} :: ${test ?? '(file)'}`;
};

const PASS_LINE_FILES = 40;

/** The line naming files that passed under `name`, which `test:fleet` records in the pass ledger (`scripts/lib/fleet-passes.mjs`). */
export const passLine = (name, files) => `fleet-pass: ${projectWord(name)} ${files.join(' ')}`;

export default class FleetFailReporter {
  seen = new Set();
  root = process.cwd();
  failedIn = new Set();
  first = new Set();
  aborted = false;
  timeoutsRerun = false;

  onInit(vitest) {
    this.vitest = vitest;
    this.root = vitest.config.root;
    this.first = new Set(firstInTree(this.root));
    this.timeoutsRerun = process.env[RERUNS_ENV] === '1' && process.env[LAST_RUN_ENV] !== '1';
  }

  /** Cancels the run when `file`, which failed last run too, has failed again, unless its rerun is to decide these `errors`. */
  abortOn(file, errors) {
    if (this.aborted || !this.first.has(file)) return;
    if (this.timeoutsRerun && onlyTimedOut(errors)) return;
    this.aborted = true;
    process.stdout.write(`\nfleet-abort: ${file} failed again, as it did in this branch's last run; stopping the rest\n`);
    void this.vitest?.cancelCurrentRun('test-failure');
  }

  print(line) {
    if (this.seen.has(line)) return;
    this.seen.add(line);
    // On a line of its own, even after a reporter that left one open.
    process.stdout.write(`\n${line}\n`);
  }

  onTestCaseResult(testCase) {
    if (testCase.result().state !== 'failed') return;
    const file = relative(this.root, testCase.module.moduleId);
    this.failedIn.add(testCase.module.moduleId);
    this.print(failLine(testCase.project.name, file, testCase.fullName));
    this.abortOn(file, testCase.result().errors);
  }

  /** Per file, the projects it passed under, or null once it failed or skipped under any. */
  outcomes = new Map();

  noteOutcome(testModule) {
    const file = relative(this.root, testModule.moduleId);
    const passed = testModule.state() === 'passed';
    const had = this.outcomes.get(file);
    if (had === null) return;
    if (!passed) this.outcomes.set(file, null);
    else this.outcomes.set(file, [...(had ?? []), projectWord(testModule.project.name)]);
  }

  /** The `fleet-pass:` lines, a few files to a line, for each file that passed under every project it ran in. */
  onTestRunEnd() {
    const byProject = new Map();
    for (const [file, projects] of this.outcomes) {
      for (const project of projects ?? []) byProject.set(project, [...(byProject.get(project) ?? []), file]);
    }
    for (const [project, files] of byProject) {
      for (let i = 0; i < files.length; i += PASS_LINE_FILES) {
        process.stdout.write(`\n${passLine(project, files.slice(i, i + PASS_LINE_FILES))}\n`);
      }
    }
  }

  onTestModuleEnd(testModule) {
    this.noteOutcome(testModule);
    if (testModule.state() !== 'failed' || this.failedIn.has(testModule.moduleId)) return;
    const file = relative(this.root, testModule.moduleId);
    this.print(failLine(testModule.project.name, file));
    // A hook's error is on the file or on its `describe`.
    this.abortOn(file, [testModule, ...testModule.children.allSuites()].flatMap((s) => [...s.errors()]));
  }
}
