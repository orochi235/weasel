# Handoff: weasel main

For the session picking this up: what is in flight and what has no other home. Open work is
`docs/TODO.md`. Calls made without a ruling are `docs/unruled.md`. Decisions and traps from finished arcs are
`docs/retained.md`.

## Merging weasel by hand (2026-12-25, msb account): the eighteenth batch landed, the nineteenth is in its last full run, the twentieth is open, start here

Mike, word for word:

- 2026-12-24 ~22:40 "kill the merge drain for weasel and just do the merges manually, starting with the current worktree"
- ~22:55 "make sure the ledgers get updated too"
- 2026-12-25 ~00:06 "y", to pushing `main` once the second batch landed. That is pushed.
- 08:59 "push", said in the "Push and resume" session: `main` is pushed through 1dcc9039da, the third to fifteenth batches. It does not cover the sixteenth or later.
- ~00:35 "keep things flowing"

**The number this moves:** scour branches not on `main`, `git branch --no-merged main | grep -c ' scour17'`: 27 before the fifth batch, 7 after the tenth,
7 after the eleventh,
8 after the twelfth, 7 after the thirteenth, 7 after the fourteenth, 11 after the fifteenth, 8 after the sixteenth, 7 after the seventeenth, and 10 after the eighteenth (six of them guided branches still being fixed or in the nineteenth). 1705's old `-b1` and `-b2` never merge.

**On `main`, pushed through the fifteenth but not past it:** the third batch (5cbec00955), the fourth (efb3dfa199), the fifth (31f27442fa), the sixth (2a0c3e1a43), the seventh (896348efd3: 1764 and
1768), the eighth (aa48514a83: 1769, 1770, and 1771), the ninth (e44b553343: 1772 and 1774), the tenth (24f7c10298: 1773 and 1776), the eleventh (7cb3b33019: 1775 and 1778), the twelfth (f9aacbce67: 1777 and 1779), the thirteenth (ad2e2c674a: 1780 and 1781), the fourteenth (3ae3ec4fde: 1782 and 1783), the fifteenth (1dcc9039da: 1784 and 1785), the sixteenth (e2e249087c: 1786, 1763, 1789, and 1787), the seventeenth (1aa903fff8: 1791), and the eighteenth (d1af4b5903: 1793, 1794, and 1792), all with ledgers recorded. The seventh's full run found nine failures, all from 1764, fixed in 22dedc328f and 11ff2cb4b6 and confirmed green at 4d75f9bf0a.

**Waiting on Mike:** whether to push `main` past the fifteenth, 1786's stroke.markers D7, 1796's text-dom.overlay D14, and 1797's labkit.canvas.camera D38 (each asks one question), whether to kill the stray `yes` on studio (pid 62226), 1770's D13 (should draw-style XML warn that a header band and its dividers are lost,
draw them, or stay silent as DOT and Mermaid do), and the departures from rulings in `docs/unruled.md`: 1751 D33, 1757 D27 and D22, 1758 D24 (asks Mike outright),
1759 D4 and D20, 1762's two, 1773's D43 and F32, 1783's (react.testing D20 paints in the same frame, ui-input D12 has `at(1)` return the end as given, and ui-input D15), 1786's (D10 and D3), and 1789's D17 and D10 (unstyled sequence fragments stay solid, 1 unit wide, since the theme's container style is dashed and the ruling taken literally would dash every fragment). 1786 also asks one question, stroke.markers D7: where a fixed-orient head with an inset should sit. 1775's scene recording costs more on a no-op `update(data)` over 300 nodes, 0.374 to 0.743 ms (runs in
`tests/perf/recorded/scene-samevalue-2026-12-25/`), argued in its changeset as the price of comparing correctly: tell him when it lands.

**Eighteenth batch:** landed at d1af4b5903, ledgers in f1b6067684. Its full run failed on `scripts/lib/fleet-triggers.test.ts` alone (plus a timeout): the test read `git ls-files`, and a node's index still named the file 1793 deleted. fd0e41a1e4 skips files that are gone. Any batch that deletes a trigger file would have met it.

**Nineteenth batch:** `batch/2026-12-25-hand19`, in `.worktrees/batch-2026-12-25-hand19`, closed, its tip 27c39a676c. It holds 1790 (plot.pie, 15c61a6008, 18 fixed), 1796 (text.runs, bidi, and text-dom.overlay, 9350ec9a71, 20 fixed; overlay D14 is asked, not fixed), 1795 (tiles, export, and pdf.fonts, 0af2cb04ce, 36 fixed), and 1798 (devtools-extension and guide-stoat, 6a5862b513, 28 fixed), with `main` through the eighteenth merged in at 549d92ad56.
1790's preflight was green but for `readOnlyGate.test.ts`, which its new `Scene.childrenVersion` was missing from. That method also stood still when a child derived from a node elsewhere, or when a child hugging its own children changed. 295dbfbca4 and 5576ddd8d7 fix both, in the new `childrenVersions.ts`, with a property test that fails on 1790's version.
The first fix cost 5 to 6 ms a read at 40,000 children when a plot was dragged beside any derived node; the second looks those nodes up instead. Runs and medians are in `tests/perf/recorded/children-version-2026-12-25/`: that read is back to under 0.01 ms.
1795 departs from the ruling on pdf.fonts D21, D23, and D26: `replay.ts` already keyed drops by place, so the fixer kept it. Checked, and sound.
Its preflight was green. The first full run, at 2c77a57b8c, passed the post-build half (`$S/hand19-postbuild.exit` is 0) and failed two of 34,288 tests in the other (log kept as `$S/hand19-full.run1.log`). `vite-aliases.test.ts` timed out twice on the busy node: it reads the whole source tree, and so does `typedoc/headerComments.test.mjs`, so both have 30 seconds now (913ed715a6).
`kitActionParams.test.tsx` found the devtools handshake timeout, which 1798 moved into `page/protocol.ts`, on no allowlist (27c39a676c). Both pass alone. Since the post-build half only test files changed, so it stands.
**Next:** the full half is rerunning detached on msb-uai at 27c39a676c (`$S/hand19-full.log`, `.exit`); the pass ledger cuts it to about 200 files plus the gate. Watch it with `$S/watch.sh $S half19.sh hand19-full`. Exit 0 and "the tree held": from the main checkout on `main`, `git merge --no-ff -F $S/land19.txt batch/2026-12-25-hand19`, then `node $S/record.mjs $S/ledger-bak 1790 1796 1795 1798` to preview and with `--write` to save, then `skulkr scour land --hand --dry --tenant weasel`, then without `--dry` in the background
(two to three minutes; commit nothing to `main` until it ends), then remove the worktree and branch, and tell the fix-drive session. The record must leave 1796's overlay D14 as asked, not fixed.

**Twentieth batch:** `batch/2026-12-25-hand20`, in `.worktrees/batch-2026-12-25-hand20`, open at ef8e7df25a with 1797 (labkit.annotations.part2, 33c217d04b, 17 fixed; D33 and D34 were already fixed, and D38 is asked). Its gate, 5 property tests, and 39 browser tests passed on keiei; the jsdom job (93 files) is still there (`$S/hand20-jsdom.sum` and `.exit`, then `$S/pre20all.done`). 1799 joins it when green.
1797 leaves one design change unmeasured: labkit's target tracking keeps a `MutationObserver` on while any target is declared, and its callback scans only added subtrees. The scripts are the nineteenth's with `20` in the name, and `$S/land20.txt` names only 1797 so far.
The calls come from the "Weasel skulkr guided fix drives" session (pid 37300, `uds:/tmp/cc-socks/37300.sock`; an older idle session, 33028, has the same name, so answer the address its messages come from). 1790, 1796, 1795, 1798, and 1797 are frozen there until it hears they landed.

**The preflight and full-run scripts:** `$S/pre19.sh` runs one preflight job and `$S/startpre19.sh` all four detached: give it `BASE`, and `EXTRA` with
the tests in other packages that use what the branch changed, since all of 1784's failures were in files its fixer never ran. Keep `EXTRA` to direct users of what changed: a loose search for 1792 matched 1,206 files. To rerun a full half alone, copy `$S/start-full18.sh`; `FULL_NODE` and `POST_NODE` choose the nodes.

**studio was slow on 2026-12-25:** the last full runs of the fifteenth and sixteenth failed only by timeouts there (3 and 9 tests), and every one passed alone and on the rerun. It had 8.6 GB in swap, Spotlight was indexing, onto was upgrading itself, and a stray `yes` (pid 62226), left by a Claude session on 2026-11-21, still takes a whole core; killing it is Mike's call. Look at a node's load and swap before sending a full half to it. The seventeenth's full half went to msb-uai instead and passed the first time, 27,101 tests in about 13 minutes.
- 1783 met `main` in `useLayerGesture.ts` and `segmentSweep.tsx`, and the merge kept `main`'s side of both: it already passes on an explicit `undefined`, and its sweep puts back only the segments it changed after a reorder.
- 1784 left one cost unmeasured: `resamplePath.enabled` now computes the resample on each enabled check.
- 1781's keyframe path costs 2.7 to 3.7 times what it did, at worst 0.13 ms per pointer move (runs in `tests/perf/recorded/keyframe-path-1781-2026-12-25/`). Most of the hit test's share is probably
  `keyframeHitAt` rebuilding its segments on every call; the guided session has caching them pinned for the next CurveEditor pool.

S = `/private/tmp/claude-501/s/454743705953/scratchpad/`, which holds each batch's scripts, the newest ending in 20.
`$S/mergeall19.sh <branch>@<10-digit sha>...`, run in the batch worktree, merges pinned tips; `$S/half19.sh <name> <command...>` runs a command there with `$S/<name>.log` and `.exit`;
`$S/pre19.sh <gen|gate|jsdom|browser|pbt>` runs its preflight on the fleet, each on a node of its own (`jsdom` skips the property suites, so run `pbt` when one changed); `NODE="--node studio" $S/r19.sh <name> <expect> <dir> <command>` runs one fleet job, on a named node if given, and prints its failures;
`$S/start-halves19.sh` starts both halves detached; `$S/watch.sh $S half19.sh hand19-full hand19-postbuild`, under a Monitor, prints each new failure and then the exits. Read a job's `.exit` file, never the exit code of a script or a `grep` that ran after it. For the
next batch, copy them with `sed s/hand20/hand21/g`. `checks:gate` goes to studio or keiei (`GATE_NODE=studio $S/pre19.sh gate`; four minutes on either when idle), after a vitest start: four of its checks read stale packages on any node without `CI=1`, so run the gate with it. Run the property and browser jobs on keiei (`PBT_NODE`, `JSDOM_NODE`, and `BROWSER_NODE` choose): studio would not admit a browser job beside its render service. The full half goes the other way: on keiei it ran at 25 tests a second, and on teitou
(`npm run test:fleet -- HEAD --node teitou`) the whole of it, 27,447 tests, took 5.6 minutes; studio took about 17 for 43,398. `BASE=<sha>` limits `pre19.sh`'s jsdom, browser, and pbt jobs to what changed since that commit, and `EXTRA="<files>"` adds test files to the first two. `check:unnameable` runs only in the post-build half, so a type declared but not exported shows up there first.
A batch worktree has no install, so no vitest runs in it here: send even one file to the fleet with `r19.sh`, but not to a node a run of the batch is on, since it ships the working tree. An `index.lock` that is empty, minutes old, and held by no process (`lsof`) was left by a killed git and can be removed.

**For the report to Mike, the breaking changes a release would carry:** `LodSkips.rungOf` names every rung but full (1767, on `main`); `ViewMarkerHost.canSetAim` is required
(1764), and `TimeScale.tickUnit` is required, a backward or fractional packet field throws, and a gantt date-format change that would lose information is refused (1768), both on `main`
since the seventh; three from 1770, each refusing input that used to import: sequence metadata that isn't `key: value` pairs, text after `sequenceDiagram` that isn't a
statement, and an xychart list that leaves a quote open; two from 1769: `SCORE_CUES` and
`SCORE_MODES` are frozen, and `engine.stream` throws on a `crossOrigin` given with a media element; and one from 1771: `panelKey` answers differently for ids holding `:`, with no migration of
stored panels; one from 1772: a number typed past an `endless` end stays finite, and readouts commit once typing pauses; and two from 1774: a lens sample names the document its point is in, and
`LensRegionProps` takes `render` or `sceneView`, never both. 1776, in the tenth, added five: `createViewportLayer` requires `data` when the canvas's data type isn't one its layers draw, `AimRect` is axis-aligned, the surface publishing a shared pointer no longer
follows listener order, `pageShown` answers the fitted page first, and `dropRegion` gets a turned container's upright bounds. One from 1773: `LabOver.set` must have updated `values`
by the commit its call lands in, and a store that lands later reads its old value until then. 1778, on `main` since the eleventh, adds two: a grid `Sequence` refuses `caption` and `layout` in its types, and a `ReorderHandle` whose
ancestor moves it advertises those keys only when told through `ancestorNudges`. 1775, also on `main` since the eleventh, adds six, by changeset name: `path-motion-needs-descriptor`,
`show-data-field-reads-node`, `momentum-sparse-sample-throw`, `history-journal-resume-journal`, `scene-batch-refuses-stack-steps`, and `scene-untracked-refuses-record-entry`. 1777, on `main` since the twelfth, adds three: `diagram-layout-pin-list-or-set`,
`diagram-generated-loop-stop`, and `diagram-route-edit-drops-stale-route`. 1781 and 1780, on `main` since the thirteenth, add five: `set-curve-op-coalesces-per-curve`, `token-panel-scale-input-carries-steps`,
`token-panel-shadow-by-browser`, `button-icon-only-refuses-labeled-options`, and `dom-button-measure-refuses-sizing-style`; and 1782 and 1783, on `main` since the fourteenth, add five: `debug-override-follows-url`, `edit-cancel-explicit-undefined`,
`grid-key-null-when-focus-stays`, `kit-setting-path-no-dotted-keys`, and `sweep-step-lands-on-end`; and 1784, on `main` since the fifteenth, adds `scalebar-reports-places` and `spacing-hints-readout-per-canvas`, and 1785, with it, two more (`isCharacterChrome` no longer claims unrelated menus, and text's `supersededKeys` replaces `supersededKey`); and the sixteenth's four, on `main`, add eight: 1786's `scaled-dash-widened-type` (`scaledDash` returns the new `ScaledDash<T>`), 1789's `diagram-sequence-create-after-use`,
`diagram-sequence-destroyed-by-all`, `diagram-sequence-side-note-one`, and `diagram-sequence-step-ids-unique`, and 1787's `audio-delay-feedback-float32`, `clock-handle-step-readonly`, and `clock-mix-ownership-check`; and 1791, on `main` since the seventeenth, adds six: `measure-ends-strict`, `measure-hit-on-screen`, `quantity-grouped-exponent`, `quantity-instant-earlier-repeat`, `quantity-instant-fields-union`, and `quantity-retag-withinfinity-types`; and on `main` since the eighteenth, 1794 adds ten (`cursor-D44-scour1794`, `cursor-D45-scour1794`, `cursor-D46-scour1794`, `cursor-D49-scour1794`, `cursor-D50-scour1794`,
`icons-namespace-checked-empty`, `icons-scope-empty-tables`, `menu-disabled-number-cannot-step`, `menu-on-carry-by-key`, and `menu-rtl-neither-side`) and 1792 three (`tool-reflection-routed-entries`, `tools-api-hotkey-stack`, and `ui-logic-layout-label-text`); 1793 has none; and in the nineteenth, 1790 adds three (`scene-update-refuses-no-data`, `radar-short-curve-stays-short`, and a group's box drawn under its rungs) and 1796 and 1795 several each, across bidi, text, export, pdf, font, core, and tiles; and in the twentieth, 1797 several in labkit's annotations (`AnnotationInit` is a union on `kind`, among others). Their changesets say major. The release level is his call.

**Next, for each batch:**

1. Merge `main` in, regenerate the core inventory and engine entry on the fleet if core's exports moved, and see every changed test pass there.
2. Run the halves apart and detached: `npm run test:fleet` and `npm run test:fleet:postbuild`. Read the `.exit` file, `^fleet-fail`, the counts, and that no line says
   "this run is void". Fix a failure, commit, and confirm with `npm run test:fleet -- HEAD --since <the tip that ran>`. Say `HEAD`: given a sha, the runner sees no
   branch and selects every test. A change to a fleet trigger file, or to `package-lock.json`, selects everything too.
3. Green: from the main checkout, on `main`, `git merge --no-ff` the batch. Do not push.
4. Ledgers, from the main checkout: `node $S/record.mjs $S/ledger-bak <runs>` previews, `--write` saves (a branch that merged `main` in counts main's commits too: set `commits` in its `record.json` to its own); then `skulkr scour land --hand --dry --tenant weasel`, which should
   list those runs, then without `--dry`. `$S/record.mjs` keeps a backup of each record in the directory it is handed, and reads a fix its branch reverted as a question or not fixed, which skulkr's own `--hand` landing misses.
5. Remove the batch's worktree and branch, and tell the guided session.

**Traps met.** An `onEnd` that reads the scene again sees the drag's own preview pose on `scene.overrides`; unit tests that call the action directly have no preview, so only a demo test showed it. teitou's job list passed onto's 8 MiB limit on 2026-12-25, so onto lost the twelfth's full run as it finished and reported exit 1 with no failure: run full halves on studio until `onto jobs` stops saying so.
The pass ledger makes the rerun short. Two branches can merge without a conflict and still break: list what each side moved (`git diff --diff-filter=DR --name-status -M <base> <tip>`) and search for the old paths. A filling canvas reports a measured 0 × 0 to `onResize` since 1764, so a jsdom test of anything that reads it stubs the canvas's
`getBoundingClientRect`. `net::ERR_NETWORK_CHANGED` in a browser log means the node's network changed: the runner reruns those files itself. `npm run test:batch` stops one half when the other fails, so the halves run apart, each started in a session of its own so `/clear` cannot take it. A
`/src/weasel/packages` in `node_modules/@msb235/alpo/dist/tsconfig.json` first; a vitest start under `CI=1` earlier in the same job clears that one. On 2026-12-25 teitou
failed `check:engine-boundary`, `check:token-reads`, `check:proto-index`, and `typecheck:packages` that way, and the first three passed on keiei after a vitest start (`$S/gen5b.sh`); the
batch's own gate is the first trustworthy run of `typecheck:packages`. A package's `.d.ts` build can do it too with that count at 0 (`check:unnameable -- --build` on teitou read an old `history`), so
leave that check to post-build. `npm run gen:engine-entry` run in a worktree reads the main checkout's packages and writes a wrong file; generate it on the fleet. A git
command that fails on `index.lock` here is usually transient; retry it, check that it went through, and chain nothing after it that assumes it did.

## Before the next release: `@weasel-js/prefs-kernel`'s first npm publish (2026-12-24)

Mike does it, by hand, before the next weasel release: the prefs schema's core is a package of its own now, and 14 packages
depend on it. The name is a placeholder. It is meant to move to a repository of its own later. Delete this section once
it is on npm.

## Prefs options that follow a parent (2026-12-24, pw account, from ~15:55 EST)

Mike, word for word, in order:

- "also add a p1 todo to add skulkr-style grouping and inheritance to prefs if we don't already have it"
- "actually let's design that p1"
- "ok. show me an example of an implementation, presuming A" (A: options have parents and storage stays flat)
- "write the spec", then "approved" (the spec), then "hand off and then do subagents" (his go on the plan)

**Plan:** `docs/superpowers/plans/2026-12-24-prefs-lineage.md`, six tasks in order. **Spec:**
`docs/superpowers/specs/2026-12-24-prefs-lineage-design.md`. Run it with superpowers:subagent-driven-development, a fresh agent per
task and a fresh reviewer after each.

- **Nothing is built:** no branch or worktree yet. It goes on `prefs-lineage` in `.worktrees/prefs-lineage`, its install from
  `node scripts/link-workspaces.mjs`, never `npm ci`.
- **Done when** a pref resolves through three levels in the store, and the `StopGates` story has skulkr's Gates tab behavior from
  `PrefsForm` with no inheritance code of its own.
- **Stop for Mike after Task 5:** he sees the story, light and dark, before the branch merges. The dashed row and the notes are a
  proposed look he has only seen as text.
- **Told to Mike in the plan message, not objected to:** `store.resetReading`, which the spec lacks and the form needs.
- **`ramps` is open at the same time** (next section) and touches paint and enum `ramp` swatches; this one adds `parent` and `groups` beside
  them in `packages/prefs-schema/src/schema.ts`, so expect a small conflict there.
- kouhai: t-1470 #build-prefs-lineage. Settle it when it lands.

**Also open on this account:** `fix/stroke-tiny-dash` is ready but unmerged. 1689 has landed, so what's left is to reapply the stroke half of
1917df7704 (the dash merge, taken out in f830f5d50e) on a new branch, then batch both. Not started, and Mike hasn't been asked to
rank it.

## Shared source for Stoat's guide steps, and subscribe-blits (2026-12-24, msb account, from ~13:05 EST)

**1798 meets this branch (2026-12-25, in the nineteenth hand batch).** `guide-shared-2` deletes `apps/guide-stoat/src/steps/30-kit/edits.ts` and `link.ts` and moves `BoxColorSlider.tsx` to `23-containers/`. 1798 edits `30-kit/edits.ts` (D8, Add box refuses a full lane, b3110ab880) and adds `edits.test.ts`, `link.test.ts`, `file.test.ts`, and `BoxColorSlider.test.tsx` beside it. Merging this branch has to carry D8 and those tests into the shared source.

Mike, word for word: "start it now in a worktree and reconcile later. if anything you'll have some bugfixes you can apply if
needed" (about the P2 "Give Stoat's guide steps one source for the code they share", while guide runs 1677, 1680, 1682, and 1683
were open); then "also can we merge subscribe-blits to main as soon as practical?".

**Shared source: branch `guide-shared`, worktree `.worktrees/guide-shared`** (`git log --oneline main..guide-shared`). Done:
- Each step's data model (`StoatData`, node types, `StoatLayer`) moved out of `drawBox.ts`/`Stoat.tsx` into a `model.ts`, one per
  real model change (10 versions). `CANVAS` and `PAGE` live in `03-view/page.ts`. Chapters 3 and 5 now quote those files; 46 and 47
  name `model.ts`.
- Every file that was the same module as an earlier step's (same text *and* every relative import reaching the same module) is
  deleted and imported from the earliest step: the steps went from 1,086 files to 660. `HistoryPanel`, `TreePanel`, and
  `useShownPages` are generic over the scene's data and layer types.
- `npm run check:guide-step-copies` (in ci.yml, so in the gate) fails a new copy. Same text over a different `model.ts` is allowed
  on purpose: the closing condition's "identical copies" is read as identical *modules*. About 45 files read the same as an earlier
  step's but check against another model (`file.ts`, `paint.ts`, `StylePanel.tsx`...); they are legitimately separate. CHAPTER-BRIEF
  tells a new step to import what it leaves alone.
- Defect fixes, one commit each: step 8's slot ids; lane boxes numbered by lowest free number (23, 26, 27, 36, 40, 46, 47);
  every inline Start color slider shows a gradient as outside the palette (-1) and is disabled with `canSetBoxColor`'s reason;
  step 6's tree panel batches an Alt-click (the batched panel moved from 07 to 06, Chapter 6 quotes its `write` section);
  `canRecolor` and `canAddBox` (locked box, locked layer or lane) everywhere they were missing; step 26's `link.ts` got
  c115903025's outline fix. Already fixed before this branch, verified: list indent, failed Open's status, group lock.

**Rebuilt on 2026-12-25 as `guide-shared-2`, worktree `.worktrees/guide-shared-2`; use that one.** `guide-shared` was 2,413 commits behind
`main` and conflicted in 111 files, so the moves were replayed on `main` (924d32369b) with the same scripts instead of merging. The steps
went from 1,177 files to 763, and `check:guide-step-copies` passes. `guide-shared` stays as the reference for its hand-written fixes; never merge it.
`main` had already fixed the link outlines (step 40 included), the lowest-free-number boxes, and steps 6 to 15's lock checks. Left:
- Items 2, 4, and 5 below, on the new branch. Items 1 and 3 are done by the rebuild.

Done since, at 0e019d0896: Add box's and Recolor's lock checks from step 16 on; `BoxColorSlider` in steps 19, 22, 23, and 26 to 28; step 6's
Alt-click as one undo entry, which Chapter 6 now shows. `steps/editLocks.test.ts` and `steps/BoxColorSlider.test.tsx` run every step's edits and
slider, in place of per-step copies. `check:guide-step-copies` now compares what an import reaches, not its spelling, which turned up more
copies: 744 files now. Green on the fleet: root typecheck, eslint, 396 guide includes, the copy check, 656 jsdom tests, and 351 browser tests
(the two test suites at 50d59f0992; only two tests' types changed after, and those were rerun).
Other sessions sync into the same `weasel-wt1` tree on a node: two typechecks failed with hundreds of errors in other packages that way. Print
`git rev-parse HEAD` before and after a job, and rerun one whose tree moved. The dedupe script to use is
`/private/tmp/claude-501/s/957010529273/scratchpad/dedupe2.mjs <absolute repo path> --write`; given `.` it deletes copies without repointing imports.
`/private/tmp/claude-501/s/957010529273/scratchpad/job.sh <name> <node> <kind> <expect> <command>` runs one job on the branch.

**Next on `guide-shared`, in order:**
1. Step 40's `link.ts`: apply c115903025 by hand (`git apply --3way` conflicted; the diff is that commit's `link.ts` hunk, and
   40's `drawBox.ts` must export `CORNER`).
2. The rest of the handoff test list below in "1. Next": `DispatchLog.tsx` in step 16 (25-followers_1 D5, D11), `ResizeHandle invert`
   (30-kit_1 D11), steps 31 and 40's release click after a lost focus, step 31's fixed width (30-kit_1 D8), and the 1581/1583/1606/
   1614/1628 follow-ups. With the copies gone, each is now one edit per real version.
3. Merge `main` in: the drain landed 1677 (and 1680 may follow) on guide step files since the branch point. Re-run the copy
   check after, since a fix there may have recreated copies (`node scripts/check-guide-step-copies.mjs`), and dedupe any.
4. Verify: `npm run test:fleet` on the branch (detached, log to scratchpad), eslint on the changed files via `onto do --kind lint`
   (382+ files: too many for this machine), the root typecheck. Locally only the app program was checked:
   `node node_modules/typescript-7/bin/tsc -p apps/guide-stoat/tsconfig.json --noEmit --rootDir .` (its CSS-import and
   `import.meta.env` errors are always there). No browser test of any step has run since the dedupe.
5. Then: rewrite or retire the TODO P2 (line ~603) against its closing condition, rule the 17-presets and 18-picking defects with
   the commits, `skulkr tier apps.guide-stoat on --tenant weasel`, and batch it as `batch/2026-12-24-msb<N>`.

The one-off scripts that did the moves are in `/private/tmp/claude-501/s/005951217519/scratchpad/` (`extract-model2.mjs`,
`dedupe-steps.mjs <repo> --write`, `tidy-imports.mjs`, `why-split.mjs <repo>` lists same-text files and the import that splits them).

**Landed (msb account, ~15:45 EST):** subscribe-blits, guided 1682 and 1683, through batch `msb6` (full `test:batch` green,
then a `--since` run over `main`'s later commits), at 0cc5523686; recorded at 786a916586. Not pushed. The batch's first run
showed subscribe-blits was green on msb5 only because studio has no `~/src/blits`: subscribed, alpo's vite plugin writes tsconfig
paths at each vitest start, and `ALPO=npm` left an earlier run's paths in place, so teitou's October `~/src/blits` (0.11) reached
the gate's typecheck. `.onto/tests` now runs `env CI=1` (33bc7b2a1c), and onto reads `CI=` on a suite's run line as alpo does
(onto 2943e27). Skulkr's verify and preflight run vitest under `CI=1` too, since run 1693's verify went red on teitou's and msb-uai's
stale `~/src/blits` (both fast-forwarded to cdd9122fd on 2026-12-24).

**Guided drives, this account's.** Mike (~15:55 EST): "let's start running guided fixes again". 1688 (gestures.recognizer)
landed and pushed at 580528db00; its D10 changeset is `patch`, because Mike said "that doesn't need a major bump" and "don't
change the signature if it's worse that way" (`ClickMemory.last.pointerType` stays required). **1689** (stroke.ribbon and
stroke.trim, 17 defects) landed and pushed at a3f68d221a. 1692 (plot.xychart with radar, timeline and sankey, 9 defects) landed and pushed at a8d73a2957; its
D24/D31 binning is slower on a line that leaves the plot at every sample (100k samples: 31.9 → 57.9 ms, teitou,
runs in `/private/tmp/claude-501/s/914385021829/scratchpad/bench1692/`), the price of not joining pieces, stated in
its commit. 1693 (ui.components.LayerList with Along.lab, 18 defects) was landing again at the handoff after its
first verify went red on stale node blits; check `skulkr scour drive ls`. Not landed means take the area up again with `skulkr scour drive <area>` and `--land`.
`fix/stroke-tiny-dash` is unblocked now that 1689 landed (reapply the stroke half of 1917df7704 on a new branch);
asked Mike whether this account takes it or leaves it for the pw account.
**Standing order (Mike, 2026-12-24 evening): "we should be running multiple parallel guided fix rounds and passing the
baton until the queue is empty", then "keep the fix runs going, 4 at a time. landing doesn't count" and "kill the
landing drain, we'll land them from here".** The automatic fix drain is stopped. Fixers don't land: each subagent stops
green on its branch, and ready branches are merged by hand in batches (below; no `--land` since ~23:30). Keep four drives FIXING (a repair of a red verify counts); landings don't count.
The fixer brief is `/private/tmp/claude-501/s/386460832581/scratchpad/fixer-brief.md` (copy it forward; it now also
asks for `check:part-caches`, `check:proto-index`, no hand lerp, a `canvas` on 2D-context stand-ins, and `sh -c` around
onto's vitest call when the file list arrives as one filter). A repair brief: the brief's machine rules, the failing
lines from `~/.local/state/weasel-skulkr/scour/fix-<N>/jobs/<area>~b<k>/verify-guided-<sha>/verify.log` (grep
`^onto: fail` and `FAIL .*ci-checks`), take the drive back up, fix, fleet-run what failed, report the new tip.

**If `--land` is ever resumed, launch it under setsid**, never `nohup … &`: `perl -e 'use POSIX; setsid(); exec @ARGV' skulkr scour drive <N>
--land --tenant weasel >> <scratchpad>/land-<N>.log 2>&1 < /dev/null &`. A nohup'd landing dies with the shell's session
or Monitor: 1710, 1713, 1717 and 1718 went `orphaned` when the session before this one closed. After any baton pass,
`skulkr scour drive ls` and relaunch every `orphaned` drive with `--land`. A verify that "timed out" (GUI nodes are
scarce while many land at once) just needs `--land` again: `<scratchpad>/retry-timeouts.sh` does that up to 3 times
per drive, run as a Monitor. A stale `.git/index.lock` (no process in `lsof`, minutes old) failed 1722's final
fast-forward at 22:10; removed, relaunched.

**State at 2026-12-25 ~11:05 (supersedes the ~09:20 block below for live state).** Controller: "Weasel skulkr guided fix
drives" [94df59] (ccm), scratchpad `/private/tmp/claude-501/s/539293650636/scratchpad/` (copy forward: `fixer-brief.md`,
`green-ledger.md`, `next-pools.md`, `held-areas.txt`, `repair-*.md`, `ctl/`, `found/`). It stays open until its in-flight
fixers report and forwards each report; the successor checks levels and calls.
- **Mike, 2026-12-25 ~10:10: "you can batch areas into one fix round"** (cross-family pools are fine). **~10:15: "12? i
  thought the number was either 16 or 32 lol"**: pools are 16 open defects, or 32; 16 is the floor. Never open under 16.
- **Merger now "Weasel hand batches 19 and 20"** (uds:/tmp/cc-socks/76740.sock). Wants per call: branch, 10-digit tip,
  what was fixed, what was asked. Nineteenth closed (1790, 1796, 1795, 1798), in its last full half; twentieth open with
  1797, 1801. All six frozen until it says landed; then `git worktree remove` clean worktrees, keep branches. Eighteenth
  (1793, 1794, 1792) on main d1af4b5903.
- **In flight (this session's subagents):** 1799 p-touch+gestures.grammar(+routing), 1800 prefs-schema.status+
  ui.components.Prefs.leaves+prefs.edit.assets. Plus one fork subagent of unknown purpose (started ~10:13); let it report.
- **Queue is down to strays.** Outside those drives only 1-3-defect areas remain (`awk` over `skulkr scour fix ls`), mostly
  asks or held by stale drives: renderer.paints 1735, diagram.body 1758, diagram.effect.looks 1747, ui.components.Segmented
  1779 (all landed long ago; holders never released: look at why). New strays from 1795: core.canvas.nodeShapes.painters
  (strokeOutset negative scale) and pdf.text (2: skipped glyphs replayed in a later backdrop; color glyphs skipped despite a
  raster hook), ingested + folded. Two slots stay empty until a pool of 16 forms; the bulk left is guide-stoat chapters,
  off until guide-shared-2 lands (merger put 1798's 30-kit/edits.ts D8 conflict note in this file).
- **Levels standard used this session:** a changeset is major when an exported function returns something different for
  input callers already pass (including behavior/visual output and newly refused input), or a required member is added to
  an exported interface; new features are minor. Raised: 1791 x2, 1794 x7, 1792 x2, 1790 x1, 1796 x8, 1795 x9, 1797 (5 major,
  2 minor), 1801 x1. Brief now also says: a branch adding a Scene method runs all of packages/core/src/core/scene.
- **Asked of Mike (new):** text-dom.overlay D14 (trailing spaces in the editing overlay: per-line spans, transparent overlay
  text, or accept the shift); ui.components.Tree D33 (draggable rows: touch-action none vs long-press drag).

State at 2026-12-25 ~09:20 by the clock (`skulkr scour drive ls --tenant weasel` for live state; a drive stays "fixing"
until the hand merger records its ledger, so "fixing" there is not a live fixer). The driving session is "Weasel guided
skulkr fix drives" (scratchpad /private/tmp/claude-501/s/473375739970/scratchpad/); its four fixers are its own
background subagents, so it stays open after the pass and forwards each report to its successor, which checks levels
and calls. If it has closed with a fixer unreported, check that branch (`git log`, the worktree's status) and repair or
re-call from what is committed.
- **Merging is by hand; whoever messaged last owns it.** Now "Weasel hand batches 15 and 16"
  (uds:/tmp/cc-socks/85658.sock). A call carries: branch, full tip sha, what ran at which sha, changesets at major,
  departures, conflicts, and **every moved file** (renames or delete+add; a move broke a clean merge). Fifteenth (1784,
  1785) on main 1dcc9039da, unpushed. Sixteenth (1786, 1763, 1789 -b2, 1787) closed, in its last runs: keep those four
  branches and worktrees frozen until the merger says landed. The next call opens the seventeenth.
- Fixing (four slots): **1790 repair** plot.pie (`repair-1790.md`: D6 summary per-frame scan 2.4-3.6 ms at 40k children,
  was 0.005; replace with a change signal, bench before/after, check whether `scene.update(id, { pose })` drops a plot
  root's data, then `--next` for D8 D10); **1791** quantity.format+measure; **hud.widgets.list+devtools.toolkit+devtools**
  and **apps.draw+apps.theme-editor.src.workbench+apps.theme-editor** (numbers 1792/1793 or so).
- Next pools are at the end of `next-pools.md` (H text.runs+bidi+text-dom.overlay 17; I menu+cursor+icons 29;
  J labkit.annotations.part2+canvas.camera+lab.workspace 14; K tiles+export+pdf.fonts 27; prefs family 35 only after
  checking the pw prefs-lineage session isn't in those files). Recheck counts first.
- Stale holders refuse areas: renderer.paints (guided 1735), diagram.body (1758), diagram.effect.looks (1747). Unlooked.
- Scratch files in that scratchpad (copy forward): `fixer-brief.md` (now also: moved files in the report; onEnd
  re-reading the scene tested with the preview held through `scene.overrides.hold()`; 0x0 canvas is not "no space";
  never a bare `skulkr scour drive`; a check failing only on untouched code is rerun on keiei), `green-ledger.md`,
  `next-pools.md`, `repair-*.md`, `held-areas.txt`, `ctl/` (my own fleet scripts).
- **Levels this session raised** (fixers keep missing these): 1783 rovingGridTarget null + rangeSweep end step; 1784
  ScaleBar.places required; 1787 createClock foreign-transport mix + float32 delay feedback (newly refused input); 1789
  diagram-formats missing from the side-note changeset; 1790 setRadarValue NaN.
- Found, unowned: blits pbt at 2000 runs (calls.pbt ramp NaN after sync ~1.8e308; clock.pbt subnormal seek reads 0):
  fix in blits. Asked of Mike: stroke.markers D7 (fixed-orient head with inset: tip on shaft or back on cut).
- **Fleet gate runs need `CI=1`.** A plain `onto do` of checks:gate/unnameable resolves packages from the node's own
  stale `~/src/weasel/packages/*/dist` and fails on untouched code (audio-worklet, engine-boundary, token-reads,
  proto-index, "no exported member getOwn"). Fixers rerun with CI=1; treat the non-CI failures as void.
- **Check every report's changeset levels yourself before calling, and raise with a by-path changeset-only commit in
  its worktree.** This session raised: 1773 LabOver.set commit requirement; 1776 pointer arbiter, pageShown, dropRegion;
  1777 routedData drops route; 1778 ReorderHandle ancestorNudges; 1781 inferTokenType; 1782 useDebugOverride's
  widened result type. Fixers keep missing exported-function output changes and widened result types.
- **An architectural change needs before/after numbers before it is called** (1775's deepEqual in scene recording got
  a repair: fast path + edit-path bench on the branch). UI cost estimates get a bench job on request (1781's, in
  tests/perf/recorded/keyframe-path-1781-2026-12-25/).
- **Carry:** the next pool holding a ui.components.CurveEditor* area also caches `keyframeHitAt`'s segments per state
  (rebuilt every pointer move; hit test 2.9-3.7x after 1781). Not tracked anywhere else.
- Asked of Mike (carried): 1770 drawXml D13 (header band/dividers in draw-style XML: warn, draw, or silent);
  1750-repair residual in prefs' `prefSwitchOf`; 1772 ColorControl/EnumControl names with non-text row labels.
- **skulkr bug, not fixed:** `scour land --hand` misses reverted fixes (main..HEAD empty once on main; `revertedShasIn`
  matches only 40-char shas). Mergers work around it.
- Parked: `ui.components.transport` carry refused by `withLedgerHeld` (skulkr/src/scourCarry.mjs); Transport stays out.
- Found, unowned: Mermaid ER lexer `.*direction\s+TB` matching a relationship label; labkit sidebar Undock drops focus to
  body; ui Select/ActionSettings cap width with 100vw; a Lab under an outer Suspense fallback loops in LabSurface's ref
  attach (1773, attempt reverted); React Aria Switch shows a form reset's value until next render (1778).
- Also for Mike, carried: push main?; 1709's +13-15% on wrapped non-kerning `textLineBounds`; 1724's 5-9 s custom-snap
  listing; windease RO-callback layout (1742's cause).
**Pool every drive (Mike, 2026-12-24 ~23:50: "we're supposed to be batching by default").** skulkr widens a named area only to small siblings in its own family, so a lone area like `history` or `geom.part2_2` opened as a 1-defect round. Hand each fixer several areas and have it open them as ONE group, `skulkr scour drive <a> <b> <c>… --tenant weasel`, pooled to about 16 open defects (at most 10 areas). Never brief one area per fixer, and **never spawn a group under 12 open defects** (Mike, same evening: "make sure we don't spawn any more small batches"): when the free areas can't reach 12, leave the slot empty until a landing frees more. Before pooling, drop areas whose open defects are all asks already waiting in `skulkr scour rule`: the drive refuses those with `nothing to fix`.
Next drives: non-guide areas in `skulkr scour fix ls --tenant weasel` that no run holds; a non-empty blocking column
(asks waiting) is normal and still opens, unless every open defect is an ask (guide chapters stay off until `guide-shared` lands). `node scripts/audit/guided/hybrid.mjs --plan 8` lists pooled groups; take the non-guide ones.

**Area splits.** Mike: "can we split text.layout either before or after the current batch lands?" and "theme.dtcg also
should be split into several pieces, no?". Splitting means moving files into topic directories (skulkr's onboard skill,
step 2). **theme:** branch `theme-topics` (`.worktrees/theme-topics`) moves `packages/theme/src` into `model/`, `values/`,
`apply/` (2f2a5f6649, its `test:fleet` green) and drops `generated/` from skulkr's partition (da1b579539; the only
`generated/` under the roots). Areas become theme 2,288, theme.engine 3,526, theme.model 1,200, theme.values 857 lines.
Landed at 80f4557f72 (`test:batch` green at 16af2973d9, then `--since` green over 1686/1687), not pushed;
`skulkr scour carry` retired theme.dtcg, theme.prefs and theme.themes into the new areas. Not done, Mike's call: `minFiles: 10` folds apply/hooks/prefs into `theme`;
4 would split them but takes the repo from 327 areas to 516. **text.layout** (4,872 lines) waits for its drain fix run to
land (kouhai t-1448).

The automatic fix drain runs (pid 19347, 4 lanes, started ~14:16 EST by another session) and pushes what it lands.

## Second session's guided rounds (2026-12-24, msb account): 1665 and 1666

Mike, word for word: "push. start running guided fix rounds. note that the other account is also running them; make sure you
don't overlap". Pushed `main` at c8b3a17fdb. 1665 and 1666 landed by hand (batch `msb1`, fleet green, recorded at
fae980ac14). This session (the msb account) holds 1668 (draw recording, shell: fixed, ready), 1669 (draw replay, surfaces),
and 1670 (site demos_10, _13); the other account holds 1657, 1658, and batch `hand2`. Pick with
`hybrid.mjs --open`, which skips held areas; never touch the other's runs or batch. Land ours by hand in our own `batch/<date>-msb`.
The windease 3 upgrade is landed and pushed (labkit and ui take `^3.0.0`).

## This account's guided rounds (2026-12-24, pw account, from 12:25 EST): 1686 and 1687

Mike: "let's start doing guided fix sessions, making sure we're not stepping on the other account's". 1678 and 1679 landed and are
recorded (968c8fbd69). 1686 (pdf.objects, pdf.resources) and 1687 (labkit.undo, labkit.dragging) landed and are recorded
(8e559514fd). This account holds no guided run. `skulkr scour drive ls --json` names each run's holder. `hybrid.mjs --open` offers guide chapters first, which
the msb account is unifying on `guide-shared`, so pick areas by hand with `group.sh`. To record a hand-landed guided run:
`record-guided.mjs <session> <run>:<first area>` (path under "Open" below), then `skulkr scour land --hand`.

Delves are paused (`skulkr scour pause delve`, 12:27 EST): Codex is out of quota, by its own log until 2026-12-26 22:11 UTC. Clear with
`skulkr scour pause delve --clear` once it is back.

## Failing tests and guided rounds (2026-12-24, from about 09:45 EST): shared source next, start here

Mike's requests, word for word: "fix the failing tests"; "it also looks like we have some orphaned guided fixes. keep driving guided
fix rounds"; "also tell the handoff to make sure anything we fixed or merged manually is squared in the ledger"; "1. do shared"; "and yeah
start the automatic fix drain up. i don't see anything landing now".

### 1. Next: one shared source for Stoat's guide steps

The P2 entry "Give Stoat's guide steps one source for the code they share" in `docs/TODO.md` has the constraints and the closing condition.
Nothing has been started. What it waited for has landed: 1657, 1658, and the drain's 1660. Work in a worktree of its own. When it lands,
rule the guide defects it closes with the commit, then `skulkr tier apps.guide-stoat on --tenant weasel` (guide areas are off so the drain
leaves them alone). Open no guided rounds on guide chapters before then. Its test list:

- **Copies 1657 and 1658 left broken in other steps** (a test list for the shared source): `link.ts` in steps 26, 27, 28, 30, 31, 32, 35,
  36, and 46 (25-followers_2 D1, D2), and step 40 (D2 only); `edits.ts` numbering added boxes by count in step 40, unread in those nine (D3);
  step 16's effect-based `DispatchLog.tsx` (25-followers_1 D5, D11); `ResizeHandle invert` hardcoded in most steps with a panel seam (30-kit_1 D11);
  steps 31 and 40 swallow the release click only after Escape, not a lost window focus; step 31's fixed-width canvas and sidebar (30-kit_1 D8).
- Follow-ups from 1581, 1583, 1606, 1614, and 1628: the same bugs in other chapters' copies of about a dozen files, and 1583's backward arrows in
  ten chapters. The lists are in the fixers' reports, in `~/.claude-pw/projects/-Users-mike-src-weasel/f226f583-4dff-4324-8e0b-ee362f225d31.jsonl`.

### 2. Done 2026-12-24

- **Batch `hand2` is on `main`** (9524637f17). It holds the CI test fixes, guided 1657 and 1658, and five fix runs that were finished and stranded
  (1331, 1483, 1487, 1508, 1558). `test:batch` passed at 14ba008239; merging run 1661 on top was checked by svg, stroke, and path-tools tests and a
  typecheck, not by another batch run.
- **CI's failing tests:** trimClip and KeyBank's ResizeObserver loop were product bugs; KeyBank's explicit size and TileShelf were test faults;
  the two effect-chart baselines match CI's newest captures; the seven property tests are fixed. **No push has run them all yet:** check CI and
  Visual Regression on the next push to `main`, then retire the P2 "GitHub CI's `test:browser` step..." entry in `docs/TODO.md`. The whole
  `test:pbt` suite has not been rerun.
- **The ledger is square:** `land --hand --dry` lists nothing. 1471 and 1475 are recorded, and so are the seven runs above. 1483, 1487, and 1508 had
  no verify result, so skulkr still queued their defects; they now carry the batch run as their verify.
- To run a browser test as GitHub's Linux runner does: `/private/tmp/claude-501/s/474435521674/scratchpad/linux/` (`dejavu.sh` and `run.sh`, in the
  `playwright:v1.65.1-noble` image with the `weasel-linux` volume). KeyBank failed only with DejaVu Sans as `system-ui`.

### 3. Open

- **teitou needs a reboot, by Mike, for its `fseventsd`** (SIP refuses `launchctl kickstart -k` on it): 36 GB and a full core after 58
  days, file events 2.4 to 3.8 s late and 3 of 10 lost. icons-plugin's `watch.build` and `plugin.build` tests fail there and pass on msb-uai. Until
  then run batches with `-- --node msb-uai`.
- keiei takes weasel jobs again, though `docs/fleet.md` says it refuses them. Decide which is right and fix the other.
- `skulkr scour land --hand` could write guided verdicts and accept a batch run as verify; both took a script today
  (`/private/tmp/claude-501/s/584031093576/scratchpad/record-guided.mjs`, `/private/tmp/claude-501/s/474435521674/scratchpad/verify.mjs`).
- `diagram.releaseMembers` reads `deps.canDropInto` without declaring it in `requires`. A selected box inside a collapsed group keeps live
  rotate and resize zones (core).
- Seen once in CI, not looked at: `growOffset.test.ts`, `NodeShape.dash.test.ts`, and the `Motion`, `LabFit`, and `presentation` browser tests.
- Branches left because they hold commits not on `main`: `batch/2026-12-24-scour1628`, `scour1331-editing.actions-b1`, `scour1411-svg.smil-b1` and
  `-b2`. Worktree `.claude/worktrees/upstream-majors` is landed; `subscribe-blits` landed in batch msb6.
- The drain is on, with 4 fix lanes, and pushes what it lands; that carries any unpushed commits on `main` with it. Don't push otherwise unless
  Mike says. The msb account's session is running guided rounds 1668 to 1670: leave them alone.

### 4. Questions waiting on Mike, as asked at 08:25

**Your call: 13 questions**

These change an approved spec, a public contract or how something feels. None of them blocks the drives. Reply "all as recommended" or name the exceptions.

| # | Question | My pick |
|---|---|---|
| 1 | Where does a drag end if the page never saw the release? | Last point seen held (changes your 12-15 spec) |
| 2 | Should undo skip a node or layer that was rebuilt under the same id? | Skip it |
| 3 | Should the paint-kind converter pair become a union type? (breaking) | Yes |
| 4 | What happens when a drag-type action is bound to a key or click? | Refuse it with an error |
| 5 | How do you edit a dense chart in `PlotView`? | Turn on zoom for summarized charts only |
| 6 | What does duplicating a derived node without its sources do? | Make a plain copy at the offset |
| 7 | Can you click a label that hangs outside its group's box? | Yes (changes the drawn-walk spec) |
| 8 | Where does an inset arrowhead with a fixed angle sit? | Tip on the endpoint, shaft not cut |
| 9 | How does Escape restore a mixed segment after a sweep? | Use the standard input/change/cancel callbacks |
| 10 | Does a nested camera honor its own gesture opt-outs? | Yes |
| 11 | How do you reorder tree rows by touch? | From a grip only |
| 12 | Can pages be rotated? | No, pages stay upright |
| 13 | Should the devtools extension request `webNavigation` to reach every frame? | No, document the limit |

## Hand-landing again (2026-12-24): batch landed; two records and cleanup left

Mike, word for word (2026-12-24 ~04:45 EST): "are merges all back up again? if so, let's just do them manually again". Earlier
(12-23 ~21:20): "yes to restart, then do the two filed items", then (~22:55) "let's do a dep upgrade sweep".

- **Why landings stalled:** a stale `.git/index.lock` in the main checkout (mtime 02:16, no holder) blocked every commit to `main` from
  02:11 to 04:55, and three auto batches had gone red on keiei noise or on the two failures fixed in 386e005acd (dashed pick region kept)
  and afb20b7ad6 (KeyBank.perf counts the fitter's reads only).
- **The drain runs with `--ready`** (pid 71202, log `~/.local/state/weasel-skulkr/fix-drain-ready.log`): fixes stop at ready; land them
  by hand in batches. Runs 1483 girth, 1487 outlines, 1508 Tree, 1512 dither, 1519 instrument, and 1531 surface died mid-verify when
  the old drain was killed and are the new drain's to redo.
- **Landed:** batch `batch/2026-12-23-upstream` (windease 3, blits 3, the deps sweep, and scour 1411, 1435, 1444, 1449, 1454, 1466, 1471,
  1475) went green in run 5 (48,067 passed, postbuild passed, teitou) and `main` fast-forwarded to it (3bfe81e741). `scour land --hand`
  recorded six runs (e98f0a8b7f).
- **Not recorded: 1471 and 1475.** Their capstone repairs rewrote the branches after their auto batches, so `main` holds their content
  (every commit but one is patch-equivalent: `git cherry main scour1471-core.core.scene.history-b2`) but not their tips. The extra commit on
  each is redundant: 1471's 77cae8b3d7 duplicates 386e005acd, and 1475's ec7b4e2fbc duplicates 18924be8ac. Record them as landed some
  other way (skulkr's `land --hand` matches tips only; fix it there, or reset each branch to the batch commit `main` merged:
  a114fb9a7e^ and 8bcef3e808^), then delete the branches.
- **KeyBank.perf's cap is back at two measurements a key** (8d4d3c40d3, green alone on teitou), now that 18924be8ac fixed the
  sub-pixel font re-measure.
- **Cleanup owed:** worktrees `batch-upstream`, `deps-sweep`, `.claude/worktrees/upstream-majors`, the five `batch-2026-12-24-scour*`;
  branches `upstream-majors`, `deps-2026-12-23`, `batch/2026-12-23-upstream`, `batch/2026-12-24-scour*`, and the landed `scour*` branches.
  Then retire the "Ready and waiting on those two" paragraph below, and merge `subscribe-blits` (alpo 0.5), which waited on windease 3.
- **The 1471 merge** conflicted with 1411 in `core/scene/nodeAsShown.ts`: 1411 added `hidden` overrides, 1471 `nodeAsStored`. Kept both;
  the shown copy's marker is the stored node itself, and `nodeAsStored` restores the stored `hidden` too (new test in nodeAsShown.test.ts).
- **Pin batch runs off keiei.** It timed out `forge/.../CssVarsPanel.test.tsx` and site demos twice, and its DNS failed a postbuild.
- **upstream-majors merge:** the one conflict was `ui/src/components/FloatingPanel/dragPlacement.ts`: `main` used windease 2's
  `meta`, windease 3 reads `placement`; `main`'s `NEVER_SNAPS` guard kept (windease 3 still reads an empty `snapCorners` as every corner).
- **The sweep** (commit messages have the list): rolldown held at `~1.5.1` to match vite's own pin (`^` resolved a second copy at 1.6).
  Held: typescript 7, `@types/node` 26, jsdom 31.3 (vitest still 5.1.2). Dependabot alerts 1 and 5 (minimatch, via typedoc) stay open:
  an override to minimatch 11 broke typedoc (`Minimatch#matchOne` is gone; run 3's postbuild died in the demo build) and neither has a
  10.x fix, so they wait for typedoc to move. Run 4 log: `/private/tmp/claude-501/s/213985268066/scratchpad/batch-upstream-4.log`.
- **t-1429 done:** skulkr `3d5354c0`. The scour queue's ghost rule `[inert]:has(.scope)` matched the whole page a modal leaves inert.
- **Draw's snap buttons:** "Snapping" (all snapping) and "Snap to grid" (the grid as a target) share the `ui:snap` glyph. Offered Mike
  a distinct glyph for Snap to grid (his sketch, or a first draft); no answer yet.
- Nothing pushed by me; auto landings before 02:11 pushed themselves.

## Hand-landing the scour backlog (2026-12-23): done; automated landing has it

Mike, word for word (2026-12-23, about 08:50 EST): "this is so fucking stupid. stop all the merge work. pick it up in this
session and just fucking do it that way", then "time how long it takes". The clock started 08:55:11 EST
(`/private/tmp/claude-501/s/272394542801/scratchpad/merge-start`, epoch). Report the total once every ready branch is on `main`.

- **skulkr fixes run again, landings stay manual** (Mike, 2026-12-23 ~10:45 EST: "restart it for fixes; it's landings that i want to
  keep manual"). The drain runs as `scour fix drain --ready --config .skulkr/config.mjs` (log
  `~/.local/state/weasel-skulkr/fix-drain-ready.log`): fixes stop at ready, and I land them by hand in batches.
- **Batch 1** landed at c36441cb34 (45 min). 78a6962eb0 on `main` fixed a `landing.test.ts` typecheck error that 17680a4654 left.
- **Batch 2 (routing)** landed at eb39e2f580 (118 min): 1138, 1146, 1147, 1148, and 1149-b2-v. Fixes: the drop preview again sees
  pending items (`inputFacts.ts`), and scopeNode.test's helper no longer shadows the node's new `leave()`.
- **Batch 3** landed at 298eebb73a (123 min, the total reported): 1153 geom.paths.simplify-b2 (its train landed every branch but
  this one) and 1166 ui.components.part4_2. The branches still unmerged are earlier versions of ones that landed (1126-b1, 1149-b1,
  1160-b1, and the rest) or were dropped.
- **Pushed** 2026-12-23 ~11:20 EST at 5cd25e20e7 (Mike: "tidy. push. keep landing fixes. pass the baton as necessary"). Tidied:
  every batch worktree and `batch/2026-12-23-*` branch removed; skulkr's `audit-scour-fix*` and `.spare-*` are its own, left alone.
- **Hand loop ended (2026-12-23 ~21:10 EST):** every held and ready fix is on `main`; automated landing (the drain, no `--ready`)
  has the rest. Batch 21 (1273, 1285, 1292, held 1184) merged at de5b6e5025, recorded at 5815ea40ac; batch 22 (held 1175 and 1107)
  merged at 69df338817, recorded at 52067a5df7. All `held/*` and `batch/*-hand-*` worktrees and branches are removed. Fixed at batch 21:
  1184's `useBarReorderKeys` shortcut `WeakMap` allowlisted in `check:part-caches` (4624d5374e). Unexplained: batch 21's two pre-runs failed
  `Keycaps/KeyBank.perf.browser.test.tsx` at exactly 2.0808 reads per key (limit 2, 126 reads over), yet it passed alone on the fleet at
  `main`+1184, `main`+the other three, and the batch tip, and passed in the batch run. If it fails again, it is real and suite-only. Not pushed.
- **The held-fix calls (mine, per Mike's ~20:45 "you decide whether those versions are better and/or worth partially adopting"):**
  1175 adopt the branch's `PasteRun` (main's re-snapshot design fails on a partial paste, a React-state adapter's late flush, and edits to
  or deletion of the pasted nodes), keeping main's rule that an OS drop neither reads nor writes the run. 1184 adopt, keeping both sides'
  changes (main's later edits were additive). 1081 dropped as a branch: it is inside 1184 (its branches deleted, shas in
  `deleted-branches.txt`). 1107 adopt the GLSL tokenizer and unique injected uniform names, keeping main's 942e466405 rule that a shader
  declaring `u_weaselId` writes its own ids (`kitUniform` falls back to the plain name). Full reasoning:
  `/private/tmp/claude-501/s/932583107991/scratchpad/held-fixes-verdicts.md`.
- **Pushed by Mike** 2026-12-23 ~21:15 EST (`git push` himself, up to 0d20fe1c1b): batches 4–20 are on origin. Push nothing yourself.
- **Filed, not started:** t-1429 #skulkr-prefs-modal-aspect (Mike: "opening the prefs modal in skulkr changes the viewport's aspect ratio
  somehow") and t-1430 #finish-windease-three-arc (Mike: "windease 3.0 is out so we can finally finish that arc"; branch `upstream-majors`,
  worktree `.claude/worktrees/upstream-majors`). GitHub reports 2 moderate Dependabot alerts on origin; not looked at.
- **Automated landing is back on** (Mike, 2026-12-23 ~20:25 EST: "let's try turning the automated landing back on"). The drain runs as
  `scour fix drain --config .skulkr/config.mjs`, without `--ready` (pid 40868, log `~/.local/state/weasel-skulkr/fix-drain.log`). Three runs the
  old `--ready` drain started (cursor, prefs.store, forge.shell.cssVars) still stop at ready: land them by hand with the loop below, then the
  loop ends. 
- **The held fixes are mine to decide** (Mike, ~20:45 EST: "you decide whether those versions are better and/or worth partially adopting"):
  1175 editing.booleans, 1184 and 1081 ui.components.Bar, 1107 renderer.shaders.glsl. A read-only comparison of each against `main` writes
  `/private/tmp/claude-501/s/932583107991/scratchpad/held-fixes-verdicts.md`; act on its verdicts (adopt, port pieces, redo on `main`, or drop)
  through a batch.
- **Tidied** ~20:35 EST: the 104 merged scour branches deleted, and 40 unmerged ones whose runs skulkr records as landed (plus 1064, which
  never reached ready); their names and shas are in `/private/tmp/claude-501/s/932583107991/scratchpad/deleted-branches.txt`.
- **Batches 4–20** landed 11:35–20:50 EST (pushed by Mike at ~21:15), 46 fixes, 1171 through 1277 less 1175 and 1184; batch 20 (1251, 1262, 1277) merged
  at f4db76d3d2, recorded at 9336ee5989. Batch 19 (1230, 1240,
  1247) merged at 18842839e0, recorded at 891b11dec6. 1230's merge with `main` was fixed at the batch: `main`'s pick-walk gate (`layerIsPainted`,
  `layerRanks`) and 1230's `ChromeState.layerRank` sit side by side in `useViewLayerGate`, and `useScenePicking` keeps `main`'s whole-gate
  read. b0fb9e3fae gave `headless/protocol.test.ts`'s million-node test 30 s; it timed out on keiei twice. Batch 18 (1238 alone,
  after 30 min) merged at e65faab442, recorded at c7e0efada5. Batch 17 (1222, 1227, 1233)
  merged at f643b07281, recorded at c2771414c4. Batch 16 (1204, 1209, 1217,
  1218) merged at 71c128ca90, recorded at ce790c6185, with 1209's import clash in `text-dom/src/overlayOpen.ts` joined at the batch. Its first pre-run died silently on teitou beside a 31 GB verify job; the rerun passed. `git log --grep 'batch/2026-12-23-hand-'` lists them. Fixes made at the batch: core's exports inventory twice
  (`StorePath` in 9, `SceneHistory` in 10), and 1193's merge with `main` in `devtools/src/page/session.ts` in 11 (`main`'s `refuse` and its
  `served()` guard kept, given 1193's optional `code`). Since 7d8a689ead the fixers' verify runs `scripts/core-inventory.test.ts`.
- **Left out of batch 8: 1184 ui.components.Bar-b2.** It conflicts with `main` in six Bar/Along files. Its `useBarReorder` drag rewrite (`unitAt`, `fold`, each unit's `center` and `turned`) overlaps changes `main` made meanwhile (`measure` answering null while a transform flattens the bar, `dir` as a thunk, `past` on run items, and `hold.focus` on the popover trigger). That's a redesign, not a merge fix, like 1175.
- **Skulkr's records of hand landings** (e9eeb3714b): 45 fix runs whose branches `main` held read as open in skulkr, because a hand landing writes no record. Each run's state `record.json` now says `main merged <sha> by hand`, and their records, ledgers, and registry lines are committed, as skulkr's own landing would. After each batch lands, run `node ~/src/skulkr/bin/skulkr.mjs scour land --hand --config .skulkr/config.mjs` on `main` (skulkr 325baf8; c3c6f80 also sets `landedAt`). It commits the records and fast-forwards `main` itself, and never pushes; `--dry` lists what it would record.
- **Left out of batch 5: 1175 editing.booleans-b2.** It reworks paste cascades with its own `PasteRun` (`clipboard/pasteRun.ts`),
  against the `pasteAgainSource`/`rememberPaste` design already on `main` in `clipboardOps.ts` and `weaselJsonHandler.ts`.
  That's a redesign, not a merge fix: one of the two designs has to be picked, or the fix redone on `main`.
- **The hand loop, retired 2026-12-23 (kept for when landing stops):** `bash /private/tmp/claude-501/s/932583107991/scratchpad/ready.sh` lists ready branches not on `main`
  (from the `ready:` lines in `~/.local/state/weasel-skulkr/scour/fix-*.log`); leave out 1175 and 1184. At 3 ready, or 30 min:
  `bash /private/tmp/claude-501/s/932583107991/scratchpad/mkbatch.sh <N> <branch>…` makes `.worktrees/batch-hand-<N>` off `main` (next N is
  21), run `scripts/core-inventory.test.ts` there, then `npm run test:fleet -- HEAD --since main` and `npm run test:batch`, each to its own log
  and only with a clean tree. Green → `git merge --no-edit batch/…` on `main`, confirm with `git merge-base --is-ancestor` before removing
  anything (another process often holds the index lock: retry), remove the worktree and branch, then `skulkr scour land --hand`. Push only
  when Mike says to. Dropped and waiting on Mike: 1081 ui.components.Bar and 1107 renderer.shaders.glsl, both stale against `main`.
- **Landed today:** skulkr 5fb60dd (a landing train frees the fleet gate when it closes), and weasel 13b0a6a902 (skulkr's
  verify sets `WEASEL_RELATED_AS_SOURCE`, so a change to a config-loaded module runs its importers, not the whole suite).

## Left from three TODO picks, and Codex's permissions (2026-12-20)

- **Codex:** only weasel has been granted, so blits, windease, perch, and astv still need `node ~/src/skulkr/bin/skulkr.mjs grant --tenant <name>`. The sandbox was probed; no real guided round has been run
  under it. Codex reads its config at start, so a session open before the grant lacks it.
- **Calls made unasked, for Mike to confirm or reverse:** under a worker, a node being dragged is sampled where the scene holds it, not at its ghost;
  a lens's copy of a story never drives its trial's controls; a newly opened isolated trial shows every control until its own frame answers.

## Left from the overnight skulkr backlog drain (2026-12-21)

- **`ui.components.transport` is stuck in skulkr** (11 defects open that night): it was recut away (its files are in another area now); the drain
  drops it ("holds no files") and requeues it, and `scour carry ui.components.transport` says "another skulkr scour is
  working on" it though its lease is free (a probe took it). A skulkr bug in carry, not filed there.

## In flight: working towards a release (2026-12-18)

Mike's words: "ideally we're getting ready for a release" (2026-12-18). He has not asked for the release or a publish. His ruling of
2026-12-16 is `--bump minor`; several pending changesets are `major`, and the flag overrides them. He gave it when asked about
`@weasel-js/stroke`'s breaking `clipRibbon`/`clipWindow` change, read as: that change stands, and its changeset stays `major`.

blits 3.0.0 and windease 3.0.0 are on npm, and `main` takes both.

**Ready to merge:** branch `subscribe-blits` (its worktree was gone on 2026-12-20, cause unknown; both commits are on the branch): alpo 0.5.0, and `subscribe: true` for
blits, so local dev servers, vitest, and tsc follow `~/src/blits`.
Its second commit builds packages through `alpo released`; without it, forge's type build read the checkout's types, took 5.9 GB where it takes 2.1,
and ran out of memory. `npm run build` passed on the fleet from that branch; its new `.onto/tests` line (`npx alpo released -- …`) has not run yet.
Its batch takes a full run, since it changes a dependency.

**Next TODO work:** the runtime/authoring splits of `text-tools` (`TEXT_PAINTER`), `plot`, and `diagram` (`withDiagramRegistry`) are one
arc: each needs a new npm package, so the names and the first publish are Mike's, best done in one 2FA window. The splits were explained
to him on 2026-12-20; not yet decided.

**Held back on purpose:** `@types/node` 24 (the Node in use), and `jsdom` 31.2.0 (vitest 5.1.2 cannot read a Blob's bytes in 31.3.0, which
`PdfDemo.test.tsx` catches; try again on the next vitest).

**The main checkout's `node_modules` may be older than its lockfile.** `npm install` there rebuilds every package across several cores for about a
minute and a half; Mike was asked whether to run it and has not answered.

**Trap when updating vitest:** npm refuses the bump (ERESOLVE) while the lockfile holds the `@vitest/*` family at the old version, since they
peer on each other exactly. Drop the `vitest` and `@vitest/*` entries from `package-lock.json`, then install.

**Trap on the fleet:** alpo 0.5 links blits to a node's own `~/src/blits` as Vite starts, and teitou's is 0.11. `.onto/tests` sets `ALPO=npm`; an
`onto do` running vitest or a typecheck needs `--env ALPO=npm` too, or it fails with blits exports missing.

**Calls made unasked, for Mike to confirm or reverse:**
- A rig reads and stores its nodes through their containers (`rig-in-containers.md`, breaking). Scenes that stored world poses under a rig node to
  suit the old reading need `IDENTITY_POSE_COMPOSITION`.
- A selectable `ItemList` with cuts or group heads is announced as a grid. No axe check was run.

**Next:** Mike's word on the release, the highlight picks (`npm run release:pick`), and q-1296.

## Landed, calls not yet acknowledged: the architecture specs from the skulkr defects (2026-12-16)

**For Mike to answer:** q-1296, whether a saved SVG should keep a page's own lock, hiding, units, level of detail and layout. Today it reports them as lost.

**A call made unasked, for Mike to confirm or reverse** (the others are in `docs/unruled.md`):
- DOT export warns about any container whose box isn't fitted to its members.

**Limits on speed** Mike gave: any control's drag 0.01 ms more a move, a one-node ghost drag 10.3% (both 2026-12-16). They are no
precedent for other cases.

**Open, and needing a file nobody here has:** a real Inkscape, Illustrator, After Effects or Graphviz file, to check for false warnings on import.
Those checks used files typed by hand. Diagrams saved before `format-coverage` 2 have no `laidOut` mark, so they warn until laid out again.

**Seen and not chased:** opt-in property test `trialUndo` fails with the old emitter too; ui-input
`slider` and registry `match` each failed once during `ownership-tokens` 1, unchecked against the old code. `onto do -- npm run typecheck`
once exited 0 on a tree with a type error, cause unknown.

## In flight: the TODO list's `[agent]` entries (2026-12-14 evening)

Mike's words (2026-12-14): "do the agent P2s, then start on the P3s". The number it moves:
`grep -c '^- \*\*(P[23]) \[agent\]' docs/TODO.md` (and `docs/PERF.md`). Kouhai tracks it as t-1241
#weasel-agent-p3-queue; settle it when the P3s are done or Mike stops the run.

Mike's words (2026-12-15 evening): "push, then do any agent-level todos we can". Pushes since are his call: `git log --oneline @{u}..HEAD` shows what is unpushed.

**Speed costs accepted by the controller, not by the maintainer** (told of the second and third, no word back):
- Rebuilding the pick index over overflowing labels already drawn costs 8.2% more (16.3 → 17.6 ms at 10,000), over the 5% limit the
  controller set. Accepted by the controller because the first pick after it is as much faster.
- A 200-value chart drawn in full is about 8% slower (0.014 ms), over his 5%; accepted by the controller for its size.
- A tiled layer on the main canvas is 6% slower averaged over frames with the fade (1.5% at the median); 3D snapping is up to 20% slower.

A brief to an agent in this run carries a speed limit: 5% on a case the change doesn't help.

**Calls made unasked, for Mike to confirm or reverse, and not in `docs/unruled.md`:** a nested canvas ranks its own deps from 0 (reverses 7677c3d077, 2026-11-25); a binding on a named handle outranks one on the node kind under it, in every package; a request's `viewId` still wins over a snap dep's pinned one (the entry asked the opposite); a pill Badge in a link drops the underline and no longer wraps (f868a3056c); a centered titlebar title centers on the strip through a container style query (bfcb781bf6); HUD right-to-left caret rules were chosen by the agent after macOS (word steps, Home/End logical, a caret keeps
its side at a direction boundary, Ctrl+B/F logical; bfa0e6f5ae).

**Property tests:** `WEASEL_PBT=1` replays one fixed seed. About 20 tests fail on fresh seeds only because they
count too few cases of some kind; `.worktrees/p3-pbt-failures-fresh*` hold those runs. `p3-lines3d-*.log` in `.worktrees/` are the kernel3d
line pass's raw bench runs, kept.

**For blits, not filed there:** 1.11.0 ends a voice that is reversed at its start and then stopped before a frame. Animator works around it
(`f2c480ee59`); the fix belongs in blits. Not checked against 3.0.

## Waiting on Mike: the guide examples' palettes (2026-12-14)

The guide's docked toolbars now sit on one wrapping row and History sits under the sidebar's tabs (steps 30, 31,
32, 35, 36, 40, 46, and 47). Offered and not done: the tool palette and the stencil palette still sit on rows of
their own in every step; Mike has not said whether they count as toolbars to put inline.

## The guide: drafted, not yet reviewed (2026-12-13)

All 137 reference pages and all 58 chapters are written (`docs/guide/content/status.md`), and every step's controls are the UI kit's. The plan
and its decisions are in `docs/guide/content/outline.md`; how a page or a chapter is written is in `docs/guide/AGENT-BRIEF.md` and
`docs/guide/CHAPTER-BRIEF.md`; what each hook and script does is in its own header. The next work on the steps is the shared source, above.

**❓ For Mike: Stoat does not converge on WeaselChart.** The outline records (2026-12-12) "literal convergence:
its last step *is* `apps/chart`, to be cut back later if it costs too much", and Chapter 1 ("The example: Stoat", and its
row for 53) and reference 16.1's WeaselChart section say Stoat ends as `apps/chart`. As drafted, Stoat's last step
is 47's, an app of its own sharing no code with `apps/chart`, and Chapter 53 (a3b67d04df) says so. Either cut the
decision back (outline paragraph and row 53, Chapter 1, reference 16.1: Chapter 53's agent proposed "heads toward
WeaselChart; Chapter 53 reads it and maps each part back") or add a last Stoat step that is `apps/chart`. Left
unedited: the decision is his.

**❓ Waiting on Mike, from the same session:** whether to mark the 174 settled-but-unread weasel kouhai items read
(`kouhai ls unread --repo weasel --all`). Four weasel items remain owed; all need him or real work
(`kouhai ls owed --repo weasel --all`).

**Not reviewed by the maintainer:** the ontology, any reference page (one page per section, and the voice, were a session's calls), and the chapter
list, which a session grew from 41 to 58. Built on his asks and shown or landed with no word back: the status page; the site in weasel's
theme colors (light-mode code on `surface-sunken` reads heavy on a page dense with inline code); the cyan atom that marks React names; code
names linked to their source; the glossary's "Paint kind" entry (e4064be18a); the nav that opens one part at a time, as the fix for the page
scrolling twice; and Stoat's Box glyph, which could be read as a "remove" badge.

**Decided (2026-12-12 and 2026-12-13):**
- weasel is an engine that also ships a widget kit, on the maintainer's correction: never write "not a widget kit".
- The site lives in `docs/guide` rather than `apps/`, so chapters stay readable as files beside the outline.
- When a chapter shows a wrong source link, fix the rule in `hooks/source_resolve.py`, never the chapter's prose.
- Calls by sessions, not the maintainer's: the link switch also shows on the built site, with GitHub and API reference alone; Stoat's "100%"
  wears the kit's `reset` glyph, for want of an actual-size one; Chapter 9's menu schema is written with `pref.group` and `pref.action`,
  which Chapter 20 teaches, so Chapter 9 points ahead.
- A suggestion from Chapter 33's agent, not acted on: the routing lab's stub belongs on diagram's `orthogonal` router and its tension on
  `bezier`, once tuned.

**Traps in the guide:**
- A hook edited under `dev:guide` is not reloaded: `emilia down dev:guide`, then `emilia up dev:guide`.
- Renaming an ontology heading breaks every link to its anchor. `emilia logs dev:guide | grep -E "not found|does not contain an anchor"`
  names each broken link after a rebuild, and `--strict` (fleet only) fails on one. Renumbering a chapter means its filename and title, the
  nav, the outline's tables, and every "Chapter N" in other pages.
- Wait about five seconds between `guide-wire-page.mjs` and `git add`: the dev server's rebuild runs git and holds `.git/index.lock`.
- The maintainer edits guide files in this checkout while a session runs. Read a file's `git diff` before committing it by path.
- Stoat's typecheck needs overrides, since its tsconfig alone has the wrong `rootDir` and no vite types:
  `node node_modules/typescript-7/bin/tsc -p apps/guide-stoat/tsconfig.json --rootDir . --types vite/client,node --singleThreaded`.
- From step 32, a step's session is stored under `stoat.session.<N>.*` (`SESSION` in `document.ts`), so each step needs its own number there
  and a test clears every key starting `stoat.session.`. A shared `document.ts` has to keep that.

**Traps in a step's browser test:**
- Import `@weasel-js/theme/tokens.css` first: without the tokens a `calc()` on one is invalid, a slider has no width, and a drag goes nowhere.
- The test window is 414 pixels wide, and a canvas that is not on screen never paints: scroll it into view before reading its pixels.
- Handles paint a frame after the selecting click, so poll for one before pressing it. Poll the pixel a change alters, never one that already
  matched before the repaint.
- A `contextmenu` or drag event's client point is whole pixels, so compare a pose made from one to within a unit.
- An open popover or menu hides the rest of the page from role queries (`{ hidden: true }` reads past it). The toast queue outlives the app
  that mounted its region, so dismiss a toast the test raised.
- A drag of the kit `Slider` is relative to where the thumb was grabbed: read its rect fresh each drag. A held key that switches the tool
  needs a wait before the drag. labkit redraws a row's label when an auto lever pins, so query it again.

**Open, found while writing it and filed nowhere else:**
- ui's `dlog` module re-exports `dlog` and `isDebugEnabled` but not `dwarn`; core exports `mergeVisibilityRules` from
  `domains/chrome-caps/index.ts` but not from its barrel; `TextClusterRule.stroke` in text is deprecated and never set.
- `ActionsProvider`'s menu host has no `values` or `onChange`, so top-level value leaves are dropped and `showIf`, `enableIf`, and `activeIf`
  go unchecked there. Read from source, not run.
- `core/persistence/codec.ts` decodes a legacy path's `null` as `0`, though `null` is how JSON wrote a NaN; whether it should decode to NaN is
  undecided. `gateLayer.ts`'s header argues for chrome-caps because they gate the hit-test as well as the paint, but `gateLayer` gates
  `hitTest` too. `packages/guides/src/layout/strategies/freeform.ts` says `snap` needs "an external drop-target source" that nobody found.
- The README's marks, which feed §1.2's map, say `menu` needs a browser, though its own code reads no `document`, `window`, or `navigator`,
  and `dither` needs a browser and WebGL2, though `ditherPixels` runs anywhere.
- No ontology section lists the properties trait (`createNodeProperties`), the flag ops (`createSetHiddenOp`, `createSetLockedOp`), or the
  color and trim override registries. No script measures a viewer's whole bundle.
- In step 29, a node selected when connect mode is entered keeps its selection outline, since the kit's chrome rule hides the outline only
  in a mode that allows editing anchors. A devtools `click` on the page's chapter picker once chose the list's first chapter; not checked
  with a real pointer.
- In other repos: lbx-editor's `CLAUDE.md` says weasel is pinned at 1.11.0 (it is 2.1.0); skulkr's `dashboard/README.md` and `main.tsx` call
  features unreleased that 2.1.0 carries; segmento's `bend.ts` shim for the pin-warp rename is dead, its lab passes `labChrome={[labLoupe]}`
  without `loupe={false}` (possibly two loupes, unchecked), and it uses geom's pin warp without listing `earcut`.

## Landed, calls not yet acknowledged: scour's runtime checks against the types (2026-12-08)

Mike's words (2026-12-08): "i'm reviewing the results of all of these skulkr fixes, and at least in the other repo, it
made a lot of correctness-oriented fixes with runtime checks that slow things down. in a lot of these cases, we could
have just tightened the type system instead. skulkr's brief has been updated; can you take a look at it and then go
through the existing codebase and identify things to roll back that are slowing down runtime perf and don't fit with
the new approach" / "we want to be a little more strict than it says, because we're an engine: we DO need to protect
against weird-but-valid input cases, although we can narrow the definition of valid to meet that" / "actually let's
take a rough count of how often those runtime checks would still apply. if we're sacrificing like 30% performance for
them, then i don't think it's worth the dev ergonomics" / "let's tighten the types in places where it makes sense".

**Rules settled (2026-12-08):** a value weasel's declared types accept is valid input, however unusual, and must work;
a value weasel shouldn't accept is refused by a narrower type, not a runtime check; runtime validation stays only where
untrusted input enters (parsing, loading, pasted data, snapshots). Numeric-range checks (integer, positive)
stay: TypeScript can't express them without branded types, which cost callers more than the checks cost. A finite check goes by
`docs/conventions.md`, "A `number` is finite" (2026-12-17).
skulkr's weasel briefs say this as of skulkr `5aeb40f`.

- **❓ Borderline keeps, Mike hasn't ruled:** `renderer/src/gpu/webgl/WebGLDevice.ts` checks `getContextAttributes`
  and `getExtension` are functions only for partial GL test stubs (removing them means completing the stubs);
  `renderer/src/meshPaint/surface.ts`' `isValidPatch` re-validates a typed `MeshPatch` deep in the renderer, which is
  entry-point validation in the wrong place.

## Landed, calls not yet acknowledged: selection outline speed, SVG tspan fixes (2026-12-07)

- **Visible change:** selected nodes now share one outline that doesn't cross each other's ink (the solid
  outline is the ink dilated on the GPU; a dashed or non-`outer` outline still traces).
- **❓ Zoom:** zoom re-measures each selected path's handle box per scale (~2 ms/path); reusing across scales
  moves the box under a pixel. Mike hasn't ruled.
- **Unused export:** `trianglesToPath` (`@weasel-js/geom/booleans`) stays public, but nothing in the repo calls it now.
- **❓ D88 overturned (2026-12-07):** scour D88 had a nested `baseline-shift="baseline"` inside a `super`
  return to the baseline. `9e15383ab7` reverses it: SVG measures a tspan's shift from its parent's shifted
  baseline, so it stays raised, dropping only super's size. D88's changeset was rewritten to match.

## Pushed, calls not yet acknowledged: four picks from the TODO queue (2026-12-05 night)

- **❓ Diagram JSON calls awaiting Mike:** new optional graph-page `type`; new `embeds` list (`PageEmbed`), each
  naming its container rather than sitting in `members`; format version 3 (v2 still opens, cross-page connector
  points now measured from the `from` page); a nested plot or sequence imports into a group of its own
  (`<embed id>/group`). `type`/`embeds` changesets are `minor`.
- astv's `kernel3dIconNames.ts` workaround can go: weasel 2.1.0 carries the `IconName` types it stands in for.
- **Left open, no entry yet:** a container sized to its members doesn't count an embed, so a nested plot can
  reopen outside it; the atlas decode doesn't set `colorSpaceConversion: 'none'`.

## Pushed 2026-12-05, calls not yet acknowledged: eight new TODO entries (2026-12-04 evening)

The calls were shown to the maintainer on 2026-12-05 without a reply. Delete this section once they have read the calls below.

Calls made without a ruling:

- New public API: hud's `MenuWidget.setEntries`, ui's `PrefsPane` `schemaGroup` prop and `WalkCtx.unconditioned`,
  and gestures exports `focusedElementOf`. hud, ui and gestures changesets are `minor` for these.
- When a condition hides the group between two runs of Prefs rows, they stay two `.rows` elements, spaced as one run
  (`.pane > .rows + .rows`).
- Routing's `landedNestedIn` and `activatingSurface` read the composed path too. The entry didn't list them; they have
  the same blind spot.
- The SMIL test was wrong, not the import: Chromium fires a repeat event one frame late. The test now reads
  Chromium's `getStartTime()`.
- The labkit cause (a surface with no tiles never ran `onFrame` on resize) is read from the code. It was not
  reproduced in a browser.

Left open, with no entry yet: no test starts a spring part-way (`handle.seek`). The paste channel's shadow-root read
is tested only through `inModalOver`. `docs/unruled.md` (`loop` and `tweenLoop` drop each pass's leftover time)
could use the new `ahead` argument on `starting`.

## Draw migration: done and pushed (2026-12-04)

What stayed in draw, and why, is in `docs/retained.md`. Raise with Mike: path-tools `usePathEditMode` breaks (major changeset); 3e renamed
color actions (`color.swapFocus`, `color.toggleNone`); 3b renamed `record.*` ids to `replay.record`/`replay.play`;
`@weasel-js/replay` is my naming; unmounting `useModeMachine` now leaves the machine in its
mode (StrictMode fix, `bfaa5aa918`). Delete this section once he has.

**Load rules Mike restated 2026-12-04, hard:** no test, typecheck or build runs on this machine; at most two agents at
once, asking before more than one; `npm install` always takes `--ignore-scripts`.

## Open from the animation import (2026-12-03)

- **🧨 Self-authorized by the SMIL agent:** a clip can say "never ends" (`duration: null`, a window `[in, null]`),
  `f1956d2330`. Revert that commit to undo it.

## In flight (2026-11-30)

- **Fleet runs with alpo links: designed, not built.** Mike asked (2026-12-02) "is there something we could do to alpo
  and/or onto so it facilitated fleet runs with local links?" Pitch, unanswered: onto gains companion repos on a job
  (`--with blits=<checkout>`, synced like the main tree, `ONTO_TREE_BLITS` on the node); alpo gains a node-side step
  that runs `alpo link <lib> --from $ONTO_TREE_<LIB>` and builds the library; weasel's `test:fleet` passes the links
  through. A linked run checks a branch and never gates a merge.

- **The kit's loupe is on `LensOverlay` (2026-11-30).** Left:
  - Task 12's outside consumers are moved on unpushed `loupe-on-lens` branches (2026-11-30): agnew `bcc2e06`
    (`ArtLoupe.tsx` gone; the canvas sits in a `<LensRegion>`) and transom `d98de34` (`ImageLoupe` on `<LiteLoupe>`, its
    smooth and vector modes as a `LensSource` of its own, since `LiteLoupe` has no `render`). Both typecheck against
    `main`; neither has a loupe test. weasel 2.1.0 carries the loupe, so they merge after a look in a browser.
  - Not seen in a browser by a person: the default lab loupe over a canvas stack, a DOM trial, and a WebGL canvas, and
    the lite loupe placed outside its host. Every `labkit/Loupe/*` story was screenshotted headless (wall zone
    `weasel`); the parked-lens coordinates in `LensOverlay.stories.tsx` fit a lab body about 900 px wide.
  - Rulings made in this arc (2026-11-30), my calls: `SceneCanvas` gained `testHook` (the lens canvas opts out of
    `__weaselTest`); the trial eyedropper is a dispatcher action contributed to every camera, Orbit included;
    `watchDevicePixelRatio` moved to `@weasel-js/react`, core re-exporting it; the lite loupe portals through
    `fixedSeat`; a bare `<LiteLoupe>` in a lab with its loupe on warns once in dev; `createFullLoupe({ lenses })`
    opens a lab's loupe with lenses parked.

## Decisions taken in conversation and not visible in the code

- weaselchart's grid and snapping (2026-10-19): pipeline mode's route editing takes the same snap change with
  no opt-out (readout-colored guides, Shift locks a bend's direction, Ctrl turns snapping off); grid and
  snapping are chart mode only, and pipeline mode's Look is a pref; kernel3d honors `SnapBegin.omit` but not
  `sources`, which are 2D-typed on purpose, and a 3D host warns once if handed any.
- Slider's slim face was dropped on Mike's word (2026-10-24), when `density` became `trackHeight`, `thumbSize`
  and a `dot` thumb shape.
- Quantity tones (2026-11-27): a ramp is a display option every kind honors, like `infinity`. It ships stepped
  and `blend` modes (blend uses paint's OKLab code, so quantity depends on paint). `html` carries `data-tone`
  and no inline color. `spoken` appends the tone's name. Mike asked for the band-list model moved from ui's
  BandEditor into quantity in the same change.

- skulkr tiers (2026-11-28): `text-shaping`, `diagram-formats` (all four areas) and `pdf` are `low` for saturation
  testing, because Mike wants little audit budget spent on them. The rules live in skulkr's state (`skulkr tier` lists
  them), not in this repo.

## Traps

- onto keeps one tree per repository per node, so parallel arcs want their own nodes, and a full
  `npm run test:fleet` queues behind an arc testing on the same node.
- `onto do` ships the working tree when a node takes the job, not when it is sent, and a job can wait a minute for room. Leave the files
  alone until its `job <id> on <node>` line.
- Before stopping a process by its PID, read its full command line: a session killed two harness git wrappers it took for its own watcher.
- Run a subagent controller from outside a worktree: a session inside one locks every subagent to it.
- Two sibling worktrees (`fix-keys`, `fix-overlay-theme`, 2026-11-07) ended up holding each other's uncommitted
  tracked edits, new files excluded, while both ran `onto do` jobs; the cause is unknown. Give parallel agents in
  sibling worktrees a brief that forbids `git stash`, and diff any leftover files against the merge before removing a
  tree.
- Two commits in agent batch 7 do not build alone (5b7d0acfe, 11e2b7d6f); the merge's tree is the gated one.

## Not seen in a browser

Passed its tests and was never looked at by a person. Delete a line when someone has.

- 2026-12-21, jsdom only: a workspace tile dragged under windease 3, by its grip.

- 2026-12-19: read-only editing sessions, minimap markers for other views, `FeaturePreset.resizeBehaviors`, dropping shapes into a container
  beside their connectors, and picking an isolated group's children. Chapter 37's split view changed most visibly, since its minimap moved
  into the left view's corner.

- 2026-12-16: the kind editor (`packages/prefs-editor/src/KindEditor/`; Mike said "looks good" to it and its calls): Mixed in the panel
  card, the ghost drag, and a host kind's renderer outside the test. labkit's `labStale` toast (the plugin and the toast were tested apart).

- 2026-12-13, the guide: a drag inside an embed drawn scaled down; a copy in one tab's embed pasted in another's; step 36's large document;
  step 39's WGSL; a source link opened in VS Code, Cursor, WebStorm, or Zed.

- 2026-12-02, jsdom only: several children of a layout container (slots, tile grid, quadtree, snap points, a diagram
  lane stack) dragged together landing side by side in drag order, from inside the container and from another.

- 2026-11-29, headless only: the rail `PrefsDialog` pinned at 10% down (`--wzl-dialog-top`/`--wzl-dialog-left`), in a
  real app's prefs, and any app dialog that was centered still sitting centered.

- 2026-11-29, headless only: `Oswald Tabular`'s `$` in a real UI readout (the size sheets were a standalone page).

- 2026-11-18, jsdom only: a lab's Escape out of presentation, now the `lab.presentation.exit` action, leaving a
  focused text field or an open modal its own Escape; `useUndoKeys` in a lab built without `<Lab>`, leaving an
  open menu its own Mod+Z; the long-press ring after its model moved to `@weasel-js/gestures`, on a real touch
  or pen hold.

- 2026-11-14, by eye only (the rest of the day's list was driven headless the same evening): the look of
  kernel3d's axis-move handles in the 3D lab (`npm run dev:3d` in `packages/labkit`), which have no hover state
  beyond the move cursor; the `timeline-frames` demo in a headed Chrome, which asks once before a site saves
  several files; labkit's annotation options bar squeezed beside its siblings.

- 2026-11-09, round thirteen: two 3D views on one surface picking through their own cameras; View › Snapping and
  Mod+Shift+;; MenuBar's Alt+letter only with focus on a title; a press on a selected lens taking focus back;
  a job's Cancel staying put as its count climbs.
- 2026-11-09, round twelve: Cmd/Shift-click selection and the range box; a curved slider's values along its arc;
  an empty prefs fragment's drop slot; the API panel's typedoc links and overloads; Path Edit's Enter yielding to
  slice, pen and spiro.
- 2026-11-09, audit round eleven: right-to-left arrows in `PageTabs`, `TokenField`, `ItemList`, the icon picker,
  `PrefsRail` and `Tree`, and a right-to-left `Tree` drag; a long letter-spaced underline on a retained surface;
  Undo order between marks and settings in a lab; packet and radar editors clamping a typed size.
- 2026-11-08, audit round ten: a thick hatch fill's tile corners (no notches past a 2.8-unit line); an ELK self-loop
  naming one port drawn round a corner; the eyedropper picking and the hand panning over a measurement in draw;
  draw's page clip after a reload; arrow keys then Tab leaving a `SwatchGrid` from the swatch reached.
- 2026-11-08, sweep and tiling: a drag across `ToggleBar` (`sweep`, multiple mode) or `OptionsBar` setting each
  segment it crosses, in a real browser; a wrapped bar (`columns`) drawn as one well rounded only at its outer
  corners, and `lastRow: 'fill'` stretching the short row (ToggleBar stories `Sweep` and `Wrapped`).
- 2026-11-08, eyedropper arc: labkit's Eyedropper toggle and picked-color readout in a trial's toolbar
  (and that a click on the stage picks while it is on); draw's eyedropper on `I` in the tool palette, its
  cursor, and that a pick sets the focused fill or stroke.

- 2026-11-07 night, audit round five: theme-editor's palette lab anchor rows (kit `ColorField`/`NumberField`) and
  preset buttons (kit glyphs); guides drawn with `dash`; devtools rows keeping their place as the buffer drops entries.
- 2026-11-07 night, audit rounds three and four: draw's rulers reading CSS px at 96 to the inch with point and inch
  steps; the Timeline shading a nested timeline's lanes past its declared duration and dimming the keys there; text
  typed through an input method taking an armed style; a line of mixed faces clearing the deepest descent, against the
  edit overlay's CSS; a paste ending in a line break keeping it; draw's Paper select showing Custom.
- 2026-11-07, rulers: draw's View > Show rulers and the site's Rulers demo (`#rulers`). Ticks following pan
  and zoom, labels switching to millimeters over the demo's half-size part, the pointer marker, and dragging
  a guide off a ruler, moving it, dropping it back on a ruler, and undoing each. The look is provisional.
- 2026-11-03, dither demo: the Marks toggle (snapped to dots / as drawn), "By mask" now built from the id
  buffer, and an insert's drag preview fitted to where a size-snapping rule lands it.
- 2026-11-03, draw: a shape hanging off its page, saved as SVG and opened in another viewer (clipped at the page)
  and back in draw (still on its own page).
- 2026-11-03, 3D lab (`npm run dev:3d` in `packages/labkit`): its tool palette and the `ui:cube` box tool, undo
  after a press in the 3D surface, the menu bar in a lab's header after the title, and a narrow lab's header
  wrapping.
- 2026-11-02, measure: a measurement inside a frame declaring `units.drawnAt` reads that frame's true length
  (30 world units in a 0.4× drawer read 75); ends in frames that disagree read in the scope they share.
- 2026-11-02, stroke trim: the site's Stroke trim lab (`#lab-stroke-trim`) holds every case beside its exported
  SVG, with Write PDF. Seen there headless: rounded and stretched rounded paths, inner/center/outer squares, and
  canvas, SVG, and PDF agreeing (wall, zone `weasel`: 190854B0, FED374F8). Not yet looked at: zooming in on a cut
  (it should not move), dashes and Pace set to Anchor on a trimmed run, a start past the end wrapping a closed
  path, and draw's Trim row (Start, End, Pace under the stroke's markers) on a drawn shape.
- 2026-10-30 evening: rows along an arc following the arc's direction (`Bar`, tabs, radio groups, swatch rings);
  the trial status strip's scale readout about 1.5 px higher; `ListEditor` entries holding a draft until blur;
  pattern and simple even-odd fills drawn in the batch; `CurvedLabel` with no bidi engine registered.
- 2026-10-30: small atlas text (16px and below at DPR 1) under area coverage, against the edit overlay;
  `SelectionPanel` drawing a nested `tab`/`panel` in place; a per-vertex-colored shape drawn in the batch; a
  dev server recovering a missed file event (its `[watch]` log line).
- 2026-10-30: the site's ELK demo (`DiagramElkDemo`) under network-simplex placement, which moves its nodes.
- 2026-10-30: `layered` keeping long edges inside the drawing, and `bezier` legs between facing ports kept
  inside their band, on `CLOUD` (before/after on the wall, zone `weasel`: F356DA5C and 9E878B57 before,
  0B209999 and 46CC661B after, each bezier then orthogonal); seen only as SVG drawn from the routed points,
  not in the site's diagram demos.
- 2026-10-29: grid and guide snaps landing a stroked shape's drawn box (and its center or far edge), equal
  spacing and alignment marks on a turned resize, a multi-node move snapping its union box; `layered`'s new
  group ranking and tight group boxes in the site's diagram demos (before/after on the wall, zone `weasel`,
  A017E84F and 8DBF1F36); nested rect clips in the renderer.
- 2026-10-28: the prefs pane's single scrollbar clearance with a mouse connected; the turned `step` symbol's
  title; draw's `registry-enum` radios; the custom shader demo on a clock; the Export literal drawn plain then
  colored; kernel3d's footprint and aim on the ground plane; the view snapped to whole device pixels while
  panning; forge's Issues panel listing through `gh` and its Report page; the `--wzl-workspace` ground in draw
  and the asset editor, light and dark; the 13 text fields under an input method; Roughen, Zigzag and Pucker & Bloat in draw's
  Path menu, their glyphs (wall, zone `weasel`, CABD0CBC), and their keys (Alt+Shift+G, Z, K).
- Agent batches 2–10: the redrawn path and warp glyphs (wall, zone `weasel`, 5FEDE721) and the boolean-group
  glyph (702ADFE6).
- 2026-10-25 batch: the Tooltip fade, the square lens body's line-track zoom, a squeezed `ToolbarDock` row, a
  torn-off bar keeping its state, the disabled-tab dimming, and draw's effect-node titles.
- 2026-10-24 batch: the forge loupe fixes (Follow holds, wheel scrolling under a lens and into an isolated frame,
  Live readouts, nested-lab top canvas, scrolled isolated stories, Pixels on an index page), popovers and context
  menus in a magnified copy, Live copies painting `--wzl-surface`, and the "Nothing under the reticle" background.
- Appearance axes (2026-10-24): every color change: grade and emphasis on panels, dialogs, callouts, badges,
  code and buttons; dot thumbs; `stance="confirm"`; the Callout's accent wash; info badges and toasts on
  `--wzl-info`; Badge `warn` on `--wzl-warning`.
- Forge loupe (2026-10-21): the three CanvasStack lens fixes (zoom reaching the Live copy, the reticle's pose,
  the chrome strip below the handles).
- Menus: the menu bar's pointer and keyboard behavior in real Chrome and Safari, Option+letter on macOS,
  `MenuButton` in `LabSwitcher` and `CommandBar`, the `.frame:focus-visible` ring, and a link row released with
  Cmd held after a long press-drag (`window.open` from a pointerup may be blocked as a popup).
- Renderer: the `u_origin` shader path for large translations, the `a_position` pin, skewed text and images,
  the glyph atlas reclaim, an emoji at any size, and the split SVG export.
- Canvas: the size a kit canvas takes from core's stylesheet, in `apps/draw` and the site's demos; a pre-built
  slot layer.
- Chrome: the rotate ring, a live resize, and gradient handles on a skewed node; the rotate snap; the selection
  chrome on a dragged diagram group; the new layouts under a drag; `MultiSelectDemo`'s corner resize.
- ui: flat buttons; "None" on a nested paint; the bar
  overflow menu; `QuantityText`; a label row in `PrefsForm`; the theme editor's dead-draft screen; `Split`'s
  sidebar as a size container; the toast hover and held stepper fixes; the Trim and Merge icons.
- draw: the grid and snap buttons, the path-edit entry, toasts, the Import button, and its two split dev pages.
- Site and demos: the site without its own palette, the source tabs, `AnimationDemo` on the kit's adapter, the
  rig tools demo's live weight stroke, and the `pretty` output in `SvgDemo`.
- forge and labkit: forge's two hot-update fixes (server side; needs `WAKE_PATH=/nonexistent`), and labkit's
  surface ghost and wheel-over-mark fixes.
- Pass 6, renderer: the batch's sampler tree, its per-vertex color matrices, synthetic bold in the run, and a
  gradient measured from its own start.
- Pass 6, canvas and scene: the adopted canvas size rule on a high-density screen, a container's label over its
  children, the text edit overlay under a framed container, draw's page through `pagesLayer`, and a panel slider
  drag with the canvas following.
- Pass 6, ui: `ToggleBar`'s `minimal`, minimal bars at `md`, `ActionBar` on `Bar`, a bar's `menu` overflow, a
  heading leaf in `PrefsForm`, dimmed units in `BandEditor` and `Transport`, the bare `MenuButton` trigger, badge
  padding under scallops and spikes, the slice icon at 16px, and `GradientEditor`'s focus ring and the editor
  inside `PaintField`.
- Pass 6, labkit and forge: `LabSwitcher` on `MenuButton`, the viewport controls as `Button`s, the
  unreadable-records strip, the stage re-fit, a kept story frame through a viewport change, and the twelve
  stories rewritten to render from args.
- Pass 6, site: every package page, the root that no longer scrolls, the color mode control, the demos in light
  mode, and the plasma panel's hover.
- Pass 6, SVG: the `<tspan x dy>` lines and the split marker paths in a viewer.
- Split values in `PrefsForm`: the marks in a heading and in a bar cell.
- Path editing (2026-10-14): Retract and Symmetric in draw's bar, Shift on a handle drag, the Simplify and
  Offset sliders' previews, Cut at Crossings, Join and Average, Cmd+D after a move, rotate, resize, and a
  duplicate-and-move, Space during a shape drag, and a star's Points and Inner rows in the inspector.
- Menus (2026-10-16): a bar's menu flipping above its button near the viewport bottom, the WebGL menu placed
  under a rect, and a menu asset previewing open in the asset editor without taking focus during a rename.
- weaselchart (2026-10-20): the grid, snap to grid, alignment and spacing marks on a move, a route bend snapping
  with Shift and Ctrl, a stencil dropped beside a shape, and the Preferences dialog.
- Overnight pass (2026-10-20): a `ToolPalette` grid's arrow keys, a disabled bar button's tooltip, a cleared
  clearable field in labkit, the corner panel's shape row with no shape, the loupe through a real drag, and a
  scoped container's length fields (no app passes `units` yet).

## Weak evidence

- The animator's frame-cost and churn numbers are single runs on a busy machine.
  `node tests/perf/target-reads/run.mjs` on a quiet one is the check.
