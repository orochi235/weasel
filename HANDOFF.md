# Handoff: weasel main

For the session picking this up: what is in flight and what has no other home. Open work is
`docs/TODO.md`. Calls made without a ruling are `docs/unruled.md`. Decisions and traps from finished arcs are
`docs/retained.md`.

## Shared source for Stoat's guide steps, and subscribe-blits (2026-12-24, msb account, from ~13:05 EST)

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

**subscribe-blits: batch `batch/2026-12-24-msb5`, worktree `.worktrees/batch-msb5`**, merged clean onto main 6e5288e776. Its
`test:batch` (full run, the lockfile changed) is running as pid 81584, log
`/private/tmp/claude-501/s/005951217519/scratchpad/batch-msb5.log`; postbuild already passed. Green: fast-forward `main` (merge
`main` in first if it moved and the delta is only scour records), then retire the "Merge right after `upstream-majors`" paragraph
below and delete the branch. Red: fix by the failing file.

**Ready to land, this account's:** guided 1682 (`scour1682-group-b1`, core scene, 20 of 20) and 1683 (`scour1683-group-b1`, path
effects and tree, 20 of 20; its D11 changeset prose states a break). Batch them by hand and record with `scour land --hand`.

## Second session's guided rounds (2026-12-24, msb account): 1665 and 1666

Mike, word for word: "push. start running guided fix rounds. note that the other account is also running them; make sure you
don't overlap". Pushed `main` at c8b3a17fdb. 1665 and 1666 landed by hand (batch `msb1`, fleet green, recorded at
fae980ac14). This session (the msb account) holds 1668 (draw recording, shell: fixed, ready), 1669 (draw replay, surfaces),
and 1670 (site demos_10, _13); the other account holds 1657, 1658, and batch `hand2`. Pick with
`hybrid.mjs --open`, which skips held areas; never touch the other's runs or batch. Land ours by hand in our own `batch/<date>-msb`.
The windease 3 upgrade is landed and pushed (labkit and ui take `^3.0.0`).

## This account's guided rounds (2026-12-24, pw account, from 12:25 EST): 1686 and 1687

Mike: "let's start doing guided fix sessions, making sure we're not stepping on the other account's". 1678 and 1679 landed and are
recorded (968c8fbd69), not pushed by this session. This session holds 1686 (pdf.objects, pdf.resources) and 1687 (labkit.undo,
labkit.dragging). `skulkr scour drive ls --json` names each run's holder. `hybrid.mjs --open` offers guide chapters first, which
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
  `-b2`. Worktree `.claude/worktrees/upstream-majors` is landed; `subscribe-blits` waits to merge.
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

## Scour questions (2026-12-19): all ruled but two on Mike's form

Mike, word for word (2026-12-19, about 22:35 EST): "let's ingest new questions", then "skulkr". The number it moves: defects
awaiting a ruling, from `node ~/src/skulkr/bin/skulkr.mjs scour rule`.

- **Done:** every defect waiting that night is ruled `fix` with a direction for the fixer, except the two below. The last seven are
  `diagram.sequence.authoring` D4, D8, D12, and D14, and `core.interactions.actions.defaults_1` D4, D9, and D11. He has asked for no fix
  run, but a `fix` ruling puts its area on skulkr's fix queue by itself.
- **On Mike's form** (https://claude.ai/artifact/LPoD5q9KPHGmNDNksDoVAd): q78 is `apps.theme-editor.src.editor` D9, q79 is
  `diagram.effect.runner` D14. His answers are in its `answers` collection; record each with `skulkr scour rule`.
- **Next:** his answers to q78 and q79, blank when last read (2026-12-19, about 22:45 EST). Delves keep filing: rule what the code settles,
  and add the rest to the form from q80.
- **Method:** the claims and scenarios are in `~/.local/state/weasel-skulkr/scour/<area>/ledger.json`; the ledgers committed
  under `.skulkr/scour/` are older. `scour rule` takes about 10 s a call, so run a batch in the background.
- **Told him:** D18 of `core.core.scene.poses` is ruled against its write-up, each canvas reporting what it showed itself. The
  fix drain running that night was started with skulkr's `examples/weasel.config.mjs`, a frozen copy, so it reads no edit to
  `.skulkr/config.mjs` until it is restarted with that path.

## Three TODO picks, and Codex's permissions (2026-12-20)

Mike, word for word (2026-12-20): "tidy. any todos to pick up?", then "pick up those todos. explain why we're splitting those packages",
then "make sure codex has permissions to start running guided fix rounds in weasel". The number the first two move: open entries, from
`grep -cE '^- \*\*\(P[0-9]\)' docs/TODO.md docs/PERF.md`.

- **Done, on `main`:** avoid routing costs what the diagram does; `colorAt` answers with a render worker's pixels; a CSF `if` control
  answers per trial. All three entries are retired. A custom shader drawn through the sampler, `renderLayersToPixels`, or `commandRasterizer` also
  landed in the wrong place, and now draws through `RasterWindow`.
- **Codex:** `skulkr grant` left out the gate queue a landing waits in. Fixed on skulkr's `main` and granted for weasel only, so blits, windease,
  perch, and astv still need `node ~/src/skulkr/bin/skulkr.mjs grant --tenant <name>`. The sandbox was probed; no real guided round has been run
  under it. Codex reads its config at start, so a session open before the grant lacks it.
- **Calls made unasked, for Mike to confirm or reverse:** under a worker, a node being dragged is sampled where the scene holds it, not at its ghost;
  a lens's copy of a story never drives its trial's controls; a newly opened isolated trial shows every control until its own frame answers.
- **Package splits:** explained to him, not yet decided. See "Next TODO work" below.

## In flight: overnight skulkr backlog drain (2026-12-21 evening)

Mike's words: "i want to clear out the weasel skulkr backlog overnight. triage and fix as necessary, passing the baton as needed."
That is his OK to run fix and triage drains (normally each round needs it).

- skulkr is `node ~/src/skulkr/bin/skulkr.mjs … --tenant weasel` (no `skulkr` on PATH in this shell). State: `~/.local/state/weasel-skulkr/scour/`.
- Started 04:39Z: `scour fix run` over all 84 areas in `fix ls` (955 open defects; 2 fix lanes), and `scour triage run` over its 11 areas
  (1 lane). Drain logs: `fix-drain.log`, `triage-drain.log`; each run logs to `fix-<area>.log` / `triage-<area>.log`.
- Watch: a run that dies stops the fix drain (its area goes back to the head); restart with `scour fix run` naming the areas still in `fix ls`
  (bare `run` clears the cut). Red landings: read the run's log, fix the failure, `scour drive <n> --land` or `scour fix <area> --land`.
- Questions a fix run or triage raises that the code or CLAUDE.md settles get ruled (`skulkr-rule` skill); the rest go on the rulings form.
- **Progress at 07:55Z (session 1, handing off):** 14 areas landed and pushed (prefs.edit.schema, animator.rig, ui.components.Menu,
  text-dom.session, labkit.canvas.stack + labkit.lab.page, core.core.ops, pdf.text, ui.components.part5_2, ui.components.part9_1,
  renderer.retain + renderer.paints, labkit.trial.history, kernel3d.lines, renderer.shaders.programs). Live: labkit.loupe.sources,
  ui.part1_1 + ui.part2_1, renderer.api. Fix drain pid 39269 still running. Triage drain finished all 11 areas (82 rulings, 11 read);
  its 8 asks were settled: outlines D16/D18-D21 filed under the TODO ribbon-picking entry (73747d9513), drags D15 and groups D10 ruled
  fix, outlines D12 is rulings-form q89. Repairs so far all succeeded on their own; run 797's red gate was parseInline's timing test,
  which its reland repair rewrote to count reads (my interleaved-timing fix was reverted to avoid a conflict).
- **Session 2 (from 07:58Z):** open defects 725 → 237 by 14:10Z. Triage drains ruled 37 fix-run questions; by hand,
  labkit.trial.history D33 filed (TODO "`History` has no batch", 6f3011e50b) and Stoat 13-bindings D12, 12-gestures D13,
  15-keys D8 filed under one TODO entry (`decodeSceneDocument` data guard, 7692f69365). Areas triage rules `fix` sit
  below the fix cut: re-run `scour fix run` with fix-run.json's list plus them (through `bash -c`: zsh doesn't split
  `$A`). **Stuck:** `ui.components.transport` (11 open) was recut away (its files are in another area now); the drain
  drops it ("holds no files") and requeues it, and `scour carry ui.components.transport` says "another skulkr scour is
  working on" it though its lease is free (a probe took it). A skulkr bug in carry; left below the cut.
- **Session 3 (14:10Z–16:35Z):** 20+ areas landed and pushed. A **delve drain** another session started (pid 33006,
  `scour delve drain`) keeps adding areas, so `fix ls`'s open total rose (220 → 648 at 16:35Z) while landings went on:
  the work is now a pipeline, delve → triage → fix. Loop: when `scour triage ls --tenant weasel` lists areas above
  nothing (all below its cut) that no other run holds, start `scour triage run --tenant weasel <those areas>`; as each
  area's triage lands, add it to fix with `take.sh <area>` (in session 3's scratchpad: prints its asks, then re-runs
  `scour fix run` with fix-run.json's list plus the area). A third triage pass (pid 67723) was still running at handoff
  over storage, renderer.gpu, renderer.meshPaint, history, cursor, svg.paintServers and renderer.cache; still to
  triage after it: renderer.testing_2 and renderer.patterns (held by delve then). Asks ruled by precedent or CLAUDE.md
  (owner prop as useControlEdits, Slider nearest-thumb, useFieldLocale) or filed in docs/TODO.md's Scour filings
  section (forge.vite.capture D51, editing.actions.resize D46, d3 D26, animator.rig D9, plot.editing D25,
  quantity.units D52). Rulings form: q90–q94 added (routing.interactions D49/D51/D54, ui.components.part3 D72,
  editing.actions.resize D42, devtools D28, core.core.scene.serialization D29/D33/D34); next card is q95. Mike had
  answered nothing new since 2026-12-17 (db `answers`).
- **Session 4 (16:40Z–19:55Z):** landed and pushed devtools.toolkit, renderer.testing_2, renderer.shaders.programs +
  renderer.cache + renderer.images, kernel3d.lines, text.synthetic, tooltip-zoom + MotifFrame_1, text-dom.harness,
  routing.interactions, geom.paths.corners, replay, part8_2 + forge.vite.capture, hud.menu.layout + forge. The delve
  drain (33006) has **exited**; triage is **empty** (passes 3-5 triaged 24 areas, `scour lanes --triage 2`), so every
  area is now in the fix drain: 627 open over 54 areas at 18:20Z. Ruled: history D35 fix (precedent 10dd276286).
  Filed in Scour filings: renderer.cache D22, renderer.effects D15, renderer.paints D34/D35, renderer.draw.effects
  D23/D27; renderer.gpu.webgpu.device D26 beside the WGSL-parser entry. Rulings form: q95-q99 added (next is q100).
  **In flight at handoff:** ui-logic's landing (fix 945) went red at the gate: `check:idle-deps` (ui-logic still
  declares `@weasel-js/font`, attributed to ui-logic-b1, which the capstone left out) and `test:smoke:consumer`
  (unattributed: `@weasel-js/ui` threw loading `@weasel-js/theme/dist/numeric.module.css`, ERR_UNKNOWN_FILE_EXTENSION;
  ui's modules have composed from it since 2026-11-27, so check whether main itself fails). The capstone is retesting
  the batch at main's tip 1494d881b4; six landings queue behind its merge lock (ItemList, CurveEditor.views, part3,
  geom.paths.simplify (repairing 4 overlay browser tests), d3, layers.tiles+serialization, diagram.*). If the retest is
  red on main alone, fix the smoke on main; then reland ui-logic with the font dep dropped (`scour fix ui-logic --land`).
  Mistake: session 4 killed two harness git-wrapper shells (67210, 67219) thinking them watch.sh; check a PID's full
  command line before stopping it.
- **Session 5 (19:55Z–21:45Z):** ui-logic (945) landed and pushed (ecd8e389da): its red gate was its own branch,
  not main: `createDomMeasureEnv.ts` imported `@weasel-js/theme/numeric.module.css` from JS, which stays external in
  ui's dist and Node can't load (the capstone called it unattributed), plus the unused `@weasel-js/font` peer; the
  reland repair composed the class in a ui-local module and dropped the peer. Also landed and pushed: CurveEditor.views,
  ItemList, geom.paths.simplify, editing.actions.resize, layers.tiles + serialization, part3, diagram group + d3 +
  font.registry, core.canvas.deps_1, part2_3 + part3 (main 17caf3cdad). Fixed in skulkr (68b0c0e): a train freed the
  fleet gate it took while boarding only when the merge lock was held, so a combining landing sat behind it; only new
  `scour fix` processes have it. A **delve drain (pid 67657) and triage drain (pid 43117) are running again** (not
  started here), so fix ls rose to 695 open over 61 areas at 21:30Z; the loop is: each `triage #N <area>` line from the
  watcher, run `take.sh <area>` (prints asks, queues the area) and rule its asks. Ruled: geom.curves D30 fix (open ends
  only), routing.contributions D19 fix (newest hold on top), plot.gitgraph D31 fix (legend <= 1/3 width, shrink to
  fit, in legendGrid + journey/pie/radar). Filed in Scour filings: forge.shell.loupe.lenses D16/D20 (0639054015),
  geom.warp D19 (835b3a1075). Rulings form: q100 (Along.textRuns D61), q101 (dispatcher.matching D59); next is q102.
  No new answers from Mike since 2026-12-17.
- **Session 6 (21:47Z–01:15Z):** took ~45 triaged areas into the fix drain. Landed and pushed: plot.editing,
  GradientEditor, quantity.units, audio.testing, svg.paintServers, apps.shared, renderer.gpu group, storage, history,
  renderer.meshPaint + renderer.api (ee7ad59ecd); in landing at handoff: renderer.testing.parity + react.hooks +
  renderer.patterns/batch/cache (one train). Open defects rose 724 → 1319 over 114 areas (01:14Z): delve (67657) and
  triage (43117) still run and add faster than landings clear. Ruled: channels_1 D73 fix (precedent 1ddac59175),
  reflection D44 fix (6e1bb858f1), devtools.page.transport D44 fix (total serialize budget, 10,000). Filed: kernel3d_2
  D16 (Pose3 linear part, 4538dd33e4), geom.booleans.curves D12 (folded into the P2 extent-tolerance entry,
  b012c8d472), reflection D61 (route grammar `code`, e441ec44aa), editing.booleans D11 (Paths & booleans, f4583bb9cb).
  Rulings form: q102 was taken by an astv card from another session, so plot.part1_1 D12 is **q103**; next is q104.
  **In flight:** cursor (fix 1018) landed red on `scripts/core-inventory.test.ts` "is written sorted" (main passes it):
  the branch recorded `SlottedCursorGlyphName` among the Cursor names. I committed the move on `scour1018-cursor-b1`
  (c602915a39) just as skulkr began its own "reland 1" repair of that branch; check its outcome in fix-cursor.log
  and, if it trips over the moved branch, `sk scour fix cursor --land`. Lanes read "N of 3": another session raised
  the cap and runs targeted `scour fix --defects` jobs (dnd_2, layout.grid_3); leave them.
- **Watching:** `/private/tmp/claude-501/s/202498528247/scratchpad/watch.sh` (session 6's copy; its `watch.seen` and `take.sh` beside it) under Monitor (30 min, re-arm on expiry) prints new
  starts, landings, deaths, gave-ups, and asks from the drain logs and each run's log. Copy it into the new session's scratchpad.

## In flight: working towards a release (2026-12-18)

Mike's words: "ideally we're getting ready for a release" (2026-12-18). He has not asked for the release or a publish. His ruling of
2026-12-16 is `--bump minor`; several pending changesets are `major`, and the flag overrides them.

**Last green tip:** `c7a811bd4d` (`batch/2026-12-20`): the suite, the gate and browser projects, and post-build. What is unpushed:
`git log --oneline @{u}..HEAD`; pushing needs his word.

**Order:** blits 3.0.0 and windease 3.0.0 go out first, in either order, then weasel. Each is ready or nearly so on its own `main` and waits for
Mike. `npm view @msb235/blits version` and `npm view windease version` say whether they have.

**Ready and waiting on those two:** branch `upstream-majors` (`.claude/worktrees/upstream-majors`) adapts animator, labkit, and ui to both, and its
last commit raises the manifests. Once both are on npm: merge `main` into it, `npm install` for the lockfile, then a batch run. Tested against blits
`82ad1c9d0` and windease `bf5ff3c1`; both repos have moved since, so rerun its `.upstream-tmp/try.sh` on fresh archives if the releases differ. No
real browser has dragged a workspace tile under windease 3: the grip fix is covered in jsdom only.
On 2026-12-21 `.upstream-tmp`'s archives were refreshed to blits `d818ea0a2` and windease `ab4458cf` and `try.sh` rerun on the fleet: every
animator, clock, labkit, react, and ui test passed except four pbt files, which, with the typecheck's 65 errors, are the node's
fast-check (its install failed setup and has no default export), not the branch. blits `d818ea0a2` (unreleased, in 3.0) scales
`mix.velocity` by each voice's clock speed (scour `animator.engine.codec` D5, ruled `filed`); `0fecb08fff` on the branch pins it from
animator's side.
**blits 3.0.0 is on npm (2026-12-21, `072d45627`, includes `d818ea0a2`); windease 3.0.0 is not.** `main` was merged into the branch
the same day and `try.sh` rerun on the fleet against released blits and windease `367be8ad`: typecheck clean, 1,623 test files
passed. All that remains is windease's publish, then `npm install` for the lockfile and the batch run.

**Merge right after `upstream-majors`, never before:** branch `subscribe-blits` (its worktree was gone on 2026-12-20, cause unknown; both commits are on the branch): alpo 0.5.0, and `subscribe: true` for
blits, so local dev servers, vitest, and tsc follow `~/src/blits`. That checkout is already 3.0, which weasel is adapted to only on `upstream-majors`.
Its second commit builds packages through `alpo released`; without it, forge's type build read the checkout's types, took 5.9 GB where it takes 2.1,
and ran out of memory. `npm run build` passed on the fleet from that branch; its new `.onto/tests` line (`npx alpo released -- …`) has not run yet.
Its batch takes a full run, since it changes a dependency.

**Landed 2026-12-19 in `batch/2026-12-19b`, five TODO entries:** read-only editing sessions, minimap markers for other views,
`FeaturePreset.resizeBehaviors`, dropping shapes into a container beside their connectors, and picking an isolated group's children.
The calls made in them are the last two sections of `docs/unruled.md`. None has been looked at in a browser; Chapter 37's split view
changed most visibly, since its minimap moved into the left view's corner.

**Next TODO work:** the runtime/authoring splits of `text-tools` (`TEXT_PAINTER`), `plot`, and `diagram` (`withDiagramRegistry`) are one
arc: each needs a new npm package, so the names and the first publish are Mike's, best done in one 2FA window.

**Held back on purpose:** `typescript` 6.0 (CLAUDE.md), `@types/node` 24 (the Node in use), and `jsdom` 31.2.0 (vitest 5.1.2 cannot read a Blob's bytes in 31.3.0, which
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
- Arrow keys now land on controls disabled for a reason.
- A selectable `ItemList` with cuts or group heads is announced as a grid. No axe check was run.
- `HeldClock`'s mix is read-only on a clock that can't seek (breaking).

**Next:** Mike's word on the two upstream releases, the highlight picks (`npm run release:pick`), and q-1296.

## Landed, calls not yet acknowledged: the architecture specs from the skulkr defects (2026-12-16)

All four specs (`docs/superpowers/specs/2026-12-15-*-design.md`: `drawn-walk`, `edit-session`, `format-coverage`, `ownership-tokens`) are
built and on `main`, pushed 2026-12-19. The last batch was `batch/2026-12-16l` (`7a90ed6513`), green. Nothing is in flight.

**For Mike to answer:** q-1296, whether a saved SVG should keep a page's own lock, hiding, units, level of detail and layout. Today it reports them as lost.

**Calls made unasked, for Mike to confirm or reverse**, all in `docs/unruled.md` under "One edit session", "Format coverage", "What is drawn",
"Ownership tokens" and their neighbors. The ones a user would notice:
- A `TokenPanel` scale given only `onChange` commits once per drag, not on every move.
- A `useActionEdit` edit still running at unmount is canceled, not committed.
- A `Timeline` drag carries on when a track before it is removed, and a press on an empty part of a lane no longer refuses key edits.
- A press on a gradient stop's handle or opacity refuses every other edit of that gradient from the moment it lands.
- Escape over a pressed row, panel, bar item or preview node that has not moved ends the press and goes no further.
- A Cmd-click on a slider in a reorderable `Bar` no longer sets it. On a page strip that can't reorder, letting go off the tab is no press.
- DOT export warns about any container whose box isn't fitted to its members. A kit claim written over an app's own attribute gives
  the app's value back at the end.

**Limits on speed** Mike gave: any control's drag 0.01 ms more a move, a one-node ghost drag 10.3% (both 2026-12-16). They are no
precedent for other cases.

**Open, and needing a file nobody here has:** a real Inkscape, Illustrator, After Effects or Graphviz file, to check for false warnings on import.
Those checks used files typed by hand. Diagrams saved before `format-coverage` 2 have no `laidOut` mark, so they warn until laid out again.

**Seen and not chased:** opt-in property tests `trialUndo` and loupe `model` fail with the old emitter too; ui-input
`slider` and registry `match` each failed once during `ownership-tokens` 1, unchecked against the old code. `onto do -- npm run typecheck`
once exited 0 on a tree with a type error, cause unknown.

## In flight: the TODO list's `[agent]` entries (2026-12-14 evening)

Mike's words (2026-12-14): "do the agent P2s, then start on the P3s". The number it moves:
`grep -c '^- \*\*(P[23]) \[agent\]' docs/TODO.md` (and `docs/PERF.md`). Kouhai tracks it as t-1241
#weasel-agent-p3-queue; settle it when the P3s are done or Mike stops the run.

Mike's words (2026-12-15 evening): "push, then do any agent-level todos we can". Pushes since are his call: `git log --oneline @{u}..HEAD` shows what is unpushed.

**Now (2026-12-17, after the batch run):** nothing is running and nothing is waiting to merge. `batch/2026-12-17c` (level of detail) ran green at
`3603ff037d`, and `main` was fast-forwarded to it. All seven `[agent]` entries that could start on
2026-12-16 are done: `docs/TODO.md` went from 117 open entries to 110, and from 15 `[agent]` ones to 8. Mike asks for
each push.

**Tell Mike in the morning, about level of detail** (sizes are device pixels; he has seen this list once, before bed or after):
- Diagram containers with a header row, pools and lanes draw only their header under 80 px on the longest side, a filled box under 24, nothing under
  4. On a 1x display a small one can show only its header at 100% zoom.
- An xychart with values closer than 2 px apart draws each bin as a low-to-high band with its mean, which can happen at 100% zoom. A press then
  selects the chart, and its drag handles are off. Other chart kinds are unchanged, and no saved document changes with zoom.
- A 200-value chart drawn in full is about 8% slower (0.014 ms), over his 5%; accepted by the controller for its size.

Calls from this run a user would notice, all in `docs/unruled.md` and told to Mike, unconfirmed: a 3D move over ground seen edge-on can jump
several units; an imported marker can't be picked for another stroke in the inspector; a heavy tiled layer stays soft until its last tile lands;
each tiled view holds up to 256 MiB of its own tiles (actual use unmeasured); a tiled layer on the main canvas is 6% slower averaged over frames
with the fade (1.5% at the median); 3D snapping is up to 20% slower; an actor's side ports sit at its sides.

The agent brief is `.worktrees/p3-brief.md`, current (it makes agents run `checks:gate` on the fleet before they report; three of the five batches
first failed on a source check or a recorded list an agent could have run). Add to a brief, per assignment, the speed limit: 5% on a
case the change doesn't help. The batch run is `.worktrees/p3-batch.sh <last green sha> <log>`, from the batch worktree. Delete
batch logs by name; `p3-lines3d-*.log` in `.worktrees/` are the kernel3d line pass's raw bench runs, kept.

**Ruled (2026-12-16 night):** asked about `@weasel-js/stroke`'s breaking `clipRibbon`/`clipWindow` change before a release, Mike answered
"minor". Read as: the change stands, and the next release is versioned with `--bump minor`. Its changeset stays `major`, as the honest level.
He has not asked for the release itself yet.

**Asked Mike, unanswered:**
- How should a clock learn that its mix changed? (its own `[human]` entry) It blocks the mix clock replay entry.
- Rebuilding the pick index over overflowing labels already drawn costs 8.2% more (16.3 → 17.6 ms at 10,000), over the 5% limit the
  controller set. Accepted by the controller because the first pick after it is as much faster.

Calls made unasked in these batches, unconfirmed, all in `docs/unruled.md`. The ones a user would notice: a HUD on a right-to-left page now
changes sides; a marquee or lasso takes text by glyphs past its box; reserved chords leave out Serbian and Bulgarian layouts;
entries sharing a key the saved order doesn't name stay in registry order; the guide's Chapter 41 no longer shows `createElementTarget`
in code; `labStale` still reloads for an HTML edit; a toast with an action still times out; `useNearViewport` can lag a layout move
by a second.

Not seen in a browser: labkit's `labStale` toast (the plugin and the toast were tested apart). `npm pack`'s SIGABRT never reproduced in 17,500
runs; it now prints the crash stack and retries once.

**Property tests:** all 551 files pass with `WEASEL_PBT=1`, which replays one fixed seed. About 20 tests fail on fresh seeds only because they
count too few cases of some kind; `.worktrees/p3-pbt-failures-fresh*` hold those runs.

**For blits, not filed there:** 1.11.0 ends a voice that is reversed at its start and then stopped before a frame. Animator works around it
(`f2c480ee59`); the fix belongs in blits.

Calls agents made unasked this run, for Mike to confirm or reverse: a nested canvas ranks its own deps from 0 (reverses 7677c3d077, 2026-11-25); a binding on a named handle outranks one on the node kind under it, in every package; a request's `viewId` still wins over a snap dep's pinned one (the entry asked the opposite); a gitgraph pick of a removed commit is renamed `#n (removed)` (`docs/unruled.md`); a pill Badge in a link drops the underline and no longer wraps (f868a3056c); a centered titlebar title centers on the strip through a container style query (bfcb781bf6). kernel3d's line layout change is a `major` changeset.

**Next:** no `[agent]` entry can start without Mike or a blits release. The eight left wait:
- on Mike: ItemList's ARIA (his go-ahead to use axe), plaque text contrast, ink on a translucent tint, a disabled radio's keyboard
  reach, and the mix clock replay;
- on blits (2.0.0 carries none of these): `ClockFrames` with a mix (needs a way to copy a running transport), `rotate="auto"` with backward
  `keyPoints`, and position tracks' spatial tangents.

**Decisions and loose ends:**
- ItemList's ARIA entry closes on an axe check; axe needs Mike's go-ahead, so it waits for him.
- `layout-hooks-decline` and the HUD menu's `measure` option change are `major` changesets; the release level is
  still set at versioning.
- HUD right-to-left caret rules were chosen by the agent after macOS (word steps, Home/End logical, a caret keeps
  its side at a direction boundary, Ctrl+B/F logical); they are in commit bfa0e6f5ae and its changeset, unruled.
- The plot entry "A plot gesture's preview can't show a mark its proposed layout adds" stays open with a design:
  a core arc of its own.
- Several HUD/ui P3s near "A plaque's muted and subtle text" are deferred to rulings (muted-text contrast, Radio
  `disabledReason` with `useRovingTabIndex`, translucent tint ink): not agent work until Mike rules.
- windease's `useNode` reads a store with no server snapshot, so a whole labkit `<Lab>` still can't server-render.
  windease is its own repo (`~/src/windease`); asked Mike whether to fix it there.
- Agent brief template: `~/.claude-msb/projects/-Users-mike-src-weasel/brief-common.md` (its Claude-Session line
  names the session that wrote it; update it).

**Then the P3s,** 145 `[agent]` P3s at the start of the run; `grep -c '^- \*\*(P[23]) \[agent\]' docs/TODO.md` reads it now. Two agents at a time at most (CPU on this machine),
each in its own worktree from `main`, and a batch per pair or so. Every brief says: run
`node scripts/link-workspaces.mjs` first in the worktree (vitest won't start without it; it installs nothing);
no `npm install` or builds; one test file at a time locally with `--maxWorkers=1`; typecheck through
`onto do --kind typecheck` (a hook refuses it here); no browser of any kind; one commit per entry with a
changeset per `docs/releasing.md`; delete the entry in the same commit; don't merge. Last session's brief
template was `/private/tmp/claude-501/s/289117499807/scratchpad/brief-common.md`, scratch and possibly gone.

**Decisions and loose ends from this run:**
- blits: `main` took weasel 2.1.0 and `flow-box-rows` (unpushed). Waiting on Mike: in the playground's Both view a
  group says its start and end twice (a parameter row and the timing summary); filed in blits' `docs/TODO.md`.
- weasel moved to blits 2.0.0 on 2026-12-17 (`5a7157fe96`, pushed): `face` is live and its skips are gone. blits'
  `e3e7dc017` overrides weasel's blits peer until a weasel release with `^2.0.0` is out; drop it then.

## Landed: the kind editor (2026-12-16, batch/2026-12-16e)

`KindEditor` (`packages/prefs-editor/src/KindEditor/`, opened by the schema editor's Kinds button) is on `main`; Mike
said "looks good" to it and its calls. "Kind" there means a prefs leaf kind, not a scene node kind. Not yet tried by
hand: Mixed in the panel card, the ghost drag, and a host kind's renderer outside the test.

## Waiting on Mike: the guide examples' palettes (2026-12-14)

The guide's docked toolbars now sit on one wrapping row and History sits under the sidebar's tabs (steps 30, 31,
32, 35, 36, 40, 46, and 47). Offered and not done: the tool palette and the stencil palette still sit on rows of
their own in every step; Mike has not said whether they count as toolbars to put inline.

## The guide: ontology, glossary, 58 chapter outlines, and the reference's Parts 1 and 2 (2026-12-12)

Mike's words (2026-12-12): "we're missing documentation in guide form, afaik. like, a book-length introduction to
the engine and how it works that introduces concepts one at a time. can we sketch out what an outline for that would
look like in a markdown file" / later: "can we copy the basic setup of ~/src/pw/schema-engine's doc site for this?
keep it independent of all of the current site stuff, in a new docs/guide folder" / "for now, keep the guide build
separate from the normal ci pipeline so it only runs manually" / "let's literally converge [Boxes on WeaselChart] for
now. we can always cut content later" / "future changes should be driven by the source and not the book, and then the
book should be modified to stay current" / "we're going to want to rely heavily on charts and diagrams and rendered
examples" / "we can also embed demos right in the flow of a chapter, right? we need to be able to do that" / "svg works".
On the ontology (2026-12-12): "start from scratch, ingest the codebase, and come up with a comprehensive, detailed nested
list of topics ... once that's done, break them up into chapters" / "i want a couple of different products eventually. the
ontology should just organize all the knowledge about weasel, like a reference guide. i'll also eventually want an
introductory guide, which might be nearly as long, and should probably be generated from the reference, but is more
didactically oriented and approachable".

**The embeds' size and the button rows (2026-12-13 afternoon, kouhai t-1198 #boxes-icon-toolbars; its own session).**
Mike's words, in order: "the inline examples are great but they assume desktop size, and the documentation layout
precludes that. can we do something about that?" / "we might just want to have each example in a lightbox and show a
scaled-down version of it when embedded. it seems like a choice between that and reworking the page layout" /
"another option would be to integrate the menu bar from the start. honestly we should probably do that early on
anyway" / "if not menu bars, then at least toolbars. a big part of the problem is all the random buttons with text
labels just piled up like rocks" / "actually let's do chapter 9 first WITH the menu bar and show me what it's like".
- Done, e3d8399bae: a `weasel-embed` fence takes `width` (`hooks/embeds.py`); `assets/embeds.js` draws an embed
  wider than its column scaled down, and its "Full size" button opens it at its own size over the page without
  moving the iframe. A step with the sidebar needs 832 against the column's 688 (measured, every step from 5 on),
  so those chapters declare `width: 832`, and CHAPTER-BRIEF.md's template says so. Chapter 31's fence needs the
  line too; the chapter session was told. Not exercised: a drag inside the scaled frame.
- Done, 21a12aa4b6 and branch `guide-toolbars`: Mike kept Chapter 9's menu bar over one glyph toolbar (2026-12-13:
  "let's keep the changes we made to chapter 9 and propagate them to future chapters"), and steps 10 to 32 carry
  it. Every command is an action (`commands.ts`; Boxes keeps its own zoom, Fit page, and 100% rather than
  `viewport.zoom`), Recolor, Move group, Turn group, align, reorder, flip, and distribute are menu rows only,
  Preferences is a gear action from step 21, and `Commands.tsx` became `CommandDialogs.tsx` (it clashed with
  `commands.ts` on a case-insensitive disk). Chapter 28 now extends the bar rather than introducing it. Steps 30 to 32
  keep their docked toolbars, drawn as glyphs. Embed heights for 20 to 28 were measured in headless Chromium.
  A new Boxes step copies the previous one, so it inherits all of this.
- Open, none decided by him: "100%" wears the kit's `reset` glyph, for want of an actual-size one; the menu schema
  is written with `pref.group` and `pref.action`, which Chapter 20 teaches, so Chapter 9 points ahead.
- The fleet job for one step needs `--task` and `--about` now, beside the command above under "The controller
  verifies the step": `onto do --kind test --expect 10m --task <name> --about "<sentence>" -- sh -c '…'`.

Where things are, all on `main`:
- `docs/guide/content/ontology.md` is the reference-shaped map of everything weasel knows: numbered parts and
  sections of nested one-line entries, organized by subject. It is an outline, not yet written out as a reference.
  Mike has not reviewed it or the new chapter list.
- Outline `docs/guide/content/outline.md` (a table per part: scope, example step, ontology sections; plus a coverage
  list); chapters `01-what-weasel-is.md`, `02-a-scene-and-a-canvas.md` are drafted, and Chapters 3–58 are skeleton
  pages ("Not written yet", a nested list of planned sections, each citing its ontology sections), grouped by part in
  the `nav` of `docs/guide/properdocs.yml`. Next is Chapter 3 ("Where things are: poses, world, and view") and its
  Boxes step, or writing the ontology out as the reference, whichever he picks.
- `docs/guide/content/glossary.md`: each term linked to its ontology section and chapter. Hand-maintained.
- **The reference is being written, section by section, until every one is done.** Mike (2026-12-12): "then start
  writing the ontology out", and later "pass the baton when convenient. keep doing this until we've gone through
  the whole guide" (kouhai t-1182). So each session writes sections in ontology order and, as its context runs
  high, passes the baton itself (`pass-the-baton`), unasked; nobody waits for Mike between sessions.
  It is the ontology written out, one page per section, under `docs/guide/content/reference/`;
  `reference/index.md` holds the rules for a page and the table of what is written, which is the progress record.
  **Every section is written: 137 of 137 (2026-12-13), and t-1182 is settled.** The session that finished it
  (§15.1 to §16.3) found, outside weasel, left for Mike: agnew's lab imports `TrialLoupe` from
  `@weasel-js/labkit/loupe`, deleted in 2.1.0 (a breaking changeset, 6c8dd3985a of 2026-11-30), and pins
  `^2.0.0`, so a fresh install breaks it; lbx-editor's `CLAUDE.md` says weasel is pinned at 1.11.0 (it is 2.0.0)
  and that `Toolbar` and `ZoomControl` come from labkit; skulkr's `dashboard/README.md` and `main.tsx` call
  features unreleased that 2.1.0 carries; segmento's `bend.ts` shim for the pin-warp rename is dead (in 2.0.0),
  its lab passes `labChrome={[labLoupe]}` without `loupe={false}` (possibly two loupes, unchecked), and it uses
  geom's pin warp without listing `earcut`. No script measures a viewer's whole bundle (§16.3 says so).
  **The chapters (kouhai t-1190): all 58 are drafted (2026-12-13, Chapter 58 f9d69f657d).** Steps through 51 were
  verified on the fleet and seen in the headless browser; 52 to 58 are case studies with no step (52 draw, 53 chart,
  54 segmento, 55 agnew, 56 lbx-editor, 57 tracey, 58 skulkr's dashboard). Each case study names the revision it read.
  The example app is Stoat: `apps/guide-stoat`, served by `dev:guide`, or alone by `emilia up dev:stoat`
  (http://localhost:33458/weasel/stoat/?chapter=N&embed). Gaps the case studies found in the other repos are filed
  in each one's TODO (segmento d003c65, agnew b64a93c, lbx-editor f0c73e4, tracey e743399, skulkr 238e119).
  **❓ For Mike: Stoat does not converge on WeaselChart.** The outline records (2026-12-12) "literal convergence:
  its last step *is* `apps/chart`, to be cut back later if it costs too much", and Chapter 1 (lines ~97–98, and its
  row for 53) and reference 16.1's WeaselChart section say Stoat ends as `apps/chart`. As drafted, Stoat's last step
  is 47's, an app of its own sharing no code with `apps/chart`, and Chapter 53 (a3b67d04df) says so. Either cut the
  decision back (outline paragraph and row 53, Chapter 1, reference 16.1: Chapter 53's agent proposed "heads toward
  WeaselChart; Chapter 53 reads it and maps each part back") or add a last Stoat step that is `apps/chart`. Left
  unedited: the decision is his.
  **Chapter 50 (step 2961e4bfde, chapter 9e4b8fd319, 2026-12-13):** a side example, `50-replay/Replay.tsx`:
  Record and Replay as actions over `createInputRecorder` and `replayRecording` (a baseline from
  `encodeSnapshot`), a frame-per-event switch, the debug overlay as a switch, an Events readout. Fixed in the step:
  an action's `enabled` answers `true` or a reason, never `false` (the fleet's tsc caught it). Filed (TODO P3): no
  live event count while recording; `createRecordingSession` can't set `throttleMs`. Seen in the headless browser.
  **Chapter 49 (step 0365444ce4, chapter 21030fd4a3, 2026-12-13):** a side example, `49-registry/Registry.tsx`: a
  live registry inspector (Actions, Tools, Bindings tabs), a Paint lock that shadows Stoat's Paint at the root, a
  Hand tool switch. Fixed: the inspection dep now emits `registry` when an action registers or leaves
  (5771dcc439). Filed (TODO P3): devtools' `useToolReflection` misses preset bindings. Seen in the headless browser.
  **Chapter 48 (step ae2c39e810, chapter 9caf52ad91, 2026-12-13):** a side example, `48-feature/Feature.tsx`:
  `stoatFeature` (authoring.ts: insert, routing, properties, insert kinds, the Box tool and `BOX_TOOLS`,
  `BoxInsert`, a `MinSize` component for the resize policy, and a new centers snap source) includes
  `stoatRuntime` (runtime.ts: Stoat's painters and `TEXT_PAINTER`); an Editing switch swaps `[draw,
  stoatFeature]` for `[view, stoatRuntime]`. Fixed: an empty `ToolPalette` drew a bordered stub (a72b3edcb0).
  Filed (TODO P3): no preset role for resize policy; `TEXT_PAINTER` only from text-tools, which pulls in editing.
  Fleet: 4 of 4, typecheck, eslint, checks clean; seen in the headless browser.
  **Chapter 47 (step 0804483e66, chapter a0e2939b09, 2026-12-13):** Stoat's boxes are diagram participants; its own
  links gave way to the package's ports and `avoid`-routed edges (refusing a duplicate); the opening document has
  two connectors; Arrange > Auto layout runs `layered` over the page in view as one entry, refusing an answer that
  would leave the page or cover the lane. ELK, sequence diagrams, and file formats are prose only. A saved file
  from an earlier chapter with links fails to open (`stoat:link` is unregistered); the chapter says so. Filed: ports
  keep a themed color across a mode switch (TODO P3), avoid routing walks every node per edit (PERF P3). Fleet: 4
  of 4, typecheck, eslint, checks clean; seen in the headless browser.
  **Chapter 46 (step eff2b1f1fe, chapter bd2e1a92c9, 2026-12-13):** Stoat's Edit > Add chart puts a bar chart (a
  plot root under the page, marks under it) on the page as one entry; dragging a bar's top is one Edit value entry.
  Data joins and the force layout are taught in prose only. Fixed: `plotSpecs` takes a `parent` (0128969b85).
  Filed (TODO P3): a pasted chart's drag preview, a resized chart stretching its marks. Fleet: 2 of 2, typecheck,
  eslint, checks clean; seen in the headless browser.
  Step 45's eslint caught a hand-written lerp (rule `weasel/no-hand-lerp`): every prompt now warns agents to use
  `lerp` from `@weasel-js/geom`.
  **Every step's fleet job also runs `npx eslint <step dir>`, `npm run check:numeric`, and `npm run
  check:proto-index`** (the merge gate runs all three; asked by "Chapter 9 changes propagation"); each prompt
  tells the agent what they reject (an impure call in render such as `Date.now()`, `record[key]` reachable from
  `Object.prototype`, a `tabular-nums` rule of a step's own).
  **Chapter 45 (7d4d018ef2, 2026-12-13):** a side example, `45-3d/Room.tsx`, fits 688 at 520: a room of boxes on
  core's scene with `Pose3` poses, drawn by a screen-space render layer the app brings (the layer slot's documented
  pre-built form), kernel3d's camera rig and orbit tool, picking, the 3D marquee, a move on the floor, and undo.
  Filed (TODO P3): `createAxisMove` cannot be mounted on a `<SceneCanvas>` (no app hook into its `affordanceAt`), so
  the room moves boxes on the floor only. Fleet: 3 of 3, typecheck, eslint, checks clean; seen in the headless
  browser at 688 × 520 (draws, a click selects, no scroll, no console message).
  **Chapter 44 (step 56bdf021b5, 2026-12-13):** a side example, `44-sound/Sound.tsx`, width 832, height 600: a
  drag that snaps books a synth click ahead on the audio clock, read from the snap readout's store in `SnapClick`
  (no snap event exists), beside a labkit lab playing a pattern at a tempo lever (stored under `boxes.lab.44`).
  Sound starts only from a press; volume opens at 25%. Filed (TODO P3): no snap event; whether audio's scheduler
  runs on blits (it does not, [maintainer]); `Field` puts `<label for>` on a `Slider`'s div. Fleet: 4 of 4,
  typecheck, eslint, checks clean; seen in the headless browser.
  **Chapter 43 (step 7ca0f1f602, 2026-12-13):** a side example, `43-rig/Walk.tsx`, fits 688 at 540: a skeleton
  posed by `walk-cycle.json` through the animator, bound to `AnimatedTimeline`, with a shown-and-committed readout.
  The timeline's scrub control is its ruler, a slider named "Playhead"; `AnimatedTimeline` gives its transport no
  `onSeek`, so there is no Position slider (the agent's test assumed one). Filed: the timeline has no accessible
  name (TODO P3); exported `checkClip` (657b153003). Fleet: 3 of 3, typecheck, eslint, checks clean; seen in the
  headless browser, no console message.
  **Chapter 42 (2026-12-13):** a side example, `42-scene-motion/SceneMotion.tsx`, width 832: Boxes' first document
  (modules imported unchanged from `40-export`) whose content eases in by `tweenPose` with `from`, whose lane glides
  on Add box and Undo through `useAnimatedReflow` as the canvas's `reflowTransition`, and whose camera eases to a box
  picked from a list (`animateView` with `fitViewToBounds`); a Committed and Shown readout. Filed (TODO P3): Strict
  Mode's remount commits a scene animation's first frame, `SceneCanvasApi` has no `animateToBounds`, and
  `staggerSpringPose` takes no `from`. Fixed: §3.15's "not yet covered" now points at §8.5. Fleet: 3 of 3, typecheck,
  eslint, checks clean. Steps 41 and 42 were looked at in the headless browser: both work, no console message.
  **Chapter 41 (2026-12-13):** a side example, `41-motion/Motion.tsx`, fits 688, no scene: one `useAnimator`, a
  drawer whose width is an element target (`--motion-open`) tweened open and shut, a zoom readout (`StatRow`,
  Committed and Shown) springing on a `createTarget` under a `cancelKey`, Stop (`cancelKey`), Slow motion
  (`setTimeScale(0.25)`), and a spring-preset `SegmentedBar`. Its test runs in real time (about 6 s): an app that
  owns its animator gives a test no clock to drive unless it takes one. Filed: `SidebarPanel` cannot ease its fold,
  `createElementTarget` does not show its starting value (TODO P3). Fixed: Chapter 23 now points at 41 and 42, and
  `useAnimator`'s doc no longer says "for a canvas". Fleet: 4 of 4, typecheck, eslint, checks clean.
  **Chapter 40 (step 595d85e3a8, 2026-12-13):** step `40-export`, a copy of 36: File > Export > Page as SVG, Page as
  PNG, Pages as PDF, each a command (`commands.ts`) writing through `exportPages` (`exporting.ts`), with SVG and PDF
  registered while Boxes is mounted and the scene's own painters (`BOXES_PAINTERS` in `drawBox.ts`) registered for
  the export; what a format leaves out is a toast. SVG loses the lane title (a painter's text command), PDF every
  label (Arial at the canvas tier has no file or outlines); both filed in docs/TODO.md (P3), and region renders not
  culling in docs/PERF.md (P3). `renderSceneToPixels`, headless, and dither are taught, not used. Fixed on the way:
  §9.3 said a group draws nothing of its own, §9.2 and §9.5 named only `registerNodeShape` (e08910b08e). Fleet: 3 of
  3, typecheck, eslint, checks clean. Steps 37, 38, and 39 were looked at in the headless browser: all draw, no
  console message, and so was step 40 (File > Export present, no scroll at 756).
  **Chapter 39 (step c9c37aeacc, 2026-12-13):** a side example, `39-renderer/Shading.tsx`, fits 688 (no
  `width`): Boxes' first document with a page shadow, a single-pass effect `boxes:page-shadow` (GLSL and WGSL,
  `registerEffect` with `replace: true`) on a group wrapping `createPagesLayer`'s layer, and a world-anchored dot
  grid, program `boxes:dots` (`registerProgram`, fragment only), drawn by a layer returning a `kind: 'shader'`
  command; two kit `Slider`s set softness and spacing. Only WebGL 2 runs (the WGSL is unexercised). Core has no
  shader node kind; the chapter says so. Filed: `RenderLayer.effects` takes no `(view, dims)` form (TODO P3). Fixed
  on the way: the §4.2 page's batching bullet (only an even-odd fill too costly to resolve draws alone) and the
  shader prelude's "three varyings" (922a8e7134). The chapter is 272 lines. Fleet: 2 of 2, typecheck, eslint,
  checks clean.
  **Chapter 38 (step ccfde1201a, 2026-12-13):** a side example, `38-sessions/Sessions.tsx`: tabs "First" and
  "Second", each a scene from `createFirstScene()` with its own history; on First, a split whose left pane is
  handed the scene (its own default session) and right pane an `EditingSession` from `createEditingSession`,
  opened in a `useState` initializer so it outlives a tab switch. A session holds selection, overrides, and scroll
  only (the skeleton said view and tool; the source gives those to the canvas, and the chapter says so). Each
  pane's view and selection are kept under `boxes.sessions.38.panes` with `useAutosave` at `debounceMs: Infinity`,
  since nothing in the engine saves session state. Viewers are taught only: every canvas binds undo and redo
  whatever its presets, so only `<SceneViewCanvas>` never writes (filed, P3; `SceneCanvas`'s presets doc now
  says so, 2ea1fa7849). Chapter 51's planned viewer would undo. Fleet: 3 of 3, typecheck, eslint, checks clean.
  **Chapter 37 (step f9b587764d, 2026-12-13):** a side example, `37-views/Views.tsx`: two editable
  `SceneCanvas` panes on Boxes' first document (modules imported unchanged from `36-large`), one shared selection,
  one yoke, a `ResizeHandle` seam, and a minimap that is a third preset-less canvas carrying a `ViewMarker` per pane
  (read and written through each pane's `aimOf(null)`/`setAim`), because the minimap package marks and moves only
  `rootView` (filed in docs/TODO.md, P3). `<SceneViewCanvas>`, `<CanvasView>`, `views` on bindings, parallax,
  and pinned DOM are taught from the reference only. Fleet: 3 of 3, typecheck, eslint, both checks clean.
  **Chapter 36 (step 8f412d1afa, chapter 3b337b361f, 2026-12-13):** File > Open large document builds 50,000
  boxes (ten pages of 50 groups of 100) from a seed (`large.ts`); both canvases cull (`layers.scene.cull`, with
  the box painter's new `bounds`, without which `defaultPaintBounds` gave boxes none and culling skipped nothing),
  the box painter has a two-rung ladder (`block` below 12 device pixels), groups collapse below 96 device pixels,
  and a "Painted N of M" readout reads the canvas's debug sink. Tiles, streaming, the worker, and pixel picking are
  taught and left off, each with its reason. Past 5,000 nodes the session saves only when the page hides, and the
  list tabs show a line of text past 2,000. Every figure in the chapter cites tests/perf/README.md or a constant
  in source. Fleet: 2 of 2, typecheck, eslint, both checks clean. Filed: `useSessionPersistence` saves after every
  render (docs/PERF.md, P2), `usePageFit` passes no `minScale` (TODO P3), the debug overlay's text font is
  registered by nothing, which logs "no metrics" in step 36's test (TODO P2). Loads in the headless browser
  with no console message (the large document not opened there).
  **Chapter 35 (step 77fcb0e4bd, chapter 3a63a06121, 2026-12-13):** step 35 is a copy of step 32 **as branch
  `guide-toolbars` has it** (10bb08397e, plus e8dc29cd8e's `e.timeStamp` in `StencilPalette.tsx`); it landed on main
  at 933f7fdeff. The inspector is `Inspector.tsx` (the kit's
  `SelectionPanel` and the Style panel), taking `scene`, `selection` as `Pick<SelectionApi, 'current'>`, and
  `features` as props, with its CSS beside it; `Inspector.stories.tsx` holds three stories (nothing selected, one
  box, a mixed selection) with `startFill` as a color knob and a registry decorator for the glyphs, since
  `runStory` mounts none (filed in docs/TODO.md under forge). `apps/forge/viteShared.ts` lists the step's stories,
  so they show in the workshop and run under `forge-stories`. The book shows them as quoted code: forge cannot be
  embedded. Fleet: 4 of 4 step tests, 3 of 3 stories, the app's typecheck, eslint, and both checks clean for the
  step. Looked at in the headless browser (`?chapter=35&embed`): the Inspector tab shows "Nothing selected", no scroll, no console message.
  **Chapter 34 (step acce269b70, chapter 357281373b, 2026-12-13):** a two-page routing lab (`#/` the route
  instrument, `#/scene` the scene instrument, one `<Lab>` per page under `boxes.lab.34.route` and `.scene`),
  marks on the route's picture with statuses and `positionDependsOn`, a lite loupe, a route-length readout in
  the status strip, and a second embed fence with `query: present`. Its red test was a ResizeObserver loop
  that was weasel's, not the step's: `watchElementMove` (packages/react) watched a zero-area ancestor with
  `watchResize` at once, inside windease's delivery; it now starts that watch from the next task (fa6e4e75d0,
  changeset `react-watch-element-move-later.md`). Found by tracing `observe` calls in the headless browser:
  only the annotations capability made it loop, through labkit's `useElementWatch` `moves` watch. labkit's
  `useCurrentPage(pages, path?)` landed apart (58c5e37f7d, with a test), and the step's `pages.ts` uses it.
  Fleet: 4 of 4 step tests, `watchElementMove`'s and the switcher's tests, the app's typecheck, and labkit's and
  react's package typechecks green. Looked at in the headless browser at 832 by 600 (both pages) and 832 by 380
  presented: no scroll, no console message, the presented trial plays. The agent's three labkit gaps are filed
  in docs/TODO.md (0c3ddcecbe): a mark never stale on an auto lever with no resolver (P2, read from source),
  `positionDependsOn` config-only (P3), and no public canvas mark target or `base()` (P3).
  **Chapter 33 (step 0d65ea3c65, chapter 8960de41f0, 2026-12-13):** a lab of its own, `RoutingLab`, with two
  instruments over one pure `route(from, to, settings)` (`route.ts`, on core's `PathBuilder` and
  `withCorner`): `route`, a canvas with layers (boxes, route, construction, a `timed` marker), a clock with
  `TrialTransport` in the status region, undo, and auto levers Leaves by and Stub reported with `reportAuto`
  (Stub has no resolver, since a resolver sees only the config); and `scene`, `<TrialSceneCanvas>` whose links
  are derived nodes under `routing:link` reading the settings off each link's `data`, written through
  `useTrialConfigChange`. `mode="dark"`, `loupe={false}`, `devtools={false}`; stored as `boxes.lab.33` in
  IndexedDB `labkit`, and the test deletes `lk:boxes.lab.33*` around each test. labkit's stylesheet and icons
  needed nothing outside the step. The boxes move by hand-built handles in the overlay (a drag on the picture
  is the camera's). Its fleet run failed once on a stale element (a labkit row redraws its label part when an
  auto lever pins, so a test queries "Pin <name>" afresh); fixed, 8 of 8 green with a clean typecheck. Looked
  at in the headless browser at 832 by 600: fits, no scroll, no console message. Found and fixed in labkit
  (675d6f5700, changeset `labkit-canvas-on-tap.md`): a canvas trial never handed `tap` to its instrument; it
  now calls `canvas.onTap(world, ctx)`. The agent's view on diagram's routers: the lab's stub belongs on
  `orthogonal` and its tension on `bezier` once tuned (not acted on). The chapter is 250 lines; its prose was
  read only around the tap passage, which was reworded.
  **Chapter 32 has been read (2026-12-13; step 9333bb057b, chapter 596fb99a1e):** its prose and the step's
  changed files were checked against the editor package's source (what the shell mounts, `useEditorKeys`'
  dispatcher, `editorMenuBar` and its runs, the store and the dialog, `useSessionPersistence`'s save order and
  restore rule, `readStored`'s copy aside, the file hooks' keys, `usePages`, `usePageFit`, and `PageStrip`) and
  hold, with no change to either, and its `--8<--` ranges quote what the prose says. Step 32 was looked at in the
  headless browser at 832 by 756: nothing scrolls, the strip sits under the canvas, the frame's dialog and sheet
  follow light mode, a reload keeps an added box and its undo entry, and the console is empty. Found there and
  fixed in the kit (4d1cd09eca, changeset `ui-page-tabs-no-vertical-scroll.md`): the strip's tab list scrolled 8
  pixels vertically and drew a scrollbar. The agent's calls stand, each said in the chapter: Boxes draws the
  kit's `MenuBar` itself through the shell's `topbar` (the shell's own bar cannot show a value row; filed);
  `contextMenus={false}` with Boxes' own `useMenus`; `boxes.addBox` moved from the root onto each canvas,
  because the frame's root dispatcher would take B ahead of the Arrange keymap (filed; still read from source
  and not run); the main canvas's view is controlled; the bar's order is File, Edit, View, Arrange, Page, Help;
  the step is not smaller than step 31 and the chapter says so. The chapter is 283 lines, 33 over the aim, and
  was not cut. Settled in Chapter 32: the
  session is `localStorage` under `boxes.session.32.scene` and `.history` (`SESSION` in `document.ts`), **so
  each later copy of the step must change the number in those keys**, and a test clears every key starting
  `boxes.session.`; New loads a fresh first document and clears the history, as Open does;
  `createFirstScene()` is the pure first document and `createBoxesScene()` reads the session; the provider
  order is `IconRegistryProvider`, `ThemeProvider` (`.boxes`), `EditorShell`, `BoxesEditor`. Not done: the
  agent's suggested clause for Chapter 15 (that Chapter 32 moves "Add box" onto the canvases), since Chapter 15
  is true of its own step. §13.1's page was corrected in two sentences (the scene an app supplies; what a menu
  run may hold).
  **Chapter 31 has been read (07c6b64f21, 2026-12-13; step dd90ecb338, chapter fa71568487):** its prose was
  checked against the theme, icons, and cursor packages (the applied rule and its adopted sheet, the axes and
  their defaults, `defineTheme`'s base, the grades and stances, the dock's hook, the registry's one owner per
  namespace, the cursor glyph's roles and path dialect, the rectangle tool's own cursor) and holds. One change:
  `ThemedBoxes` no longer calls `useResolvedColorMode`, since `ThemeProvider` follows a mode of `auto` itself, so
  the leaf goes to `selection` as stored; the step's test passed on the fleet after it. Chapter 18's pointer now
  reads "Chapter 31 authors a cursor of Boxes' own". Step 31 was looked at in the headless browser in light mode
  at 832 by 720: the chrome, the stencil rows, a menu, and the connection handle follow the mode, with no console
  message. On the full page the picker strip above the app stays dark, since it is the page shell's and outside
  the provider; left as it is, since the embed never shows it. Left as the agent built them, each said in the
  chapter: the override hook (`--wzl-dock-gap`) shows only once two bars share a row; the cursor is a mark of
  Boxes' own set in the shipped crosshair; the mode defaults to `dark`. The chapter is 270 lines against an aim
  of 250 and was not cut. The Box glyph was proofed at 240 pixels beside its palette neighbors (it could be read
  as a "remove" badge, and Mike has not seen it). Settled in Chapter 31: the paper
  and everything saved in the file never follow the theme; the only chrome Boxes paints itself is the
  connection handle, whose colors `HandleTheme` (a component of the connect preset) reads with `useColorHex`
  and keeps per canvas in a `WeakMap`, asking for a frame with `requestRedraw`; the kit's own canvas chrome
  (selection outline, handles, grid) is literal colors and does not follow the mode, which the chapter says and
  docs/TODO.md now carries as a P2 ("Canvas chrome follows the theme"); Boxes' icon root draws one glyph, so
  `gen:icons` writes `apps/guide-stoat/src/icons.table.*` and docs/icons.md lists the namespace; Boxes' build
  mounts no icon plugin (every step shares one build and passes `kitIcons` directly).
  **Chapter 30 has been read (bfd706115e, 2026-12-13; step 1a9776e9d9, chapter ca1871cd8d):** its prose and
  the step's new files were checked against the kit's source (a dock bar's fields and its redraw rule, `Bar`'s
  `lead`, `framed`, and `overflow`, `FloatingPanel`, the refusal toast's shared id, `useActionStates`, the
  portal host's default, app-defined pref kinds reading as stored, every component the families table names) and
  hold; one garbled sentence was reworded. Step 30 was looked at in the headless browser with no console
  message. The agent's doubtful calls stand, each said in the chapter (held buttons read "Selection required";
  `overflow="menu"` for `wrap`; the floating history; hidden `shell.*` prefs of an app-defined kind). Of its two
  engine gaps, `MenuBar` drawing no dock handle is filed in docs/TODO.md ("Selection, actions & UI panels"); a
  bar not wrapping in a dock is by design (`Bar`'s `overflow` comment: a `'menu'` bar sits at its natural length
  in a row sized to its content and folds once squeezed), so it is not filed. Chapters 8 and 9 already carried
  the rewordings its report asked for, and no chapter or reference page says a slider's sweep runs on a
  dispatcher. **The embeds' width is settled at the site (e3d8399bae, by the session "Responsive inline examples
  layout", the retrofit's successor):** a `weasel-embed` fence takes `width`, an embed wider than the column is
  drawn scaled down with a "Full size" button, and every chapter with a sidebar carries `width: 832` between
  `chapter:` and `height:` (CHAPTER-BRIEF.md's template shows it), so a new chapter's fence needs that line.
  **Pending Mike's call, not started:** he wants the steps' text buttons replaced by icon toolbars, and perhaps
  the menu bar brought in early, which would rewrite `Boxes.tsx`, the toolbars, and `ActionButton` in steps 3
  to 30 and move chapter line ranges; that session says it will tell the chapter session before touching a step.
  Settled in Chapter 30: the step mounts neither the HUD nor the loupe (both
  are taught from the reference pages); the stencil palette is the one control built by hand, on ui-input's
  row keys and typeahead; a key it does not handle reaches the canvas, so Down on the strip raises a refusal
  toast ("Nudge Down: Selection required"), which the test dismisses because the toast queue outlives the app
  that mounted its region. `steps/index.ts` loads each step lazily since 1203cc82fd: a row is `{ chapter, title,
  load: () => import('./NN-step/Boxes').then((m) => m.Boxes) }`, with no import line, and the page holds one
  step's stylesheet. The retrofit is done through step 28 and found nothing to convert in 30-kit.
  The seventh session took the count from 28 to 29 and settled, in Chapter 29 (step e04bbd29b4, chapter
  a3f1047ab1): the example is Chapter 24's two shapes and connector under a mode machine (`useModeMachine`,
  `createMachinePathEditHost`), with `presets.transform` in, so the handles give way while a path is open; a
  port is not a node (ports are computed from each filled shape's box, drawn by connect mode's decoration
  painter, and found by distance), because a child-mark port would be selectable in normal mode and would
  not stay on its shape's edge without Chapter 25's followers; connect mode is strict, allows only the app's
  tag `connects-ports`, and its buttons name the kit's own `mode.<id>.<role>` actions; the outline's row no
  longer says entering a mode is an undo step (the session's edits are, on leaving). The example was built on
  kit components, so the retrofit has nothing to convert in it. Seen in the headless browser in connect mode
  (ports, tint, grayed palette, no console errors). Not fixed, an observation only: a node selected when
  connect mode is entered keeps its selection outline, since the kit's chrome rule hides the outline only
  in a mode that allows `edits-anchors`. Two files in a step directory must never differ only by case
  (`modes.ts` beside `Modes.tsx` broke the Boxes dev page for every chapter on this disk). The sixth session of
  2026-12-13 took the count from 27 to 28 and settled, in Chapter 28: Boxes' context menus are three `MenuDef`s
  declared by `useMenus` in the app, not in `boxesPreset`, because a preset's `menus` on two canvases under one
  provider would declare every key twice and `mergeMenuDefs` throws on that (read from source, not run; filed
  in docs/TODO.md under "Selection, actions & UI panels", with the move back into the preset as its close);
  Save and Open are commands (`boxes.save`, `boxes.open`, `useCommand`) that the File menu and the two buttons
  name; Chapter 22's Arrange `PrefsBar` is gone, its rows (`ARRANGE_ROWS`) now a title on the `MenuBar` and a
  submenu of the selection menus; the palette opens on Mod+K (`boxes.commands`) and the kit's sheet on Shift+/;
  the View menu's value rows are `PrefAlias` literals into `BOXES_PREFS` (the kit has no `pref.alias` builder).
  Nobody has looked at step 28 in a browser. A `contextmenu` event's client point is whole pixels, so a test
  compares a pose made from one to within a unit. Chapter 27's step has been read against the kit (b2a53a0c87): its clipboard
  adapter now reads the `insertInto` dep, as a canvas's own and apps/draw's do, so the Paste button lands in an
  entered group as Cmd+V does (a test pins it); the embed's iframe carries `allow="clipboard-write"`
  (`hooks/embeds.py`; takes effect when `dev:guide` next restarts, and no browser was used to check that a copy
  then crosses tabs). Left as its agent built it, and said in the chapter: a stencil let go over the lane lands
  on the page on top of it, as a box drawn there has since Chapter 23. The clipboard actions were inert in
  steps 17 to 26 (the kit sources no `clipboard` dep; Chapter 22's row says so).
  Two other sessions were started beside this line of work on 2026-12-13: "Boxes kit retrofit" (t-1191:
  converts every committed step to kit components from step 02 upward, rewrites CHAPTER-BRIEF.md's "plain
  React" rule, and says in this section when it has caught up) and "Guide site: code links, API reference,
  weasel colors" (t-1192, t-1193, t-1194, in `docs/guide/hooks` and `assets`). Mike pushed `main` through
  cafeead7c3 himself that morning; sessions still do not push.
  The tools are in the last session's scratchpad (the baton prompt names it): `mkch.py N title slug stepdir
  prevstep "drafted, files"` fills a brief, `ranges.py <chapter.md>` prints each `--8<--` range's first, last,
  and next line, and `commit.sh` commits by path. The session of 2026-12-13 (fifth) took the count from 24 to
  26 and settled: Chapter 25's link is a derived node placed at `followerHome` and drawn by the kit's
  `kit:derived` painter (Boxes' own link painter is gone; links paint over boxes and run edge to edge);
  Chapter 26's labels are the kit's text nodes in a family the step registers with the canvas tier (`fonts.ts`,
  Arial), so labels change face at step 26 and a step's run no longer warns "no metrics for sans-serif"; the
  overview canvas gets a text editor too (a double-click there opens a small overlay); pasted plain text makes
  a loose text node since `presets.draw` includes `ingest`.
  **The Boxes kit retrofit (kouhai t-1191, settled 2026-12-13: done; its own session, "Boxes kit retrofit" and
  successors).** Mike: "do the retrofit in a third tab". Every step's own controls are rebuilt on the UI
  kit, each step committed with its chapter once its test passed on the fleet. **The retrofit has caught up: a new
  step copies the newest converted one (28-menus for the Boxes line) and needs no conversion.** **Converted and
  committed: steps 03 to 28** (37e10805a8, 8113f48f64, 9cd20fcb69, 3bd20db165, b9b2615396, 831a126ff8,
  44d1b52eee, cd164b6131, then 12 to 15 on 2026-12-13: 19c0f24de4, 52d0187f0e, bed456403b, 55f09387c7, then 16
  to 18 the same day: 67ba9938fb, 69f5041409, 73c501059d, then 19 and 20: 1c63f7c442, 872a43903a,
  then 21 to 23: cd55ee93b0, 55416c2f11, f07d43fdf1,
  then 24 to 27 (the eighth session): e67a68ccf4, d11eac9b92, 2123fc76f4, 8cb2754c2a, then 28 (the ninth):
  9b35aa02b9) and the page shell (`main.tsx`'s picker is the kit's `Select`, `page.css` reads
  tokens). Steps 23 to 28 have been looked at in the browser at their embed sizes: nothing
  overflows, the Paint order rows fit, and each Boxes row shows its page. 29-modes (e04bbd29b4), which the chapter
  session built on kit components, was read against the mapping on 2026-12-13 and is clean: no raw control, no
  root `@weasel-js/ui` import, no inline style, and a sheet that reads only tokens. The chapter session was sent
  28's sha the moment it landed: its agent copies the converted 28-menus for Chapter 30's step (`30-kit`) and
  converts nothing itself (agreed 2026-12-13). `30-kit` landed that way (1a9776e9d9) and was read against the
  mapping as committed: clean. Its stencil palette is built by hand on the kit's headless list functions, which
  is Chapter 30's subject and said there; a key that palette does not handle (Down, on a strip that runs across)
  reaches the canvas, which refuses it and raises a toast, and the step's test dismisses that toast. **Nothing
  is left of the retrofit.**
  `CHAPTER-BRIEF.md` tells agents to use kit components and tokens (5fdfe660ce). The mapping, decided where each
  control first appears:
  - Imports are `@weasel-js/ui/components/<Name>`, as `packages/ui/README.md` and apps/draw do. Steps 21 on import
    some kit components from the root `@weasel-js/ui`: move those to subpaths when converting them.
  - A toolbar row is a `Bar` with a `label` and `wrap`, its buttons `Button`s (Chapter 3). Rows are labeled
    View, Edit, History, and File as they appear (steps 03, 06, 07, 11). `kr.py buttons` in the scratchpad turns
    each raw `<button type="button" …>Label</button>` into a `Button`.
  - Step CSS: root `.boxes` (column, `--wzl-space-*` gap and padding); the workspace is `--wzl-workspace`; the
    page caption keeps `#666666` on purpose, since it lies on paper that is white under every theme (the comment
    says so). Hard-coded fonts go: the page sets `--wzl-font-ui`.
  - Chapter 5's tree panel is `LayerList` (a `treegrid`; rows carry `aria-level`; controls are a checkbox
    "Show <label>" and a button "Lock <label>" with `aria-pressed`). A scene layer's row has id `layer:<id>` and
    label "<id> layer", since a layer and a node may share a name; a node's row toggles the node's own flags
    (`setHidden`, `setLocked`, never blocked by a lock). From step 23 the panel marks pages and the page run:
    carry that as the row's label or `title`.
  - Panels sit in a `Sidebar` of `SidebarPanel`s (each titled), with a `ResizeHandle` on the seam beside the
    canvas (`invert`, min 200, max 480). The width is React state, handed to the sidebar as the custom property
    `--boxes-side`, until Chapter 20: there it should become a preference, as apps/draw's `useRightSidebarWidth`
    does (a drag shadows the pref until it ends). Chapter 5 already promises that.
  - Icons: steps 05 to 08 mount `IconRegistryProvider` (`@weasel-js/icons/react`) with `kitIcons`; at step 09
    the `WeaselProvider` that chapter introduces takes `icons={kitIcons}` instead (it already does from 21).
  - Built in steps 06 to 08: step 06's readout is an `<output>` inside a `Bar.Readout`, last in the Edit bar.
    Step 07's History bar holds `Button`s and a `Field orientation="row"` labeling a one-thumb `Slider`
    (`onInput` calls `setBoxColor`, which folds; `onChange` seals; class `boxes-color` gives the track its
    length), and `HistoryPanel` is `HistoryList` (a `listbox` named History, rows are `option`s) over the "Last
    step" `<output>`. Step 08's `SelectionList` is `ItemList` (`selectionMode="multiple"`, a `listbox` named
    Boxes, `aria-selected` rows, `rowProps` carrying `data-depth` for the indent, `onAction` to
    `selection.applyClick`). Sidebar panels, top first: Boxes, Paint order, History.
  - Built in steps 09 to 11. **Step 09's `ActionButton.tsx` draws the kit's `Button`, not the kit's
    `ActionButton` (decided 2026-12-13 by the retrofit's third session, not by Mike):** in a `Bar` the kit's
    `ActionButton` is a borderless cell, so a row mixing it with `Button`s (Recolor, the View row) looked like two
    kinds of control. `Button` takes the same `disabled` and `disabledReason`, so a refused button is
    `aria-disabled`, described by its reason, and still focusable; with no reason it is natively disabled. To
    reverse, swap the one component in `ActionButton.tsx` (and every plain `Button` in a `Bar` would want to
    become a cell too). `WeaselProvider` takes `icons={kitIcons}` from step 09. A test reads a reason with a
    `reason(name)` helper (`''` natively disabled, `null` live). Step 10's paint color is `ColorField` with
    `aria-label="Paint color"` and `onChange` alone, after the Paint button on the Edit bar (a `Field` does not
    name a `ColorField`); its test picks with `fireEvent.input` then a native `change` event, which is the
    picker closing. Step 11's File bar holds `Button`s, a `Field orientation="row" label="Grid"` around a
    `Select width="fit"`, and a `Bar.Readout muted` around the status `<output>`, with no rule in `Boxes.css`;
    in a test the select's trigger is the button named "<value> Grid" and its options are in `document.body`.
    Chapter 11's embed came down from 640 to 600.
  - Built in steps 12 to 15. Step 12's `GestureLog` field is the kit's `Input` (`label`, `orientation="row"`,
    `onChange` with the text, `invalid` while the route does not parse); its rows stay an `<ol>` on tokens and
    Chapter 12 says why. `.boxes-main` is a column with `min-height: 0` and the log under the canvas takes
    `flex: 1`. Step 13's `DispatchLog` (the same file in every later step, so it copies forward) draws each
    record's candidates in the kit's `DataGrid`, every column `sortable: false` because the row order is the
    ranking, dropped rows through `rowClassName`; a test still reads `tr.cells`. Step 14's "Drag with" is a
    second `Field` and `Select` on the File bar, before the status readout (`MOVERS` holds its options; a test
    clicks the button named `/Drag with$/`, then the option in `document.body`). Step 15: `KeymapPanel.tsx` is
    deleted and the canvas's child is the kit's `KeymapHint className="boxes-keymap"` (a live region with no name
    while closed, so a test finds it by class); the overview canvas sits in a first `SidebarPanel title="Overview"`,
    still inside its `role="group"`. **`ActionButton.tsx` passes the action's key as `Button`'s `shortcut`, so the
    key is in the button's tooltip ("Add box (B)") and no longer beside its label (decided 2026-12-13 by the
    retrofit's fourth session, not by Mike):** `Button` renders its children as text, and its icon slots are a fixed
    square, so there is no place in it for keycaps. A refused button's tooltip reads its reason instead. A test
    reads a tooltip with a `tip(name)` helper (a Tab keydown on `document.body`, focus the button, poll for the
    `tooltip` whose text starts with the name). To show keys on the face instead, the kit's `ActionButton` in a
    menu-form scope does, or `Button` needs a slot for it.
  - Built in steps 16 to 18. Step 16's own `ToolPalette.tsx` is deleted: the palette is the kit's,
    `<ToolPalette include={BOXES_TOOLS} orientation="horizontal" />`, which reads the canvases' tools through
    `useScopedTools` itself. It lays groups out in the order of the sets inside the `include` set (a bare id in
    the top set sorts after every set), so `BOXES_TOOLS` is a set of sets, each named for its presentation group:
    `toolSet<string>('boxes', [SELECT_TOOLS, toolSet('shape', ['box']), VIEW_TOOLS])` from step 17. Each of Boxes'
    own tools names a glyph, `icon: icon('editing:rect')`, through the app's own `icon()`: `src/icons.gen.ts`
    (written by hand in `gen:icons`' output shape, with `apps/guide-stoat/icons/index.mjs` declaring the
    namespace `guide-stoat`, so the next `npm run gen:icons` rewrites it the same), imported as
    `'../../icons.gen'`. Never `toIconRef('literal')` or a `scopedIcon` call outside that file: packages/icons'
    test fails on both. Chapter 16 says what an `IconRef` is. In a test the active tool is
    `button(name).getAttribute('aria-current') === 'true'` (a `current(name)` helper), and a tool's button is named
    by its label alone. Steps 17 and 18 needed nothing else: 18's `Boxes.tsx` merged clean.
  - Built in steps 19 and 20 (the retrofit's sixth session). Step 19's Snap toggle is the kit's `Checkbox`
    (`isSelected`, `onChange`) on the File bar, and the overview's page layer is `before: 'grid'`, as the main
    canvas's is, since both canvases take the grid preset from this step (with `before: 'scene'` the page covered
    the overview's grid). Step 20: `GridField.tsx` is the kit's `UnitField` (import it from
    `@weasel-js/ui/components/NumberField`; `label`, `orientation="row"`, `width="fit"`, `display` the step's
    `unit('px', …)`, `minValue={1}`, `settleWhenIdle={false}` so one edit is one history entry; in a test it is the
    `spinbutton` named Grid, driven with `fireEvent.change` then `fireEvent.blur`). `PrefsBar.tsx` is a `Bar
    label="Preferences"` (a `toolbar` in a test) of the kit's `NumberField` (label, range, and step read off the
    leaf), `Checkbox` spread with `usePrefToggle`, `ColorField` inside a `Field group` that shows its label, and a
    `Button`; a label there names both a group and its input, so a test passes `{ selector: 'input' }` to
    `getByLabelText`. The sidebar's width is the leaf `panels.width` (`prefs.ts`, range `SIDE`), driven through
    `useSideWidth(prefs)` in the same file, whose result is spread onto `ResizeHandle`: a drag is held in state and
    written once at its end, as apps/draw's `useRightSidebarWidth` does. **So the schema has one more group,
    "Panels", than the unconverted steps 21 to 28 expect:** the preferences dialog from step 21 will list it, and a
    test there that counts fields or tabs needs the new one. **Chapter 20's "reads repair" example changed
    (decided 2026-12-13 by the retrofit's sixth session, not by Mike):** the kit's `NumberField` holds what is typed
    to the leaf's range before writing, so typing 50 no longer stores 50. The chapter now says a record past the
    range comes from an earlier build or another tab, and the test writes one to `localStorage` and dispatches the
    `storage` event (`{ $at: 0, value: 50 }` is a record's shape). To get the typed example back, the field would
    have to drop its `minValue` and `maxValue`. Embeds: Chapter 19 is 640, Chapter 20 is 672 (one more toolbar row).
  - **The overview drew a blank page in every step from 15 up, fixed from step 15 as the retrofit passes each
    one:** its `layers={{ page: { layer: pageLayer } }}` had no `before`, and a custom layer with neither `before`
    nor `after` is drawn over the scene. It is now `before: 'scene'`, as step 03's main canvas has had, and step
    15's test pins it. A test that reads the overview's pixels calls `overview.scrollIntoView({ inline: 'end' })`
    first and `window.scrollTo(0, 0)` after: the test window is 414 pixels wide, the overview lies past its right
    edge, and a canvas that is not on screen never paints. The merge carries the fix forward where a step did not touch the line; a step drafted from
    an unconverted one (28-menus, in flight when this was written) still has the bug until it is converted.
  - **The app fills its frame** (from step 05): `.boxes` is `height: 100%` with `box-sizing: border-box`,
    `.boxes-body` is `flex: 1; min-height: 0`, `.boxes-stage` keeps its size, and `.boxes-side` scrolls. So a
    chapter's embed `height` no longer has to hold every panel: the old heights (up to 1250) can come down to
    the toolbars plus the canvas plus room for a couple of panels, around 600 to 640 at most.
  - **A step's test imports `@weasel-js/theme/tokens.css` first** (from step 07), as the app's entry does:
    without the tokens a `calc()` on one is invalid, the slider has no width, and a drag goes nowhere. A drag of
    the kit `Slider` in a test is `pointerDown` on the thumb at its center (read its rect fresh each drag, since
    a drag is relative to where the thumb was grabbed), `pointerMove` and `pointerUp` on `document`; the track is
    the thumb's parent.
  - **How a step is carried forward:** `merge.py <NN-step>` in the scratchpad three-way merges each file
    (converted previous step, old previous step, old step) into the working tree, copies files the step did not
    change, and skips tests; `old/` there is the steps as of cafeead7c3, before the retrofit (rebuild it with
    `git archive cafeead7c3 apps/guide-stoat/src/steps | tar -x -C <scratchpad>/old`, and add each newer step
    from the commit that drafted it). Resolve `Boxes.tsx` conflicts by taking the converted side and patching in
    what the step changed (`diff old/<prev>/Boxes.tsx old/<step>/Boxes.tsx` shows it; `kr.resolve` and `kr.edit`
    do the edits); write `Boxes.css` as the previous converted sheet plus the step's new rules on tokens, never
    from the merge.
  - Built in steps 21 to 23 (the retrofit's seventh session; none of these choices is Mike's, and the chapter
    session had written no choices of its own here). Kit imports are all subpaths now: `PrefsDialog` from
    `@weasel-js/ui/components/Prefs`, `ActiveToolOptionsBar` from `…/components/ToolOptionsBar`, `PrefsBar`,
    `PaintField`, `useActionEdit` from `…/components/ActionEdit`, `LastOperationPanel` from
    `@weasel-js/ui-canvas/components/LastOperationPanel`, `SelectionPanel` from
    `@weasel-js/ui-canvas/components/inspector/SelectionPanel`. Step 21: `PrefsButton.tsx`'s two buttons are
    `Button`s; the inspector is a `SidebarPanel title="Inspector"` around the old `role="group"` div, and
    `SelectionPanel` takes `emptyState` (a `p.boxes-empty`, "Nothing selected") so the panel is never blank;
    **`LastOperationPanel` left the sidebar for the canvas's stage**, where `.boxes-last-operation` docks it over
    the bottom-right corner (the kit's panel is a fixed 260 pixels wide with a raised surface, "sets no position of
    its own", and apps/draw floats it the same way; in the sidebar it reflowed every panel under it and sat below
    the fold of a 672-pixel embed; to reverse, move the one element back into the `Sidebar` and drop the rule). The
    dialog lists the "Panels" group, and Chapter 21 says a width typed there moves the sidebar. Step 22: the Arrange
    menu is `<PrefsBar schema={ARRANGE_MENU} />` as the last cell of the Edit `Bar`, with no `label` of its own
    (`Bar`'s doc: leave it unset inside one), so there is no toolbar named Arrange and a test finds the button
    named Arrange; `StylePanel.tsx` sits in a `SidebarPanel title="Style"`, each row a `Field orientation="row"
    group` around a `PaintField` that names itself, and it says "No box selected" in place of drawing nothing. Step
    23: the View bar gains two `Button`s; `TreePanel`'s row label is the node's id plus " (page run)" or " (page)";
    a row of `SelectionList` has a label of two spans (`.boxes-list-row`: the name, then `.boxes-list-page`), so an
    option's name starts with its node's name and a test finds it with `new RegExp('^' + name)` (a `named(name)`
    helper) and reads the page from `.boxes-list-page` inside the option. The overview takes `ref={setOverview}` and
    `layers={{ page: { layer: paper, before: 'grid' } }}`. Embeds for Chapters 21 to 23 are 672 (they were 980,
    1040, and 1200). `s21.py` to `s23.py`, `t21.py` to `t23.py`, and `c21.py` to `c23.py` in the scratchpad are those
    edits, as patterns: a resolver takes the converted side and patches in what the step changed, then asserts on
    what must be gone (`OVERVIEW_FIT`, `pageLayer`, a root `@weasel-js/ui` import) before copying.
  - Built in steps 24 to 27 (the retrofit's eighth session; its own calls, not Mike's). Step 24 (the side example):
    its own `ToolPalette.tsx` is gone for the kit's `<ToolPalette include={PALETTE} orientation="horizontal" />`
    (`DRAW_TOOLS`, `SELECT_TOOLS`, and `VIEW_TOOLS` are each named for their tools' presentation group already), and
    `PathReadout` is the kit's `DetailList` of `DetailRow`s around the same `<output>`s (class `paths-data` puts the
    path data in the mono face); embed 560, up from 480, for the kit's taller palette. Step 25 changed no control:
    its files are 23's. Step 26: the overview's wrapper keeps `className="boxes-overview"` inside its
    `SidebarPanel`. Step 27: `StencilPalette.tsx` is a `Bar label="Stencils"` of `Button`s, each with its stencil's
    face as `leadingIcon` (the slot draws it 14 pixels wide) and the same `onPointerDown` and `onClick`; `DragGhost`
    comes from `@weasel-js/ui/components/DragGhost`; **Cut, Copy, and Paste sit on the Edit bar after Duplicate**
    (the unconverted step had them beside Undo and Redo, on what is now the bar named History); the drop outline is
    `--wzl-accent`; embed 704. From step 26 a test finds a row of the Boxes list by its node's name exactly
    (`option.querySelector('.boxes-list-row')?.firstElementChild?.textContent === name`), since a `^name` pattern
    takes "Started" for "Start" and reads the parentheses of "Group (Work, Done)" as a group. Step 27's test reads
    a refused button with `refused(name)` (natively `disabled`, or `aria-disabled`), and checks a dropped picture's
    pose to half a unit: a drag event's client point is whole pixels and the kit's bars leave the canvas at a
    fractional one. `s26.py`, `s27.py`, and `t25.py` to `t27.py` in the scratchpad are those edits.
  - Built in step 28 (the retrofit's ninth session). `BoxesMenuBar.tsx`, `Commands.tsx`, and `menus.ts` were new
    in the step, used kit components by subpath already, and are unchanged. `Boxes.tsx` is step 27's converted one
    plus what the step adds: `<Commands>`, `<BoxesMenuBar>`, and `<ContextMenuHost />` are the first children of
    `.boxes` (the portal anchors they render are zero-size and take no gap), Save and Open are
    `<ActionButton id={COMMANDS.save} />` and `<ActionButton id={COMMANDS.open} />` on the File bar, and the Edit
    bar's `<PrefsBar schema={ARRANGE_MENU} />` is gone (`arrange.ts` exports `ARRANGE_ROWS`, which the menu bar
    draws). `Boxes.css` is 27's sheet plus `.boxes-menubar` (padding, a bottom border, surface, and ink, all
    tokens). The shortcut sheet lists the tools under one heading, "Boxes", since the palette's set of sets
    flattens. Embed 728: 704 plus the menu bar's row. `s28.py` and `t28.py` are the edits.
  - **The page loads one step, and so one step's stylesheet (1203cc82fd, 2026-12-13).** `steps/index.ts` used to
    import every step statically, so a later step's rules won for a shared class name. A row of `STEPS` is now
    `{ chapter, title, load: () => import('./NN-step/Boxes').then((m) => m.Boxes) }`, `main.tsx` shows the one
    step `?chapter=` names through `React.lazy`, and the picker changes `?chapter=` and reloads. Looking at a step
    needs no `initScript` any more. Seen once and not chased: in the 728-pixel headless window a devtools `click`
    on the chapter picker chose the list's first chapter. The kit keeps a click's release from the row under it
    (`alignOverTrigger.release.test.tsx`) with a listener armed after the list renders, so a tool's press and
    release with no time between them may slip past it; not checked with a real pointer.
  - **A fleet job ships the working tree when a node takes it, not when it is sent**, and it can wait a minute
    for room: step 16's first run died on step 17's conflict markers, merged while it waited. Send the job, wait
    for its `job <id> on <node>` line, then merge the next step. `merge.py` now writes a file with conflicts to
    `stage/<step>/` beside itself, never into the tree, since the chapter session's runs ship the tree too: resolve
    it there with `kr.resolve`, then copy it over the step's file.
  - Tools, in `/private/tmp/claude-501/s/776938869375/scratchpad/` (its `old/` holds steps through 28; the
    scripts `s19.py` to `s23.py` and `t19.py` to `t23.py` there are the edits those steps took, as patterns; every
    script finds its own directory, so a copy needs only `fleet.sh`'s path and `commit.sh`'s session URL changed):
    `tests.py` (`tests.common(path, extra_pairs, rows=False)` applies the edits every step's test from 09 needs:
    the tokens import, the `button` and `reason` helpers, the list as a `listbox` of `option`s); `remap.py [--write] <chapter.md>` moves each
    `--8<--` line range by diffing the quoted file against HEAD and flags a range whose edge line was edited;
    `ranges.py <chapter.md>` prints each range's edge lines; `commit.sh`; `kr.py`; `merge.py`; `fleet.sh <log>
    "<about>" <step-dir>...` runs those steps' browser tests and the app's typecheck as one fleet job and prints
    the verdict lines. Embed heights rose from 370 to 384 for the padded root (measure `.boxes` when a step
    grows a toolbar row). The fleet job is the one in the retrofit's first baton prompt
    (`/private/tmp/claude-501/s/553121169945/scratchpad/side-boxes-kit-retrofit.md`, step 6); `onto do` ships the
    working tree, so the typecheck also covers whatever step the chapter session has in flight: an `error TS` line
    naming a step you did not touch (28-menus on 2026-12-13) is theirs. A step's first kit import that vite has
    not bundled yet makes the dev page reload itself once, which drops the `initScript`: navigate again before
    taking the screenshot.
  - Screenshots for Mike so far, on the wall: step 03 before
    `http://localhost:8787/to/weasel/82EC4F92-B855-4F44-BD0C-82075366518D.png`, step 26 before
    `…/10034808-1C80-45B4-8B56-6EEFAAA7EF99.png`, step 03 after `…/C91306E9-DC94-4B4F-95ED-2996110F1DB5.png`,
    step 05 after `…/BB6B2325-934B-4F95-BCD2-AEBF792C13D2.png`, step 06 after
    `…/1FC548E6-BD63-4670-98F1-487FFEEA476E.png`, step 07 after `…/A387A77C-7C58-4B6B-899D-F46C86A28507.png`,
    step 08 after `…/B61300B6-F2DF-451B-A38E-F966E51331B4.png`, step 09 after
    `…/92B6C760-04C6-4F54-9C2D-CBB82FF3A9B3.png`, step 11 after `…/C045BC64-1509-40CD-B3D6-BA4E53F99F93.png`,
    step 12 after `…/1C982FBA-58DA-40CB-88D8-BB1EED39AF2A.png`, step 13 after
    `…/6A28F156-19D5-4D10-B7C1-E36650972D9F.png`, step 14 after `…/F2CE3599-AEE1-4C37-BAEB-D32AF6C22301.png`,
    step 15 after `…/FF005F0C-320A-4C9A-8A55-11F4167ABD16.png`, step 16 after
    `…/A1369D33-A816-4D71-B8B7-6CE8E97BCBD1.png`, step 17 after `…/27FDFF78-A852-4830-B16C-705562F27700.png`,
    step 18 after `…/1F49E6C1-2B88-46CE-8357-C8B797B8D76E.png`, step 19 after
    `…/388DD071-D042-4F06-9172-0D6E46FB0EA5.png`, step 20 after `…/6A827756-A81C-420B-9AFE-5FF925185C2D.png`, step 21 `…/7361FDBB-80D3-4F78-A248-427987DE45FF.png`
    (and with a drawn box and its panel `…/5DE9667E-318B-42E2-B124-59AF9811A891.png`, with Start in the inspector
    `…/9523F812-78B1-47EE-90CD-269C2D96FC05.png`), step 22 `…/80AF2E8E-D1EB-40A6-903E-464952375B96.png`, step 23
    `…/D3928647-AD4F-4622-B092-9596CB9A8524.png` (and scrolled to Paint order
    `…/EECEE95E-65C8-472B-93B8-16310EC8DDE5.png`), step 24 `…/3A1AB860-F564-4A42-A0CF-D8C5C74BA056.png`, step 25
    `…/80FF6EF6-721C-4C72-A378-AE9EC1C7E87C.png`, step 26 `…/CEC396EB-2EEC-47F2-9E53-FD55593D466E.png`, step 27
    `…/032EAD26-48B7-467A-B468-274DE723700D.png`, step 28 `…/ECBDF041-8079-496D-950C-1D767B03F904.png` (and with
    its View menu open `…/8F710EBE-3997-4F6B-A7A6-AD5DA9E6F01E.png`).
    The wall is ephemeral: retake before reporting.
  **Mike's requests about the guide site, 2026-12-13 late morning, in his words** (each a kouhai task; do these
  before or beside the chapters, they are his direct asks): "can we make sure the examples are loading the
  proper kit styles and components?" (t-1191: `main.tsx` now imports `@weasel-js/theme/fonts.css`; still owed is
  the retrofit, since every app control in every step is raw HTML with hard-coded light colors under the kit's
  dark tokens, the pressed tool button is white on yellow, and CHAPTER-BRIEF.md's "plain React until Chapter
  30" was a session's call, never his; the kit has `Button`, `ActionButton`, `ToolPalette`, `HistoryList`,
  `LayerList`, `Slider`, `ColorField`, `NumberField`, `Checkbox`, `ZoomControl`; each step is a full copy, so a
  retrofit touches every step, its test, and its chapter's prose and line ranges, and every chapter drafted
  before it lands adds one more); "can we add an option to the link dropdown to link to the published api
  reference?" (t-1192, done 2026-12-13 in 911015858a: the header's link switch lists "API reference", which
  opens `<site>#pkg/<package>/reference/<export>`; `hooks/source_api.py` decides which names have a page, and a
  name with none keeps going to GitHub. The switch now shows on the built site too, with GitHub and API
  reference alone: a session's call, not his, said so in the task's note); "can we switch the guide's theme
  colors to match weasel's" (t-1193, done 2026-12-13 in ebe578fa3a: `hooks/theme.py` writes the theme package's
  tokens into the site and `assets/theme.css` states each `--md-*` variable as one; no hex is copied, so add a
  color there as a `--wzl-*` token. He has seen screenshots, no word yet; light-mode code sits on
  `surface-sunken` as on weasel's site, which reads heavy on a page dense with inline code); "basically every
  piece of backticked text should have at least one link inside of it. anything with a name that's defined in
  code should be clickable" (t-1194, done 2026-12-13 in 5e739b0e64 and 0698c22eb0: links sit inside the `code`,
  one per name; the rules are the docstring of `hooks/source_resolve.py`. `npm run guide:unlinked` counts the
  spans with no link, 17,587 of 69,757 that day against 46,838 before, and `-- --page <path>` lists one
  page's. When a chapter shows a wrong link, fix the rule there, never the chapter's prose). Done for him the
  same morning: the React mark sits before the name inside its `code` (ca7705bbef), and `childrenOf` /
  `ancestorsOf` link to the scene's interface. The dev server loads hooks once: after editing a hook,
  `emilia down dev:guide` then `emilia up dev:guide`. To look at a page, the shared headless Chrome
  (chrome-devtools MCP) can save a screenshot only under the repo: use `node_modules/.cache/guide-check/`
  (ignored; delete what you write) and `transom post` it before reading.
  The session of 2026-12-13 (fourth) took the count from 20 to 24. What it settled, for later chapters:
  **side examples** (Chapter 24 is the first; 29, 37, 38, 39, 41 to 44, and 46 to 51 follow, per the outline) are
  a small app of their own in `steps/<NN-slug>/`, named for the subject (`Paths.tsx`, `Paths.browser.test.tsx`,
  class prefix `paths-`), entered in `steps/index.ts` with `side: true`; the picker's default skips them, the
  chapter says in its opening that it leaves Boxes, and the next Boxes step copies the last step that is not a
  side one. Chapter 24's agent suggested Chapter 29's example be Chapter 24's with a mode registry added (then
  it can take `presets.draw`, and the handles give way during path edit), and a shared `ToolPalette` for side
  examples. **Icons:** since step 21 the step's `WeaselProvider` takes `icons={kitIcons}`
  (`@weasel-js/ui-canvas/kit-icons`); a kit component from a package outside core, editing, the shapes, paint
  kinds, and ui needs its table added, or the fleet log shows "no icon … is registered" while the test still
  passes: grep the log for it. **Kit components** are in use since Chapter 21 (`PrefsDialog`, `SelectionPanel`,
  `ActiveToolOptionsBar`, `LastOperationPanel`, `PrefsBar`, `PaintField`), so tell each agent the brief's "plain
  React until Chapter 30" covers only the app's own buttons. Boxes gets the kit's CSS through the repo's source
  aliases; a published consumer imports the stylesheets, which Chapter 30 should say. **Rulers** are off by
  default since step 21 (a preference). **Step 23** builds its scene with `createScene` and its own
  `useSyncExternalStore`, because `useScene` cannot make pages (filed in docs/TODO.md, P3); its links sit at the
  top of the tree on no page, and Chapter 23 promises that Chapter 25 makes a link a follower. An open popover or
  menu can hide the rest of the page from role queries (step 22's test reads the history with
  `{ hidden: true }`). Target is ES2022: no `findLast`, `findLastIndex`, `toSorted`. An agent takes 10 to 35
  minutes; three of the four passed the fleet on the first run.
  Every chapter needs a pass after its agent: read the
  step's code against the kit's doc comments, check the chapter for hand-typed code blocks and for links outside
  `docs/guide/content` (figures come from Mermaid blocks in the chapter), and expect a test the agent could not
  run to need a fix. Brief each agent with the test traps found so far (the Chapter 20 agent's prompt in this
  session's transcript lists them): the history list's rows share names with the buttons, so a `button` helper
  skips the history list; handles paint a frame after the selecting click, so poll for the handle before
  pressing it; scope a selected-rows query to the "Boxes" list; Shift-click ranges, so add to a selection with
  Cmd on Apple platforms and Ctrl elsewhere (step 15's `EXTEND`); a held key that switches the tool (Space)
  needs a wait before the drag; poll the pixel a change alters, never one that already matched before the canvas repaints (Chapter 20's test passed its poll at once and read the old frame); and `noImplicitReturns`. A fix that adds or removes a line in a step file shifts
  the chapter's `--8<--` line ranges: move them. Watch each agent's design calls against earlier chapters:
  Chapter 20's first draft moved the grid spacing out of the document into preferences, contradicting
  Chapter 11, and was sent back (spacing stays a document value; preferences hold what belongs to the person).
  Filed from the chapters, in docs/TODO.md: groupAction makes groups with empty data and no seam (P2), gestures
  has no public event-to-route function (P3), and nine writers outside `siteIn` still put a top-level node on
  `scene.layers[0]` even when locked (P3). The session of 2026-12-13 (morning, third) took the count from 13
  to 20; the one before it
  took the count from 5 to 13. Chapters 3 onward are drafted in order, one agent at a time, from
  `docs/guide/CHAPTER-BRIEF.md` (fill its slots; a chapter brief goes in the session's scratchpad). An agent
  writes the chapter and its step of Boxes (`apps/guide-stoat/src/steps/<NN-step>/`, a copy of the previous
  step changed only where the chapter teaches, with a `Boxes.browser.test.tsx`, and an entry in
  `steps/index.ts`). The controller verifies the step on the fleet before committing, as one job:
  `onto do --kind test --expect 10m -- sh -c 'npx vitest run --project=browser <test> && node
  node_modules/typescript-7/bin/tsc -p apps/guide-stoat/tsconfig.json --rootDir . --types vite/client,node --singleThreaded'`
  (the overrides: the app's tsconfig alone has the wrong `rootDir` and no vite types), then checks the guide
  build log for broken links and snippet errors, and commits by path. The session of 2026-12-13 (early morning) wrote §11.6 to §14.4, from 116 to 131,
  fixing each reported stale doc in the page's commit. Left open from it: ui's `dlog` module re-exports `dlog`
  and `isDebugEnabled` but not `dwarn` (adding it changes ui's surface and needs a changeset; not done);
  `packages/theme/src/generated/manifest.ts` was hand-edited to match a description change in
  `theme/src/hooks/panels.ts` (same words; the generator, `packages/theme/scripts/build-tokens.ts`, was not run).
  To commit with paths in zsh, a variable of paths does not split: name each path, or use a helper script. The session of 2026-12-13 (midday) wrote §9.7 to §11.5, from 105 to 116,
  fixing reported stale docs in each page's commit (one changeset, `replay-error-article.md`; one TODO entry, the
  kit's own drags outside a dispatcher). Left open from it: the root README's browser mark on `menu` (its own code
  reads no `document`, `window`, or `navigator`; a dependency may be the reason, unchecked); §8.11's Lottie
  sections overlap §9.7's page (now linked to it). The session of 2026-12-13 (morning) wrote §8.7 to §9.6, from 94 to 105,
  fixing each reported stale doc comment in the page's commit. Notable: simulation's step was called velocity
  Verlet everywhere and is semi-implicit Euler (fixed in its docs, README, and package.json description);
  animated SVG is read in svg's root entry, and `svg/animate` holds only the writers; the live dither effect
  runs on an output target's `OutputGrid`, not §4.11's input device. Left open: §1.2's map marks `dither` as
  needing a browser and WebGL2, though `ditherPixels` runs anywhere (the README's marks feed it); obwat
  0.3.1's PT-P710BT printable-dot table carries "TODO(task8): confirm against hardware" upstream; pdf drops
  `tile` commands with no `skipped` entry (stated on §9.4's page, not filed).
  Mike, going to bed at ~03:00 (2026-12-13): "if you finish the reference pages,
  start on drafting the chapters" (kouhai t-1190): when the last section has a page, settle t-1182 and start
  drafting chapters from Chapter 3 in order, passing the baton the same way.
  Not yet covered on this session's pages: §7.2 placeLine's reorder and mirroring, shapedRuns, layout column
  pooling; §7.3 shelf packer, distance transform, font-file checks, GPOS lookups, SDF shader math; §7.4 the UAX #9
  rule bodies, explicit level stack; §7.5 small-caps normalization; §8.1 blits' transport; §8.2 vertex color
  helpers' cycle/rainbow/solid, color and trim override registries (no ontology section yet); §8.3 table pass
  folding, tween/spring voice offsets; §8.4 blits' Remap and KeyHandles; §8.5 the camera's own interpolator,
  coastByWrite at an edge. `TextClusterRule.stroke` is a deprecated never-set field in text (dead API).
  Findings of the 72-to-82 session, all fixed in each page's commit unless named here: two changesets
  (`path-tools-repeat-along-spacing.md`, a Spacing field in Repeat Along's form; `path-tools-sand-crosshair.md`),
  neither typechecked nor tested here. Guides are not document values (a `GuideStore` outside the scene), now so in
  the ontology and Chapter 19's outline. Not yet covered on those pages: §6.6 insertPreviewCommands, createSpanSnap,
  insertLanding; §6.7 groupingSite, strokeRegion, sceneNodeOutline, previewPaths, boolean groups in SVG; §6.8 pen
  internals (penTrail, penCommit, penTargets), spiro form, anchor hit-testing (usePathEdit, affordanceAt), the
  constraint solver, fillet control encoding, girth overlay; §6.9 warp handle drawing, readShape, the pin-warp solver;
  §6.10 text-dom's overlay internals (for §7.5), overlayCarry, registerPaintStandIn; §6.11 `<Rulers>` drawing in
  ui-canvas, how alignment and spacing sources pick probes.
  Left from that session, each page's "Not yet covered" and findings, for later pages:
  - §5.16 not yet covered: `reaches` (pickReach.ts), `ownClipOf` for picks, `selectRange` dep and `centersBetween`, select tool press classification (§6.1's), `classifyTarget`.
  - §5.18 not yet covered: path-snap index internals (createPathSnapIndex, segmentFeatures.ts, quadrants.ts, sceneIndex.ts), kernel3d boxIndex.ts, grid unit scopes and container grids, each snapping action's press request beyond move.
  - §5.19 not yet covered: route-conflict check's use of modes (useRouteConflictReport, tools/routing/reflection/), ToolRail's disabled tools. Open: is tagging slice/girth/shape builder/rig tools edits-page (usable in crop) intended?
  - §5.20 not yet covered: materializePaste and an adapter's commitPaste, unpackSvgFiles (packages/svg/src/unpackFiles.ts), labkit's palette drop.
  - §5.21 not yet covered: DOM menu panels/rows (MenuPanel.tsx, MenuRow.tsx, MenuValue.tsx), HUD menu text edit/color picker/chips, compoundRows.ts bounds. Behavior: ActionsProvider's menu host has no values/onChange, so top-level value leaves are dropped and showIf/enableIf/activeIf unchecked there.
  - §6.1 not yet covered: pressSelects and pressTarget on pages, SelectRangeDep, how SceneCanvas sources ctx.pick.between/everyIn/bestIn/targetOf, createSelection's options (UseSelectionOptions).
  - §6.2 not yet covered: layout drop pass member by member (layout/dropPass.ts, exits.ts, glide.ts), page drop landing (commit/pageDrop.ts), swappable/canSwap, createTransformPreview.
  - §6.3 not yet covered: finishTransformOps and transformFollowers in an arrange batch, drawnBoundsOf/inkExtentsOf, followerOpsFor, how a layout container answers a child order reorder/swap writes.
  - §6.4 not yet covered: GradientStops/StopEditor/stop track, PaintInput seeding a new kind (colorOf, withPaintKind), shape tools' style options (shapeToolOptions, styleOptionLeaves, DEFAULT_SHAPE_PAINT), HoldProps. Note: createPaintAction and useColorAtDepSource are not exported; color actions, eyedropper, opacity scrub in no preset, eyedropper in no ToolSet.
  - §6.5 not yet covered: pasteOnPages in full and the pasteboard, useDocClipboard's command options (DocClipboardOptions, DOC_CLIPBOARD_ACTIONS, DOC_CLIPBOARD_KEYS), draw's clipboardSvgOf, clone's ghost capture through snapshotSelection. Not exported: materializePaste, buildDeleteOps, DUPLICATE_PARAMS, writeOsClipboard, defaultFlavors.
  Also from it: `CarryOptions` now exported from core (changeset `core-carry-options.md`, not typechecked
  here); docs/snapping.md was brought in line with the code (§5.18). A heading rename in the ontology
  breaks every link to its anchor: keep headings as they are and put extra packages in the bullets.
  **The status page (kouhai t-1189, settled; Mike has not seen it):** `docs/guide/content/status.md`, in the nav as
  "Status", drawn by `scripts/guide-status.mjs` (`scripts/lib/guide-status.mjs`); `guide-wire-page.mjs` redraws it
  after wiring, and `npm run guide:status` fails when it is stale (`-- --write` redraws). Commit it with each page.
  Filed this session from agents' readings, not run: two TODO entries under "Tools & gestures" (a P2, `claimed`
  entries installed through `ambient` are live for all input; a P3, a nested canvas's dep ranks).
  Left from §5.15: `mergeVisibilityRules` is exported from `domains/chrome-caps/index.ts` but not from core's
  barrel, so consumers cannot reach it; adding it needs a changeset.
  Every agent this session found two to seven stale doc comments; each was checked and fixed in the
  page's commit. A brief now forbids `\|` in code spans (Mike, 2026-12-13: "our tables carry escape
  slashes through"): the parser skips pipes in backticks, and 130 escapes were removed (492de0cfa9).
  **Mike asked (2026-12-13), kouhai t-1189:** "can we make a dashboard page where we list each individual
  section's status along the axes of ontology, guide and reference, along with any other useful info?"
  Not started. Do it first: a page under docs/guide/content (generated by a script beside
  `guide-wire-page.mjs`, from the ontology headings and "Written up" lines, the outline's chapter tables,
  and each chapter's "Not written yet" marker), one row per section.
  Open from this session: a canvas cannot set its tile budget (docs/TODO.md, filed);
  `WorkerSceneSlot` gained `lod` with a changeset (f602929a5a), not typechecked here.
  Correct section numbers that briefs got wrong: Actions §5.3, Bindings §5.5, the dispatcher §5.6, ongoing
  actions §5.7, Keymaps §5.11, tools §5.12; check with `grep -n '^### 5\.' docs/guide/content/ontology.md`.
  Brief from the previous page's brief in this session's pattern: the deliverable path, two finished pages
  for form (the page just before it, plus one more), the source files named, a Scope paragraph, and the
  final-report list. In zsh a `F="a b"; git add $F` does not split: name the paths in the command.
  The package map (§1.2) now links a written section's page rather than its ontology anchor
  (`scripts/guide-package-map.mjs` reads the "Written up" lines), so after wiring a page that a package maps to,
  `npm run guide:package-map -- --write` redraws the table and the check stays green.
  Left for later pages, under each page's "Not yet covered": §3.1's `OutputGrid` helpers beside `quantize`,
  the `ContainerBounds` a `LayoutFrame` answers with, and how `Scene`'s members divide among the interfaces
  it extends; §3.2's properties trait (`createNodeProperties`, `NodePropertiesEntry`), which no ontology
  section lists yet and needs an entry, and the flag ops (`createSetHiddenOp`, `createSetLockedOp`), which
  belong in §3.12; §3.3's carried descendants and the adapter members tree ops write through; §3.4's layer
  list panel (`SceneLayerList`, ui-canvas); §3.6's `TargetAxes` members; §3.13's `staleReplay.ts` and the
  snapshot codec (§3.19's); §3.15's `plyStacks.ts` and `scenePoseTarget`; §3.16's `ChromeState` (§5.15's);
  §3.18's pose-only adapters (`PoseAdapter`, `ViewPoseAdapter`) and the default actions' commit adapter;
  §3.5's `targetTransformOf` family, `ComposingAdapter`, `scrolledFrames`, and `unionOfChildrenVia`;
  §4.10's layer sampler, `commandRasterizer`, `renderNeeds`, and `renderTimelineFrames`; §4.11's buffer
  sizing (§4.3's); §4.13's dev HUDs and the `inspection` dep's `setDebugOverride` (§14.1's); §3.7's `textAlong` options and bands, the tween's stations, the painters' dependency outline readers (`setDepOutlineReader`), and `placeOnPages.ts`'s follower rule (§3.10's); §5.9's key repeat and blur release (`keysDown`); §5.17's `hoverFacts.ts` and the glyph authoring scripts; §3.8's `kit:setUnits`/`kit:setClip`/`kit:setLod` op payloads (§3.12's) and the render worker's level-of-detail state; §3.9's tileGrid multi-member drops, `sequenceLayout`'s arrival order, the move action's glide home (`layout/glide.ts`), `createReflowTransition`, and the adapter's `setLayoutPose`.
  Also left: §3.10's paste onto pages (`canvas/pasteOnPages.ts`) and the move action's page choice
  (`followerMoves.ts`); §3.12's `poseWrites.ts` origins and `staleReplay.ts`; §3.19's render-worker mirror,
  `registerSharedJSON`, and `nodeShapeFault`; §4.1's `resolveStrokeLengths`, `Effect.screenAnchored`, and
  `StrokeSpaces`; §4.2's `gpu/types` re-exports and `RendererTiles` (§4.12's); §4.3's `FeaturePreset` roles,
  `CanvasHelpers`, `WorkerCanvasHandle`; §4.4's worker paint and `frameStats`; §4.5's selection overlay
  options (§5.15's), `PathEditingOverlayStyle`, and the ghost and effect-source layers.
  Open questions from §3.19 and §4.5: `codec.ts` decodes a legacy `null` number as `0`, though the comment
  says JSON wrote a NaN that way (the comment now states the behavior; whether it should decode to NaN is
  undecided); `core/layers/gateLayer.ts`'s header argues for chrome-caps because they gate the hit-test as
  well as the paint, but `gateLayer` now gates `hitTest` too.
  Doubtful comment left for a look: `packages/guides/src/layout/strategies/freeform.ts` says `snap` needs "an external drop-target source" that nobody found.
- **Wait about five seconds between wiring a page and `git add`.** Twice the add hit `.git/index.lock`
  right after `guide-wire-page.mjs` ran (the dev server's rebuild runs git). Retrying after a pause worked.
- **The React mark is a cyan atom (Mike, 2026-12-12: "can we just have a little cyan atom icon instead of a
  "react" badge all over the place?").** `assets/extra.css`, a CSS mask colored `--guide-react` per scheme
  (3440c6ac3a). He has not seen it yet.
- **Wiring repoints older pages (2026-12-12).** `guide-wire-page.mjs` now also replaces the links other
  reference pages made to the section's ontology anchor with the page's path.
- **Timing and cost, measured 2026-12-12.** An agent took 8.5 minutes and 315k of its own tokens for §3.3,
  and about 10k of the main thread's to brief, review, and wire. A page written in the main thread takes
  about 2 minutes and 25k to 30k of its context, which is what ends a session. Four went in from the main
  thread while the §3.3 agent ran (§3.13, §3.15, §3.16, §3.18), and the session reached 266k.
  The filled-in brief that worked: the template in `AGENT-BRIEF.md` plus "core is very large, so do not
  survey it", the files to start from, a "Scope" paragraph saying which neighboring sections own what, and
  "names the source has that the ontology entry lacks" added to the final report. The agent's report of
  ontology contradictions was accurate each time it was checked; it has also found stale doc comments
  (`core/scene/types.ts`, fixed in 8aaecdf679; `CanDropIntoDep`, fixed in bd1440f3f7).
- **Looking at a page:** the playwright MCP browser was held by another session ("Browser is already in use").
  The chrome-devtools MCP works: `new_page` with `isolatedContext` and `background: true`, a screenshot saved
  under `.playwright-mcp/` (gitignored, and inside the tools' allowed roots), `transom post`, then read it,
  delete it, and close the page.
- **Code names link to their source (built 2026-12-12, kouhai t-1183 settled; Mike has seen screenshots, no
  word yet).** `docs/guide/hooks/source_links.py` links every inline code span that names a package export, a
  `@weasel-js/...` package, or a repo path: to GitHub at the newest commit `origin/main` also has, and under
  `dev:guide` a select in the header, under a link icon (`assets/source-links.js`), reopens them in VS Code, Cursor,
  WebStorm, or Zed. No editor was launched to check the URL schemes. A reference page lists its packages in
  front matter (`packages: [paint, stroke]`), which is what lets a lowercase or multiply-exported name link.
- **The header strip (Mike, 2026-12-12: "can we put a toggle strip in the topbar that switches between ontology,
  reference, and guide for the active section?").** `hooks/views.py` and `assets/views.js`. A section's
  chapter comes from the outline's tables; where several chapters teach one, the chapter whose title shares
  the most words with the section's wins (my call).
- **React is denoted (Mike, 2026-12-12: "we should also make a habit of denoting which parts are
  react-specific").** The rule is in `reference/index.md` and the agent brief: the opening says what needs
  React, a React-only section's heading ends with `{ .react }`, a React-only page sets `react: true` in its
  front matter (and its ontology heading takes `{ .react }`), and the build badges every linked name whose
  file is `.tsx` or imports a value from React. The badge is per file, so a plain helper that shares a file
  with a hook is badged too.
- **A hook edited under `dev:guide` is not reloaded.** `emilia down dev:guide`, then `emilia up dev:guide`.
- **The nav's parts collapse (2026-12-12).** Mike: "the guide page has double-scrolling problems because i
  think all of the columns are too tall". `navigation.sections` is off, so only the open part lists its
  chapters and the nav fits a window 800px tall; sidebars no longer chain their scroll into the page. The
  ontology's table of contents (153 entries) is still taller than the window and scrolls alone. He has not
  said whether this is the fix he meant.
- **Paint kinds link to a definition (kouhai t-1187, settled 2026-12-12; Mike has not seen it).** His words:
  "paint kinds in 2.2 should probably eventually link to a definition somewhere in the guide". The glossary
  has a "Paint kind" entry, and the §2.2 page links to it and to its own sections for solid, gradients, and
  patterns (e4064be18a). It is the first reference page to link the glossary. If he meant something else,
  that commit is where to start.
- **Wiring a page is `node scripts/guide-wire-page.mjs <page>`**: the ontology's "Written up" link, the index
  row, and the nav entry, in section order.
- **§1.1 was corrected by Mike (2026-12-12):** "it's an engine but it IS also a widget kit. at least, it ships
  with one", and "1.1 should probably also mention that most apps use a hybrid of rendered viewports and
  DOM/react-based chrome". The reference page, Chapter 1, and the ontology now say both; do not write "not a
  widget kit" anywhere.
- **How a section gets written.** Small packages (registry, history) I wrote in the main thread from the source.
  A large one goes to one background agent at a time (Mike's cap: never more than one without asking) with the
  prompt in `docs/guide/AGENT-BRIEF.md`; the controller reviews the page, applies the ontology corrections the
  agent reports, wires it, and commits. Wiring a page: the "Written up" link under the ontology heading, a row in
  `reference/index.md`, a nav entry in `properdocs.yml`, and a commit by path.
  Before wiring, `scripts/guide-page-ids.sh <page> <source dirs>` names every backticked identifier on the page
  that the source does not hold. A page I write myself reads each file's exported signatures and doc comments,
  which is enough for table depth; its "Read from" says so. The ontology entries for Part 2 each lacked whole
  areas of their package (color in `paint`, units and bands in `quantity`): expect the same in Part 3 and add
  the missing entries in the page's commit.
- **Mike edits guide files in this checkout while a session runs.** His rename of the heading to
  "5.4 Deps (dependencies)" rode into 263ea1b8d4 on a by-path commit of `ontology.md`. Before committing a file
  another hand may have touched, read its `git diff`; and a renamed heading means fixing every link to its anchor.
  No page of the reference has been reviewed by him yet: the page-per-section form and the voice are my calls.
- §1.2's package map is drawn by `npm run guide:package-map -- --write` (`scripts/guide-package-map.mjs`) from the
  manifests, the README's marks, and the script's own package-to-section list; without `--write` it fails when the
  table is stale or a package has no section. Nothing runs it automatically, like the rest of the guide.
- A page's links are checked from the dev server's log: `emilia logs dev:guide | grep -E "not found|does not
  contain an anchor"` after its last rebuild names every link whose target or anchor is missing. A build with
  `--strict` (fleet only) fails on one.
- Mike (2026-12-12): "there's also an api documentation site that you could ingest if it would help". It is TypeDoc:
  `npm run build:api` writes `dist/typedoc.json` and `dist-demo/reference/<package>.json`. The copy in
  `dist-demo/reference/` dates from 2026-10-17, so it is stale; a fresh one is a fleet job. Not yet used.
- Renumbering a chapter means updating: its page's filename and title, the nav, the outline's tables, and the
  "Chapter N" references in other pages (`grep -rn 'Chapter [0-9]' docs/guide/content`).
- Boxes is `apps/guide-stoat` (symlinked as `docs/guide/stoat`), one complete step per chapter in
  `src/steps/NN-name/`, registered in `src/steps/index.ts`, each with a `*.browser.test.tsx` beside it.
  `dev:guide` serves it on port 33458 and redirects its own `/stoat/` there. Chapters quote step files with `--8<-- "stoat/src/steps/..."`.
- A ```` ```weasel-embed ```` fence (`chapter:`, `height:`, `caption:`) embeds a live step; a ```` ```weasel-figure "caption" ````
  fence holds Mermaid that `scripts/guide-figures.mjs` draws to `content/figures/<hash>.svg` (gitignored) with
  weasel's own diagram packages. Both fences are handled by `docs/guide/hooks/embeds.py`. `dev:guide` and
  `build:guide` draw figures first, and `dev:guide` redraws them as chapters change (`guide-figures.mjs --watch`).

**Decided in conversation (2026-12-12), beyond the list below:**
- Boxes converges literally on WeaselChart: its last step *is* `apps/chart` (Chapter 53). WeaselChart leads and the
  book follows; steps chart lacks (listed in the outline's running-example paragraph) get side examples.
- Boxes' code lives in `apps/guide-stoat` with a symlink in `docs/guide/stoat`.
- Figures are static SVG drawn at build time, not live; demos are live embeds.

Figures follow the guide's color scheme (decided 2026-12-12): each is drawn in paper and in night's colors on paper's
widths (`FIGURE_THEMES` in `apps/guide-stoat/src/figure/renderFigure.ts`), merged into one SVG whose colors are CSS
variables (`scripts/lib/guide-figure-schemes.mjs`), and inlined by the hook.

**Decided in conversation (2026-12-12):**
- Reader: knows TypeScript, React, and the basics of computer graphics; the guide leans on graphics knowledge
  rather than teaching it.
- Part II is "The document" and comes **before** Input: actions are taught as things buttons run (Chapter 9),
  and Input then binds gestures to them. Ongoing actions (drag previews) have their own chapter (14), where drags
  first appear.
- Two products: the ontology is the reference's skeleton and the source; the guide is the didactic path derived
  from it. Re-deriving the chapters from the ontology grew the list from 41 to 58 (the outline's "Decisions" names
  the new ones); this was my call, not yet confirmed by Mike.
- Prefs get their own part, right after Input, because one prefs schema drives app prefs, action `params`, the
  `Prefs` pane, and labkit's `ControlPanel`.
- Labs get their own part. Case studies are two editors on `@weasel-js/editor` (draw, chart), two labkit labs
  (segmento, agnew), and three other shapes (lbx-editor, tracey, skulkr's dashboard).
- The site lives in `docs/guide` rather than `apps/`: chapters stay readable as files beside the outline. It is ProperDocs + Material via `uv`, its own Python project, and builds only by
  hand (`npm run dev:guide`, port 33457, through emilia; `npm run build:guide`). Nothing in CI or the gate runs it.
- The repo's hook refuses `npm run build:*` on this machine; the guide's build was checked on the fleet with
  `onto do --kind build --runtime "uv 0.9.7"`.

**⚠️ Hazard:** Material reached end of life on 2026-11-05 (no fixes at all now). It builds; its successor, Zensical,
is a different generator, so a move would be a real decision.

**❓ Waiting on Mike, from the same session:** whether to mark the 174 settled-but-unread weasel kouhai items read
(`kouhai ls unread --repo weasel --all`). Four weasel items remain owed; all need him or real work
(`kouhai ls owed --repo weasel --all`).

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
untrusted input enters (parsing, loading, pasted data, snapshots). Numeric-range checks (finite, integer, positive)
stay: TypeScript can't express them without branded types, which cost callers more than the checks cost.
skulkr's weasel briefs say this as of skulkr `5aeb40f`.

**The count (read from diffs, not measured):** commits with a `Defect:` trailer added 886 defensive check lines; 162 in
hot-path packages; ~15 run per element or per frame (`cullDrawCommands`' NaN check, `paintKey`'s finite width, the
constraint solver's finite checks in `geom/src/constraints/points.ts`, clock sync's `Number.isFinite(timestamp)`).
Estimated cost under 1% of a frame, unlike blits, whose checks sat in per-sample math. Not benchmarked: the test would
be a branch stripping those ~15, benched against `main` on one fleet node. Mike hasn't asked for it.

**Done (2026-12-08):** an agent went through the 375 shape checks scour added (`typeof`, `Array.isArray`,
`instanceof`, outside entry points) and removed the 7 that re-tested a declared type (routing, svg, paint, registry);
no published type changed. The rest are union narrowing, optional adapter capabilities, deliberately `unknown`
values, untrusted input, DOM or environment detection, or `catch` narrowing.

- **❓ Borderline keeps, Mike hasn't ruled:** `renderer/src/gpu/webgl/WebGLDevice.ts` checks `getContextAttributes`
  and `getExtension` are functions only for partial GL test stubs (removing them means completing the stubs);
  `renderer/src/meshPaint/surface.ts`' `isValidPatch` re-validates a typed `MeshPatch` deep in the renderer, which is
  entry-point validation in the wrong place.

**Fixed along the way:** onto `b773f8b` reinstalls a node tree when a nested `node_modules` its lockfile installs is
missing (a tree lost `packages/forge/node_modules` and failed forge's typecheck against the root's `@babel/parser` 7).
`prune-tests-2` landed (`00e08cc4ad`).

## Landed, calls not yet acknowledged: selection outline speed, SVG tspan fixes (2026-12-07)

Mike's asks (2026-12-07): blits `passAt` fix + release and the three SVG-import tspan entries; "weaseldraw
selections of paths outline the stroke, which looks really nice but is incredibly slow"; on the two ways to
make a path's first outline fast, "let's do both if both are useful". Then "tidy and land the branches".

`svg-tspan-fixes`, `draw-selection-outline`, `draw-selection-highlight` and `stroke-offset-outline` merged
to `main` through `batch/2026-12-07-selection` (not pushed). What each does is in its commits and
changesets; numbers are in `packages/editing/src/chrome/shapeOutline.bench.runs.jsonl`,
`tests/perf/selection-highlight.runs.jsonl` and `packages/stroke/src/strokeToPath.bench.runs.jsonl`.

- **Visible change:** selected nodes now share one outline that doesn't cross each other's ink (the solid
  outline is the ink dilated on the GPU; a dashed or non-`outer` outline still traces).
- **❓ Zoom:** zoom re-measures each selected path's handle box per scale (~2 ms/path); reusing across scales
  moves the box under a pixel. Mike hasn't ruled.
- **Unused export:** `trianglesToPath` (stroke) stays public, but nothing in the repo calls it now.
- **❓ D88 overturned (2026-12-07):** scour D88 had a nested `baseline-shift="baseline"` inside a `super`
  return to the baseline. `9e15383ab7` reverses it: SVG measures a tspan's shift from its parent's shifted
  baseline, so it stays raised, dropping only super's size. D88's changeset was rewritten to match.

## Pushed, calls not yet acknowledged: four picks from the TODO queue (2026-12-05 night)

Mike, 2026-12-05: "push. what should we pick up next?", then, of the four offered: "do 1 and 2, two agents, and
pick up the other two inline". The four: the three Diagram JSON round-trip entries, three quick fixes (clock
`rates?: never`, the LabLoupe F2 test, WebGPU's straight-alpha atlas), kernel3d's missing `IconName` types, and
GitHub CI's red `test:browser` step.

All merged to `main` through `batch/2026-12-06-picks`, whose `test:batch` passed on `889a781e6d`, and on
`origin/main` by 2026-12-06 (skulkr's scour pushes carried `4f6ac8b292`, a merge of `main` into the batch that
the fleet never ran).
- **❓ Diagram JSON calls awaiting Mike:** new optional graph-page `type`; new `embeds` list (`PageEmbed`), each
  naming its container rather than sitting in `members`; format version 3 (v2 still opens, cross-page connector
  points now measured from the `from` page); a nested plot or sequence imports into a group of its own
  (`<embed id>/group`). `type`/`embeds` changesets are `minor`.
- **CI's browser step:** four tests fixed from run 47599313867's log, unconfirmed until a push runs CI.
  `tileBake` still differs at seams on CI only, unread; the TODO entry ("GitHub CI's `test:browser` step") holds
  what is left. CI now uploads `browser-failure-screenshots` on failure: read those after the next push.
- **New check:** `check:icon-types` (postbuild, ci.yml) fails a package whose built `.d.ts` miss an `IconName`
  entry. astv's `kernel3dIconNames.ts` workaround can go once a release carries the fix.
- **Left open, no entry yet:** a container sized to its members doesn't count an embed, so a nested plot can
  reopen outside it; the atlas decode doesn't set `colorSpaceConversion: 'none'`.

## Pushed 2026-12-05, calls not yet acknowledged: eight new TODO entries (2026-12-04 evening)

Mike, 2026-12-04: "anything we can pick up? favor newer additions to the queue", then, of the eight newest entries
listed back to him: "take all of those".

All eight are on local `main`, one commit and changeset each: the red SMIL repeat test, the fade seek, stagger start
offsets, the HUD menu redraw, Prefs rail runs, the labkit surface resize, routing's shadow-root reads, and the
`BandEditor` split. `test:batch` passed on `451d513673` (2026-12-04). Pushed 2026-12-05 at Mike's "push"; the calls were shown to him
that day without a reply. Delete this section once he has read the calls below.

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

All four phases are on `origin/main`: phase 3 green on `c12680a865`, phase 4 on `fb71f0104e`. What stayed in draw,
and why, is in `docs/retained.md`. Raise with Mike: path-tools `usePathEditMode` breaks (major changeset); 3e renamed
color actions (`color.swapFocus`, `color.toggleNone`); 3b renamed `record.*` ids to `replay.record`/`replay.play`;
`@weasel-js/replay` needs seeding on npm (my naming call); unmounting `useModeMachine` now leaves the machine in its
mode (StrictMode fix, `bfaa5aa918`). Delete this section once he has.

**Load rules Mike restated 2026-12-04, hard:** no test, typecheck or build runs on this machine; at most two agents at
once, asking before more than one; `npm install` always takes `--ignore-scripts`.

## Open from the animation import (2026-12-03)

Lottie import, the SMIL and CSS gaps, and the external review are merged. What's left is in `docs/TODO.md`
"Animation import", plus one ruling for Mike:

- **❓ Where curve tangents live.** This blocks SMIL `animateMotion` and Lottie's curved positions (blits TODO "Keys
  on a vector channel travel a curve", `[maintainer]`). My recommendation is blits' keys patch. Until then, Lottie
  imports positions as straight lines and warns.
- **🧨 Self-authorized by the SMIL agent:** a clip can say "never ends" (`duration: null`, a window `[in, null]`),
  `f1956d2330`. Revert that commit to undo it.

## In flight (2026-11-30)

- **Fleet runs with alpo links: designed, not built.** Mike asked (2026-12-02) "is there something we could do to alpo
  and/or onto so it facilitated fleet runs with local links?" Pitch, unanswered: onto gains companion repos on a job
  (`--with blits=<checkout>`, synced like the main tree, `ONTO_TREE_BLITS` on the node); alpo gains a node-side step
  that runs `alpo link <lib> --from $ONTO_TREE_<LIB>` and builds the library; weasel's `test:fleet` passes the links
  through. A linked run checks a branch and never gates a merge.

- **The kit's loupe is on `LensOverlay`, merged in batch `batch/2026-11-30-loupe` (2026-11-30).** Left:
  - Task 12's outside consumers are moved on unpushed `loupe-on-lens` branches (2026-11-30): agnew `bcc2e06`
    (`ArtLoupe.tsx` gone; the canvas sits in a `<LensRegion>`) and transom `d98de34` (`ImageLoupe` on `<LiteLoupe>`, its
    smooth and vector modes as a `LensSource` of its own, since `LiteLoupe` has no `render`). Both typecheck against
    `main`; neither has a loupe test. They merge once a weasel release carries the loupe, after a look in a browser.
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

- Every checkout needs core rebuilt (`npm run build -w @weasel-js/core`) before `dev:forge` loads: the capture
  endpoint imports `@weasel-js/core/json` from core's `dist`.
- onto keeps one tree per repository per node, so parallel arcs want their own nodes, and a full
  `npm run test:fleet` queues behind an arc testing on the same node.
- Run a subagent controller from outside a worktree: a session inside one locks every subagent to it.
- Two sibling worktrees (`fix-keys`, `fix-overlay-theme`, 2026-11-07) ended up holding each other's uncommitted
  tracked edits, new files excluded, while both ran `onto do` jobs; the cause is unknown. Give parallel agents in
  sibling worktrees a brief that forbids `git stash`, and diff any leftover files against the merge before removing a
  tree.
- Two commits in agent batch 7 do not build alone (5b7d0acfe, 11e2b7d6f); the merge's tree is the gated one.

## Not seen in a browser

Passed its tests and was never looked at by a person. Delete a line when someone has.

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
  `--wzl-info`; Badge `warn` on `--wzl-warning`. `tests/visual/panel-stances.spec.ts` was migrated but not run.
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
- ui: flat buttons; the bevels under `win9xTheme` and `platinumTheme`; "None" on a nested paint; the bar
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
