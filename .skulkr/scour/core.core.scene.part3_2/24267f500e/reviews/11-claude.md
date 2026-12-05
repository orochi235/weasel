## Snapshot shape check lets malformed `lod`, `clip`, `page` and `units` through, so they fail later at paint instead of as a SnapshotShapeError
- where: packages/core/src/core/scene/snapshotShape.ts:84 (nodeShapeFault)
- scenario: a hand-edited or wire-corrupted save with a node `"lod": {"as": "dot", "fromPx": 4}` (an object, not the array `NodeLod` is) or `"lod": 5` passes `assertSnapshotShape` (only `pageRun`, flags, `dependsOn`, `parent` and fn keys are checked), `statedFields`/`detach` copy it onto the node, and the first frame's `lodWalk.pick` hands it to `nodeLodRungs(own, …)`, which throws mid-render. The same goes for `clip` (only `'outline'` is meaningful; anything else silently draws unclipped) and `page` (`meta` not an object). The module's own header promises refusal "rather than half read until some field turns out not to be there"; `pageRun` already gets a fault check, `lod`/`clip`/`page` should too
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/snapshotShape.ts, possibly packages/core/src/core/scene/nodeLod.ts and packages/core/src/core/pages/pageNodes.ts for fault helpers
- size: function
- cause: field validation list incomplete
- confidence: likely

## A node removed and re-added under the same id in one edit keeps the old node's previews and scroll offset
- where: packages/core/src/core/scene/sessionHost.ts:76 (createSessionHost, forgetGone)
- scenario: one batch removes node `a` (which has a pose preview or a scroll offset in some session) and inserts a new node with id `a` — e.g. replacing a shape by delete + insert to change its kind. `kit:remove` calls `forgetViewState('a')` → `host.forget('a')`, which defers to settle; at settle `env.getNode('a')` is the new node, so the check `env.getNode(id) === undefined` is false and the old preview/scroll stays attached to the new node. That is the exact hazard `KitOpsEnv.forgetViewState` documents ("ids are reusable, and one left behind would attach itself to whatever is added under that id next"). The deferral exists to keep view state when the removing edit is refused/rolled back; it should distinguish "removal rolled back" from "id reused" (e.g. compare node identity captured at forget time, or record which removals actually landed)
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/sessionHost.ts
- size: function
- cause: settle check keyed on id, not node identity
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
