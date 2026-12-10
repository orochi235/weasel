# editing.actions.move_3 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered snapping, move frames, drop candidate traversal, coordinate rebasing, and descendant movement.

## A layout drop can choose a container on a layer the active view does not paint

Medium severity. Confirmed by source inspection in `packages/editing/src/actions/move/layout/container.ts:87`. Candidate traversal reads the entire scene tree and checks the shared child verdict, which filters scene-hidden and locked nodes but has no active-view layer information. If a group has a layout and is visible in the scene but excluded by the active view's layer filter, it remains eligible and can win over a visible container. The drop can move the selection into a layer the user cannot see. Candidate eligibility should respect the active view's layer filter.

## A finite dragged box can produce an infinite drop center

Low severity. Confirmed by source inspection in `packages/editing/src/actions/move/layout/dragged.ts:80`. The selection midpoint adds the minimum and maximum before dividing by two. Same-sign finite endpoints near the upper end of the double range can overflow during their sum even though the midpoint is representable. Layout target resolution then receives an infinite point and can miss the containing layout. Use a midpoint calculation that avoids intermediate overflow.
