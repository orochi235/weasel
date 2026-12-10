# editing.actions.move_2 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered the move capture, swap dwell, behavior commit arbitration, geometry projection, and layout and page landing paths.

## Resizing a node during a drop can leave its data geometry at the old size

Medium severity. Confirmed by source inspection in `packages/editing/src/actions/move/commit/geometryData.ts:9`. A layout drop can return a transform with a different width or height, which the drop commit stores. The subsequent geometry projection derives only rotation and center translation from the old and new poses. If a drop changes the size while preserving center and angle, it skips the projection entirely. Nodes that keep geometry in their data can therefore have resized poses with unchanged geometry. The projection needs to reflect the size change or the drop needs to supply the matching geometry write.
