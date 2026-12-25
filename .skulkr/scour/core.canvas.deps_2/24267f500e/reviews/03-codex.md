# core.canvas.deps_2

**SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Agreement between user-facing contracts and actual results

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 2 | 2 |

## CCD2-001 — Transform followers read the wrong world path after a reparent

**Location** `packages/core/src/canvas/deps/pathEditCommits.ts:136`  
**Severity** Medium

A drag that drops a linked path into a translated or rotated container can leave its linked geometry out of alignment. The transform follower receives the moved path in the wrong world position when it calculates how the linked nodes should follow.

`transformOps` uses `writtenBy` to read the pending batch. The recorder captures pose and data writes but ignores parent changes. The drop batch stores the new pose in the destination frame (`packages/editing/src/actions/move/commit/reparent.ts:186`), while `nodeAfter` resolves that pose through the node’s current parent. `finishLinkedTransform` uses the resulting `ctx.path(id)` as the moved path’s final geometry (`packages/path-tools/src/constraints/constraintLinks.ts:202`).

## CCD2-002 — Transform followers read old data when a pending write clears it

**Location** `packages/core/src/canvas/deps/pathEditCommits.ts:135`  
**Severity** Low

A path-edit extension can calculate follow-up changes using data that the same transform clears. Its `ctx.node(id)` still reports the old payload, which can lead it to write updates to other nodes based on stale state.

`PathTransformFinishCtx.node` is documented to return the node as the transform leaves it. The `setData` op passes its target value through to `writtenBy`, which records it even when the value is `null` or `undefined`. `nodeAfter` reads it with `written?.data ?? node.data`, so either explicit value falls back to the committed payload.

## Files read

- `packages/core/src/canvas/deps/kitSettings.ts`
- `packages/core/src/canvas/deps/selectionSnapshot.ts`
- `packages/core/src/canvas/deps/insertSite.ts`
- `packages/core/src/canvas/deps/previewPaths.ts`
- `packages/core/src/canvas/deps/inspection.ts`
- `packages/core/src/canvas/deps/nodeAtPoint.ts`
- `packages/core/src/canvas/deps/modeDefaultTool.ts`
- `packages/core/src/canvas/deps/pathLeaf.ts`
- `packages/core/src/canvas/deps/surface.ts`
- `packages/core/src/canvas/deps/layout.ts`
- `packages/core/src/canvas/deps/snap.ts`
- `packages/core/src/canvas/deps/operands.ts`
- `packages/core/src/canvas/deps/view.ts`
- `packages/core/src/canvas/deps/poseDescriptor.ts`
- `packages/core/src/canvas/deps/pathEditCommits.ts`
- `packages/core/src/canvas/deps/transformFollowers.ts`

<!-- done: 2 findings, files read: 16 -->
