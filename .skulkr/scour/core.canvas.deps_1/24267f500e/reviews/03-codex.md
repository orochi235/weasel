## The committed editable-path accessor reads transient pose overrides
- where: packages/core/src/canvas/deps/editAnchors.ts:162 (editablePathIn)
- scenario: While a path has a scene pose override, an anchor gesture reads getEditablePath to capture its origin. The accessor builds the path from shownNodeOf's default shown reading, so the gesture can start from the override and commit that transient geometry to the document. The declared accessor promises committed geometry, which the same dep already requests explicitly when preparing edit ops.
- evidence: read
- severity: medium
- size: function
- cause: shown pose used for a committed read
- confidence: sure

## Leaving all groups while the entered hierarchy is deleted fails to clear it
- where: packages/core/src/canvas/deps/enteredGroup.ts:95 (leaveAll)
- scenario: Enter a top-level group using createEnteredGroup, delete it, call leaveAll while get returns null, then undo the deletion. The store reenters the group because leaveAll returned without clearing the remembered chain. An explicit leave-all should cancel that pending return.
- evidence: read
- severity: medium
- size: function
- cause: empty effective group mistaken for empty remembered chain
- confidence: sure

## A lasso can select a clipped node where it draws nothing inside the lasso
- where: packages/core/src/canvas/deps/hitTestArea.ts:157 (regionPickQuery.clipAdmits)
- scenario: Put a large filled rectangle in a clipping group whose clip shows only a small square in the top-right of the rectangle. Draw a triangular intersect lasso over the bottom-left with both legs long enough that its bounding box contains the square, while its diagonal leaves the square completely outside the triangle. The node hits the triangle before clipping, and clipAdmits tests the clip against the node-box and lasso-box overlap, which contains the square. The query returns the rectangle even though the lasso misses its visible part.
- evidence: read
- severity: medium
- size: function
- cause: clip gate substitutes bounding boxes for the selection region and silhouette
- confidence: sure

## A marquee misses visible text overflow in a clipping group
- where: packages/core/src/canvas/deps/hitTestArea.ts:159 (regionPickQuery.clipAdmits)
- scenario: Use the multiline overflowing text from packages/text-tools/src/node/textOverflow.pick.test.ts inside a group whose clip shows a line below the text layout box. Drag a marquee across that visible line and far enough up to overlap the layout box. The text silhouette hits. The gate tests the clip against the layout-box overlap and rejects it. Shortening the same marquee so it misses the layout box activates the overflow fallback and selects the text.
- evidence: read
- severity: medium
- size: function
- cause: overflow checked only when the pose box misses the marquee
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
