## Inserting into a container with a derived pose uses its stored frame
- where: packages/core/src/canvas/deps/insertSite.ts:39 (siteIn)
- scenario: Insert at a visible point in a frame-defining container whose derived pose translates it away from its stored pose. The local coordinates subtract the stored translation, then drawing composes the child with the derived translation. The new node lands offset from the insertion point.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: stored pose read for the insertion frame
- confidence: sure

## Path edit commits can use a different parent frame from the edit extension
- where: packages/core/src/canvas/deps/pathEditCommits.ts:108 (reshapeOps)
- scenario: With a framed group's pose temporarily overridden by animation, an extension computes a dependent child's replacement path in the document coordinates returned by finishCtx. Reshape inverts the group's effective, animated frame through nodeFrameOf. When the override clears, the stored child path is displaced by the difference between the two frames.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/nodeFrame.ts
- size: function
- cause: effective frame used for a document-space write
- confidence: sure

## A retained camera API throws after the host removes its recenter callback
- where: packages/core/src/canvas/deps/view.ts:68 (useViewDepSource)
- scenario: A consumer keeps the returned ViewApi for a pending command and the host removes viewport.recenter before the command runs. Calling the retained object's recenter?.() passes the presence check, then the forwarder calls the latest undefined callback and throws. The same failure applies to other removed optional methods.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: optional method presence captured separately from its implementation
- confidence: sure

## Files read
packages/core/src/canvas/deps/insertSite.ts
packages/core/src/canvas/deps/inspection.ts
packages/core/src/canvas/deps/kitSettings.ts
packages/core/src/canvas/deps/layout.ts
packages/core/src/canvas/deps/modeDefaultTool.ts
packages/core/src/canvas/deps/nodeAtPoint.ts
packages/core/src/canvas/deps/operands.ts
packages/core/src/canvas/deps/pathEditCommits.ts
packages/core/src/canvas/deps/pathLeaf.ts
packages/core/src/canvas/deps/poseDescriptor.ts
packages/core/src/canvas/deps/previewPaths.ts
packages/core/src/canvas/deps/selectionSnapshot.ts
packages/core/src/canvas/deps/snap.ts
packages/core/src/canvas/deps/surface.ts
packages/core/src/canvas/deps/transformFollowers.ts
packages/core/src/canvas/deps/view.ts
<!-- done: 3 findings, files read: 16 -->
