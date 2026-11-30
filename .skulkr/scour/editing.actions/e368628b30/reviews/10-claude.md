# Findings: editing.actions

## A lone rotated node turns about its pose center while the pointer angle, snap pivot and cursor use its drawn-box center
- where: packages/editing/src/actions/rotate/session.ts:181 (captureTurn)
- scenario: select one open path whose ink reaches past its pose box unevenly (an arrowhead marker on one end, or an outside-aligned stroke on an asymmetric shape) and drag the rotation handle. `pivot` is `centerOf(unionAabb(visual))`, the drawn box's center, and it drives `startPointerAngle`, `nextFrame`'s pointer angle, `beginSnap`'s pivot and `rotateCursorAt`. But `useUnionPivot` is `ids.length > 1 && …`, false for one node, so `turnedWorlds` turns it about `origin.center`, its pose-bounds center. The shape drifts against the chrome as it turns, and the angle read from the pointer is measured about a different point from the one the shape spins on. It should turn about the point the pointer orbits, as flip does for uneven ink (`ownPivot` from `boxes.aabb` when `!isNoInkExtents`).
- evidence: read
- severity: low
- fix: packages/editing/src/actions/rotate/session.ts, packages/editing/src/actions/rotate/frame.ts
- size: function
- cause: single-node pivot taken from pose box, chrome pivot from drawn box
- confidence: likely

## `selectFromLasso` aborts the whole lasso when the adapter has no `getSelection`, though its doc says an incapable adapter leaves the lasso to the next behavior
- where: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:56 (selectFromLasso onEnd)
- scenario: a `useLassoTool({ behaviors: [selectFromLasso(), other] })` over an adapter with no `getSelection`: `onEnd` returns `null`, which `reduceBehaviorEnd` takes as an abort, so `other` never gets a turn and `lassoSelectAction`'s default commit does not run either. A missing hit test in the same function returns `undefined` and falls through. One question (this adapter can't serve the behavior) gets two different answers. Both should return `undefined`.
- evidence: read
- severity: low
- size: line
- cause: null (abort) where undefined (defer) was meant
- confidence: likely

## Files read
packages/editing/src/actions/align/action.tsx
packages/editing/src/actions/align/align.ts
packages/editing/src/actions/align/index.ts
packages/editing/src/actions/clipboard/action.ts
packages/editing/src/actions/clone/action.ts
packages/editing/src/actions/clone/behaviors.ts
packages/editing/src/actions/delete/delete.ts
packages/editing/src/actions/derivedBox.ts
packages/editing/src/actions/distribute/action.tsx
packages/editing/src/actions/distribute/distribute.ts
packages/editing/src/actions/distribute/index.ts
packages/editing/src/actions/distribute/plan.ts
packages/editing/src/actions/flip/action.ts
packages/editing/src/actions/flip/helpers.ts
packages/editing/src/actions/group/enterGroup.ts
packages/editing/src/actions/lassoSelect/action.ts
packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts
packages/editing/src/actions/lassoSelect/index.ts
packages/editing/src/actions/lassoSelect/options.ts
packages/editing/src/actions/lockedWrites.ts
packages/editing/src/actions/pathfinder/action.tsx
packages/editing/src/actions/pathfinder/booleanGroupAction.ts
packages/editing/src/actions/pathfinder/keymap.ts
packages/editing/src/actions/reorder/reorder.ts
packages/editing/src/actions/rotate/action.ts
packages/editing/src/actions/rotate/commit.ts
packages/editing/src/actions/rotate/frame.ts
packages/editing/src/actions/rotate/replay.ts
packages/editing/src/actions/rotate/session.ts
packages/editing/src/actions/select/areaSelect.ts
packages/editing/src/actions/select/clearSelection.ts
packages/editing/src/actions/swap/action.ts
packages/editing/src/actions/swap/swapOps.ts
packages/editing/src/actions/transformAgain/action.ts
packages/editing/src/actions/transformAgain/transformSelection.ts

<!-- done: 2 findings, files read: 35 -->
