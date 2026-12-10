# editing.actions.move_4 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered move initialization, layout drop and exit planning, reflow transitions, and translation.

## A failed move start leaves earlier behavior state active

Medium severity. Confirmed by source inspection in `packages/editing/src/actions/move/session.ts:166`. Behaviors start sequentially before the action has returned a handle. If one behavior starts a timer or acquires a preview resource and a later behavior throws, the start exits without canceling or settling those already started. The dispatcher logs the error, but has no move handle to end. A failed start should clean up behavior state established before the exception.

## Source reflow skips pose changes with unchanged descriptor bounds

Low severity. Confirmed by source inspection in `packages/editing/src/actions/move/layout/dropPass.ts:99`. On a cross-container drop the source layout can return a new pose for a remaining sibling. The reflow discards it if the descriptor's four bounds fields match. A strategy that rotates a square sibling in place can return different rotation with the same box fields, so the source preview and commit omit the change. Compare the pose with the strategy's actual current pose before discarding it.
