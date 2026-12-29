# Handoff: clock, timeline, and held clocks on the next blits

Written 2026-12-27, late evening, on `blits-three`. It replaces the copy of this file on `main`, which is out of date.
Delete it when the work below has merged.

## The request, word for word

> let's make the requisite blits changes for all 5, along with the reset button. any others that you can do in parallel,
> let's do

(2026-12-27.) It is kouhai **t-1584 #blits-five-and-reset**: `settle` it once the three entries below are done.
The rest of the request is on `main`, with hand batch 39.

**The number it moves:** open TODO entries, `cat docs/TODO.md docs/PERF.md | grep -cE '^- \*\*\(P[0-9.]+\)'`. Lead the
report with it. This branch retires three (clock D42, animator.timeline D45, labkit.clock.transport D51).

## Where each piece is

| Work | Where | State |
|---|---|---|
| D9, D53, the reset button, the geom entries, `next-lanes`, and the fractional-offset freeze | `main` | landed with hand batch 39 (2026-12-27), its full batch run green at `12416848e1`; not pushed |
| D45, and event times under an eased remap | `blits-three` | done: every clock and animator test green with property tests on, 40 of the 45 new ones red on the old code |
| D42 | `blits-three` | done, green in the same run |
| D51 | `blits-three` | done (2026-12-28): the cause and the two fixes are below |

`blits-three` has `main` merged in as of `9559cf2e49`, without conflicts, and the clock, labkit clock, and animator tests pass since (2,068, 2026-12-29). It lands only
after a blits release: it uses `remapStretches`, `historyMs`, `CatchUp`, and `KeyLerps`. **The release is Mike's**, level and time. Then
raise every `@msb235/blits` range and pin (`grep -rn '"@msb235/blits"' --include=package.json packages`).

## D51's stray frame, fixed 2026-12-28

- **Cause:** `openTransport` checked that a mix follows its transport by seeking to 1 ms and back. Under `seek: 'jump'` the tape keeps a
  jump ahead and plays it again as the clock runs on, which blits means it to (`test/seek-jump.test.ts`).
- **weasel** (`061e266c33`): the check compares the mix's time with the transport's before and after the first sync, and seeks nowhere.
- **blits** (`018f797e0` on its `main`, not pushed): a real scrub ahead and back left the same frame, partway through a sync, so
  `'frames'` now skips a frame that the sync which began it went on past. The agent's call, in blits' `docs/decisions.md`.
- `a97630bc4e` tests the scrub, and needs that blits. The release the branch waits on must hold it.

**Next:** the blits release (Mike's), then the ranges and pins, then merge `main` in: the branch was 595 commits behind on 2026-12-28.
The worktree `.worktrees/blits-three` was deleted that night, by what is not known; the branch is checked out in `~/src/weasel-blits-test`.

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
writes a link. So test a commit from `~/src/weasel-blits-test`, the branch's checkout, which sits beside `~/src/blits` as onto
needs, and link inside the job. It is on the branch itself now:

```sh
ALPO_BLITS=$HOME/src/blits onto do --task <name> --kind test --expect 4m --timeout 8m --about "<why>" -- bash -c '
  export CI=1; npx alpo link blits --from "$(cd ../blits && pwd)" --for "unreleased API"
  npx vitest run --project=labkit packages/labkit/src/clock; echo RESULT labkit=$?; npx alpo unlink blits'
```

The setup's `@weasel-js/headless` build failure is expected until the release. Remove that checkout with
`git worktree remove` when this is done.

The brief for new lanes is `~/.claude-msb/handoff/weasel-lane-brief.md`. Nothing is pushed.
