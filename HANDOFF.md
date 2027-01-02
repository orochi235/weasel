# Handoff: weasel main

For the session picking this up: what is in flight and what has no other home. Open work is
`docs/TODO.md`. Calls made without a ruling are `docs/unruled.md`. Decisions and traps from finished arcs are
`docs/retained.md`.

## In flight: package families (2027-01-01, msb account)

Branch `package-families`, worktree `.worktrees/package-families`, stacked on `prefs-boundary` (unmerged; it
merges with this branch). Ledger: kouhai t-1762 #nest-package-families.

Mike, 2027-01-01, in order: "i also want to talk about possibly extracting the prefs engine into a completely separate repo"; "i mainly just want
it separate to reduce test load and complexity. honestly maintaining the boundary internally is just as good"; "what if we treated @weasel-js/prefs
as its own virtual repo and nested all of the prefs-* subpackages inside?"; "i like that pattern in a bunch of different places, if it works".
Asked whether to do all three steps below, for prefs and then `diagram`: "yes".

**Decided, and not in the code:**
- No separate repo, and no splitting the store from `storage`, `paint` and `quantity`: that was only to make a move possible. npm names stay.
- A family is a directory under `packages/` with no `package.json` of its own, its packages inside under their full names
  (`packages/prefs/prefs`, `packages/prefs/prefs-kernel`), so a package's directory name is still its name.
- After prefs, `diagram`. `ui` and `text` are possible later, for tidiness only; `paint` and `icons` are too small.
- No package build cache: in 10 of the last 12 batches with timings the tests finished after the postbuild, so it would save no waiting.
- Nesting does not cut tests, which follow imports. Mike has been told.

**Built, all three steps:** `packages/prefs/` and `packages/diagram/` hold their packages, every script that lists packages asks
`scripts/lib/package-dirs.mjs`, and `FAMILIES` (`scripts/lib/package-tiers.mjs`) replaces `BRINGS`. `CLAUDE.md` says what a family is.
Seen: scour's 475 areas keep their ids and files; the changelog dates are unchanged; `check:listener-sets`, `check:frame-loops` and
`check:timers` each fail on a violation planted in a nested package. Fleet logs are in `~/.local/state/weasel-families/`.

**Where its checks stand:** the `gate` project (typecheck, lint, every check) passed, the browser tests of both families passed, and
`check:unnameable -- --build` built `prefs-editor` in place. The last test job's one real failure, `typedoc/categoryOf.test.mjs`, is fixed. It and the
four other files that failed under load then passed alone on teitou (job d78778ba, 44 of 44). **The branch is ready**, and was sent to the landing session in
`.worktrees/hand-scour`. Run the gate as `vitest run --project=gate`, not
`npm run checks:gate` in a bare `onto do`, which read a node's own old blits and failed both typechecks.

The sweep for code assuming packages sit one level deep also found `gen-icons`, `kitActionParams.test`, `load-record`, `test-costs`, `ab.mjs`, and
`bench-move-drop`, all fixed; the two benchmarks were not run. `measure/stryker` takes `MEASURE_PKG` as a path under `packages/`, so a nested package
is `prefs/prefs-kernel`. `astv`'s `weasel-dist.sh` was fixed and committed on its `main`, unpushed.

**As it merges, in the batch's worktree:**
- Run `python3 ~/.local/state/weasel-families/record.py` and commit: it points `.scour/defects/` and `.scour/partition.json` at the new paths. Not
  before, since landing fixes append to those files. Scour finds a moved file through git's renames by itself (`src/successors.mjs` there).
- Look for files left at the old paths (`git ls-files packages/prefs packages/diagram | grep -E '^packages/(prefs|diagram)/src'`): a fix that
  landed meanwhile can add one.
- Run `npm install` in the main checkout after `main` moves. Worktrees borrow its install either way.

## Landing other sessions' branches (2026-12-31, msb account)

Mike, word for word, 2026-12-31, about 19:33: "keep landing whatever we can. should we switch back to main?" The numbers it moves: `git branch --no-merged main` and `grep -cE '^- \*\*' docs/TODO.md`.

This session, in `.worktrees/hand-scour`, is where the other sessions send a ready sha; keep the worktree while they do. It lands on local `main` and does not push: Mike has
not told it to. The todo pass pushes, on his word to it ("Batches from here", below).

Mike again, 2027-01-01, about 12:20, when no branch was waiting: "ok keep going". This session took that as leave to work TODO entries between batches.

**Nothing in flight, and no branch is waiting** (2027-01-01, evening). This worktree is on `batch/2027-01-01f`, which holds only this handoff: merge the next ready sha into it.

**Landed on local `main`, each on a green whole run:** batches 31d to 31j, 2027-01-01a, 2027-01-01b (e247a80e27), and 2027-01-01c (e52fe7b8fc, tested as
0d401bcda1: a canvas past the GPU's size limit, the schema editors' panes giving way, and scour's 2669 and 2679). 01c's job reads "2 failed" in onto: `loop.passes` timed out, and
passed alone. 2027-01-01d (b2ee9dd951, tested as 334faaec70) has the todo pass's 256 MB cap on effect targets, and the fix that has onto take the verdict of that second run
(`scripts/vitest-overlap.mjs`). The todo pass has pushed 01d and been sent 01e.
2027-01-01e (50d33134de, tested as 2c47beebbf) has radial and conic gradients holding an ellipse. The visual baselines have not been run on it, and a `'bounds'` gradient in a box that is not square now draws differently. `git rev-list --count origin/main..main` says what is unpushed.

**The blits fix is on blits' local `main`** (cdbec0962, 2027-01-01), unpushed and unreleased. Since blits 3.3.0 (in `main` from batch 31j) every animation that ends asks each motion in the mix about
its subject, so N ending in one frame cost N squared, and `packages/animator/src/loop.passes.test.ts` fails in most full runs. 5,000 ending in one frame now take 17.5 ms in blits alone, from 1,034. A
motion several mixes play is still asked at every drop on each.
- weasel gets it only with a blits release, which Mike starts. Then raise weasel's blits and close the "Load failures" entry in `docs/TODO.md` on its condition.
- blits' `main` fails 16 hardening tests without this fix (a0af87b42): 8 in `back.test.ts`, 2 in `callbacks.test.ts`, 3 in `replay-fuzz.test.ts`, 3 in `timing.test.ts`. It was 4 before that day's
  merges. The log is `~/.local/state/blits-drop-index/base/hardening.log`. The blits worktree `v1-11-rows` is on a branch named `fix-hardening`, so ask there before starting on them.

**What earlier batches taught:**
- **Run `npm run check:property-awaits` here (4 s) beside `check:proto-index` when a branch adds a `*.pbt.test` file,** and the file itself with
  `WEASEL_PBT=1 npx vitest run --project=<owner> --maxWorkers=1 <file>`: no batch run executes those files. 01e's whole run went red on that check alone.
- **Read how a red run ended before rerunning it.** A `fleet-fail:` line can be a timeout whose file then passed alone, near the end of the log. Since 01d such a run exits 0. Its
  `onto: withdraw` lines need an onto from 2027-01-01 or later on the node, and an older one drops them.
- **A fix to prefs-editor's layout needs its browser tests before its batch:** jsdom measures nothing, and passed a fix that drew every pane at its narrowest.
- **A test on `npm run load-failures` can be a slow engine rather than a busy node.** Time it at several sizes before raising a limit.
- **The hourly promotion commits TODO entries to `main`** ("todo: load failures"), which moves it during a run. Merge `main` into the batch, then
  `npm run test:fleet -- HEAD --since <tested sha>` (4 minutes) covers the difference.
- **Merging `main` in while scour lands UI work brings test fixtures the stricter `PrefLeaf` refuses,** which only the typechecks see. Read every `error TS` line, not the first.
- **Scour can land during a run and void it.** Merging its `land/*` branch into the batch ahead of its landing worked. Ask Mike before pausing its fix queue. Its `scour26xx-group-b1` branches are its
  own to land.
- **`SceneCanvas.repaintOnCommit` "paints a drag once per frame" failed once under load** (13 paints for 12), then passed 20 of 20 alone on the fleet.
- Told to Mike, unanswered: the `PrefLeaf` calls in `docs/unruled.md`, among them that a wrong `auto` value is no longer a type error.

**How a batch goes here:**
- `git switch -c batch/<date><letter> main`, merge the sha with `--no-ff`, and run `npm run check:proto-index` here (13 s). Then `npm run test:batch -- <sha>`, detached, into
  `~/.local/state/weasel-batch-<date><letter>/`, with a Monitor on `fleet-fail:` and `batch-exit:`. `run.sh` in `weasel-batch-0101d/` is the template: checks first, then the run. Start it in a session of its own (python's `start_new_session=True`), or it dies with this one.
- Checks a branch has not run go first, as `node scripts/fleet-test.mjs <sha> --tests typecheck lint <checks>`; exports go through `node scripts/fleet-ci.mjs unnameable <sha>`. Both
  batches that went red did so on a check their author had not run, and both were fixed here in a few lines rather than sent back.
- Green, `main` fast-forwards from `~/src/weasel`. Then message the author, and send the todo pass the landed sha, the tested sha where it differs, and the three job ids
  (`onto jobs --since 15m --internal`).
- **Scour commits rulings to `main` while a batch runs**, which refuses the fast-forward. Merge `main` into the batch, and land without a rerun only if
  `git diff --name-only <tested sha> HEAD` lists nothing outside `.scour/ledgers/`, which no test or check reads. That was this session's call; Mike was told and has not ruled on it.

**For Mike to look at when he likes**, told and unanswered: the calls made without him in `docs/unruled.md` under "A paint kind's own shader programs" (a breaking change), "A labeled bar
standing up", and "Recorded text".

Scour fix run 2635 (31 `ui.components.Prefs` defects) has changed nothing: Codex refused it at 19:23 and it is parked until the quota resets, 2027-01-05 20:46. `scour fix ls` calls it "verifying".

## Triage and open questions, ruled by hand (2026-12-31, msb account)

Mike, word for word, 2026-12-31, about 14:35: "can we process the skulkr triage queue and open questions?" The number it moves: what `skulkr triage ls` and
`skulkr question ls` list for weasel. Both were empty at about 14:55; the rulings are on local `main`, in `.scour/ledgers/rulings.jsonl`.

**Both lists filled again when 162 areas were named at 15:24, and were emptied again by a repair the same day** (`4cbd987905`). Nothing had gone unruled: clearing 13 names
had moved 13 live areas' ledgers onto ids no area has (`svg.properties` to `svg.part2_3`), and a rename left rulings and read marks under the old ids. skulkr is fixed on its
local `main` (`722253c8`, unpushed), and the ledgers are back, checked against their copies from before. The state from before the repair is in
`~/.local/state/weasel-skulkr/lost-links/scour-before-repair/` (1.2 GB): delete it once the queues have run a day without trouble.

**His last two answers are recorded** (2026-12-31, from the rulings form, https://claude.ai/artifact/LPoD5q9KPHGmNDNksDoVAd):
- `ui.components.ToolbarDock` D67 (q113, b) is `fixed`: `089a6d912c` already keeps a lifted bar under the pointer.
- `routing.interactions.carry-control-drags` D31 (q90, a; the form calls it `routing.interactions` D54) is `fix`, over its dismissal of 2026-12-25: a missed release commits where the
  pointer was last held. The ruling's direction lists the code, docs, and tests to change. It waits in the fix queue.
- q01, q10, q35, and q37 stay on the form, as scour's handoff says.

**A checkout older than `d016529f5c` (2026-12-31) has `.skulkr`, not `.scour`,** and there `scour question ls` lists 1,700 defects as waiting and `scour triage ls` 970 areas. Nothing
refilled: bring the branch up to `main`.

**To watch in the next fix runs:**
- Fix run 2615 took 25 `text.layout` defects in one batch and returned 13 as `question` with "pending" for a reason, though 12 had directions. They were ruled `fix`
  again, with a line saying nothing is undecided. If a run does it again, the batch size or the fixer's brief in skulkr is the thing to fix. Mike has been told; he has not asked for that change.
- `geom.tessellate` D33 (drop the extent term in `contourTolerances`): `crossings.test.ts` was tried with it, and only the test that writes the old tolerance as a literal
  failed. No other tessellation or stroke test has been run with it.
- `forge.shell.frames` D108, D136, and D134: the directions were reasoned from the code and the CSS rules, not tried in a browser. Each says what to prove first.

blits has questions of its own (`skulkr question ls --tenant blits`), left alone: he asked in weasel, and was told.

The queues were resumed on 2026-12-31; the next section says how.

## Topic folders and skulkr's areas (2026-12-30, msb account)

Mike, word for word, 2026-12-30: "can we split viewHooks, registry, and any others that are oversized? favor grouping by similarity and not just alpha
proximity"; then "also would be nice if we could take anything with just a part n name and find a more descriptive one"; then "howwever we end up doing
it, update the skulkr documentation with our findings/decisions". The number it moves: ids in `skulkr area ls` ending `.part<N>` or `_<N>` (170 when asked).

- **weasel, on `main` since 2026-12-31** (batch green, unpushed): every flat directory over 3,250 lines (the largest arm, 2,600, times its 1.25 tolerance),
  and `registry`, split into a folder per topic. Moves and import paths only, so no changeset. `.scour/config.mjs` lists those directories in `splitDirs`.
- **skulkr, on its `main`** (unpushed): `partition.splitDirs` and `splitMinLines`, with a test, `docs/config.md`, `docs/decisions.md`, `docs/TODO.md`, and the onboard skill.
- **Kept in `~/.local/state/weasel-skulkr/topic-folders/`:** `mv/*.map` and `mv/move.mjs` (the moves, repeatable on a newer `main`), `sweep.mjs` (short paths in prose),
  `sim2.mjs` (the cut a commit would give), and `names.txt` (a name for every numbered area of the new cut).
- **Decided here:** no folder takes an id an earlier area had unless it holds most of that area's files (hence `subviews`, `viewWiring`, `hierarchy`, `undo`), since rulings and
  `Defect:` trailers resolve by id. `ui.components.part<N>` stays cut in path order: it packs whole small component folders, so it gets names, not moves.

He added, 2026-12-31: "make sure defects and ledgers and stats also get divided up and carried along".

**Done, 2026-12-31:** every ledger is carried, `text.layout`'s included (56 of its 58 defects moved; D10 and D39 stay, as their files do), and all 162 numbered
areas have names from `names.txt`. The copies from before are in `~/.local/state/weasel-batch-1231/`, whose `scour-before-names/` is the whole scour state.

**scour is running again on weasel** (Mike, 2026-12-31, about 19:15: "start it again"). The areas were cut again and committed (`14eb7bdb3d`: 473 areas in the file, every live area id unchanged,
so nothing was carried), the drains were started on the current code, and the delve, triage, and fix queues were resumed in the order he left them, one lane each. The state from before the
cut is in `~/.local/state/weasel-scour-before-cut-2026-12-31/` (1.4 GB): delete it once the queues have run a day without trouble. Triage's drain ends when nothing is due, and starts itself.
Delves and fixes run on Codex, whose weekly quota read 100% at the start and resets 2027-01-05 20:47: a run stopped by the limit parks until then and goes on by itself.
Asked whether to move some of it to Claude meanwhile, Mike said "sit it out for now" (2026-12-31): leave the agents table alone.

**A skulkr bug, not filed there yet:** `skulkr ledger carry` leaves a defect behind, and exits 0, when a fix run has already put renamed paths in its ledger's file
list but the defect's `where` still has the old one (`carryPlanOf`, `src/scourCarry.mjs`). It moved 8 of `text.layout`'s 58 at first.

## Single-branch landing (2026-12-29, msb account)

Mike, word for word, 2026-12-29: "switch it" (to skulkr landing weasel's fixes one branch at a time), then "i'm ok with auto pushing in weasel on the
stable gate". It replaces batch landing for scour fixes. The number it moves: fix branches waiting to land, `skulkr fix ls --tenant weasel`,
the rows that say `landing`.

**On `main` since `11a4c30c1d`, whose whole fleet run was green** (`~/.local/state/weasel-land-single/landing.log`):
- A fix branch lands on `npm run test:landing` (docs/fleet.md). Landings do not push.
- `onto promote` tests `main` whole each hour, moves `stable`, and runs `npm run push-stable`, which sends `stable` to origin's `main`. I took his words to mean that: push
  what passed the gate. Nothing pushes `main`'s untested tip. Pushing by hand still needs his go.
- `pages.yml` stays on `main`, not `stable` as the design had it: the github-pages environment lets only `main` deploy, and origin's `main` now gets
  only what passed.

Run 2504 (`core.canvas.renderWorker`, `core.canvas.deps_2`) ended 2026-12-29 22:57 with its branch left out over `paintedFrame.ts`: its fixes are
carried by run 2599's branch, which skulkr lands.

**Not yet seen:** the unnameable half with a package in it, and a promotion that reverts a commit. Fix branches have landed this way since run 2525
(`71354c8bb5`, 2026-12-29 23:54), so kouhai t-1626 can be settled.

**Weasel's and windease's delves (2026-12-30).** Mike, word for word: 2026-12-29 23:07 "resume. i definitely queued weasel delves, despite what you say" (he had:
his queue requests took minutes to be written at a load near 500), and about 2026-12-30 00:45 "also reenable weasel and windease delves". Both had been paused about 23:50, by
what is not known; both were resumed 00:46 and are running. His queue is his: set nothing in it. `skulkr delve bump` ("Scour next") starts nothing when no area is set to run.

**A skulkr bug, told to the maintainer and not filed:** the dashboard's queue list, written after the drain took an area from it, puts that area back, so it is
delved twice.

**Lesson:** a landing's fresh worktree has no install, so its command starts with `node scripts/link-workspaces.mjs`.

## Preference layers and the prefs form (2026-12-30, msb account)

Preference layers, option parents, and the form's looks from Mike's mockup are on `main`; `packages/prefs/README.md` says how they behave.

Converting skulkr, kouhai, and transom to preference layers is a change of its own in each, after a release.

## Hourly promotion (on since 2026-12-28 21:49, msb account)

How it fits with landing is in `docs/fleet.md`. `onto promote --list` shows it, `onto jobs --internal` its runs, `onto promote --disable ~/src/weasel` stops it.
It can put a revert, or load-failure entries in `docs/TODO.md`, on local `main`, and either makes skulkr hold its pushes. The Mac's `~/.local/bin/onto` is
`a35d6f6` plus only the fix for a gap in what a revert retests (branch `promote-unlike-moves-on-a35d6f6`, keep it while installed); the binary before it is
`~/.local/state/weasel-promote/onto-a35d6f6`. Promotion's state is `~/.config/onto/promote/weasel-bc15336f.json`, with a `.log` beside it. The fix, `0e2b3292a`, is on onto's `main`, so a plain build of `main` can replace it.

## In flight: working towards a release (2026-12-18)

Mike's words: "ideally we're getting ready for a release" (2026-12-18). He has not asked for the release or a publish. His ruling of
2026-12-16 is `--bump minor`; several pending changesets are `major`, and the flag overrides them. He gave it when asked about
`@weasel-js/stroke`'s breaking `clipRibbon`/`clipWindow` change, read as: that change stands, and its changeset stays `major`.

**First, `@weasel-js/prefs-kernel`'s first npm publish** (2026-12-24), by the maintainer, by hand: the prefs schema's core is a package of its own now, 14 packages
depend on it, and it is not on npm (checked 2026-12-31). The name is a placeholder. It is meant to move to a repository of its own later.

**Held back on purpose:** `@types/node` 24 (the Node in use), and `jsdom` 31.2.0 (vitest 5.1.2, still the latest on 2026-12-31, cannot read a Blob's bytes in
31.3.0, which `PdfDemo.test.tsx` catches; try again on the next vitest).

**Next:** the maintainer's word on the release, and the highlight picks (`npm run release:pick`).

## In flight: the TODO list's `[agent]` entries (2026-12-14 evening)

The maintainer's words: "do the agent P2s, then start on the P3s" (2026-12-14), and "push, then do any agent-level todos we can" (2026-12-15 evening). The number it moves:
`grep -c '^- \*\*(P[23]) \[agent\]' docs/TODO.md` (and `docs/PERF.md`). Kouhai tracks it as t-1241 (#weasel-agent-p3-queue); settle it when the P3s are done
or the maintainer stops the run. A brief to an agent in this run carries a speed limit: 5% on a case the change doesn't help.

From kouhai's weasel list on 2026-12-26, left open: t-1211 (sortable guide tables), t-1218 (API links in the guide), and t-1220 (compact declarations in the
API reference), docs-site work that fits one lane; and t-1448 (split `text.layout`, `packages/text/src/layout`, into topic folders).

**A pass over the `[agent]` P2s is open on `todo/2026-12-31`** (worktree `.worktrees/todo-backlog`, msb account). The maintainer, 2026-12-31, about 16:50: "also
spawn a new tab to work through some of our todo backlog". Starting at the `[agent]` P2s was a session's choice, from the 2026-12-14 order above. The number it
moves: `grep -cE '^- \*\*' docs/TODO.md docs/PERF.md`, 178 and 10 at the start (`[agent]` P2s: 41 and 2). Skulkr is on hiatus: no queues, rounds, or fix runs.

- **The first eight entries went to `main` as `batch/2026-12-31c`** (TODO 178 → 170; `[agent]` P2s 41 → 33): `foundHidden` by node id, a scope's offset for positions
  only, the HUD wheel, `History.batch`, `scene.whenLanded`, `Op.external()`, `setConfigs`, and `canDropInto`'s `arriving`, whose judgment calls are at the top of
  `docs/unruled.md`. Scene edits, undo, redo, save, and heap measured the same before and after, within the run's noise (teitou, 12 rounds, 2026-12-31; rows in
  `~/.local/state/weasel-batch-1231c/`). `whenLanded` callbacks and `Op.external` ops were not timed. The command is `scour` now, its folder `.scour/`.
- Undo skips a node or layer an untracked edit replaced under the same id (core.core.scene.serialization D29, D33, D34, D40) is written and
  on `main` since 2026-12-31 (03e0878425, landed by `batch/2026-12-31d`, whose whole run passed). `opRoles.ts` says what each kit op is of; `opMemory.ts` notes that node or layer; `staleReplay.ts` skips on a mismatch.
  The fleet passed core's `src/core`, all of history and d3, the root typecheck, core and history alone, and eslint on the final code but for a
  three-line reshuffle of `nodeLineage.ts`'s `unrecorded`, after which only `scene.staleReplay.replaced.test.ts` reran, here. Before the size split it also passed
  editing, path-tools, diagram, routing, labkit's `trial`, and, a version earlier, all of labkit, editor, ui, and the apps. With `main` merged in, core's `src/core`, history, d3, the root typecheck,
  `check:unnameable`, `check:engine-boundary`, and `check:part-caches` passed.
  Benchmark: `scripts/bench-scene-undo.mjs`, rows beside it (msb-uai, then teitou for the last version). On teitou, each case is within 5% of before except a pose edit
  inside a batch of 100, 5.8% slower (0.370 to 0.391 us an op), which is the lookup that notes the node, and a save after an untracked add, about 20% slower
  (0.104 to 0.124 us an op), which now checks every edit. An entry's heap went from 86 to 77 bytes. Two calls are in `docs/unruled.md`.
- Before calling an entry ready, also run on the fleet `npm run check:engine-boundary` and `npm run check:part-caches` (a module-level WeakMap added, moved, or deleted
  changes its line in `scripts/check-part-caches.allow.mjs`), and for new core exports `npm run inventory:core -- --update` and `npm run gen:engine-entry`. File-scoped runs miss all of these.
- `npx vitest run --project=core packages/history packages/d3` collects no test of either package: leave `--project` off.
- **Batches from here:** Mike, 2026-12-31, about 19:15: "resume knocking out todos. push a batch whenever you're ready". The session with ref `b8ba87` (`ListAgents`; it renames itself
  often, and was "Land batch 2027-01-01c after the pane fix" on 2027-01-01) assembles them in `.worktrees/hand-scour`; message it each ready sha instead of starting a batch. It lands on local `main` but has
  no go-ahead to push, so this pass pushes: check that the fleet runs' `fleet-tree:` lines name the landed sha (`onto logs <job>`), then push that sha, not `main`'s tip.
  Batch 31e (15a729b9c5, 2026-12-31: ui `Bar`, the hotkey holds, and the WGSL parser) landed and was pushed that way.
- Batch 31f (f9a03c51fb, 2026-12-31: the theme editor's Inspect fixes, the loupe's Token chain, and paint-kind programs) landed and was pushed.
- Batch 31g (01f85c61ef, 2026-12-31: CSF `useArgs` and the guide's short pages) landed and was pushed.
- Batches 31h and 31i (pushed together as 1fb6a05a6c, 2026-12-31: labeled diagram outlines and recorded text) landed.
- Batch 31j (51c25f979e: `blits-three`, with blits 3.3.0) landed and was pushed on 2027-01-01. A checkout that merges it needs `npm install --ignore-scripts`; without the flag npm
  builds every package here.
- Declared preference kinds (batch 2027-01-01a, 9f3d2b1026) landed and was pushed on 2027-01-01. Its worktree, `.worktrees/todo-prefs`, and branch `todo/prefs-declared-kinds` can go once the
  tab open in it is closed. No batch of this pass is waiting.
- **Pushing:** write the sha out inside quotes, `git push origin "<sha>:refs/heads/main"`: zsh reads `$L:r` as a modifier.
- **More tabs:** Mike, 2026-12-31, about 21:36: "spawn a few tabs with more agent todos, if available". Three were opened, and all three finished. He was told more can be opened now
  that the load is down (it peaked at 467 that night, mostly other work), and has not asked for more. To open one: a worktree off `main`, `node_modules/@weasel-js` links repointed at that
  worktree (they are absolute), then `baton.mjs launch --cwd` from the `pass-the-baton` skill. Give tabs entries whose packages do not overlap.
- **The guide's home page scroll**, which Mike reported on 2026-12-31, is fixed and was measured on the live site. Nothing is left of it.
- Batch 2027-01-01b (e247a80e27: picks hit a container by what it paints over its children) landed and was pushed on 2027-01-01.
- Batch 2027-01-01c (e52fe7b8fc: a canvas past the GPU's size limit draws at a density that fits) landed and was pushed on 2027-01-01.
- Batch 2027-01-01d (b2ee9dd951: effect targets not in use are held to 256 MB within a frame) landed and was pushed on 2027-01-01. No batch of this pass is waiting.
- The page reads a render worker's density from its own top canvas's renderer, which is the same size, so the worker protocol carries none.
- **Next after that:** radial and conic gradients that hold an ellipse (svg.geometry D23, D24, D27), chosen 2027-01-01 and not started; then another `[agent]` P2 (`grep -n '^- \*\*(P2) \[agent\]' docs/TODO.md`).
- Also run `npm run check:unnameable -- --build <package dirs>` before calling an entry ready: batch 31e failed once on an unexported type.
- `onto do` refuses a launch without `--task`, `--about`, and `--expect`, and a hook refuses a whole Bash command when any line of it lints or tests a directory here, so
  keep file edits in a command of their own.
- This worktree has no built packages, so no dev server starts in it. Browser work goes through a `*.browser.test.tsx` on the fleet with `--out` for screenshots, about a minute a run.
- The fleet ran each entry's tests, typechecks, and lint. After entry one's run, `replaceNodes.ts` was fixed, and only its own test file reran, then all of path-tools with entry two.
  `RoutingLab.browser.test.tsx` ("adds a scene trial…") timed out once in entry two's run and passed three times alone; watch it in the batch.
- Send an entry's tests and its typecheck and lint as two `onto do` jobs at once. Never edit a shell script while it runs: sh reads on from the new file,
  and on 2026-12-31 that ran a typecheck and a whole-tree eslint on this machine.

## Left from the guided fix rounds (2026-12-24 to 2026-12-26)

- **Fifteen guide defects have no `fixed` ruling** though other runs' shared code fixed them, or they were already right on `main`: 25-followers_1 D16, D20, D21; 25-followers_2 D15, D16, D17, D18,
  D21; 21-surfaces D17, D19, D20, D21, D22, D23, D27 (all under `apps.guide-stoat.src.steps`). Check each against `main` and record `fixed` (the `skulkr-rule` skill), or reopen it.
- **Said by the fixers of Stoat's steps, not checked since:** the connect fix past Chapter 25; D27's outlines in 36, 40, 46, and 47, and in 19; 31-themes_2's rulings on shown pages, the overview's
  fit, and guides in 23, 25, 26, and 32; Fit page on a hidden page from 32 on; 11-save's near-copy of 10's SelectionList; and the follow-ups of runs 1581, 1583, 1606, 1614, and 1628, the same bugs in other
  chapters' copies of about a dozen files and 1583's backward arrows in ten chapters (lists in `~/.claude-pw/projects/-Users-mike-src-weasel/f226f583-4dff-4324-8e0b-ee362f225d31.jsonl`).
  The shared step source landed on 2026-12-25 and may have closed some.
- **Run 1817 left three (2026-12-25, storage and geom):** D115 is half done, D107 was not checked in a real browser, and D110's hanging read has no test.
- **Costs that landed without a measurement:** `resamplePath.enabled` computes the resample on each check (1784); labkit's target tracking keeps a `MutationObserver` on while any target is declared (1797); the
  theme inspector asks for a computed style per element (1813); an open color picker reads its position every frame (1815); a forge capture carries about 290 more declarations, and route params reach the URL
  250 ms late (1821); icons-plugin's dev scan follows each package's dependencies at startup (1829); the text overlay measures a few more carets a frame while a line has trailing white space (1832); the memory of
  `lane-boolean-scale`; and the animator's composite pause and rate and its keyed clip weight (2026-12-27).
- **Costs that landed measured:** `keyframeHitAt` (ui CurveEditor) rebuilds its segments on every call, most of why the keyframe path costs 2.7 to 3.7 times what it did, at worst 0.13 ms a pointer move
  (`tests/perf/recorded/keyframe-path-1781-2026-12-25/`): cache them per state the next time those files are open. The maintainer was told, with no word back, of 13 to 15% more on wrapped non-kerning `textLineBounds` (1709)
  and a custom-snap listing of 5 to 9 s (1724). The pin warp that no longer folds costs a disc's frame about 0.8 ms more (2.4 to 3.2), and points off a star's shape 32 to 48% more (2026-12-27).

## Questions waiting on the maintainer

- **2026-12-30:** show a Codex delve's findings as it goes? `~/src/skulkr/src/codexProgress.mjs` prints only a file count for a reviewer.
- **2026-12-29:** `pages.yml` stays on `main`, not `stable` as the design had it. Told to the maintainer, no answer.
- **2026-12-26:** stop the headless Chrome on CDP 9222? It is the launchd service `tech.michaelbaker.shared-chrome` (KeepAlive), found when the maintainer said "something running headless chrome just fucked my
  keyboard". `launchctl bootout gui/501/tech.michaelbaker.shared-chrome` stops it.
- **2026-12-26:** should a straight slider nested under a curved one take pointer input (`pointer-events: auto` on `.root`), or stay display-only (run 1931)?
- **2026-12-24:** which account takes `fix/stroke-tiny-dash`, and when?
- **2026-12-24:** `minFiles: 10` (`.scour/config.mjs`) folds theme's `apply`, `hooks`, and `prefs` into the `theme` area; 4 would split them, but took the repo from 327 areas to 516.
- **2026-12-24:** teitou needs a reboot, by the maintainer, for its `fseventsd` (SIP refuses `launchctl kickstart -k`): 36 GB and a full core after 58 days, file events 2.4 to 3.8 s late, and 3 of 10 lost. icons-plugin's
  `watch.build` and `plugin.build` tests failed there and passed on msb-uai.
- **2026-12-20:** the runtime and authoring splits of `text-tools` (`TEXT_PAINTER`), `plot`, and `diagram` (`withDiagramRegistry`) in `docs/TODO.md` are one arc, and each needs a new npm package. The names and the
  first publishes are the maintainer's, best done in one 2FA window. Explained, not decided.
- **2026-12-16, q-1296:** should a saved SVG keep a page's own lock, hiding, units, level of detail, and layout? Today it reports them as lost.
- **2026-12-14:** do the guide examples' tool palette and stencil palette count as toolbars to put inline? They still sit on rows of their own in every step.
- **2026-12-13:** mark the 174 settled-but-unread weasel kouhai items read (`kouhai ls unread --repo weasel --all`)?
- **2026-12-13:** Stoat does not converge on WeaselChart. See "The guide", below.
- **2026-12-08:** keep or remove two checks left standing under "Types over runtime checks" in `docs/retained.md`? `renderer/src/gpu/webgl/WebGLDevice.ts` checks `getContextAttributes`
  and `getExtension` are functions only for partial GL test stubs (removing them means completing the stubs); `renderer/src/meshPaint/surface.ts`' `isValidPatch` re-validates a typed `MeshPatch` deep in the renderer.
- **2026-12-07:** zoom re-measures each selected path's handle box per scale (about 2 ms a path); reusing it across scales moves the box under a pixel. Which?
- **2026-12-02, fleet runs with alpo links.** The maintainer asked "is there something we could do to alpo and/or onto so it facilitated fleet runs with local links?" Pitch, unanswered: onto gains companion repos on a job
  (`--with blits=<checkout>`, synced like the main tree, `ONTO_TREE_BLITS` on the node); alpo gains a node-side step that runs `alpo link <lib> --from $ONTO_TREE_<LIB>` and builds the library; weasel's
  `test:fleet` passes the links through. A linked run checks a branch and never gates a merge.

## The guide: drafted, not yet reviewed (2026-12-13)

All 137 reference pages and all 58 chapters are written (`docs/guide/content/status.md`), and every step's controls are the UI kit's. The plan
and its decisions are in `docs/guide/content/outline.md`; how a page or a chapter is written is in `docs/guide/AGENT-BRIEF.md` and
`docs/guide/CHAPTER-BRIEF.md`; what each hook and script does is in its own header.

**❓ For Mike: Stoat does not converge on WeaselChart.** The outline records (2026-12-12) "literal convergence:
its last step *is* `apps/chart`, to be cut back later if it costs too much", and Chapter 1 ("The example: Stoat", and its
row for 53) and reference 16.1's WeaselChart section say Stoat ends as `apps/chart`. As drafted, Stoat's last step
is 47's, an app of its own sharing no code with `apps/chart`, and Chapter 53 (a3b67d04df) says so. Either cut the
decision back (outline paragraph and row 53, Chapter 1, reference 16.1: Chapter 53's agent proposed "heads toward
WeaselChart; Chapter 53 reads it and maps each part back") or add a last Stoat step that is `apps/chart`. Left
unedited: the decision is his.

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
- No ontology section lists the properties trait (`createNodeProperties`), the flag ops (`createSetHiddenOp`, `createSetLockedOp`), or the
  color and trim override registries. No script measures a viewer's whole bundle.
- In step 29, a node selected when connect mode is entered keeps its selection outline, since the kit's chrome rule hides the outline only
  in a mode that allows editing anchors. A devtools `click` on the page's chapter picker once chose the list's first chapter; not checked
  with a real pointer.
- In other repos: skulkr's `dashboard/README.md` and `main.tsx` call
  features unreleased that 2.1.0 carries; segmento imports pin warps from `@weasel-js/geom/warp`, which `main` moved to
  `/warp/pins` (breaking, 2026-12-27), so it changes when it upgrades.

## Found and filed nowhere else

- No real Inkscape, Illustrator, After Effects, or Graphviz file has been imported, to check for false warnings: those checks used files typed by hand (2026-12-16). Diagrams saved before
  `format-coverage` 2 have no `laidOut` mark, so they warn until laid out again.
- About 20 property tests fail on fresh seeds only because they count too few cases of some kind (2026-12-15). The opt-in property test `trialUndo` fails with the old emitter too (2026-12-16).
- `onto do -- npm run typecheck` once exited 0 on a tree with a type error, cause unknown (2026-12-16).
- blits 1.11.0 ended a voice that is reversed at its start and then stopped before a frame. animator works around it (`f2c480ee59`). Not checked against 3.x, and not filed in blits.
- blits' own property tests failed at 2,000 runs (2026-12-25): a calls ramp reads NaN after a sync of about 1.8e308, and a subnormal clock seek reads 0. A fix belongs in blits, and it is not filed there.
- A selected box inside a collapsed group keeps live rotate and resize zones (core, 2026-12-24). Not checked since.
- windease lays out inside its ResizeObserver callback, the cause behind run 1742's failure (2026-12-25). Not filed there.
- `trianglesToPath` (`@weasel-js/geom/booleans`) is public, and nothing in the repo calls it but its tests (2026-12-07).
- No test starts a spring part-way (`handle.seek`), and the paste channel's shadow-root read is tested only through `inModalOver` (2026-12-04). The leftover time that `loop` and `tweenLoop` drop
  each pass (`docs/unruled.md`) could use the `ahead` argument on `starting`.
- **Outside consumers of the loupe** are moved on unpushed `loupe-on-lens` branches (2026-11-30): agnew `bcc2e06` (`ArtLoupe.tsx` gone; the canvas sits in a `<LensRegion>`) and transom `d98de34`
  (`ImageLoupe` on `<LiteLoupe>`). Both typecheck; neither has a loupe test. weasel 2.1.0 carries the loupe, so they merge after a look in a browser.
- Codex's skulkr permissions (2026-12-20): only weasel has been granted, so blits, windease, perch, and astv still need `node ~/src/skulkr/bin/skulkr.mjs config grant --tenant <name>`. A session open before the grant lacks it.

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

- 2026-12-31: Mike's look at the seven rewritten demos has no record: annotation capture, the hand-drawn menu model, force-directed graph, audio,
  minimap, full-screen effect passes, and content ingestion.

- 2026-12-27, tests only: forge's `Bar` story, whose rows now hide a reset at its default, and the solver lab demo after pin warps moved to `@weasel-js/geom/warp/pins`.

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

- 2026-11-30, headless only: the default lab loupe over a canvas stack, a DOM trial, and a WebGL canvas, and
  the lite loupe placed outside its host.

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
