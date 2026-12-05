## A replayed `kit:moveLayer` can put a child on a layer below its parent's; replay never checks the order invariant
- where: packages/core/src/core/scene/staleReplay.ts:94-99 (stale, `kit:moveLayer` case)
- scenario: Layers `[A, B]`. The user moves B to index 0 (tracked, `kit:moveLayer {layer: B, from: 1, to: 0}`), giving `[B, A]`. An untracked edit then adds node `c` on layer A under parent `p` on layer B, which is legal because A (1) ≥ B (0). Undo replays the moveLayer revert, and `placeLayer` puts B back at 1, so the order is `[A, B]`: `c` (A, index 0) now renders below its parent `p` (B, index 1). `Scene.moveLayer` refuses that order up front (`assertOrderKeepsChildrenAbove`, layerStack.ts:121), but the op's apply/revert (layerOps.ts:74-83) doesn't check it, and `stale()` only checks that the layer exists (`!layers.has(layer)`). So the replay goes through and leaves a tree the live API can't produce. The other ops that move a node relative to the layer order do check it on replay: `kit:add`, `kit:move` and `kit:setLayer` all go through `fits`, and `kit:setLayer` also checks the children. It should be skipped the way a `kit:setLayer` that would put a child below its parent is skipped.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/staleReplay.ts
- size: function
- cause: moveLayer stale check omits the child-above-parent order rule
- confidence: likely

## `nodeShapeFault` passes `page`, `lod`, `clip` and `units` of any shape, so a malformed save loads and fails later
- where: packages/core/src/core/scene/snapshotShape.ts:87-108 (nodeShapeFault)
- scenario: The module promises to refuse a snapshot "rather than half read until some field turns out not to be there". It checks `pageRun` (via `pageLayoutFault`), the flags, `dependsOn` and the function keys. It never looks at `page` (`PageInfo`, an object), `lod` (`NodeLod`, an array of `{ as, fromPx }`), `clip` (only `'outline'`) or `units`. A file with `"lod": 5`, `"lod": {}`, `"page": "x"` or `"clip": "outlin"` passes `assertSnapshotShape`. `statedFields` then copies the value onto the node as it is (serialization.ts:192). The failure shows up far from the load: a level-of-detail reader iterating `lod` throws "not iterable" mid-render, or a page reader gets a string where it expects an object. This is the same gap the layer-field fix this week (e83408c2ad) closed for layers.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/snapshotShape.ts
- size: function
- cause: per-field shape checks missing for page/lod/clip/units
- confidence: likely

## Files read
packages/core/src/core/scene/sceneSelection.ts
packages/core/src/core/scene/sceneState.ts
packages/core/src/core/scene/sceneTouches.ts
packages/core/src/core/scene/scrollOffsets.ts
packages/core/src/core/scene/serialization.ts
packages/core/src/core/scene/serializedTypes.ts
packages/core/src/core/scene/sessionHost.ts
packages/core/src/core/scene/snapshotShape.ts
packages/core/src/core/scene/snapshotShapeError.ts
packages/core/src/core/scene/stackIndex.ts
packages/core/src/core/scene/staleReplay.ts
packages/core/src/core/scene/statedFields.ts

<!-- done: 2 findings, files read: 12 -->
