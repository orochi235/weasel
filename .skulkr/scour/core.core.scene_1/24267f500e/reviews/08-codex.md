# `core.core.scene.part1_1`

**Commit** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Defensive correctness review, starting with option propagation and defaults across public entry points.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 6 | 6 |

## SCENE-001 — Op-driven layout settlement depends on the caller’s adapter

**Severity** Medium  
**Path** `packages/core/src/core/scene/arrivalWindow.ts:158`

**Behavior** A scene with an arrival handler can accept a child added through `scene.batch` yet throw and roll back the equivalent `scene.applyBatch` edit. This happens when the caller’s adapter supports the supplied ops but lacks the pose setters needed by the scene’s internally appended arrangement.

**Evidence** `withArrivalOps` appends `createArrangeOp({}, settle)` to the caller’s ops. `outerOps.ts` binds every op in that list to the `applyBatch` adapter, and `arrange.ts` calls `setLayoutPose` or `setPose` on it when the handler returns poses. The direct batch path in `recorder.ts` writes the same settled poses through the scene’s own `writePose`.

## SCENE-002 — A stale remover clears a reinstalled arrival handler

**Severity** Low  
**Path** `packages/core/src/core/scene/arrivalWindow.ts:163`

**Behavior** If a caller installs the same handler function twice, invoking the first installation’s remover clears the second installation. Subsequent edits fall back to the declared layout handler or proceed without an arrival handler.

**Evidence** The public `setArrivalHandler` contract says a remover does nothing after its installation is replaced. The remover checks only `installed === handler`, so it cannot distinguish two installations of the same function.

## SCENE-003 — Layout moves leave descendants behind under identity composition

**Severity** Medium  
**Path** `packages/core/src/core/scene/carryDescendants.ts:52`

**Behavior** When a declared layout repositions a nested container in a scene using `IDENTITY_POSE_COMPOSITION`, its children keep their former world positions instead of following the layout move.

**Evidence** `carriedDescendants` skips the explicit write when `frameAtOrAbove` finds a frame within the moving subtree. The layout caller in `layoutPass.ts` supplies a frame predicate based on the node’s declaration, so an ordinary moving container passes that test under identity composition too. The identity strategy in `composeFrame.ts` returns the child’s stored pose unchanged, leaving the skipped child stationary.

## SCENE-004 — Edit-pass effects can escape undo and redo

**Severity** Medium  
**Path** `packages/core/src/core/scene/editPass.ts:131`

**Behavior** An edit pass can return a reversible op whose effect persists after Undo. For example, a pass can return an op that updates an app-owned counter and provides an inverse. The live edit updates the counter, and Undo restores the triggering scene change while leaving the counter updated.

**Evidence** `run` calls each returned op’s `apply` directly and retains only a count. The scene’s recorder captures scene writes made during that call. For an op with an external effect and no scene writes, there is no captured inverse. The wrapper returned by `op()` inverts to `NOOP`, and the direct `scene.batch` path calls `run()` without retaining the returned ops at all.

## SCENE-005 — Edit passes report writes from rolled-back inner batches

**Severity** Medium  
**Path** `packages/core/src/core/scene/editPass.ts:157`

**Behavior** If an inner `applyBatch` moves a node and then fails, a surrounding `scene.batch` that catches the error can still trigger an edit pass as though the move succeeded. The pass can commit a follow-up write based on a pose change that was rolled back.

**Evidence** `recorder.ts` calls `passes.note` before each write. The inner batch’s failure path rolls back the writes and truncates its recorded ops, while `editPass.ts` retains their IDs in the outer summary’s sets. The final pass receives a snapshot that still includes the rolled-back node in `posed`.

## SCENE-006 — An even-odd part can erase a separate open outline

**Severity** Medium  
**Path** `packages/core/src/core/scene/derivedParts.ts:69`

**Behavior** A multipart derivation can paint an open stroked line while omitting it from the combined path handed to downstream derivations. Adding an unrelated even-odd part is enough to cause the omission.

**Evidence** `pathFromParts` promises one path holding every part’s outline. `concatPaths` switches all parts to `pathUnion` when any part uses `evenodd`. The boolean implementation drops open contours whose `openFill` keeps them unfilled. The original parts remain in the side table and the painter still draws the line, so rendered geometry and the path read downstream diverge.

## Files read

- `packages/core/src/core/scene/derivedPath.ts`
- `packages/core/src/core/scene/carryDescendants.ts`
- `packages/core/src/core/scene/editMode.ts`
- `packages/core/src/core/scene/boundOps.ts`
- `packages/core/src/core/scene/appliedLog.ts`
- `packages/core/src/core/scene/anyScene.ts`
- `packages/core/src/core/scene/arrivals.ts`
- `packages/core/src/core/scene/depFrame.ts`
- `packages/core/src/core/scene/depMemo.ts`
- `packages/core/src/core/scene/booleanGroup.ts`
- `packages/core/src/core/scene/editPass.ts`
- `packages/core/src/core/scene/declaredFieldSetters.ts`
- `packages/core/src/core/scene/arrivalWindow.ts`
- `packages/core/src/core/scene/composePose.ts`
- `packages/core/src/core/scene/derivedParts.ts`
- `packages/core/src/core/scene/NodeProperties.ts`
- `packages/core/src/core/scene/documentOf.ts`
- `packages/core/src/core/scene/clipNothing.ts`
- `packages/core/src/core/scene/dependents.ts`
- `packages/core/src/core/scene/booleanOfChildren.ts`
- `packages/core/src/core/scene/NodeRouting.ts`
- `packages/core/src/core/scene/docValues.ts`
- `packages/core/src/core/scene/arrivalTypes.ts`
- `packages/core/src/core/scene/composeFrame.ts`
- `packages/core/src/core/scene/annotation.ts`

<!-- done: 6 findings, files read: 25 -->
