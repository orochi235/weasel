# Findings: editing.actions.resize

## Shift + edge drag un-mirrors a box stored flipped on the free axis
- where: packages/editing/src/actions/resize/aspect.ts:13 (edgeAspect)
- scenario: a rect mirrored by an earlier drag past its edge is stored with `width < 0`; `box.bounds` (and `drawnStart`, which `outsetBox` keeps flipped) carries that sign. Shift-drag its top or bottom edge: `ratio = origin.width / origin.height` is negative, `width = Math.abs(b.height * ratio)` is positive, so on the first move the free axis goes from negative to positive width. `leafPose` then remaps src (width < 0) to dst (width > 0), which mirrors the content back horizontally, although the user only dragged a vertical edge. The free axis should keep `origin`'s sign (`Math.sign(origin.width) * |…|`; the same for height). `clampToMinSizeKeepingAspect` then copies the wrong sign forward, because its free axis takes `signOf(a.extent)` from the already-unflipped box.
- evidence: read (outsetBox in packages/core/src/core/geometry/inkExtents.ts keeps the sign; clampMinSize.ts and minimum.ts both document boxes stored flipped)
- severity: medium
- fix: packages/editing/src/actions/resize/aspect.ts, packages/editing/src/actions/resize/behaviors/clampMinSize.ts
- size: line
- cause: abs() drops the origin's flip sign
- confidence: likely

## A selected child of a selected frame is held in place instead of resized
- where: packages/editing/src/actions/resize/held.ts:30 (captureHeld)
- scenario: select a frame F (one that `definesFrame`) and also one of its children C, then drag a resize handle on the multi-selection. `captureTargets` → `shapeSources` → `uncarried` drops C from `writeIds`, since writing F "already carries it" (the rule a move needs). A resize does not carry contents, though: `captureHeld` sees C stored in F and not among `writeIds`, so it puts C in `held`, and `holdInPlace` keeps C exactly where it draws. The user explicitly selected C inside the box being scaled, and it doesn't scale. Expected: a selected node is written (scaled with the box), not held. `captureHeld` should exclude the selection as well as the write ids, and the selected descendant should stay in `writeIds` for a resize.
- evidence: read (shapeSources/uncarried in packages/core/src/interactions/actions/selectionSubtree.ts:69-94; heldInFrame in packages/core/src/core/scene/carryDescendants.ts:66)
- severity: medium
- fix: packages/editing/src/actions/resize/capture.ts, packages/editing/src/actions/resize/held.ts, packages/editing/src/actions/resize/session.ts
- size: function
- cause: the move's "carried" rule is reused for a resize, which holds contents
- confidence: likely

## A host-committed resize leaves the previous transform as the one "transform again" repeats
- where: packages/editing/src/actions/resize/action.ts:62 (onEnd, `commit` option branch)
- scenario: with `createResizeAction({ commit })`, the user moves a shape and then resizes it. The resize goes through the host's `commit` and neither calls `recordTransform` nor `forgetTransform`. Transform-again then repeats the earlier move, not the resize the user just did. The constraint branch forgets the memory for exactly this reason (so it can't repeat a stale transform); the host branch should do the same, or record the box units it handed over.
- evidence: read (memory.ts:54-77 keeps LAST per scene until it is replaced or deleted)
- severity: low
- size: line
- cause: the host-commit path skips the transform memory
- confidence: likely

## Files read
packages/editing/src/actions/resize/action.ts
packages/editing/src/actions/resize/aspect.ts
packages/editing/src/actions/resize/behaviors/clampMinSize.ts
packages/editing/src/actions/resize/behaviors/index.ts
packages/editing/src/actions/resize/boxFrame.ts
packages/editing/src/actions/resize/capture.ts
packages/editing/src/actions/resize/commit.ts
packages/editing/src/actions/resize/frame.ts
packages/editing/src/actions/resize/held.ts
packages/editing/src/actions/resize/index.ts
packages/editing/src/actions/resize/minimum.ts
packages/editing/src/actions/resize/replay.ts
packages/editing/src/actions/resize/ruleBounds.ts
packages/editing/src/actions/resize/session.ts

<!-- done: 3 findings, files read: 14 -->
