# Plan: a quaternion target in animator

**Unbuilt (2026-12-01).** Approved by Mike on 2026-12-01 ("go", choosing the exact version). This is
item 2 under "What is left" in `HANDOFF.md`, and the second arc of the TODO entry "Rebuild animator as
a front end over blits". Delete this file when the arc merges.

**For:** the session that builds it. It assumes you have read the handoff's "Animator over blits"
section: blits is linked through alpo and unreleased, tests run here one file at a time, and
typecheck can't run until blits is released.

**Goal:** a target can declare 4-axis blocks that hold unit quaternions `[x, y, z, w]`. Every path
that moves, holds, stops, or reads such a target composes a block by the Hamilton product, never by
adding the four numbers. **Closes when** a quaternion target's lane plays on blits' `quat()` and the
tests below pass.

## The model

| Plain axis (today) | Rotation block |
|---|---|
| shown = committed + offset | shown = offset ⊗ committed |
| offset of `from` toward `to` = from − to | from ⊗ to⁻¹ |
| an offset at rest is 0 | the identity `[0, 0, 0, 1]` |
| offsets combine: a + b | a ⊗ b |
| a share `w` of an offset: w·a | slerp(identity, a, w) |
| commit `delta`: committed + delta | delta ⊗ committed |
| the inverse of an offset: −a | conj(a) |
| velocities from several sources add | add each source's **angular** velocity ω, convert back once |

An offset multiplies on the left, so it turns in the world frame. Velocities can't be added as
quaternion derivatives (their sum isn't the derivative of any product), but angular velocities in
one frame do add. blits' convention for that conversion, from `quat()`'s docs: q′ = ½ q ⊗ [ω, 0].

## Task 1: one pathway for offset arithmetic (animator, no behavior change)

New `packages/animator/src/engine/offsetMath.ts`. Each function takes the target's `TargetAxes` and
answers according to the table above. Plain axes and `angles` keep today's arithmetic exactly:

- `zeroOffset(axes)` replaces `zeros()` and `new Array(n).fill(0)` wherever the array is an offset.
- `composeOffsets(axes, a, b)` replaces `plus` on offsets.
- `offsetBetween(axes, from, to)` replaces `travel`, and `minus` where `minus` takes one offset from
  another (`withoutOffset(axes, a, b)` = a ⊗ b⁻¹).
- `scaleOffset(axes, a, w)` and `scaleOffsetBy(axes, a, ws)` (one weight an axis, from a block's
  first axis) replace `times`.
- `applyOffset(axes, committed, delta)` is what `absorb` and every `from(plus(committed, …))` reads.

Move `travel`, `plus`, `minus`, and `times` out of `offsets.ts` into it, and point every caller at it:
`offsets.ts`, `offsetPhysics.ts`, `offsetTween.ts`, `springVoices.ts`, `holds.ts`, `carried.ts`,
`handoff/start.ts`, and `timeline/targetStops.ts`. **One pathway per decision**: no caller keeps its
own `+` on offsets. Pure velocities stay on `plus` until Task 6.

Check: every animator file touching these runs green unchanged (grep the callers' test files),
one at a time here with `--maxWorkers=1`. Commit.

## Task 2: `rotations` on `TargetAxes`, and the quaternion arithmetic

- `target.ts`: `rotations?: readonly number[]`, the first axis of each block. Validate it in
  `createTarget`: every block fits in `count`, blocks don't overlap each other or `angles`, and
  `axesFor` throws on a block that isn't unit length within 1e-6. Name the rule in the docstring:
  `q` and `−q` are the same rotation, so a target may show either.
- `offsetMath.ts` handles blocks using `@weasel-js/geom/3d`'s `quatMultiply`, `quatConjugate`, and
  `quatSlerp`. Its slerp normalizes and takes the short arc, which is what an offset's share needs.
  Pass the arguments in the order `quatMultiply(a, b)` = "a after b" requires.
- Unit tests in `offsetMath.test.ts`: compose then undo is the identity; `applyOffset(committed,
  offsetBetween(from, to))` with `committed = to` gives `from`; a share of 0 and of 1; a block
  beside plain axes and angle axes, each untouched by the others' arithmetic.

## Task 3: lanes play a block on `quat()` (blits, then animator)

A lane is one `vec` channel `v`, and `vec([...])` takes only one-number channels. **Fix at the
source:** let blits' `vec(axes)` take any channel of fixed width, so `vec([sum(), quat(), angle()])`
is a 6-axis channel whose axes 1–4 compose as a quaternion. Animator's `Reader`, patches, `pull`, and
`velocity(key, { channel: 'v' })` then keep their one flat array.

In blits (`~/src/blits/.worktrees/replaces-velocity`, `src/channels.ts` `vecEach`):

1. A member's width is `axesOf(member)`. `merge`, `scale`, `fold`, and `lerp` hand each member its
   own slice. `perAxis` (read by `inner(channel, a)`) maps an axis back to its member and offset.
2. Motions: a spring, tween, or glide on a `vec` already runs axis by axis. A member with a
   `spaceOf` (quat's `SPHERE`) moves as a whole in that space instead (`cue.ts:226` reads the
   space). **This is the part to spike first**: if axis-by-axis motion is wired too deep in
   `motions.ts` to split by member, stop and bring Mike the alternative (a lane kit with `v` plus
   one `quat()` channel per block, with lanes copying the channels into one flat `cols` per frame).
3. `replaces` sums velocities axis by axis (a recorded ruling). For a quat member it must sum
   angular velocities instead (the model above): convert, add, convert back.
4. `role(vec([..., quat(), ...]))` folds a quat member as a whole, as `role(quat())` does.
5. Tests beside `vec`'s: a mixed vec's merge, scale, and fold against the members run alone; a
   spring and a tween on one, staying unit length; `role` over one; `replaces` on one. Bench `pull`
   over a 9-axis vec with and without a quat member, and record it beside
   `bench/runs/2026-11-21-fold-sites.txt`. A plain `vec` must not slow past noise.

Rebuild blits' `dist` on the fleet, as the handoff says.

In animator, `lanes.ts`:

- A lane is keyed by its axis count, angles, and rotations (`angleKey` grows into a key over both).
  `createLaneMix(axes, angles, rotations)` builds `vec` from `sum()`, `angle({ turn: 2π })`, and
  `quat()` members. The join check names rotations too.
- `codec.ts` `TweenStart`/`SpringStart`/`PathStart` take `rotations` like `angles`.
  `codecVoice.ts` seeds a shared subject's slot with `zeroOffset`, not zeros. `springVoices.ts`
  and `offsetTween.ts` pass `rotations` through. A tween's `to` is `zeroOffset(axes)`.
- Test (`codec.rotations.test.ts`, beside `codec.angles.test.ts`): a tween from a quarter turn to
  the identity passes an eighth turn at the halfway point, staying unit length; two voices on one
  subject compose in cue order; a subject with rotations is kept apart from a plain one with as
  many axes; a voice whose rotations differ from its subject's throws.

## Task 4: what a target shows (`target.ts`, `table.ts`)

`addMoves`/`addMoving` add `slot`, `adjust`, `beside`, and each `behind` move axis by axis into
`out`. For a target with rotations, they compose into `out` instead: per block,
out = beside ⊗ adjust ⊗ slot ⊗ moves ⊗ out, with each `behind` move scaled by `showing(...)`
through `scaleOffset`. `adjust` and `bump`/`bumpBehind`/`seat` compose through Task 1's functions
rather than `+=`. `readTarget`'s `axes.add` fast path is skipped for a target with rotations:
`add` is defined as axis-by-axis addition.

**Keep the hot path flat:** branch once on `axes.rotations` at the top of each function. A target
without rotations runs exactly today's loops. Measure `tests/perf/target-reads` before and after on
one node (`--kind bench`) once blits is released; until then, here, and say so.

`table.ts` `fill` does the same for a table's rows: one branch at the table level, since every row
shares its axes.

Tests: a spring and a tween on a quaternion target, read mid-flight, stay unit length and on the
great circle between `from` and `to`; two animations started on one target compose in start order;
a redirected spring keeps its velocity; `readInto` agrees with `read`; a table of quaternion rows
agrees with single targets.

## Task 5: holds on a block (`holdStore.ts`, `holds.ts`, `holdRows.ts`)

- `holdRole` builds its `vec` with a `quat()` member for each block (Task 3, step 4), so a block's
  holds slerp by weight as alternatives. `createHoldStore` takes `rotations` beside `angles`.
- A hold's distance from the committed value is `value ⊗ committed⁻¹` on a block, not
  `value − committed`. `delta` holds that offset, and `heldAxes` applies it with `applyOffset`.
- `cover` stays one number an axis; every axis of a block carries the block's weight. A hold whose
  `axes` cover only part of a block throws in `coverOf`: half a quaternion means nothing.
- `settle` in `holds.ts` (the release that commits) uses `withoutOffset` and `offsetBetween`
  instead of `−` and `/`. On a block, "what this hold added" is `all ⊗ rest⁻¹`, and dividing by
  `1 − rest.total` becomes scaling by `1 / (1 − rest.total)` through `scaleOffset`.
- Tests (`holds.rotations.test.ts`): one hold at weight ½ shows halfway along the arc; two holds
  meet at their slerped average; releasing with `commit` leaves the shown rotation where it was;
  a partial-block `axes` throws.

## Task 6: velocity, timeline, and the compositor

- `carried.ts` `velocityFor` sums each source's velocity as angular velocity on a block (the model
  above), using the target's reading at the last frame for q. Test: two animations under one key
  hand a spring their combined spin.
- `timeline/targetStops.ts`: on a block, each key takes the sign nearer the key before (flip `q` to
  `−q` where their dot product is negative), as an angle unwraps the short way. Test: keys q, −q
  play as no motion.
- `handoff/eligible.ts` `refusal`: a target with rotations answers "its target turns as a
  quaternion, which the compositor does not animate". An element target has no rotations today, so
  this guards a future one.
- `skeletonAxes.ts` is 2D (one angle per joint) and stays as is. A 3D rig adopting `rotations` is
  kernel3d's work, not this arc's.

## Task 7: docs and handoff

- `target.ts` docstrings for `rotations`; the package README's target section gets one example: a
  `Pose3`-shaped target with `position` as plain axes and `rotation` as a block.
- A changeset, `minor` (new API): "A target can declare quaternion axes (`rotations`), which every
  animation and hold turns along the short arc." Read "Writing a changeset" in `docs/releasing.md`.
- blits gets its own changeset for the mixed-width `vec`.
- TODO: rewrite item 2 of the animator entry to done and fold it out. In `HANDOFF.md`, cross off
  item 2 and point item 3 at the target-reads bench from Task 4. Delete this plan.

## Tests to run here, one at a time (`--maxWorkers=1`)

Every new test above, plus the existing files each task's diff touches: find them with
`grep -rl "<changed export>" packages/animator/src --include='*.test.*'`. The handoff's 53
hold-touching files are the minimum for Task 5. No multi-file run and no `tsc`, since the hook here
refuses both; each commit message says types are unchecked.
