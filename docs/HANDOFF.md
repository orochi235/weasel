# Handoff: the live-lens test that fails on teitou

Written 2026-12-30, about 20:15. Delete this section when the fix is on `main`. A separate handoff, below, is still open.

**The request, word for word** (2026-12-30, evening): "yes, fix the live lens test on teitou. also fix studio's disk
problems". Studio is done; the Go cache behind it is a task of its own in `~/src/onto/docs/TODO.md` ("Go's build cache").

**The number it moves:** failures of `packages/forge/src/shell/loupe/live.browser.test.tsx`, test "backs a copy of an
isolated story with the compared mode's background, not the lab's", on teitou. It failed 6 of 6 there on each of two
versions of `watchContent.ts` (so `31de76ebe8` did not cause it), with "no copy yet", and passed on msb-uai in a promotion.

**Known, from reading the code:**

- The test waits only for `.fg-frame-host` to have a width, takes its center once, and attaches the source.
  `liveSource.ts`'s `measure` posts nothing when `trialAt` finds no host there, and then watches no element, so nothing
  measures again. The app re-measures through `useLensRemeasure` in `ForgeLoupe.tsx`; the test does not.
- Not the cause: `data-pending`. `trialAt` skips a pending host, but a framed story's flag is on its iframe.

**Read on teitou, 2026-12-30** (the same at attach, 300 ms, and 900 ms, so it is no race): the story's host is 158 px wide
from x = 381 to 539, inside `.fg-live-test-host`, which is only 400 px wide. The test aims at the host's center, x = 460.
What lies there is a plain `div`, then `body`: the host is not hit, most likely because it is clipped there. The lens
says "Nothing under the reticle", which is right for that point.

**Next:**

1. Find what puts the host that far right on teitou. Branch `fix/live-lens-teitou`, in `.worktrees/live-lens`, holds one WIP
   commit that logs those `DIAG` lines. Run it on msb-uai too and compare. Untested candidate: classic scrollbars, which
   macOS shows with a mouse attached, taking width from the lab's panes.
2. If the lab only lacks room at 400 px, give the test's host enough width for its panes, clear of the slot fixed at
   x = 520, and have the test check that its aim hits the host. If the lab lays out wrongly on teitou, fix that instead.
3. Drop the WIP commit. The fix is done when the test passes repeatedly on teitou:

       onto do --only teitou --task live-lens-check --kind test --expect 1m --about "the isolated live-lens test, which failed only on teitou" -- npx vitest run --project=browser packages/forge/src/shell/loupe/live.browser.test.tsx

   The fleet holds browser work off teitou while someone is using it.

**Also open:** `main` holds `7d246c08bc` (TypeDoc categories) and `31de76ebe8` (the Text Tool story's resize loop), not
pushed. No promotion had tested them when this was written; read `~/.config/onto/promote/weasel-bc15336f.json`, and the
`.log` beside it. The live-lens test can turn one red if it is placed on teitou.

---

# Handoff: the five blits-backed entries, the reset button, and parallel lanes

Written 2026-12-27, evening. Delete this file when the work below has merged.

## The request, word for word

> let's make the requisite blits changes for all 5, along with the reset button. any others that you can do in parallel,
> let's do

(2026-12-27, answering a count of which TODO entries need nothing from Mike.) It is filed in kouhai as
**t-1584 #blits-five-and-reset**: tell Mike in one line that it was filed, and `settle` it when done.

**The number it moves:** open TODO entries, read with
`cat docs/TODO.md docs/PERF.md | grep -cE '^- \*\*\(P[0-9.]+\)'`. The report leads with it, before and after.

The five are the entries tagged clock D42, animator.timeline D45, labkit.clock.transport D51, animator.rig D9, and
svg.cssAnimation D53 in `docs/TODO.md`. Only the first three needed blits, and Mike has been told so.

## Where each piece is

| Work | Where | State |
|---|---|---|
| blits: history length, remap stretches, frame catch-up | blits `main`, local | merged with its suite, typecheck, and lint green; not pushed, not released |
| D9, composite pause and rate | `.worktrees/animator-five` | done, entry retired on the branch; animator's suite and typecheck green; ready for the batch |
| Reset button hidden at its default (P1.5) | `.worktrees/reset-at-default` | done, entry retired on the branch; ready for the batch, with the notes below |
| Five geom entries (length table, `ringsOf`, `meshLocator`, pin warp, earcut) | `.worktrees/geom-warp-lane` | done, all five entries retired on the branch; ready for the batch, with the notes below |
| D53, keyed clip weight | `.worktrees/animator-five` | done, entry retired on the branch; ready for the batch, see "D53: what was built" |
| D42, D45, D51 | nowhere yet | need the blits link to write, and a blits release to merge |
| `next-lanes` | `.worktrees/next-lanes` | finished earlier, retires two entries, waits for the next batch |

**On `reset-at-default`, ready for the batch and for the report:**

- Its tests (jsdom and Chromium), root typecheck, and `typecheck:packages` for prefs, ui, labkit, and forge are green on its tip.
- A group heading's reset that goes disabled now hands focus to a control in its group. A disabled reset keeps
  `tabindex="-1"`, because Chromium drops focus the moment `tabindex` goes, so a mouse click can now focus one.
- The forge `Bar` story is covered by a jsdom test of its prop rows. Nobody has looked at it in a browser.
- A field that starts auto and is pinned keeps its reset at its default value, since the reset is the way back to auto.
- `check:unnameable` was not run; the batch's postbuild covers it.

**When `prefs-lineage` lands after it** (it is not in `main`, and conflicts there in 15 files already). Unbuilt; move this
note to wherever that branch is tracked before deleting this file:

- `packages/prefs/src/store.ts`: take `prefs-lineage`'s side of this branch's lines, dropping the `sameLeafValue` import, the
  inline `isAtReset`, and `heldAtReset`.
- `packages/prefs/src/storeResets.ts` shows **no conflict** and still needs the edit, or the comparison goes back to strict:
  add `heldAtReset(leaf, held, unset)`, which is `deepEqual(held, unset)` where either is a pref scope and
  `sameLeafValue(leaf, held, unset)` otherwise, and end `areAtReset` with
  `return auto === prefStartsAuto(leaf) && (auto || heldAtReset(leaf, now.held.get(path), unsetHeldOf(source, leaf)));`
- `packages/ui/src/components/Properties/ResetControl.tsx`: its signature, with `label`, over this branch's
  `const own = useRef<HTMLSpanElement>(null);`; this branch's `tabIndex={disabled ? -1 : 0}` with its `aria-label`.
- Its resets at a named option (`at`, in `scopeReset.ts`) still compare strictly, so a respelled color offers one.

**On `geom-warp-lane`, for the batch and the report:**

- The earcut change is breaking, with a `major` changeset: `pinWarpMap`, `pinWarpSolve`, `pinWarpMesh`, the ARAP solver
  exports, `applyPathWarp`, and `pathWarpMap` move from `@weasel-js/geom/warp` to `/warp/pins`. segmento imports pin warps
  from the old path, so it changes when it upgrades.
- Not run: the `node-headless` and `prefs-kernel-app` consumers, and the bundle smoke script it edited. The batch's
  postbuild run should cover them. Nobody has opened the solver lab demo.
- Slower, and kept as the price of not folding or jumping: a disc's pin-warp frame by about 0.8 ms (2.4 to 3.2), and points
  off a star's shape by 32 to 48%. Points off a disc or a bar S got 3 to 6 times faster.
- It reverses an earlier ruling: a closed run's closing edge counts as a segment, so a test that expected 3 expects 4. The
  round-49 line in `docs/unruled.md` says so.

The brief, to reuse for new lanes, is
`~/.claude-msb/handoff/weasel-lane-brief.md`. `onto do` refuses a launch with no `--task <name>`.

D9 was not benchmarked, and its new tests were not run against the old code.

## blits: what was built

The reasoning is in blits' `docs/decisions.md` and `CHANGELOG.md`. **Do not push or publish it**: the next release has
Breaking entries, so its level and its time are Mike's.

- `Transport.historyMs` / `Mix.historyMs`, settable. `history.ms` on the shared options object reads it live.
- `remapStretches(remap, duration)` in `src/values/motion/easing/stretches.ts`.
- `catchUp: 'frames'` on a voice, mix, or transport (`src/engine/fold/catch-up.ts`). This replaces what the TODO entry
  proposed (a transport reporting or following its subjects): a wrapper can make its subjects as it goes, so following
  them by name cannot work, while the frames are on the transport whoever reads. Signals are still read at the frame
  that reads.

## The weasel side of D42, D45, and D51

weasel pins blits from npm, so write these against `alpo link blits`; they merge only once a release carries the three. Libraries take it as a peer `^x.y` with an exact
devDependency, so the ranges rise with the release.

- **D42**, `packages/clock/src/clock.ts` and `history.ts` (`keepFor`): set `historyMs` whenever the span grows and
  `spec.keep` was not given (duration, loop, `declare`, override). The `grew` cases in `clockMix.test.ts` then need an
  explicit `keep`.
- **D45**, `packages/animator/src/timeline/nestedClock.ts`: split `forwardRuns` and `passRun` on `remapStretches`, and
  place each event by its own stretch. `passRun` answers one run today; its callers are `booking.ts`,
  `bookingPasses.ts`, `fireEvents.ts`, and `crossings.ts`.
- **D51**: carry `catchUp` through `@weasel-js/clock`'s `openTransport`, and have labkit's trial clocks open with
  `'frames'`. `packages/labkit/src/clock/heldMix.ts` replays a run with its subjects followed for the same reason, so
  see whether that machinery can go.

## D53: what was built

`SampledTrack.weight` and `ClipSampledTrack.weight` take keyframes (`timeline/trackHolds.ts`, `clip.ts`, `clipShape.ts`).
svg lays an animation out twice, once for its values and once for its weights, and pairs the two (`smil/weighed.ts`);
`cssAnimation/cssMix.ts` decides where a CSS animation may take up what is beneath it.

Decided on the way, and for the report:

- **A weight is held to 0..1**, by weasel's fold and by blits' `layered`, so an easing that overshoots stops at either end.
  The import warns of it. Following it exactly needs a blits change (a `replace` member that extrapolates), not made.
- What blends: numbers, pairs, lists, dash patterns, colors of one alpha, and transforms whose layers are all the same list
  of functions with no matrix. Anything else keeps the element's static value and now warns, where CSS said nothing before.
- SMIL's to-animations use it except on a path, a dash pattern, or an `<animateMotion>`.
- The CSS, SMIL, and Lottie writers skip a track whose weight is keyed, with a warning. The CSS and SMIL ones also now warn
  of any other weight, which they wrote whole in silence.
- `ClipSampledTrack.weight` gaining a list is a wider type a reader has to handle; its changeset is `minor` and says so.

Run on the fleet: every animator, svg, and lottie unit and property test, the root typecheck, and `typecheck:packages` for
the three, all on the branch's tip; and the CSS and SMIL imports against Chromium, one type-only commit earlier. All green.
Property tests are off unless `WEASEL_PBT=1` is set, and a package other than core runs under `--project=weasel-ui`.
No benchmark was run.

## After that

Keep two agents going at most on further `[agent]` entries, away from skulkr's areas (then: ui Bar, forge, diagram
`effect.chart`, svg, hud, labkit `loupe.lite`, renderer) and from the `prefs-lineage` branch. Candidates: kernel3d
shear, quantity's scoped offsets, core history (`History.batch`), clipboard paste runs, theme D21, tiles.

Then merge every ready branch into one `batch/<date>` branch, preflight with
`npm run test:fleet -- HEAD --since <green sha>`, run `npm run test:batch` once, and fast-forward `main`. Nothing is
pushed without Mike's word.

This machine was at a load average near 275 all evening: tests, typechecks, and builds go to the fleet, and only eslint
or biome on named files runs here.
