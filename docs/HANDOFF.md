# Handoff: clock, timeline, and held clocks on the next blits

Written 2026-12-27, late evening, on `blits-three`. It replaces the copy of this file on `main`, which is out of date.
Delete it when the work below has merged.

## The request, word for word

> let's make the requisite blits changes for all 5, along with the reset button. any others that you can do in parallel,
> let's do

(2026-12-27.) It is kouhai **t-1584 #blits-five-and-reset**: `settle` it once batch-hand39 is on `main` and the three
entries below are done.

**The number it moves:** open TODO entries, `cat docs/TODO.md docs/PERF.md | grep -cE '^- \*\*\(P[0-9.]+\)'`. Lead the
report with it. This branch retires three (clock D42, animator.timeline D45, labkit.clock.transport D51).

## Where each piece is

| Work | Where | State |
|---|---|---|
| D9, D53, the reset button, the geom entries, `next-lanes` | `batch/2026-12-28-hand39` | the session "Tidy and resume" is landing them; do not touch those branches |
| D45, and event times under an eased remap | `blits-three` | done: every clock and animator test green with property tests on, 40 of the 45 new ones red on the old code |
| D42 | `blits-three` | done, green in the same run |
| D51 | `blits-three` | written, **six labkit tests red**: see below |
| A page freeze booking events at a fractional offset | `booking-fraction`, off `main` | going into batch-hand39, so add no commits to it; the same change is on `blits-three` as `359f2eda68` |

`blits-three` was cut from `batch/2026-12-28-hand39` at `0534de8700`, so it lands after that batch, and only after a blits
release: it uses `remapStretches`, `historyMs`, `CatchUp`, and `KeyLerps`. **The release is Mike's**, level and time. Then
raise every `@msb235/blits` range and pin (`grep -rn '"@msb235/blits"' --include=package.json packages`).

## Next: D51's stray frame, in blits first

`catchUp: 'frames'` steps a subject through a frame its run never stopped at. `openTransport` in
`packages/clock/src/history.ts` checks that a mix follows its transport (`follows`) by seeking to 1 ms and back to 0.
Afterward the transport's frames read `[0]`, but once played on they read `[0, 1, 10, 20, 30]`. A subject read at every
frame then steps `[1, 9, 10, 10]` under `'frames'` and `[10, 10, 10]` under `'exact'`. Measured on the fleet, both by `sync`
and by `runTo`.

- Not known: why the frame comes back. blits' own test "steps on through the frames of the branch a seek back began"
  (`test/catchup.test.ts`) says a seek back should drop the later frames. The clock differs from it by `seek: 'jump'`, by
  frames made by a seek and not a sync, and by the `rebase` after `sync(0)`.
- Start with a blits test: `transport({ history: { ms, tape }, seek: 'jump' })`, `sync(0)`, `rebase()`, `seek(1)`, `seek(0)`,
  then sync on. If it shows the frame, fix blits, since a live clock scrubbed back and played on would step through the
  old pass's frames too. If it does not, the fault is in how the clock drives it.
- The red tests: `heldMixRun.test.ts` (four, whose `live` clock now opens with `'frames'`) and `heldMix.test.tsx` (the two new
  ones, over a mix that only wraps one). All miss by the size of that one split step.

## Decided on the way

The first three are in `docs/unruled.md` or the changesets.

- An event where a remap turns from back to forward does not fire as the clock sets out again; a seek landing there fires it.
- labkit's trial clocks open with `'frames'`. `heldMixRun` stays, opened with `'exact'`: a run that never ends keeps a bounded
  history by an earlier ruling, so a subject first read late still needs a second run. It is not machinery D51 lets go.
- A held clock on a mix that only wraps one keeps its whole run's history, having no other way to go back over it.
- Events under a curve are placed by inverting it, and no longer by even speed across the pass.
- Not benchmarked: `passClock.ts` caches a remap's stretches and event places, as booking reads them every frame.

## Running tests against the unreleased blits

`.onto/tests` sets `CI=1`, which turns alpo's subscription off, and setup's build fails on the unreleased exports before it
writes a link. So test a commit from `~/src/weasel-blits-test`, a detached checkout that sits beside `~/src/blits` as onto
needs, and link inside the job. Move it with `git -C ~/src/weasel-blits-test checkout --detach blits-three`:

```sh
ALPO_BLITS=$HOME/src/blits onto do --task <name> --kind test --expect 4m --timeout 8m --about "<why>" -- bash -c '
  export CI=1; npx alpo link blits --from "$(cd ../blits && pwd)" --for "unreleased API"
  npx vitest run --project=labkit packages/labkit/src/clock; echo RESULT labkit=$?; npx alpo unlink blits'
```

The setup's `@weasel-js/headless` build failure is expected until the release. Remove that checkout with
`git worktree remove` when this is done. The root typecheck's one error on this branch, `lensControls.test.ts`, is fixed in the batch.

The brief for new lanes is `~/.claude-msb/handoff/weasel-lane-brief.md`. Nothing is pushed.
