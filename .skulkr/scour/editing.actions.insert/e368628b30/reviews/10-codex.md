# editing.actions.insert — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered drag and click placement, snapping and repositioning, shape geometry, preview, commit, replay, and cancellation.

## Drag insertion commits the last move position instead of the release position

Low severity. Confirmed by source inspection in `packages/editing/src/actions/insert/action.ts:123`. The dispatcher passes pointer-up to the end handler without a final move callback. The end handler takes the release's trail but commits the frame from the previous move. If the release position differs from that move, a rectangle or line can land short of, or otherwise away from, where the user released it. The commit should use the valid release position with the same snapping and shape rules as the preview.
