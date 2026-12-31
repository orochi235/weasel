## Anchor edits report success when the adapter refuses the batch
- where: packages/core/src/canvas/deps/editAnchors.ts:261 (pathAccess.applyEdit)
- scenario: A canvas supplies a typed OpsApplier that returns false for a rejected document edit. A path-tools anchor command calls applyEdit with a changed path and a nonempty op list. The command receives true and treats the edit as applied even though the path and anchor selection did not change.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: ignored batch result
- confidence: sure

## A lasso can select a child whose visible portion it never touches
- where: packages/core/src/canvas/deps/hitTestArea.ts:175 (regionPickQuery.clipAdmits)
- scenario: Clip a filled child spanning (0,0) to (100,100) to its parent's left 10 pixels. Draw an intersect lasso triangle with vertices (0,120), (100,0), (100,120). The lasso reaches the child's right side, and its bounding box reaches the clip, so both predicates pass. The triangle misses every visible pixel of the child.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: clip tested against bounding-box overlap
- confidence: sure

## A retained color sampler reopens a disposed renderer with stale settings
- where: packages/core/src/canvas/deps/colorAt.ts:54 (useColorAtDepSource)
- scenario: A consumer action retains its typed colorAt dep for a drag that samples several points. Change the canvas shaders or flatten tolerance mid-drag. The hook disposes the old sampler and installs a new one, but the held dep reads the new layers through its closed-over old sampler. Its next sample opens a renderer with the old options, and the hook has already run the cleanup for that sampler.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: retained callback closes over a retired sampler
- confidence: sure

## A path edit can commit extension changes without storing the edited path
- where: packages/core/src/canvas/deps/editAnchors.ts:216 (pathAccess.frameOps)
- scenario: A canvas extension returns a finished edit that also updates a second path. The edited node's parent frame has become singular since the original path was read. reshapeOps returns no ops for the edited node, so editedShapes rejects the preview, but applyEdit still commits the second path's ops and adds selection ops for the primary path. The rejected primary edit should leave the whole batch unapplied.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: secondary ops accepted after primary storage fails
- confidence: sure

## Files read

packages/core/src/canvas/deps/changes.ts
packages/core/src/canvas/deps/chromeRules.ts
packages/core/src/canvas/deps/colorAt.ts
packages/core/src/canvas/deps/debug.ts
packages/core/src/canvas/deps/dispatchSources.ts
packages/core/src/canvas/deps/dispatcher.ts
packages/core/src/canvas/deps/editAnchors.ts
packages/core/src/canvas/deps/enteredGroup.ts
packages/core/src/canvas/deps/geometryProjection.ts
packages/core/src/canvas/deps/hitTestArea.ts
packages/core/src/canvas/deps/index.ts
packages/core/src/canvas/deps/ingestion.ts
packages/core/src/canvas/deps/insertFactories.ts
packages/core/src/canvas/deps/insertParent.ts

<!-- done: 4 findings, files read: 14 -->
