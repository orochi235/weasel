# core.core defensive review

**SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Agreement between user-facing contracts and actual results. All 27 reviewed files match the frozen commit.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 5 | 5 |

## CORE-CORE-STREAM-REDO-PARENT — Eviction can break redo after a reparent

**Severity** Medium  
**Path** `packages/core/src/core/stream/streamScene.ts:83`

**Behavior.** Move a streamed node into a streamed group, undo the move, and pan far enough to evict the group. Redo can no longer restore the move because its destination group has disappeared.

**Evidence.** The edit pass adopts the moved node, but `adopt` follows only the parent and dependencies recorded when the node loaded. The destination group is kept at eviction only if its current removal closure still contains the adopted node. Undo takes the node out of that closure, so eviction drops the group. The recorded `kit:move` still names that group, and replay checks that the destination exists (`packages/core/src/core/scene/staleReplay.ts:81`).

## CORE-CORE-STREAM-REORDER — Streaming loses recorded sibling order

**Severity** Medium  
**Path** `packages/core/src/core/stream/streamScene.ts:87`

**Behavior.** Reordering streamed siblings changes their stacking until the cell is evicted. Returning to the cell restores the source order and loses the user's edit.

**Evidence.** The stream promises to keep nodes touched by a recorded edit, but its adoption pass reads only `posed`, `dataChanged`, `reparented`, and `removed`. `scene.reorder` records a `kit:move` whose source and destination parent are equal (`packages/core/src/core/scene/treeEdits.ts:178`). The edit summary explicitly excludes that move from `reparented` (`packages/core/src/core/scene/editPass.ts:110`). The stream therefore evicts the reordered nodes and later adds them in the source's order.

## CORE-CORE-SELECTION-METHOD-RECEIVER — Selection wrappers change the receiver of custom methods

**Severity** Medium  
**Paths** `packages/core/src/core/selection/legalSelection.ts:56`, `packages/core/src/core/selection/readOnlySelection.ts:25`

**Behavior.** A caller-supplied `SelectionApi` that uses `this` can throw when the canvas reads or changes its selection. For example, a class whose `get()` reads a private field throws when the read-only view calls it.

**Evidence.** `SelectionApi` declares ordinary methods (`packages/routing/src/vocabulary.ts:26`). `legalSelection` copies `remove`, `clear`, and `intentOf` directly onto its wrapper. `readOnlySelection` does the same with `get`, `contains`, and `intentOf`. Those methods receive the wrapper as `this`. `useCanvasSelection` applies these wrappers to caller-supplied APIs (`packages/core/src/canvas/SceneCanvas/useCanvasSelection.ts:47`).

## CORE-CORE-STRINGIFY-SPARSE-ARRAY — A hole and an explicit `null` compare equal

**Severity** Low  
**Path** `packages/core/src/core/stableStringify.ts:29`

**Behavior.** Replacing an empty array slot with `null` can leave a Forge preview using stale globals.

**Evidence.** The normalizer uses `Array.prototype.map`, which skips holes, and the final `JSON.stringify` writes those holes as `null`. A one-slot sparse array and `[null]` therefore both produce `[null]`, even though the normalizer gives an explicit `undefined` slot its own tag. Forge suppresses globals messages when their stable strings match (`packages/forge/src/shell/frameLink.ts:84`).

## CORE-CORE-HISTORY-DECODED-ROOT — Malformed paired history throws an incidental `TypeError`

**Severity** Low  
**Path** `packages/core/src/core/persistence/sceneDocument.ts:133`

**Behavior.** A document whose scene loads successfully can throw a `TypeError` when its matching history entry decodes to `null`. A caller handling the documented restore statuses and `HistoryRestoreError` misses this failure.

**Evidence.** `isPaired` checks that the encoded history is a plain object. An encoded raw wrapper around `null` passes that check, and `decodeSnapshot` unwraps it to `null` (`packages/core/src/core/persistence/codec.ts:90`). `restorePairedHistory` then reads `history.form` before validating the decoded root or calling the history restorer.

## Files read

- `packages/core/src/core/selection/selectionContract.ts`
- `packages/core/src/core/device/index.ts`
- `packages/core/src/core/stream/useSceneStream.ts`
- `packages/core/src/core/stylus/usePointerStylus.ts`
- `packages/core/src/core/persistence/codec.ts`
- `packages/core/src/core/device/types.ts`
- `packages/core/src/core/isPlainObject.ts`
- `packages/core/src/core/persistence/sceneDocument.ts`
- `packages/core/src/core/selection/viewerSelection.ts`
- `packages/core/src/core/applyOps.ts`
- `packages/core/src/core/selection/readOnlySelection.ts`
- `packages/core/src/core/persistence/pbt.fixture.ts`
- `packages/core/src/core/selection/selectionTarget.ts`
- `packages/core/src/core/stream/streamScene.ts`
- `packages/core/src/core/adapters/testing/rootsTree.ts`
- `packages/core/src/core/device/targets.ts`
- `packages/core/src/core/selection/legalSelection.ts`
- `packages/core/src/core/shapeKinds.ts`
- `packages/core/src/core/device/useDeviceProfile.ts`
- `packages/core/src/core/selection/usePublishSceneSelection.ts`
- `packages/core/src/core/stableStringify.ts`
- `packages/core/src/core/stylus/stylus.ts`
- `packages/core/src/core/selection/chromeState.ts`
- `packages/core/src/core/device/useTargetBasePx.ts`
- `packages/core/src/core/pbt.fixture.ts`
- `packages/core/src/core/adapters/types.ts`
- `packages/core/src/core/modifierState.ts`

<!-- done: 5 findings, files read: 27 -->
