# The fleet

How branch and `main` runs on the fleet work, past the rules in `CLAUDE.md` ("Worktrees and the
fleet"). For anyone running or reading a fleet job.

**On a branch, a fleet run tests only what the branch reaches.** A test file runs when a changed path
holds something it uses by imported name (`scripts/lib/test-deps.mjs`): `import { hasStroke } from
'@weasel-js/core'` depends on the barrels it passes through and the module defining `hasStroke`, not on
the rest of the barrel. A namespace import, a bare `import '…'`, a literal `import()` and anything not
read statically keep the whole module. Over 14 fix commits this picks 5,667 test files where following
whole imports picked 15,762 (`scripts/bench-test-select.runs.jsonl`). The gate runs all but the slow checks whose inputs the branch leaves alone
(below); `main` and a bare commit run everything, and so does `--full`. A change to a root manifest or
tsconfig, a setup file, or anything `vitest.config.ts` loads runs everything too — `TRIGGERS` in
`scripts/lib/fleet-triggers.mjs`, whose test fails on a file the config loads that no glob there covers
and no test imports, and on a file a glob there covers that nothing loads. A plugin only a dev server
or a build loads, and any test file, select only the tests that import them. A test that lists or globs
the tree instead of importing it, such as ui's check that only quarantined modules name an `UNSTABLE_`
API, runs on every branch (`TREE_READERS` beside the triggers, held to the tree by the same test). A trigger one package owns — its `package.json`, a `tsconfig`, its vite or vitest
config — runs that package's tests and its dependents' instead (`SCOPED` beside it), and so does a lockfile
change that touches only workspace entries, such as a version bump; one that changes an external
package runs everything. A file read at build time rather than imported,
such as an icon definition a plugin generates from, selects nothing on a branch or in a batch run,
which selects the same way; only CI's run of every project on the push to `main` (`.github/workflows/ci.yml`)
catches it. Add such a path to `TRIGGERS` once it has slipped through.
A changed path is one the branch adds to local `main`, or to `origin/main` when that is newer: the
node builds on the pushed merge-base, but unpushed `main` commits are not the branch's changes.
`--since <ref>` selects from what the branch adds past `<ref>` instead, for a branch stacked on one
whose own run was green.

**A file that already passed under the same fingerprint is skipped, on any branch and on `main`.** The
pass ledger (`scripts/lib/test-ledger.mjs`) records each test file a fleet run passed, under a hash of
everything the pass rests on: every file it depends on by name, the triggers, the manifests and configs of
each workspace it reaches, and the lockfile's external packages (`scripts/lib/test-fingerprint.mjs`). It
lives on the controller in `~/.cache/weasel-test-ledger/` (`WEASEL_LEDGER_DIR` moves it), one file per
ISO week, and each run prunes weeks older than two. Only a run part that held its tree from start to end
records passes. `--no-ledger` runs the ledger's files too, `--full` runs everything, and both still record;
`--dry` prints the files a run would send and runs nothing. Files the tracing is known to miss go in
`scripts/fleet-always.json` with a reason, and run every time.

**GitHub CI's full run of `main` is the safety net; there is no daily fleet run (ruled 2026-11-30).**
Each `test:fleet` reads CI's latest finished run of `main` once per run id (`scripts/lib/ci-misses.mjs`).
A jsdom or node file that failed there while the ledger held a pass for it under the same fingerprint is a
miss: the run prints it and sends it every time until someone moves it to `scripts/fleet-always.json`. CI's
browser, story, smoke and e2e steps don't count, since GitHub's runners fail those for reasons of their own.

**Every failure prints one `fleet-fail:` line the moment it happens**, on a line of its own, once, while
the run goes on: `fleet-fail: <project> <file> :: <test name>` for a test (a browser instance's project
reads `browser:chromium`), `fleet-fail: <project> <file> :: (file)` for a file that failed with no
failing test, such as one that did not load, `fleet-fail: gate <npm script>` for a gate check, and
`fleet-fail: postbuild <step>` for a postbuild step. Point a Monitor at `fleet-fail:` in the run's log
and start on the first one; the summary at the end lists the same failures. `scripts/vitest-fleet-fail.mjs`
prints the test ones.

**Draw is served from `.claude/worktrees/view`, a detached checkout of `main`**, so edits to the
main checkout don't reload the browser tab mid-session. A local `pre-push` hook runs
`scripts/advance-view.mjs` on every push to `main`, moving it to the pushed commit (and running
`npm ci` and restarting draw when the lockfile changed); `npm run view:advance` does the same by hand.

**`npm run dev:fleet -- draw forge` serves dev servers from a fleet node instead of this machine.**
It installs into one scratch tree there (`weasel-dev`), runs the apps as an onto service, prints each
address, and syncs every edit made here until Ctrl-C stops the servers; `--drop` removes the tree. Drive
it headless from here with chrome-devtools or Playwright by the printed IP: headless Chrome resolves no
`.local` names. `DRAW_E2E_URL=http://<ip>:33452 npm run test:e2e:draw` runs draw's e2e suite against it.

**The visual baselines are CI's Linux captures, and every fleet node is a Mac.** Anything a page
draws per platform differs on a node: menus print shortcuts as `⌘⇧D` on a Mac and `Ctrl+Shift+D` on
Linux, which failed `hud-context-menu` on studio and teitou alike by 3.84% and 4.64% until its spec
called `reportLinuxPlatform` (`tests/visual/diff.ts`) (2026-11-03). A spec whose demo shows shortcuts
calls it before `goto`.

**A typecheck sent by hand with `onto do` can read the node's own `~/src/weasel` instead of the branch.** Where a node
has alpo linking weasel or blits to its checkouts, the setup build writes those paths into
`node_modules/@msb235/alpo/dist/tsconfig.json`, and tsc then reports thousands of missing exports (TS2305) that do
exist. `CI=1` on the typecheck does not undo it, since only a vite or vitest start rewrites the file. On 2026-12-24
teitou and msb-uai did this and studio and keiei did not. Look for `/src/weasel/packages` in that file first.

**A vitest run sent with `onto do` takes the libraries npm installed, as the suite does.** Until 2026-12-31 only the
suite set `CI`, so such a run was served the node's own `~/src/windease` and `~/src/blits`: windease 2.1.0 on teitou and
2.4.0 on msb-uai, where weasel installs 3.0.0. One forge test failed on teitou alone for it. The vitest configs set `CI`
themselves in an onto job now; `CI=0` in the job's command keeps the checkouts.

**keiei takes no weasel jobs** (`onto set keiei --refuse repo:orochi235/weasel`, 2026-10-29). With 24 GB
and 7–11 GB of swap it failed forge's timeline test in five full runs on 2026-10-20, where the other nodes
pass it in 20–44 s. `onto set keiei --allow repo:orochi235/weasel` takes it back.

**The fleet also runs the `gate` project**: the typecheck, lint, and `check:*` steps CI runs,
read from `ci.yml` by `scripts/ci-checks.gate.ts`, each as a test. CI only runs on a push, so
this is what says a commit would fail there. `test:fleet` runs it with everything else, so read its
results from that log. It runs typecheck, lint and every check at once, so it runs only inside a
fleet run. `npm run checks:gate` runs the same list, read the same way, outside vitest, for a job
already on a fleet node (a skulk fixer); it skips nothing for an unchanged input.

**`npm run test:fleet -- HEAD --tests <name>…` runs those names alone**, each as a `fleet-fail:` line prints it: a test
file, or a gate check by its npm script. It ignores the pass ledger, and refuses a name that is neither. `onto promote`
retests a red tip's failures with it (`.onto/promote`). Its checkout is outside this one and starts each command with no install, so each
first borrows the main checkout's with `scripts/link-workspaces.mjs`.

**On a branch run the gate skips `check:needs`, `check:first-publish`,
`audit:jsdoc` and `check:test-projects` when the branch changes none of the paths each reads**,
listed in `scripts/lib/gate-inputs.mjs`; the log shows each as skipped, with a `gate: skipped` line
saying why. A change to ci.yml, the gate, `scripts/lib/`, the root manifest, the lockfile or a tsconfig runs
them all. `check:test-projects` asks only whether the branch adds or deletes a test file, since an
edit to one cannot change which project collects it. A script that starts reading a new path needs
that path added there, or a branch changing only it will skip the check; CI still runs it on every
pull request and push to `main`.

**Typecheck keeps its build info between runs.** `.tsbuildinfo/` is ignored, so onto's sync leaves
it in the node's tree, and tsc rechecks only files whose content, or whose imports' exported types,
changed; it keys on content, never mtime (`scripts/typecheck-incremental.test.ts`). A branch run
keeps its own copy (`.tsbuildinfo/branch--<name>--*`), started from main's and pruned after a week
of disuse, so that rerunning a branch rechecks only its new edits rather than whatever the node ran
last. `scripts/typecheck.mjs` swaps that copy into the path the tsconfig names for the run and puts
main's back after: tsc records its build info path and reads one written under another as none.

An edit to an export that most of the repo imports costs as much as no build info, or more: on
teitou on 2026-10-29 the two programs took 36 s together with no build info and the node idle, 6 s
with nothing changed, and 94 s after one export was added to `@weasel-js/core`'s index with 7–13 of
its cores busy (`scripts/bench-typecheck.runs.jsonl`). `npm run typecheck` runs the two at once.

**`npm run sweep:controls -- [--only id,id]` runs the control sweep on a node with a browser** (`onto do --gui`, in
whichever pooled tree onto picks): it operates every demo control and lists each that changes nothing. A nightly
audit runs it only when started with `--sweep`; how it judges a control is in skulkr's README, "A sweep".

**The gate stops at ci.yml's first build; `npm run test:fleet:postbuild -- <ref>` runs the rest.**
From a clean `npm ci` it runs that build and every ci.yml step after it — the manifest, tree-shake
and React-free checks, both consumer smokes, the site builds, draw's e2e suite — reading the list from ci.yml through
`scripts/lib/ci-steps.mjs`, as the gate does. It builds in a pooled tree no test job holds, so no
test run shares its `dist`. It took 3.4–5.0 min wall on 2026-10-21.

**A batch runs `npm run test:batch -- <ref>`**: `test:fleet` and `test:fleet:postbuild` at once, the
postbuild alongside, with one exit status and a closing `test-batch:`
line naming which failed. Either failing stops the other, onto jobs included. The status is 0 when both pass, 75 or 70
(below) when nothing in it failed any other way, and 1 otherwise.

**A scour fix branch lands on `npm run test:landing -- <ref>`** (`land.narrow` in `.skulkr/config.mjs`): `test:fleet`, and
`check:unnameable` over the packages the branch changes, as two jobs at once. Neither stops the other, so a refused landing names
everything it failed. Its statuses are `test:batch`'s. The rest of the postbuild waits for `onto promote`, which tests `main` whole
each hour, moves `stable`, and runs `npm run push-stable`: `stable` goes to origin's `main` by fast-forward, so what is
pushed has passed. Where origin's `main` holds commits `stable` lacks, such as a version bump, it pushes nothing and fails until
`main` has merged them and passed again. `npm run stable-checkout` then moves `.worktrees/stable` there, the
checkout an app should name to alpo (`"repo": "~/src/weasel/.worktrees/stable"`) to follow weasel without breaking when `main` does.

**A rerun starts with what failed last time, and stops if it fails again (2026-11-20).** `test:fleet` keeps each
branch's failed test files in the repository's common git directory (`scripts/lib/fleet-first.mjs`) and lists them in
the next run's tree marker. There the sequencer (`scripts/vitest-first-sequencer.mjs`) runs them first, and the
`fleet-fail` reporter cancels the run the moment one fails again, printing one `fleet-abort:` line; the other half's job
is stopped with it. A passing run clears the branch's list. A file that is red on `main` too aborts every rerun of the
branch the same way; clear the list by hand
(`node --input-type=module -e 'import {recordFailed} from "./scripts/lib/fleet-first.mjs"; recordFailed(process.cwd(), "<branch>", [])'`).

A run stopped short (below) leaves the list as it was, and a file whose rerun alone passed is not put on it. A listed file
that only times out again does not abort: its rerun decides.

**A run whose node was too loaded to trust, or whose vitest crashed, is stopped and placed again, once.** Neither says
anything of the commit. Either way the other vitest process or job is stopped, naming why; nothing is rerun on that
node; the part records no passes; and `test:fleet` prints `fleet-test: <why>; placing the run again (once)`. onto picks the
second placement. There are two in all, whatever stopped each, and stopping a second time is the run's exit status.

| Exit | What happened | The line that says so |
|---|---|---|
| 75 | an eleventh test timed out, and vitest was cancelled (`scripts/vitest-timeout-retries.ts`) | `weasel: too-loaded: …` |
| 70 | a vitest process died by a signal nobody sent it (`scripts/lib/overlap-verdict.mjs`) | `weasel: vitest-crashed: <signal> in <part>` |

A part's 75 or 70 is the run's status even where the other part had failed. onto exits 75 too, for a job its node lost;
the run is placed again then as well, and with no `too-loaded` line the reason says only that the part exited 75.

**Only `scripts/vitest-overlap.mjs` contains and reruns a timeout; any other vitest retries it.** `test:fleet`, `npm test`,
and `npm run test:browser` go through that launcher, which sets `WEASEL_RERUNS=1` on each vitest it spawns: a timeout there
fails the rest of its file, and the file runs again whole, alone (`docs/traps/testing.md`). CI, skulkr's verifies, and
every other `test:*` script call vitest directly. There a timed-out test is retried once in its worker, and more than ten
timeouts fail the run at its end with 1, never 75.

**A test that fails under load goes on record.** `test:fleet` appends each `weasel: load-failure` line to
`~/.local/state/weasel/load-failures.jsonl` (`$WEASEL_LOAD_RECORD`), with the commit and branch. A test there at three
commits or more is a repeat offender: `npm run load-failures` lists them, and `npm run load-failures -- --todo
<checkout>` files each one that checkout's `docs/TODO.md` does not name yet, committing that file alone. Filing a test,
or finding it named there already, starts its count again, so an entry retired after a fix is not filed again from old
failures. Run by `onto promote`,
with `ONTO_PROMOTE_LOAD` and `ONTO_PROMOTE_TESTED` set, it first records each of those test paths at that commit.

**onto places every part, and picks its tree.** The browser project runs as its own job (suite scope `browser`)
beside a job running the rest (scope `full-rest` or `branch-rest`), and the postbuild as a third; no part is pinned to a
node or names a tree (2026-11-20). A job with no `--in` runs in one of onto's pooled trees, `weasel-wt1` to `weasel-wt6`
on each node, and onto refuses an `--in` naming a tree the node lacks: an ad hoc tree is made on purpose with
`onto sync --in`, as `dev:fleet` makes `weasel-dev`. Only a `--spread` run stays on the plain `weasel` tree. A part bound at launch to the node that looked best then waited hours there once that node filled,
while others sat idle. The browser part's lines in the log start `browser| `; `WEASEL_FLEET_SPLIT=0`, or naming a node,
keeps the suite one job. On 2026-11-19 the same 415 browser files took 746 s on an idle teitou and 1,239 s on one
someone was using: an idle-GPU node is faster, but only onto can wait for one fairly, and `onto test` has no `--gui`
placement hint yet.
