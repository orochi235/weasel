# Handoff: weasel main

For the session picking this up: what is in flight and what has no other home. Open work is
`docs/TODO.md`. Calls made without a ruling are `docs/unruled.md`. Decisions and traps from finished arcs are
`docs/retained.md`.

## Landing the eleven refused fix runs (2026-12-30, msb account), start here

Mike, word for word, 2026-12-30 about 10:20: "what's going on with the wedged landings?", then about 10:50 "go" to landing them. The number it moves: the unlanded
runs at the foot of `skulkr fix ls --tenant weasel` (eleven at the start: 2524, 2540, 2541, 2561, 2562, 2564 to 2567, 2569, 2570). Kouhai t-1659.

**Why they were refused.** Fix 2559 deleted `useLabelledByResolves` as unused two minutes after fix 2557 put it in `NumberField`; `main` was broken from 07:49 until `d00734a43e`
(09:17). 2559 got in because single mode merges onto a `main` that moved and does not test again (`main moved; … not testing again` in its log). 2524, 2540, and 2541 failed on
`fleet-triggers.test.ts` (fixed on `main` at 09:39) and `Transport.browser.test.tsx` (0.4px, looks flaky).

**Two routes, both begun.** State and logs: `~/.local/state/weasel-land-unwedge/`; skulkr's own logs are `land-<area>.log` in `~/.local/state/weasel-skulkr/scour/`.
1. `skulkr fix land` on the five whose own verify passed: `labkit.lab.page` (2524), `core.domains.snap` (2540), `core.interactions.gestures.shared` (2541, a conflict in
   `editing/src/actions/clone/action.ts` that skulkr repairs), `quantity.kinds` (2561), and `ui.components.CurveEditor.functions` (2562, landed at `0dd1c5d358`). `first5.pid` is the
   process; `launch.py <name> <area>…` starts one again, detached.
2. 2564 to 2567, 2569, and 2570 are merged in **`batch/2026-12-30-unwedge`** (`.worktrees/batch-unwedge`). Their verifies failed only on the broken `main`, by their repair jobs' reports.
   **Not `skulkr fix land` for these:** it would take a branch whose tip moved, but skulkr counts a fix only from a batch whose verify passed, so the defects would reopen and be
   paid for again. A hand landing and `skulkr fix record` mark them `byHand`, which counts.

**Landed:** 2562 (`0dd1c5d358`), 2561 (`dadbb8ce16`), and 2540 (`624d7a2329`). The fleet outage of 11:00 is over.

**Left, in order:**
- 2524 was refused over one test, `SceneCanvas.repaintOnCommit` (13 paints for 12), which its changes do not reach; it passed 3 of 3 on the merged branch, so it was relaunched about 11:45
  (`lab2.pid`, `lab2.log`). A second refusal over that same test means look at the test, not the branch. 2541's conflict was repaired; its landing tests come after the repair's
  verify (`first5.pid`).
- When both have ended: merge `main` into the batch, then run `batch.sh` in the state folder, detached (typecheck, then `test:batch`; results in `batch.status`; delete the old one first). Its first
  run stopped only because it lost msb-uai. Green: fast-forward `main` to it if `main` has not moved, else merge and typecheck again. Then `skulkr fix record --dry --tenant weasel`, which
  should list those six, and again without `--dry`.
- Typecheck `main` after everything is in, since route 1 has the same gap 2559 went through. `onto promote` pushes `stable`; push nothing by hand.
- Settle kouhai t-1659, remove `.worktrees/batch-unwedge`, and cut this section.
- Told to Mike, not ruled on: closing that gap in skulkr's single mode (`src/scourLandSingle.mjs`).

**`CssVarsPanel.test.tsx` times out on loaded nodes** and got 2540 refused once. Mike, about 11:35: "yeah fix cssvarspanel in a new tab now". The session "Stop CssVarsPanel tests timing
out" has it, on `cssvars-panel-timeouts` (`.worktrees/cssvars-panel`); it reports the branch ready and does not merge, so it goes in with a batch.

**Also waiting: `prefs-looks`** (the prefs form as he had it mocked up, "build the prefs form as mocked up"), finished and committed on its branch, reported to him with pictures. It sits on
`batch/2026-12-29-prefs`, another session's, and goes to `main` in a batch after that one. `SidebarPanes.seams.test.tsx` failed in its fleet run and was not rerun.

## Single-branch landing (2026-12-29, msb account)

Mike, word for word, 2026-12-29: "switch it" (to skulkr landing weasel's fixes one branch at a time), then "i'm ok with auto pushing in weasel on the
stable gate". It replaces batch landing for scour fixes. The number it moves: fix branches waiting to land, `skulkr fix ls --tenant weasel`,
the rows that say `landing`.

**On `main` since `11a4c30c1d`, whose whole fleet run was green** (`~/.local/state/weasel-land-single/landing.log`):
- A fix branch lands on `npm run test:landing` (docs/fleet.md). Landings do not push.
- `onto promote` tests `main` whole each hour, moves `stable`, and runs `npm run push-stable`, which sends `stable` to origin's `main`. I took his words to mean that: push
  what passed the gate. Nothing pushes `main`'s untested tip. Pushing by hand still needs his go.
- `pages.yml` stays on `main`, not `stable` as the design had it: the github-pages environment lets only `main` deploy, and origin's `main` now gets
  only what passed. Told to Mike 2026-12-29; he has not answered.

**Done since:** the one-pass batch is on `main`, `push-stable` made its first push by itself (2026-12-29 21:26), and the fix drain runs on the new config (22:43).
Run 2504 (`core.canvas.renderWorker`, `core.canvas.deps_2`) ended 22:57 with its branch left out over `paintedFrame.ts`: **its fixes are only on
`scour2504-group-b1`**, not on `main`. Its last landing held its push, which `push-stable` covers.

**Not yet seen:** a branch landing this way, the unnameable half with a package in it, and a promotion that reverts a commit. Watch the first fix run
begun after 22:43 (2524 `labkit.lab.page`, 2525 `ui.components.Segmented`) to `main merged <sha>`, then settle kouhai t-1626 and cut this section.

**Weasel's and windease's delves (2026-12-30).** Mike, word for word: 2026-12-29 23:07 "resume. i definitely queued weasel delves, despite what you say" (he had:
his queue requests took minutes to be written at a load near 500), and about 2026-12-30 00:45 "also reenable weasel and windease delves". Both had been paused about 23:50, by
what is not known; both were resumed 00:46 and are running. His queue is his: set nothing in it. `skulkr delve bump` ("Scour next") starts nothing when no area is set to run.

**The dashboard's queue requests (skulkr `ba3f4404`, 2026-12-30, on its `main`, not pushed).** Mike: "yes, fix both skulkr queue problems". Writes go one at a time in order
(`dashboard/server/queueWrites.ts`), and the page shows `saving…` and keeps the change (`dashboard/src/saturation/queueAsks.ts`). Left, told to him and not filed: a list
written after the drain took an area from it puts that area back, so it is delved twice.

**Lesson:** a landing's fresh worktree has no install, so its command starts with `node scripts/link-workspaces.mjs`.

## Hand batch 43, and the prefs form's looks (2026-12-29, msb account)

Mike, word for word, 2026-12-29: 15:21 "push and resume. anything to land?"; about 16:30, to "sign PW back in or switch skulkr to msb, then I'll get the five runs
repaired and landed", "mock up the prefs visuals on the wall?", and "did you mean to delete the `prefs-lineage` worktree?": "1. pw is back; 2. yes; 3. as long as
the work is done it's fine". On 2026-12-28 he said of the landing flow: "the other session will handle the new flow".

**Batch 43 (runs 2490 to 2496) is on `main`** at `88d1a326be`, green.

**Prefs form (`prefs-lineage`).** Tasks 1 to 9 of the plan are done and committed; Mike said the stories need "some work on the visuals". The mockup is posted and
waits for his yes: `~/.local/state/weasel-prefs-mock/` holds the pictures and `make.py`, which draws it. It proposes a dot and bold for a value set here, muted inherited values and no
dashed line, notes beside the control in one wording ("from weasel", "25 in weasel", "not used: 3 in Project"), a path that opens an indented tree in place of the place bar, one left edge
for controls, reset in one spot, and a list's or object's note on its name's line. The worktree was deleted on 2026-12-27 with the git-ignored ledger, and Mike is fine with that:
make a new one from the branch, and never `git clean` in it. Nothing of this branch merges or is pushed without his OK.

Left before it merges, from the lost ledger:
- Apply an app's lock or unlock to the list the file holds when it lands (`lateLocks.ts` may then go), and reopen a watcher that raised `error` (`prefsFileWatch.ts`).
- Task 10: benchmarks, changesets, README, and guide. Then a whole-branch review, which also judges the `resetScope` ruling.
- `check:proto-index` (`foldLayers.ts`, `scopeQueries.ts`), `check:listener-sets` (`layeredSource.ts`, `setLayer.ts`), and `check:undescribed`.
- The reset fault, property-test seed 863167862, path 3570: a reset of one option must not give another a schema value. 99 unchanged is right, 19 acceptable.
- `Held.before` holds rows by path (a rare Tab case); the form's cost is quadratic (76 to 79 ms for 300 split leaves); `layerHeld.ts` throws for a wrapped store;
  `store.cascadeAlong.pbt` drops `defaultScope` in one layer; a stale comment in `store.lineage.pbt.test.ts`.
- On merging: settle kouhai t-1470 and t-1514, delete the plan, and update the TODO.

**Offered to Mike, not answered:** showing a Codex delve's findings as it goes. `~/src/skulkr/src/codexProgress.mjs` prints only a file count for a reviewer.

## How the landing redesign was switched on (2026-12-28, msb account)

Asked whether to start the redesign "stopping before anything can revert commits", to push `main`, and to start Docker on studio, Mike answered,
word for word, 2026-12-28: "yes to all". Later that day he approved a second push and one real
`onto promote`, both done. Step 5 came on 2026-12-29 ("Single-branch landing", above). The design and plans are named in skulkr's
`docs/HANDOFF.md`, "Landing rethink".

1. **Done:** all five nodes run onto `a35d6f6`, which has `--min-free`.
2. **Done:** `.onto/promote` is on `main`, and the first real promotion passed on 2026-12-28, run once by hand on Mike's yes: `stable` moved from
   `b80d561a7d` to `1ec77f70f8` (local only), with no failures, reverts or load failures, in about 23 min, part of it waiting for a node with 8 free
   cores. Outcome: `~/.local/state/weasel-promote/2026-12-28-first.log`. Because it was green, finding a guilty commit and reverting it have still
   never run on weasel.
3. **Done:** hourly promotion is on, and its first scheduled run passed (`stable` at `c7398f359d`, 22:39). On since 2026-12-28 21:49 (Mike: "fix the revert gap in onto, then enable it"). The gap is closed on onto's `main`
   (`0e2b3292a`, not pushed): a revert that changes a test which cannot be retested with the failing one holds instead. `onto promote --list` shows
   it, `onto jobs --internal` its runs, `onto promote --disable ~/src/weasel` stops it. It can put a revert, or load-failure entries in
   `docs/TODO.md`, on local `main`, and either makes skulkr hold its pushes. This Mac's `~/.local/bin/onto` is `a35d6f6` plus only that fix
   (branch `promote-unlike-moves-on-a35d6f6`, keep it while installed); the binary before it is `~/.local/state/weasel-promote/onto-a35d6f6`.
4. **Done:** skulkr's lander that lands each branch alone is on skulkr's `main` (`07a7d5ed`), not pushed and off until a config turns it on. Its
   `docs/HANDOFF.md` lists what weasel's config needs first.
5. **Done 2026-12-29:** weasel's config is in single mode. `pages.yml` stays on `main`.

The branches and worktrees deleted on 2026-12-28 are listed with their commits in `~/.local/state/weasel-hand39/deleted-refs-2026-12-28.txt`.
`prefs-lineage` is still being built; `docs/HANDOFF.md` holds the only note of how it merges over `reset-at-default`: keep it.

**Calls made in batch 39's merges:**

- `main` and svg.references had each fixed two drawings under one marker key. `main`'s rule stands: the second drawing's reference takes the key it is
  listed under (`key-hash`). The branch's test in `markerSerialize.test.ts` was changed to say so.
- The smoke consumers install in a temp folder of their own (`465393a16a`): under the bundle tree they could load packages they never declared.

**Set `CI=1` on any vitest or typecheck job sent by hand.** msb-uai and teitou otherwise read their own weasel checkout (`docs/fleet.md`).

## GitHub CI on Linux is green (2026-12-29, msb account)

CI (`52446653149`) and Visual Regression (`52446652981`) both passed at `fb3a850a9b`, every step after `test:browser` included; the TODO entry
is retired. **Lesson:** a change to the browser project's flags needs the whole project run on Linux, not only the tests it was made for.

**Reproducing on Linux:** on studio, `W=5 ~/weasel-ci-linux/tryw.sh <name> [test files…]` applies `patches/<name>.diff` (a diff from `99ce4696d6`, the container's
`main`) in the container `wl` and runs the browser project; one at a time, as each resets the checkout. `wl` and the `weasel-linux` volume can go now that CI passes.

## `blits-three` is done and waits on a blits release (2026-12-29, msb account)

Its `docs/HANDOFF.md` says what is next. The release is Mike's, and must hold blits `018f797e0`, on blits' local `main`. The branch is checked out in
`~/src/weasel-blits-test`; `.worktrees/blits-three` was deleted on 2026-12-28 about midnight, by what is not known. It retires three TODO entries when it lands.

## Left from hand batch 38 (landed 2026-12-26 night, msb account)

- **Keyboard (Mike, ~22:20: "something running headless chrome just fucked my keyboard"):** no session launched a local browser that evening. The headless Chrome on CDP 9222 is the launchd service `tech.michaelbaker.shared-chrome` (KeepAlive; it respawned at 22:22:34). Stopping it is `launchctl bootout gui/501/tech.michaelbaker.shared-chrome`, his call. Two Chrome for Testing orphans from 2026-12-22 21:03 (likely skulkr session dae5dd63's Playwright MCP) are gone.
- **Traps found tonight:** onto starves big top-priority batch jobs behind small verifies (the skulkr landing rethink's plan 2 adds a free-cores minimum); keiei's refusal of weasel had gone missing and was set again (`onto set keiei --refuse repo:orochi235/weasel`); a transient `.git/index.lock` in the main checkout fails skulkr landings and holds the triage drain until deleted (check `lsof .git/index.lock` first).

## Four TODO lanes, and the snippet font (2026-12-26 evening, msb account)

Mike, word for word, 2026-12-26: ~18:15 "see if there are any todos we can do in parallel"; "let's also go through kouhai's list of things this project owes--all of the open ones, not just the 6--and see how many we can close out one way or the other"; "let's launch 3 and 4 as well"; ~19:12 "yeah i like noto extracondensed. at 13 90% is better, above that, 100%"; "pass the baton whenever".

**Landed on `main` 2026-12-26 and pushed, tested as `6719186948`:** `lane-quaternion-offsets`, `lane-pdf-text`, `lane-boolean-scale` (memory not measured), `snippet-font` (kouhai t-1556, settled; Mike told), and a fix for a presenting lab that hid its trial when the content mounted late (`e538453a95`).
- **Trap:** a typecheck sent by hand with `onto do` can read the node's own weasel checkout and report hundreds of missing exports (`docs/fleet.md`). Start one small vitest file first in the same job.

**`lane-move-drop` landed on `main` 2026-12-27, pushed that evening** (kouhai t-1565). `npm run test:batch` passed whole on `9a8bc7a5dc`; `main` had moved under it, so every test file and the gate were run again on the merge, `4350d671d1`, and passed. The post-build steps were not run on that merge.
- **How the departure works now:** a drop writes everything the containers left behind do as one `ops.arrange` naming them in `arranged`, after its riders, and the scene's own pass or an arrival handler leaves those containers alone. The commit runs `departedPoses` over the state the drop's other ops leave (`move/commit/departure.ts`), not over what the preview showed, so a child landing in a container the departure moves goes with it. The preview passes its reflow the same way (`move/layout/dropPass.ts`); a release outside every container shares `move/layout/release.ts` between the two.
- **Contract changed:** a strategy's `releaseDrop` is now asked on every move outside every container, to show whether the child leaves. It was asked only at release. Said in its doc comment and in the guide.
- **Known and left:** a sibling locked before the drag starts is still shown moving, and the release then refuses whole.

- **Benchmarked 2026-12-27, and three costs fixed for it** (`scripts/bench-move-drop.mjs`; runs in `scripts/bench-move-drop.runs.jsonl`, whose `again` rows are the same commit as `before` and show the noise). Measured medians on msb-uai:
  - A drop onto empty canvas out of 1,000 envelopes went from 1,308 to 40 ms, because an arrange op's `coalesceKey` listed every id and was rebuilt for each write.
  - A drag keeps its last departure (`move/layout/departures.ts`), so a move that stays in one slot takes 0.4 to 0.9 of what it did.
  - **Left, and argued rather than removed:** a move that changes slot takes 1.04 to 1.9 times as long (2 ms more on 53 at 11,000 nodes a side, under 1.3 ms at 100 children), since it lays the departure out for the new slot. One over empty canvas takes up to 1.7 times (4 ms more on 12 at 11,000 nodes). An envelope a behavior turns takes 1.2 to 1.5 times as long, up to 2 at release for 10 members (0.06 ms more), since its members now turn with it. Other releases are within 1.2 times.
- **`editing` and `guides` tests run under the `weasel-ui` vitest project,** not `core`: a `--project=core` run skips them and passes.

**Next lane, not started:** pixel-mode loupe presses (`hud`). Run 2128, which rewrote the same files, is on `main`. `History.batch`, renderer, WGSL, hotkey, and prefs entries were held back because other branches are in those files; check again. This Mac's load average was about 500, so lane briefs keep everything but eslint on named files on the fleet.

- **Trap:** a fleet node's first `tsx` script in a fresh tree fails with `ERR_MODULE_NOT_FOUND` under `/Users/mike/src/weasel/packages/.../dist`, because alpo's config still points at this Mac's checkout until a `CI=1` vitest run rewrites it. Run one small test file first.
- **Trap:** `index.lock` files in this repository are usually live and gone within seconds; retry. `transom post` takes its flags before the file, and an HTML page may never arrive, so post PNGs and check `~/.local/state/transom/daemon.log`.

**Kouhai, weasel's list:** 16 of the 22 open items were closed. Left: t-1211 (sortable guide tables), t-1218 (API links in the guide), and t-1220 (compact declarations in the API reference), all docs-site work that fits one lane; t-1448 (split `text.layout` into topic folders); t-1514 (prefs layers) and t-1522 (landing rethink), which belong to the sessions "Prefs layers in weasel" and "Skulkr landing flow rethink for weasel".

## Fifty delves and the svg split are done (2026-12-26, msb account)

Mike, word for word, 2026-12-25 ~18:25: "push, and then let's delve another 50 areas" and "also should we split smil into several areas?"; ~21:25: "yes split svg once the fixes land".
- **Delves:** all fifty ended, 238 passes, 980 new defects, $159.40, about 1,916 estimated still unseen. 46 stopped at the repeat gate, so delving them again pays only once those repeats are fixed. The table is `node ~/.local/state/weasel-skulkr/round50/watch50.mjs`'s state, `round50.json` beside it. Their defects are the guided session's.
- **The drain (pid 22920) goes on past the fifty**, into the guide chapters and what else is above the cut (`skulkr delve ls --tenant weasel`). Mike has been told and has not ruled on it. Never start a second one. It pauses at 60% of msb's week through `delve-cap60.sh`, which the guided session hands on.
- **svg split:** `packages/svg/src` is in 17 topic folders beside `animate/`, on `main` at 4defac12d4 (batch run green at 914cfa4ef9). A new file goes in the folder of its topic. Folders sit directly under `src` with ten or more source files, because skulkr folds a smaller or a nested one into its parent's area.
  The old svg ledgers are carried into the new areas (`skulkr area ls | grep svg`); every one of the 921 defects there is closed, so svg has nothing to fix or triage until it is delved again; copies taken during the carry are in `~/.local/state/weasel-skulkr/svg-folders/ledgers-before`. `svg.smil`, 15 files and about 1,900 lines, is still the largest: cutting it further means splitting files, not moving them.
- **Trap for the next recut:** a name in `.skulkr/scour/names.json` whose area a recut removes, and whose new id is a real area, makes every skulkr command on its ledgers refuse ("still keep ledgers under ids they no longer have"). `skulkr area unname <old computed id>` settles it. Clear such names right after landing a recut.
- **Trap:** a typecheck sent by hand with `onto do` may read the node's own weasel. Run `CI=1 npx vitest list --filesOnly --project=weasel-ui packages/text` first in the same job; it rewrites the link (`docs/fleet.md`).

**onto no longer lets a job stick to one machine** (installed 2026-12-25 22:41, onto 96c9946e, local `main`, not pushed). `--node` is a first choice: a job goes elsewhere when that machine has no room, turns it down, or fails to start it. `--only` insists on one machine; `--kind bench` and `--in` with `--node` still do too.
A command started before 22:41 still has the old binary, and waits for the node it named.

## Guided fix drives and hand merges (2026-12-25 into 2026-12-26, msb account), start here too

Mike, word for word, carried from earlier batons: "we should be running multiple parallel guided fix rounds and passing the baton until the queue is empty", "let's keep the fix runs going, 4 at a time. landing doesn't count", "make sure we don't spawn any more small batches", "you can batch areas into one fix round", "12? i thought the number was either 16 or 32 lol" (16 is the floor), ~18:45 "pool the new delve defects as they land", ~21:15 "You merge them", then "no, YOU do the merging, not me" (the guided session merges; never pushes without a go), ~22:00 "are you watching and do you have a handle on the current failures? we should be working on them now, even before the batch is done", 2026-12-26 ~00:15 "push main once batch 28 lands" (done through 014b9a2cbb; covers nothing later). 2026-12-26, relayed: "bump minimatch in the next batch". No `--node` on fleet jobs (Mike via the delve session, 2026-12-25 ~21:35).

**The number to move:** fixable defects on the queue: `skulkr fix ls --tenant weasel` (open column). Skip prefs-editor.*, ui.components.transport. **svg.\* has nothing to fix** (delve session, 2026-12-26 ~01:00: all 921 defects in the new svg areas are closed); leave it out until re-delved.

**Scratchpad** of the batch-29 session: `/private/tmp/claude-501/s/480226765590/scratchpad/` (copy it into yours, rewrite the path inside fixer-brief.md, ctl/*.sh and the *29.sh scripts): fixer-brief.md, green-ledger.md (tail: every green today with its raise, departures, perf), next-pools.md (tail: next pools), ctl/, raise.sh (raises a branch's fix changesets' patch lines to major; check out docs-only or warning-only ones again after), batch scripts *29.sh, watch.sh, record.mjs, gr.sh.

**Twenty-ninth batch: landed** at d7ddd6217d (2026-12-26 ~02:35) with 1905, 1903, 1901, 1904, 1924, and 1920, ledgers recorded and `land --hand` done, worktrees removed. Run 3 failed only two 5 s timeouts outside the batch (pdf `rollback.test.ts`, geom `growOffset.test.ts`), both passing alone (`r29-timeouts3`); CssVarsPanel did not fail in it.
**Thirtieth batch: landed** at 49c2db13cb (~03:40) with 1917, 1933, and 1937, ledgers recorded and landed (skulkr's record at 27c5b4b173). Its full run failed only `kitActionParams.test.tsx` (1937's knead added a literal 4, a vertex color's channel count), fixed in the batch at 63b52f6757 with an allowlist entry and confirmed by the since-run.
**Thirty-first batch: landed** at 15536d5120 (~04:35) with 1926 and 1939.
**Thirty-second batch: landed** at ff51b1b2c5 (record 3d615ba968, ~05:20) with 1942, 1950, 1951, 1931, 1959, and `fix-act-depth-guard` (suite-wide act guard, t-1523 settled). Fixed in the batch: 1942 vs main in planeInput.ts, 1959's vertexInputs vs main's scanGlsl (7607ff38c6), the guard's `aroundEach(…, context)` failing every test.extend file (FixtureParseError), and Prefs drop tests' `Object.create(style)` vs 1951's rotate read. Since-run: all 7,128 files green.
**Thirty-third batch: landed** at 364d019814 (record fded0b8505) with 1962 and 1963. Its run failed only Foundations.stories Colors (a 5 s load timeout: 2.4 s alone, already 4.6–4.7 s under load in batch 32). Next batch: scripts *33.sh copied as 34.
**Thirty-fourth batch: landed** at c39f8f6218 (record be73d79259, ~06:57) with 1967 and 1974 plus its four in-batch fixes (markLayers to `@weasel-js/icons/mark`, tsconfig paths, Foundations Colors timeout, typedoc categories). Since-run on msb-uai: 68,316 passed, 1 failed (icons-plugin plugin.build watcher, a load flake that passed alone).
**Thirty-fifth batch: landed** at 33a318c7e7 (records 75ab866b9f, ~08:20) with 1979, 1978, 1976, 1977, 1980, and 1981, 166 fixed. Merge calls are in /private/tmp/claude-501/s/489979332748/scratchpad/merge35.log; the main one: `useSplit(range, sized, held?)` with `invert: sized === 'trailing'`, since 1979's ResizeHandle reads RTL itself. Fixed in the batch: the claim-replan bench's readonly tuples (5b6d06fb2a). Since-run: 4 CssVarsPanel timeouts (32/32 alone). Halves green. 1980 D20 set fixed in its record. Property suites: kernel3d deps/screen fail at seed 24301, already failing on `main` before this batch (told Mike, not fixed). **Trap:** never wrap `skulkr fix record` in `timeout`. It writes the records into `.worktrees/audit-scour-hand` before it commits and fast-forwards; killed midway, it reports nothing unrecorded while the records sit uncommitted there (committed by hand at 75ab866b9f).
**Thirty-sixth batch: landed** at c721a7f618 (records 45feb9aa7b, ~09:05) with 1982, 1983, 1984, 1985, and 1993. Fixed in the batch: 47-diagram's dropped `OVERVIEW` import (c149cb7fd3); three tests behind the merged behavior (c9a5cd3a50: StylePanel's stub scene lacked `incarnation`, the slider drag test's track stub was lost on remount, 46-chart's range test predated 1984's ItemList anchor kept through a Shift-click); Chapter 25's sidebar used `fit.width` where every sibling uses `fit.outer` (2d095fe803). Halves green. **1993's 15 "not fixed" ids have no `fixed` ruling yet**: they were fixed by code other drives moved (1983/1984/1985/1990/1991) or already on main; verify each against main and rule them fixed once batch 37 lands (list in the green ledger's 1993 line).
**Thirty-seventh batch: landed** at 768ed32ce2 (records 988c8af247, ~10:10) with 1990, 1991, 1992, and 1995, merged by an agent with real conflict calls (merge37-progress.log in /private/tmp/claude-501/s/273430660003/scratchpad/). Changesets `carry-slop-captures-late` (routing, patch) and `item-list-select-range-anchor` (ui, minor) each merged two branches' changesets into one. Preflight: gate and 31 property suites green; since-run only CssVarsPanel 20 s timeouts (32/32 alone). Halves green the first time. Worktrees and branches removed.
**Next (no batch open):** rule 1993's 15 ids, which other drives' shared code fixed but which have no `fixed` ruling (25-followers_1 D16 D20 D21; 25-followers_2 D15 D16 D17 D18 D21; 21-surfaces D17 D19 D20 D21 D22 D23 D27): verify each against main and record `fixed` (the `skulkr-rule` skill), or reopen it as a fix. Then a fresh `skulkr fix ls --tenant weasel` (background) to confirm the queue is empty.
**The fix queue is empty** apart from areas held for Mike (registry D74/D84/D71, transport, prefs-editor) and ten design calls in `skulkr question ls` (renderWorker D47/D71, ui part1_2 D72, loupe.lenses D23, core.barrel D20, animator.colors D39, diagram.effect.looks D16, theme_1 D21, 44-sound D17, part4_2 D12). No fixers are running; the old "batches 34-35" tab closed. Leftovers the fixers named: connect fix past Chapter 25, D27 outlines in 19/36/40/46/47, usePageFit only in 23, 31-themes_2's rulings for shown pages/overview fit/guides in 23/25/26/32, 32+ Fit page on a hidden page, 11-save SelectionList near-copy of 10's.
- **Known load set** (passes alone): site demos Parallax, SandLab, StrokeWidthLab, RepeatAlongLab, icons-plugin watch/plugin build tests. CssVarsPanel is fixed by the act guard.



**Asked of Mike, open:** 1931: should a straight slider nested under a curved one take pointer input (`pointer-events: auto` on `.root`) or stay display-only? 1903's registry D74 / D84 / D71 (texts in the green ledger, picks given in chat: c, split, a); whether 1924's required `TimelineHandle.checkpoint()` goes major (left minor per ruling); minimatch: typedoc 0.28.20 calls `Minimatch.matchOne`, private in minimatch 11, and no 10.x carries the fixes, so the override was reverted in batch 29 (d6c2315be4); his pick: dismiss the 2 alerts as unreachable (my pick), patch typedoc, or wait (kouhai t-1518); guides D44/D45 (older).

**Gates on teitou and msb-uai read a different tree** (several fixers 2026-12-26): `checks:gate` there fails engine-boundary, token-reads, proto-index on untouched files even with `--jobs 1`; fixers fall back to `--only studio`. Not yet diagnosed.

**The 60% delve watcher** runs in the old session "Weasel guided skulkr fix drives" (pid 36394) as pid 64779. When it goes, relaunch from your scratchpad copy (`ctl/delve-cap60.sh >> ctl/delve-cap60.log 2>&1`, background) and tell "Weasel delve round by priority".

## The round of delves by priority and what is left to find is done (2026-12-25, msb account, 12:55 to about 14:30 EST)

Mike, word for word, 2026-12-25: ~12:15 "if we run out of work to do and this account is below 60% weekly usage, do a round of delves on the weasel codebase,
ordered by priority * saturation, descending" (kouhai t-1492, settle it when the round is done); ~12:20, asked what that meant, they chose "Land guide-shared-2 first" and
"Most left to find" (priority weight times estimated unseen defects per thousand lines). To the guided session, ~12:41: "let's also start the delve drain for weasel using this
account", then "there are like 9 items in the queue and they're not moving so i assume it was stopped". ~12:53 to this one: "what happened to the map colors? did our saturation metric change?" (answered, below),
then "pass the baton as needed" (a standing yes; `baton.mjs auto` is on). Nothing here approves another push of `main`: it is pushed through 08ca07895c.

**`guide-shared-2` landed** at 9a96132b55. Its full half passed but for one load timeout (`streamScene.test.ts`), which passed on a rerun of the same commit; post-build green. Step 5's Move group and Turn group
are now off while the group is locked (a713f50a08), the TODO P2 is retired, the nineteen filed 17-presets and 18-picking defects are ruled fixed, and both `guide-shared` branches and worktrees are deleted (shas in
`~/.local/state/weasel-skulkr/deleted-branches-2026-12-25.txt`). `skulkr priority set apps.guide-stoat on` was not run: the area was never off, only priority 5. Guide chapters are open again, and both sessions that were holding know.
Left there, given to the guided session for its guide pools: `ResizeHandle invert` hardcoded in most steps where 10, 30, and 36 use `invert={!rtl}`; steps 31 and 40's `StencilPalette` swallow the release
click only after Escape, not a lost window focus; step 31's canvas and sidebar are a fixed width; `DispatchLog.tsx` in 13 to 17 may set state in an effect (25-followers_1 D5, D11).

**All twelve areas ended** (kouhai t-1492, settled): 57 passes, 195 new defects, $110.45, and this account went from 22% to 27% of its week, everything else on it included. Every one stopped at the repeat gate (one defect found five times), not because
it ran dry: about 480 defects are still estimated unseen across them, most in icons-plugin (73), quantity.units (71), routing.interactions (71, after one pass), and storage (64). Nothing delves them again on its own once they are fixed.
New defects by area: forge.shell.tree 26, ui.components.Menu 20, ui.components.part2_1 19, icons-plugin 19, storage 18, ui.components.GradientEditor 18, clock 17, diagram-elk 15, quantity.units 13, animator.rig 13, guides.guides 11, and routing.interactions 6.
- Fixing them is the guided session's ("Weasel skulkr guided fix drives", pid 63148): at 14:30 nine were in drives 1815, 1817, 1821, 1824, and 1827, clock and diagram-elk were on the fix queue, and icons-plugin was still in triage.
- The drain (pid 43031) is that session's too, and went on to `apps.guide-stoat.src.steps.36-large`. Never start a second one.
- Two of the round's defects wait on Mike. routing.interactions D54 (with D49 and D51): where a drag ends when its release was never seen; triage recommends the last point it was seen held, which departs from the spec approved 2026-12-15.
  clock D42: a mix clock that grows keeps only its opening length of history; the fix triage recommends needs a blits transport whose history length can be raised while it runs, and 3.1.1's `Transport.history` is read-only.

**Why the map changed color (q-1493, answered):** not the metric. A tile places the next defect's price between the going rate (0%) and four times it (100%), priced by the delve row's sources. Moving that row from Codex to Claude took the
going rate from $0.08 to $0.64 a defect, and the median tile from 52% to 0%. The price and yield stop gates are judged at Claude's rates too until the row goes back (Codex is out until 2026-12-26 22:11 UTC). Mike was not asked whether to
change anything.

**Waiting on Mike:** 1786's stroke.markers D7, 1797's labkit.canvas.camera D38, 1801's ui.components.Tree D33, and 1758's diagram.body D24, one question each; the ruling departures and breaking changes the next section lists. Triage has since ruled two that were on this list to fix:
text-dom.overlay D14 (33a4f29a83) and 1770's drawXml D13, now diagram-formats.drawXml_1 D7 (d6e14e3e05).

## Merging weasel by hand (2026-12-25, msb account): the guided session merges now; the twenty-seventh landed at b304d05907 (see the section above), its scripts end in 27 in the guided scratchpad

Mike, word for word:

- 2026-12-24 ~22:40 "kill the merge drain for weasel and just do the merges manually, starting with the current worktree"
- ~22:55 "make sure the ledgers get updated too"
- 2026-12-25 ~00:06 "y", to pushing `main` once the second batch landed. That is pushed.
- 08:59 "push", said in the "Push and resume" session: `main` is pushed through 1dcc9039da, the third to fifteenth batches.
- 12:11 "push main and kill the stray yes on studio". Both are done. Sent again at ~12:36, when three handoff commits were left to push: `main` is pushed through 6865f7e186. Everything later, from `guide-shared-2` and the twenty-second batch on, needs a new go, which Mike was asked for at ~13:40.
- ~00:35 "keep things flowing"

**The number this moves:** scour branches not on `main`, `git branch --no-merged main | grep -cE ' scour1[78]'` (the pattern was ` scour17` until the 1800s began): 27 before the fifth batch, 7 after the tenth,
7 after the eleventh,
8 after the twelfth, 7 after the thirteenth, 7 after the fourteenth, 11 after the fifteenth, 8 after the sixteenth, 7 after the seventeenth, 10 after the eighteenth, 7 after the nineteenth, 3 after the twentieth, 2 after the twenty-first, both of them 1705's, replaced by its repair and deleted in the tidy below, and 5 after the twenty-second, all opened since and still being fixed (1810, 1811, 1813, 1815, and 1817). It was 4 after the twenty-third (1813, 1815, 1817, and 1821).

**Tidied 2026-12-25 ~12:30 (Mike: "tidy"):** 43 merged worktrees, 77 merged branches, and 15 replaced ones (1316, 1331, 1411, 1696, 1705, and seven old batches) are deleted; names and shas are in `~/.local/state/weasel-skulkr/deleted-branches-2026-12-25.txt`.

**On `main`, pushed through the twenty-first:** the third batch (5cbec00955), the fourth (efb3dfa199), the fifth (31f27442fa), the sixth (2a0c3e1a43), the seventh (896348efd3: 1764 and
1768), the eighth (aa48514a83: 1769, 1770, and 1771), the ninth (e44b553343: 1772 and 1774), the tenth (24f7c10298: 1773 and 1776), the eleventh (7cb3b33019: 1775 and 1778), the twelfth (f9aacbce67: 1777 and 1779), the thirteenth (ad2e2c674a: 1780 and 1781), the fourteenth (3ae3ec4fde: 1782 and 1783), the fifteenth (1dcc9039da: 1784 and 1785), the sixteenth (e2e249087c: 1786, 1763, 1789, and 1787), the seventeenth (1aa903fff8: 1791), the eighteenth (d1af4b5903: 1793, 1794, and 1792), the nineteenth (dfefe74bdf: 1790, 1796, 1795, and 1798), the twentieth (96b0e25c81: 1797, 1801, and 1799), the twenty-first (5f8114256c: 1800), and the twenty-second (71fe24c812: 1804, 1805, 1806, and 1807) the twenty-third (5729139e1c: 1810 and 1811), the twenty-fourth (71ec16e3bf: 1813, 1815, 1817, and 1821), the twenty-fifth (0e4acefff0: 1824, 1827, and 1831), and the twenty-sixth (6538aafb67: 1829 and 1832), all with ledgers recorded. The seventh's full run found nine failures, all from 1764, fixed in 22dedc328f and 11ff2cb4b6 and confirmed green at 4d75f9bf0a.

**Waiting on Mike:** the push; whether Stoat's Add page may stay enabled while only the boxes layer is locked (1804's 26-text D6 and 1805's 28-menus D13, which their rulings had disable it); 1811's 47-diagram departures; 1786's stroke.markers D7, 1797's labkit.canvas.camera D38, and 1801's ui.components.Tree D33 (each asks one question); 1821's animator.rig D67 (whether `solveIk` restarts also from each stall a restart reaches), and the departures from rulings in `docs/unruled.md`: 1751 D33, 1757 D27 and D22, 1758 D24 (asks Mike outright),
1759 D4 and D20, 1762's two, 1773's D43 and F32, 1783's (react.testing D20 paints in the same frame, ui-input D12 has `at(1)` return the end as given, and ui-input D15), 1786's (D10 and D3), and 1789's D17 and D10 (unstyled sequence fragments stay solid, 1 unit wide, since the theme's container style is dashed and the ruling taken literally would dash every fragment). 1786 also asks one question, stroke.markers D7: where a fixed-orient head with an inset should sit. 1775's scene recording costs more on a no-op `update(data)` over 300 nodes, 0.374 to 0.743 ms (runs in
`tests/perf/recorded/scene-samevalue-2026-12-25/`), argued in its changeset as the price of comparing correctly: tell him when it lands.

**Eighteenth batch:** landed at d1af4b5903, ledgers in f1b6067684. Its full run failed on `scripts/lib/fleet-triggers.test.ts` alone (plus a timeout): the test read `git ls-files`, and a node's index still named the file 1793 deleted. fd0e41a1e4 skips files that are gone. Any batch that deletes a trigger file would have met it.

**Nineteenth batch:** landed at dfefe74bdf, ledgers in f1c684ad89, with 1796's overlay D14 recorded as asked. 1790's new `Scene.childrenVersion` stood still when a child derived from a node elsewhere, or when a child hugging its own children changed; 295dbfbca4 and 5576ddd8d7 fix both (runs in `tests/perf/recorded/children-version-2026-12-25/`).
A full half never runs the property suites: `vitest.config.ts` leaves `*.pbt.test` out unless `WEASEL_PBT=1`, yet the runner counts them as sent (205 sent, 46 files run). Only the preflight's `pbt` job covers them, so run it whenever a batch changes one or what one tests.

**Twentieth batch:** landed at 96b0e25c81 with 1797, 1801, and 1799 (p-touch and gestures.grammar, 30 fixed), ledgers in e35e7ff799, with 1801's Tree D33 recorded as asked. Its halves passed the first time: 33,046 tests on msb-uai in about ten minutes, and the post-build half on teitou in four.
1797 leaves one design change unmeasured: labkit's target tracking keeps a `MutationObserver` on while any target is declared, and its callback scans only added subtrees.

**Twenty-first batch:** landed at 5f8114256c with 1800 (prefs-schema.status, ui.components.Prefs.leaves, and prefs.edit.assets, 50 fixed), ledger in 8bba1db10a. Its halves passed the first time: 21,922 tests on msb-uai, and the post-build half on studio in six minutes. Its browser preflight sat unplaced on teitou, whose job list was past onto's 8 MiB limit again ("did not list its jobs"), and passed once moved to msb-uai.

**Twenty-second batch:** landed at 71fe24c812 with 1804, 1805, 1806, and 1807 (guide-stoat steps 23 to 31, 48 fixed and 49 already ruled fixed), ledgers merged at 509087b743, no changesets. All four had deleted copies of the same step files and fixed several of the same defects,
so the batch keeps one version of each: `23-containers/canAddPage.ts`, step 27's `commands.ts` for steps 30 and 31, and `21-surfaces/sideFit.ts` and `25-followers/pages.ts` for step 26. Its preflight ran every guide-stoat test, and its halves passed the first time: 1,352 tests on msb-uai, and post-build on teitou in four minutes.
`skulkr fix record` names each branch's tip as the commit that landed it, not the merge, and takes `landedAt` from the tip, so it reads early. 1797, 1799, and 1800 are recorded the same way; `handLandedRunsOf` in skulkr's `src/scourHandLanded.mjs` is where to look. Not fixed.

**Twenty-third batch:** landed at 5729139e1c with 1810 (guide-stoat steps 18 to 22) and 1811 (steps 47, 46, and 22), 22 fixed and 23 already ruled fixed, ledgers in f1353fe8fe, no changesets. Its halves passed the first time, on msb-uai and teitou, in about four minutes each.
Guide step 28's right-click menu test was a race, fixed in 0e0f68f299: `page.viewport` resolves before the window's `resize` event, and a menu closes on a resize (`docs/traps/testing.md`). `docs/TODO.md` has a P2 for the same race in other files, to fix in the browser setup file, which selects the whole suite.
A branch that merged or rebased onto `main` gets main's commits in its count: after `record.mjs --write`, set each batch's `commits` in its `record.json` to `git rev-list --count --no-merges <branch> --not <the merge>^1`.
A ledger's "not fixed" for a guided run is harmless when the id has a `fixed` ruling in `.skulkr/scour/rulings.jsonl`: skulkr skips it. Check that each one has.

**Twenty-fourth batch:** landed at 71ec16e3bf with 1813 (theme-editor), 1815 (ui menus and quantity.units), 1817 (storage and geom's typed-array JSON), and 1821 (forge.shell.tree and animator.rig), 129 fixed and one asked, ledgers in cc53123472. Its full run passed 55,182 tests.
1821 left two property suites describing the old behavior (593669ae2f updates their models). The preflight's jsdom job never runs `*.pbt.test.*` files: list each changed package's own in `$S/pbt<NN>.txt` and add `pbt` to `JOBS`. Fixers are now told to run them too. The script also sorts any `browser.test` file into the browser job, which drops the jsdom test `packages/forge/src/vite/capture/browser.test.ts`: run that by itself when forge changes.
Unmeasured: an open color picker reads its position every frame (1815); the theme inspector asks for a computed style per element (1813); a forge capture carries about 290 more declarations, and route params reach the URL 250 ms late (1821). 1817 recorded three departures: D115 half done, D107 unverified in a real browser, and D110's hanging read untested.

**Twenty-fifth batch:** landed at 0e4acefff0 with 1824 (ui GradientEditor, guides, and routing.interactions), 1827 (ui part2_1), and 1831 (guide-stoat 36-large), 89 fixed, ledgers in afa17fb300. Its full run passed 34,988 tests.
Two outdated tests were fixed in it: `InlineRange`'s listener test never released Escape, which routing now listens for until the key comes up (1ac78ae9d9), and ui's `snap.pbt.test.ts`, already failing on `main`, took every linear track to run in value units (55a1e94a04). A fast-check double is nearly always tiny, so a position drawn from one lands on the minimum: mix in evenly spread values.
A run of several fix batches (`-b1`, `-b2`) lands from its last branch. `record.mjs` prints only the last batch, and `record.json` already holds the others: set `commits` on the last alone, and check that the distinct fixed ids over all of them match the call.
1831's LOD change was benchmarked by its fixer, one run each side on teitou: a large document's overview went from 0.018 to 0.387 ms a frame, since it now draws 500 group boxes where it drew 10 page boxes, and the main canvas and the walk did not slow.

**Twenty-sixth batch:** landed at 6538aafb67 with 1829 (icons-plugin and diagram-elk, 34 fixed) and 1832 (clock and eight smaller areas, 20 fixed and four asked), ledgers in 309f328612. Its full run passed 71,896 tests. No scour fix branch was left off `main` after it.
`record.mjs` reads a fix that was reverted and then put back as a question. text-dom.overlay D14 and diagram-formats.drawXml_1 D7 were, so their verdicts in fix-1832's `record.json` were set to fixed by hand, at aef16e6e21 and 6c38229cc9. Look for `Revert` commits on a branch before trusting its preview.
Not measured: 1829's dev scan follows each package's dependencies at startup, and 1832's text overlay measures a few more carets a frame while a line has trailing white space.
Filed in it as a P2 in `docs/TODO.md`: diagram's tree layout moves nodes on a second run when one has two parents.

**Next:** no batch is open and the fix-drive session says none is coming unless audits file more. If a green call does come, it opens the twenty-seventh: a worktree from `main`, the scripts ending in 26 copied with `27` in the name, new `extra27.txt` and `pbt27.txt`, then the steps below. What is left is Mike's: the push, the questions below, and the release level. The calls come from the "Weasel skulkr guided fix drives" session `[01fdd5]` since its tenth baton pass; the older one that shares the name (`uds:/tmp/cc-socks/63148.sock`) stays open only to forward 1829's report.
1831's LOD change was benchmarked by its fixer, one run each side on teitou: a large document's overview went from 0.018 to 0.387 ms a frame, since it now draws 500 group boxes where it drew 10 page boxes, and the main canvas and the walk did not slow. 1829 (icons-plugin and diagram-elk) is still being fixed and goes in the twenty-sixth. clock (15 open) can't open because skulkr says guided fix 1787 still holds it, though its record says landed: the fix-drive session is looking at why. The calls come from the "Weasel skulkr guided fix drives" session (`uds:/tmp/cc-socks/63148.sock` since its ninth baton pass; older sessions share the name, so answer the address its messages come from).

**The preflight and full-run scripts:** `$S/pre21.sh` runs one preflight job and `$S/startpre21.sh` all four detached: give it `BASE`, and `EXTRA` with
the tests in other packages that use what the branch changed, since all of 1784's failures were in files its fixer never ran. Keep `EXTRA` to direct users of what changed: a loose search for 1792 matched 1,206 files. To rerun a full half alone, copy `$S/start-full18.sh`; `FULL_NODE` and `POST_NODE` choose the nodes.

**studio was slow on 2026-12-25:** the last full runs of the fifteenth and sixteenth failed only by timeouts there (3 and 9 tests), and every one passed alone and on the rerun. It had 8.6 GB in swap, Spotlight was indexing, onto was upgrading itself, and a stray `yes` (pid 62226), left by a Claude session on 2026-11-21, held a whole core until it was killed at 12:11. Look at a node's load and swap before sending a full half to it. The seventeenth's full half went to msb-uai instead and passed the first time, 27,101 tests in about 13 minutes.
- 1783 met `main` in `useLayerGesture.ts` and `segmentSweep.tsx`, and the merge kept `main`'s side of both: it already passes on an explicit `undefined`, and its sweep puts back only the segments it changed after a reorder.
- 1784 left one cost unmeasured: `resamplePath.enabled` now computes the resample on each enabled check.
- 1781's keyframe path costs 2.7 to 3.7 times what it did, at worst 0.13 ms per pointer move (runs in `tests/perf/recorded/keyframe-path-1781-2026-12-25/`). Most of the hit test's share is probably
  `keyframeHitAt` rebuilding its segments on every call; the guided session has caching them pinned for the next CurveEditor pool.

S = `/private/tmp/claude-501/s/454743705953/scratchpad/`, which holds each batch's scripts, the newest ending in 23. `$S/startpre23.sh` runs the gate, jsdom, and browser jobs over the changed tests and those `$S/extra23.txt` lists, which are every guide-stoat test: rewrite that list for a batch outside the guide, and add `pbt` to its `JOBS` when a property suite changed. `git` there meets `index.lock` often: a wrapper that retries only on that error is worth writing again (`gr.sh`).
`$S/mergeall21.sh <branch>@<10-digit sha>...`, run in the batch worktree, merges pinned tips; `$S/half21.sh <name> <command...>` runs a command there with `$S/<name>.log` and `.exit`;
`$S/pre21.sh <gen|gate|jsdom|browser|pbt>` runs its preflight on the fleet, each on a node of its own (`jsdom` skips the property suites, so run `pbt` when one changed); `NODE="--node studio" $S/r21.sh <name> <expect> <dir> <command>` runs one fleet job, on a named node if given, and prints its failures;
`$S/start-halves21.sh` starts both halves detached; `$S/watch.sh $S half21.sh hand21-full hand21-postbuild`, under a Monitor, prints each new failure and then the exits. Read a job's `.exit` file, never the exit code of a script or a `grep` that ran after it. For the
next batch, copy them with `sed s/hand21/hand22/g`. `checks:gate` (about four minutes) goes to whichever node onto picks, never a named one (Mike, 2026-12-25: a job must not get stuck on one machine), after a vitest start: four of its checks read stale packages on any node without `CI=1`, so run the gate with it. Run the property and browser jobs on keiei (`PBT_NODE`, `JSDOM_NODE`, and `BROWSER_NODE` choose): studio would not admit a browser job beside its render service. The full half goes the other way: on keiei it ran at 25 tests a second, and on teitou
(`npm run test:fleet -- HEAD --node teitou`) the whole of it, 27,447 tests, took 5.6 minutes; studio took about 17 for 43,398. `BASE=<sha>` limits `pre21.sh`'s jsdom, browser, and pbt jobs to what changed since that commit, and `EXTRA="<files>"` adds test files to the first two. `check:unnameable` runs only in the post-build half, so a type declared but not exported shows up there first.
A batch worktree has no install, so no vitest runs in it here: send even one file to the fleet with `r21.sh`, but not to a node a run of the batch is on, since it ships the working tree. An `index.lock` that is empty, minutes old, and held by no process (`lsof`) was left by a killed git and can be removed.

**For the report to Mike, the breaking changes a release would carry:** the twenty-sixth batch adds majors in clock, core, diagram-elk, icons-plugin, pdf, stroke, and text-dom (the same command with 6538aafb67); the twenty-fifth batch adds majors in core, editing, editor, gestures, guides, routing, and ui (the same command with 0e4acefff0 lists them); the twenty-fourth batch adds majors in animator, core, forge, geom, hud, menu, quantity, rig, storage, theme, and ui, mostly behavior fixes raised from patch (`git diff --name-only --diff-filter=A 71ec16e3bf^1 71ec16e3bf -- .changeset` lists the changesets); `LodSkips.rungOf` names every rung but full (1767, on `main`); `ViewMarkerHost.canSetAim` is required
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
`icons-namespace-checked-empty`, `icons-scope-empty-tables`, `menu-disabled-number-cannot-step`, `menu-on-carry-by-key`, and `menu-rtl-neither-side`) and 1792 three (`tool-reflection-routed-entries`, `tools-api-hotkey-stack`, and `ui-logic-layout-label-text`); 1793 has none; and on `main` since the nineteenth, 1790 adds three (`scene-update-refuses-no-data`, `radar-short-curve-stays-short`, and a group's box drawn under its rungs) and 1796 and 1795 several each, across bidi, text, export, pdf, font, core, and tiles; and on `main` since the twentieth, 1797 several in labkit's annotations (`AnnotationInit` is a union on `kind`, among others), and 1801 one in core (`paint-into-input-touch-action`: a page can no longer be scrolled by touch from a shared-surface canvas's `inputElement`), and 1799 a dozen or so across gestures' route grammar (a backslash escape, `routeToSpec` throwing on a foreign slot, new `describeRoute` texts) and p-touch (`printableBand` throwing on a cassette that isn't the label's tape, and eight changes to `.lbx` output); and on `main` since the twenty-first, 1800 about 36 across prefs, prefs-kernel, ui, and labkit. Their changesets say major. The release level is his call.

**Next, for each batch:**

1. Merge `main` in, regenerate the core inventory and engine entry on the fleet if core's exports moved, and see every changed test pass there.
2. Run the halves apart and detached: `npm run test:fleet` and `npm run test:fleet:postbuild`. Read the `.exit` file, `^fleet-fail`, the counts, and that no line says
   "this run is void". Fix a failure, commit, and confirm with `npm run test:fleet -- HEAD --since <the tip that ran>`. Say `HEAD`: given a sha, the runner sees no
   branch and selects every test. A change to a fleet trigger file, or to `package-lock.json`, selects everything too.
3. Green: from the main checkout, on `main`, `git merge --no-ff` the batch. Do not push.
4. Ledgers, from the main checkout: `node $S/record.mjs $S/ledger-bak <runs>` previews, `--write` saves (a branch that merged `main` in counts main's commits too: set `commits` in its `record.json` to its own); then `skulkr fix record --dry --tenant weasel`, which should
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

## Prefs lineage, layers, and locks: being built (2026-12-26, msb account)

Mike, word for word, in order:

- 2026-12-24: "also add a p1 todo to add skulkr-style grouping and inheritance to prefs if we don't already have it"; "actually let's design that p1"; "ok. show me an example of an
  implementation, presuming A" (A: options have parents and storage stays flat); "write the spec", then "approved"; "hand off and then do subagents" (his go on the plan)
- 2026-12-25: "can we compare the prefs schema and plists and maybe another similar format or two and see what major features we might be missing?"; then "yes, let's add whatever
  combination of the two is good. that should let us remove some hand-rolled layer logic in other projects, right?"
- ~23:40: "ok", to "is the spec approved as written? If so, I'll extend the six-task lineage plan to cover layers, then build both in one worktree, lineage first. You'd see the
  form in light and dark before anything merges." I took that as a yes to the plan and the build, told Mike so, and offered to pause.
- 2026-12-26 ~00:00: "pass the baton as needed" (a standing yes; `baton.mjs auto` is on)

**Where:** branch `prefs-lineage`, worktree `.worktrees/prefs-lineage`. Nothing of it is on `main` or pushed.
**Specs, both approved:** `docs/superpowers/specs/2026-12-24-prefs-lineage-design.md` and `2026-12-25-prefs-layers-design.md`; the branch's copies are the current ones.
**Plan, ten tasks:** the branch's `docs/superpowers/plans/2026-12-24-prefs-lineage.md`; `main`'s copy is the old six-task one.
**How:** superpowers:subagent-driven-development, one builder at a time, a fresh reviewer after each. The ledger is the state: `.superpowers/sdd/2026-12-24-prefs-lineage/progress.md` in the
worktree (git-ignored, so never `git clean` there), with `rules.md` beside it, which every agent's brief names first, and a brief and a report per task.

**State, 2026-12-26 night:** Tasks 1 to 6 are done and reviewed clean: lineage (`9b406ed879..42871466ea`), a store that reads several layers (`..cbc79c4c92`), writes, resets, and locks in one layer
(`..2031122281`), and opening a store over layers with `store.setLayer` (`..630b092bc2`, four fix rounds). Task 7 (a layer kept in a JSON file, `prefsFile` from `@weasel-js/prefs/node`, and the four
hand-rolled setups as tests) is built (`630b092bc2..e9a75ced84`), reviewed once (3 Important, 9 Minor), and fixed in round 1 (`e9a75ced84..a4477413c0`). **Next: the scoped re-review of that round**, its diff already packaged in the
workspace, beside a 20,000-run pass of the hand-edit property on the committed tree; then Task 8 (the form binding) and Task 9 (the form), whose briefs and `task-N-decisions.md` are written.
No agent is running and the tree is clean. Builders and reviewers can't be resumed from another session: give a fresh one the brief, the decisions, the report, and the findings.
Before each brief, read the ledger for lines marked `CARRY TO TASK N` and copy the ones for that task into it. In `rules.md`, change the scratchpad path and the `Claude-Session` line to your own session's.
Where the brief is loose, the pattern that worked is a `task-N-decisions.md` beside it, which binds as the brief does.
Not run yet: any benchmark (Task 10), and no changeset, README, or guide text is written.

- **Done when** both specs' "Done when" hold: three levels resolve in the store, the four hand-rolled setups (skulkr's `repoStorage.ts`, `laneStorage.ts`, and gates, and kouhai's `syncLedgerPrefs`) are reproduced
  as tests with no layering code of their own, and two stories need none either.
- **Stop for Mike after Task 9:** Mike sees both stories, light and dark, before the branch merges. The dashed row, the notes, and the lock are a proposed look only seen as text.
- **Told to Mike, not objected to:** `store.resetReading`, and the four choices to check in the layers spec: the nearest layer answers in full first; a lock refuses writes from every layer but
  its own; several writable layers need `writes`; a leaf edited while its store had one layer can hide a layer added behind it until reset.
- **Also told to Mike, not answered:** clearing below an option clears its per-mode values too; a value that also covers options you didn't name stays; an option whose last own value goes follows its
  parent again, even in modes you didn't name; resetting an option drops values saved for enum choices the schema no longer has, when those are all it has left. The reasons are the `Ruling:` lines in the ledger.
- **Told to Mike 2026-12-26 morning, not answered:** opening a store throws on no layers, two with one name, or several writable with none chosen; a read naming an unknown layer warns and ignores it; a change a nearer
  layer hides tells subscribers an empty list; a store with one layer names no layer as a value's source; an option whose stored values are all unusable follows its parent, where the next layer would else answer.
- **Told to Mike 2026-12-26 afternoon, not answered:** a write naming a layer the store lacks is refused, not sent to the default; with several layers a row counts as having its own value even when it equals the one behind;
  clearing one option there stores `null`; writing one option of an auto pref keeps only that option; the first write to a value stored in another selector order rebuilds it and drops that layer's values for other
  options, as one-layer stores do; a write a subscriber makes while being told is told after that notice reaches everyone.
- **Told to Mike 2026-12-26 evening, not answered:** the store never writes a settings file because a person edited it, so values under an older `$version` are converted in memory until the app next saves; a reset under way when
  `setLayer` replaces its storage finishes in the old storage; a write made by a subscriber hearing a `batch` is now told after the batch in one-layer stores too; `setLayer` may leave the layer `writes` names fixed or
  empty, its writes then refused; an empty settings file counts as one that doesn't parse, so writes wait; a watched file is also read every 2 seconds, since macOS missed 3 of 30 changes on a busy node.
- **To tell Mike with the stories, not told yet:** in a settings file a mistyped or newer `$version` stops saving only until the file is right again, where other storage stops for good; a command-line tool with a write waiting on
  a file nobody mends runs until `close()`; a settings file made read-only refuses writes; `check:timers` is red on `main` for `apps/guide-stoat`'s `30-kit` and `31-themes` `Stoat.fixture.tsx`, which isn't this work and will show in a
  batch's gate.
- Outside this work, seen failing in a stray run on 2026-12-26 and not looked into: the property tests `kernel3d/src/screen.pbt.test.ts`, `kernel3d/src/deps.pbt.test.ts`, and `diagram/src/layout.pbt.test.ts` (told to Mike).
- Converting skulkr, kouhai, and transom is a change of its own in each, after a release.
- kouhai: t-1470 #build-prefs-lineage and t-1514 #build-prefs-layers. Settle both when it lands.

**Also open on this account:** `fix/stroke-tiny-dash` is ready but unmerged. 1689 has landed, so what's left is to reapply the stroke half of
1917df7704 (the dash merge, taken out in f830f5d50e) on a new branch, then batch both. Not started, and Mike hasn't been asked to
rank it.

## Guided drives, area splits, and subscribe-blits (2026-12-24, msb account, from ~13:05 EST)

**Landed (msb account, ~15:45 EST):** subscribe-blits, guided 1682 and 1683, through batch `msb6` (full `test:batch` green,
then a `--since` run over `main`'s later commits), at 0cc5523686; recorded at 786a916586. The batch's first run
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
first verify went red on stale node blits; check `skulkr drive ls`. Not landed means take the area up again with `skulkr drive open <area>` and `skulkr drive land <area>`.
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

**If `drive land` is ever resumed, launch it under setsid**, never `nohup … &`: `perl -e 'use POSIX; setsid(); exec @ARGV' skulkr drive land <N>
--land --tenant weasel >> <scratchpad>/land-<N>.log 2>&1 < /dev/null &`. A nohup'd landing dies with the shell's session
or Monitor: 1710, 1713, 1717 and 1718 went `orphaned` when the session before this one closed. After any baton pass,
`skulkr drive ls` and relaunch every `orphaned` drive with `skulkr drive land <area>`. A verify that "timed out" (GUI nodes are
scarce while many land at once) just needs `--land` again: `<scratchpad>/retry-timeouts.sh` does that up to 3 times
per drive, run as a Monitor. A stale `.git/index.lock` (no process in `lsof`, minutes old) failed 1722's final
fast-forward at 22:10; removed, relaunched.

**Update ~15:20 by the clock (baton passed; scratchpad now `/private/tmp/claude-501/s/653270530680/scratchpad/`).** The
clock hold was a skulkr bug: `skulkr fix record` wrote no `finished`, and `openGuidedRunOf` read any unfinished guided run
as open, so every hand-landed area stayed held. Fixed at skulkr c2986bb4. The last pool is out: clock, pdf.text,
text-dom.overlay, core.canvas.nodeShapes.painters, quantity.units, ui.components.Tree, diagram.body,
diagram-formats.drawXml_1, stroke.markers (23 fixable). Past it the fix queue holds only asks for Mike, prefs-editor
(skipped), and ui.components.transport (parked).
**~16:30: the fix queue is drained and the twenty-sixth landed** (main 6538aafb67, ledgers 309f328612;
worktrees removed). skulkr 86978e23 reads reverted-then-cherry-picked guided fixes as fixed and short revert shas
(the merger had set 1832's D14 and drawXml_1 D7 fixed by hand). Nothing to pool: past those two, only asks, prefs-editor, and
transport remain. A second skulkr bug fixed (40b0024f): a fixer's `drive ask` question was re-offered as fixable once
its run landed, so 1832 re-opened D33 and stroke.markers D7 (re-asked, fixes reverted), and D79, since fixed (2026-12-25, afbd3de355). New ask for Mike:
diagram.body D24 (a labeled bar's strip needs 'labeled' through ~12 outline sites, or a variant name). Leads, not
pooled: routing.interactions D71 (offerEscape consumes no key when a taker throws) and diagram.layout's forestOf
parent flip (P2 in docs/TODO.md).

**State at 2026-12-25 ~16:30 (supersedes the ~09:20 block below for live state).** Controller: "Weasel skulkr guided fix
drives" (ccm), scratchpad `/private/tmp/claude-501/s/072171656102/scratchpad/` (copy forward: `fixer-brief.md`,
`green-ledger.md` (read its tail), `next-pools.md` (its end), `held-areas.txt`, `repair-*.md`, `ctl/`, `found/`).
- **Mike, 2026-12-25 ~10:10: "you can batch areas into one fix round"** (cross-family pools are fine). **~10:15: "12? i
  thought the number was either 16 or 32 lol"**: pools are 16 open defects, or 32; 16 is the floor. Never open under 16.
  Four drives at once, never five (count every running fixer, repairs included, before launching).
- **Mike, ~12:40: "let's also start the delve drain for weasel using this account".** The weasel delve drain (pid 43031)
  runs on MSB with weasel's own agents row `delve claude opus medium` (codex's week ran out), 3 lanes. Cut lives in
  `~/.local/state/weasel-skulkr/scour/delve-run.json` (reread each check); it holds "Land guide-shared-2" session's
  twelve (kouhai t-1492, priority x saturation) plus 36-large. **60% weekly cap stands** (t-1492): `ctl/delve-cap60.sh`
  (background, log `delve-cap60.log`) pauses delve when MSB week >= 60%; relaunch it after a baton pass. Delves feed the
  fix queue: pool what they file once each area's delve ends (a drive can't open an area under a live delve).
- **Merger "Weasel hand batches 19 and 20"** (uds:/tmp/cc-socks/76740.sock) unless a newer one messages. Per call: branch,
  10-digit tip, fixed/asked, what ran at which sha, majors, departures, moved files, **packages whose behavior changed**.
  Batches 20-24 landed (main 71ec16e3bf, ledgers cc53123472). Twenty-fifth: 1824 (58ef66178d), 1827
  (f463110d21), 1831 (5d8bfa3514) called and frozen, waiting on 1829 so one full run covers them. When it says
  landed: `git worktree remove` clean worktrees, keep branches.
- **In flight:** 1829 icons-plugin+diagram-elk (34), a background subagent of the session that passed the baton (ref in
  the baton prompt); it forwards the report unchecked. Three slots free. Nothing pools to 16: clock (15) is refused with
  "guided fix 1787 still holds it" though `fix-1787/record.json` says landed (merged 25aff05e71) -- a real stale hold,
  trace it in skulkr (src/fixRun.mjs ~115, lease/holder logic). The delve cut is empty (Mike's t-1492 round done; ask
  Mike before queueing another; the 60% watcher `ctl/delve-cap60.sh` runs under the old session, relaunch it).
  ui snap.pbt.test.ts "trackPlace … puts a stop back" fails at seed 24301 (stop 0.0010000000000000002, step 0.001),
  untouched by 1827, probably on main: told the merger.
- **Brief also says:** run *.pbt.test.* (WEASEL_PBT=1) of changed and using packages; never a bare `skulkr drive open`;
  guide drives merge main before final runs and never move step files; viewport-resize race in browser menu tests.
- **Asked of Mike (new today):** animator.rig D67 (solveIk breadth-first restarts from every reached stall); text-dom.overlay D14; ui.components.Tree D33.
- **Levels standard used this session:** a changeset is major when an exported function returns something different for
  input callers already pass (including behavior/visual output and newly refused input), or a required member is added to
  an exported interface; new features are minor. Raised: 1791 x2, 1794 x7, 1792 x2, 1790 x1, 1796 x8, 1795 x9, 1797 (5 major,
  2 minor), 1801 x1. Brief now also says: a branch adding a Scene method runs all of packages/core/src/core/scene.
- **Asked of Mike (new):** text-dom.overlay D14 (trailing spaces in the editing overlay: per-line spans, transparent overlay
  text, or accept the shift); ui.components.Tree D33 (draggable rows: touch-action none vs long-press drag).

State at 2026-12-25 ~09:20 by the clock (`skulkr drive ls --tenant weasel` for live state; a drive stays "fixing"
until the hand merger records its ledger, so "fixing" there is not a live fixer). The driving session is "Weasel guided
skulkr fix drives" (scratchpad /private/tmp/claude-501/s/473375739970/scratchpad/); its four fixers are its own
background subagents, so it stays open after the pass and forwards each report to its successor, which checks levels
and calls. If it has closed with a fixer unreported, check that branch (`git log`, the worktree's status) and repair or
re-call from what is committed.
- **Merging is by hand; whoever messaged last owns it.** Now "Weasel hand batches 15 and 16"
  (uds:/tmp/cc-socks/85658.sock). A call carries: branch, full tip sha, what ran at which sha, changesets at major,
  departures, conflicts, and **every moved file** (renames or delete+add; a move broke a clean merge). Fifteenth (1784,
  1785) on main 1dcc9039da. Sixteenth (1786, 1763, 1789 -b2, 1787) closed, in its last runs: keep those four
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
  never a bare `skulkr drive open`; a check failing only on untouched code is rerun on keiei), `green-ledger.md`,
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
- **skulkr bug:** `skulkr fix record` misses reverted fixes once main..HEAD is empty (the 40-char-only `revertedShasIn`
  half is fixed at skulkr 86978e23).
- Parked: `ui.components.transport` carry refused by `withLedgerHeld` (skulkr/src/scourCarry.mjs); Transport stays out.
- Found, unowned: Mermaid ER lexer `.*direction\s+TB` matching a relationship label; labkit sidebar Undock drops focus to
  body; ui Select/ActionSettings cap width with 100vw; a Lab under an outer Suspense fallback loops in LabSurface's ref
  attach (1773, attempt reverted); React Aria Switch shows a form reset's value until next render (1778).
- Also for Mike, carried: push main?; 1709's +13-15% on wrapped non-kerning `textLineBounds`; 1724's 5-9 s custom-snap
  listing; windease RO-callback layout (1742's cause).
**Pool every drive (Mike, 2026-12-24 ~23:50: "we're supposed to be batching by default").** skulkr widens a named area only to small siblings in its own family, so a lone area like `history` or `geom.part2_2` opened as a 1-defect round. Hand each fixer several areas and have it open them as ONE group, `skulkr drive open <a> <b> <c>… --tenant weasel`, pooled to about 16 open defects (at most 10 areas). Never brief one area per fixer, and **never spawn a group under 12 open defects** (Mike, same evening: "make sure we don't spawn any more small batches"): when the free areas can't reach 12, leave the slot empty until a landing frees more. Before pooling, drop areas whose open defects are all asks already waiting in `skulkr question ls`: the drive refuses those with `nothing to fix`.
Next drives: non-guide areas in `skulkr fix ls --tenant weasel` that no run holds; a non-empty blocking column
(asks waiting) is normal and still opens, unless every open defect is an ask. `node scripts/audit/guided/hybrid.mjs --plan 8` lists pooled groups; take the non-guide ones.

**Area splits.** Mike: "can we split text.layout either before or after the current batch lands?" and "theme.dtcg also
should be split into several pieces, no?". Splitting means moving files into topic directories (skulkr's onboard skill,
step 2). **theme:** branch `theme-topics` (`.worktrees/theme-topics`) moves `packages/theme/src` into `model/`, `values/`,
`apply/` (2f2a5f6649, its `test:fleet` green) and drops `generated/` from skulkr's partition (da1b579539; the only
`generated/` under the roots). Areas become theme 2,288, theme.engine 3,526, theme.model 1,200, theme.values 857 lines.
Landed at 80f4557f72 (`test:batch` green at 16af2973d9, then `--since` green over 1686/1687);
`skulkr ledger carry` retired theme.dtcg, theme.prefs and theme.themes into the new areas. Not done, Mike's call: `minFiles: 10` folds apply/hooks/prefs into `theme`;
4 would split them but takes the repo from 327 areas to 516. **text.layout** (4,872 lines) waits for its drain fix run to
land (kouhai t-1448).

The automatic fix drain runs (pid 19347, 4 lanes, started ~14:16 EST by another session) and pushes what it lands.

## Failing tests and guided rounds (2026-12-24, from about 09:45 EST)

Mike's requests, word for word: "fix the failing tests"; "it also looks like we have some orphaned guided fixes. keep driving guided
fix rounds"; "also tell the handoff to make sure anything we fixed or merged manually is squared in the ledger"; "1. do shared"; "and yeah
start the automatic fix drain up. i don't see anything landing now".

### 1. The shared source for Stoat's guide steps landed 2026-12-25 (the first section)

- Not checked against it: the follow-ups from 1581, 1583, 1606, 1614, and 1628, the same bugs in other chapters' copies of about a dozen files, and 1583's backward arrows in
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
- `skulkr fix record` could write guided verdicts and accept a batch run as verify; both took a script today
  (`/private/tmp/claude-501/s/584031093576/scratchpad/record-guided.mjs`, `/private/tmp/claude-501/s/474435521674/scratchpad/verify.mjs`).
- `diagram.releaseMembers` reads `deps.canDropInto` without declaring it in `requires`. A selected box inside a collapsed group keeps live
  rotate and resize zones (core).
- Seen once in CI, not looked at: `growOffset.test.ts`, `NodeShape.dash.test.ts`, and the `Motion`, `LabFit`, and `presentation` browser tests.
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

## Left from three TODO picks, and Codex's permissions (2026-12-20)

- **Codex:** only weasel has been granted, so blits, windease, perch, and astv still need `node ~/src/skulkr/bin/skulkr.mjs config grant --tenant <name>`. The sandbox was probed; no real guided round has been run
  under it. Codex reads its config at start, so a session open before the grant lacks it.
- **Calls made unasked, for Mike to confirm or reverse:** under a worker, a node being dragged is sampled where the scene holds it, not at its ghost;
  a lens's copy of a story never drives its trial's controls; a newly opened isolated trial shows every control until its own frame answers.

## Left from the overnight skulkr backlog drain (2026-12-21)

- **`ui.components.transport` is stuck in skulkr** (11 defects open that night): it was recut away (its files are in another area now); the drain
  drops it ("holds no files") and requeues it, and `skulkr ledger carry ui.components.transport` says "another skulkr scour is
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
  testing, because Mike wants little audit budget spent on them. The rules live in skulkr's state (`skulkr priority ls` lists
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
