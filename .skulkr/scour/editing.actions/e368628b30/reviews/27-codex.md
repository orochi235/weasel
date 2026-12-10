# editing.actions — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered alignment and distribution, selection, clone and clipboard actions, grouping and ordering, and transform commits and replay.

## Equal-gap distribution can move a different box on each invocation

Medium severity. Confirmed by tracing `packages/editing/src/actions/distribute/plan.ts:47`. For three boxes starting at 0, 1, and 2 with widths 100, 10, and 10, the planner computes a gap of -54. It leaves the outer starts at 0 and 2 and moves the middle box to 46, past the original rightmost start. The next invocation sorts by start again, chooses different extremes, and moves the box at 2 to 68. This violates the documented repeat behavior and makes the editing command continue rearranging an overlapping selection. The plan needs a stable rule for inputs whose shared gap cannot preserve order.
