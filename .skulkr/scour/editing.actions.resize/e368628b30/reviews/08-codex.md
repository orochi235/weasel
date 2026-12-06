# editing.actions.resize — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered resize start and commit, aspect and minimum constraints, geometry projection, held descendants, and repeat.

## A corner drag drops aspect locking on small positive extents

Low severity. Confirmed by source inspection in `packages/editing/src/actions/resize/aspect.ts:25`. The diagonal constraint treats any extent below a fixed world-unit epsilon as zero. The edge-based aspect adjustment then leaves corner drags alone. A shape with positive extents below that threshold can still have a visible resize handle at sufficient zoom, but a constrained corner drag can change its aspect ratio. The degeneracy check needs to distinguish zero area from a merely small box.

## A failed resize start can leave an earlier constraint running

Medium severity. Confirmed by source inspection in `packages/editing/src/actions/resize/session.ts:206`. If a later constraint throws from its start callback, an earlier constraint that acquired gesture state receives neither cancel nor settle. The exception occurs before the dispatcher has a resize handle to close. Unwind the started constraints when initialization fails.
