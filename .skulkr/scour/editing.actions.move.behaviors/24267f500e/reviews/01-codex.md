# editing.actions.move_1 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered drag preview and commit, clamp geometry, layout and page drops, reparenting, snap-back, and dwell snapping.

## A rejected pointer sample still reaches drop resolution

Low severity. Confirmed by source inspection in `packages/editing/src/actions/move/action.ts:84`. The action replaces its last pointer before validating the release frame. When a release carries a non-finite world point, `finiteFrame` preserves the last valid delta, but `commitMove` still passes the rejected point to drop behaviors as their release pointer. This can make a page or container drop disagree with the last valid preview or send invalid coordinates to the consumer's target resolver. The pointer and delta supplied for commit should come from the same accepted frame.
