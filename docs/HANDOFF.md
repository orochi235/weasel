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
svg.cssAnimation D53 in `docs/TODO.md`. **Only the first three need blits.** D9 and D53 are changes in animator alone:
blits' owners already combine rate and pause, and its weights already take a signal. Mike has not been told this in a
final report yet.

## Where each piece is

| Work | Where | State |
|---|---|---|
| blits: history length, remap stretches, frame catch-up | `~/src/blits/.worktrees/weasel-five`, branch `weasel-five` | written and committed; a second suite run and typecheck went out |
| Reset button hidden at its default (P1.5) | `.worktrees/reset-at-default` | an agent was finishing it |
| Five geom entries (length table, `ringsOf`, `meshLocator`, pin warp, earcut) | `.worktrees/geom-warp-lane` | an agent was partway through |
| Composite pause and rate (D9), keyed clip weight (D53) | `.worktrees/animator-five` | worktree made, nothing written |
| `next-lanes` | `.worktrees/next-lanes` | finished earlier, retires two entries, waits for the next batch |

The agents belong to the session that started them and may end with it. Their worktrees keep what they wrote: read
`git status` and `git log main..<branch>` there before deciding what is left. Their brief, to reuse for new lanes, is
`~/.claude-msb/handoff/weasel-lane-brief.md`.

## blits: first thing to check

The first suite run failed nine tests, all since fixed in a commit but **not yet seen passing**. The logs of the second
run are `blits-test2.log` and `blits-tc2.log` in `/private/tmp/claude-501/s/286178001224/scratchpad/`. If they are gone:

```
cd ~/src/blits/.worktrees/weasel-five
onto test -branch weasel-five > <log> 2>&1
onto do -task <new name> -kind typecheck -expect 3m -env ALPO=npm -- sh -c 'npm run typecheck && npm run lint' > <log> 2>&1
```

`onto do` refuses without `-task`, and a piped `echo` hides that refusal's exit code. Green, squash the `WIP` and `fixup`
commits into three (one per change) and merge to blits `main` locally. **Do not push or publish**: the next release has
Breaking entries, so its level and its time are Mike's.

What was built, with the reasoning in blits' `docs/decisions.md` and `CHANGELOG.md`:

- `Transport.historyMs` / `Mix.historyMs`, settable. `history.ms` on the shared options object reads it live.
- `remapStretches(remap, duration)` in `src/values/motion/easing/stretches.ts`.
- `catchUp: 'frames'` on a voice, mix, or transport (`src/engine/fold/catch-up.ts`). This replaces what the TODO entry
  proposed (a transport reporting or following its subjects): a wrapper can make its subjects as it goes, so following
  them by name cannot work, while the frames are on the transport whoever reads. Signals are still read at the frame
  that reads.

## The weasel side, once blits is merged

weasel reads blits through the alpo link, or from npm once released. Libraries take it as a peer `^x.y` with an exact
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

## animator: the designs, which need no blits

**D9.** Give `ActiveAnimation` an inherited pause and scale beside its own. `rateOf` (`engine/schedule.ts`) and the
scale in `engine/frame.ts` combine both; `timeScale()`, `isPaused()`, and `liveRows` keep reporting its own. `onRate`
hands on the combined pause and scale, so a nested composite passes the product down. `stagger.ts` and `loop.ts` set
only the inherited part, through a new call on the supervisor that reaches a child by its id. Three places read the own
values today and need the combined ones: `loop.ts`'s `startPass`, which skips pacing at scale 1; `timeline/entry.ts`'s
`revive`, whose fresh row would drop what it inherited; and `createTimeline.ts`'s `advancing`, `playsBackward`, and
`rearm`. Runs handed to the compositor follow `onRate` in `engine/handoff/run.ts`.

**D53.** Give `SampledTrack` and `ClipSampledTrack` a keyed weight, evaluated into the `weight: () => number` they
already take, then use it in svg's CSS import (keyframes with no 0% or 100%) and for SMIL to-animations (`smil.ts`).
skulkr fix runs were in `packages/svg`, so check `skulkr` before editing there.

## After that

Keep two agents going at most on further `[agent]` entries, away from skulkr's areas (then: ui Bar, forge, diagram
`effect.chart`, svg, hud, labkit `loupe.lite`, renderer) and from the `prefs-lineage` branch. Candidates: kernel3d
shear, quantity's scoped offsets, core history (`History.batch`), clipboard paste runs, theme D21, tiles.

Then merge every ready branch into one `batch/<date>` branch, preflight with
`npm run test:fleet -- HEAD --since <green sha>`, run `npm run test:batch` once, and fast-forward `main`. Nothing is
pushed without Mike's word.

This machine was at a load average near 275 all evening: tests, typechecks, and builds go to the fleet, and only eslint
or biome on named files runs here.
