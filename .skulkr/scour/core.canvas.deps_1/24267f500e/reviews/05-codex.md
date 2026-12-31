## Path edits report success when the adapter refuses their batch
- where: packages/core/src/canvas/deps/editAnchors.ts:261 (pathAccess.applyEdit)
- scenario: An anchor command builds a valid edit and the canvas adapter returns false from applyOps → applyEdit returns true, so packages/path-tools/src/pathEdit/anchorEditing.ts reports that the command committed even though the scene and anchor selection did not change. EditAnchorsDep promises false when nothing committed.
- evidence: read
- severity: medium
- size: line
- cause: discarded batch result
- confidence: sure

## Lasso selection can hit content entirely outside its container clip
- where: packages/core/src/canvas/deps/hitTestArea.ts:172 (regionPickQuery.clipAdmits)
- scenario: A filled rectangle spans x=0–100 and y=0–100, clipped to x=0–20. An intersect lasso has vertices (10,120), (70,90), and (80,120). It crosses the rectangle on the right, and the overlap of their bounding boxes reaches the clip at x=10–20 and y=90–100. Both predicates pass and the rectangle is selected, although the lasso never touches any visible part of it.
- evidence: read
- severity: medium
- size: function
- cause: separate outline and bounding-box clip tests
- confidence: sure

## A marquee over a gap in a dashed stroke selects the node
- where: packages/core/src/canvas/deps/hitTestArea.ts:187 (regionPickQuery.hits)
- scenario: Give a `shape: 'rect'` mark a 100×100 pose, no fill, and a butt-capped stroke with dash lengths [10, 1000]. Drag a small marquee across its right edge at mid-height → the unbroken silhouette intersects, so the early return selects the mark before the actual stroke regions are consulted. The same area contains no painted dash.
- evidence: read
- severity: medium
- size: function
- cause: unpainted silhouette edges count before stroke regions
- confidence: sure

## One filled part makes hollow parts of a derived path lasso-selectable by their interiors
- where: packages/core/src/canvas/deps/hitTestArea.ts:186 (regionPickQuery.hits)
- scenario: Use pathFromParts to draw a filled square and a separate 100×100 square with no fill and a thin stroke. Draw an intersect lasso entirely inside the hollow square, well away from its edge → the derived painter reports filled because the first square is filled, and the area picker applies that flag to the combined silhouette. The node is selected although the lasso touches no painted part.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: function
- cause: aggregate fill flag applied to every part
- confidence: sure

## Opening a path through a React state-backed host can lose its initial anchor selection
- where: packages/core/src/canvas/deps/editAnchors.ts:97 (useEditAnchorsDepSource.ownsEdit)
- scenario: A canvas supplies a PathEditHost whose editingId reads React state and whose setEditingId queues an update. A custom action uses one editAnchors dep to call setEditingId on the selected path and immediately setSelectedAnchors([0]), a sequence the dep's own test supports. Until React commits, getStoredId still reads the previous id, so the dep discards the selection. The path opens with no selected anchors even though createPathEditState can hold writes for a pending host request.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathEditState.ts
- size: design
- cause: ownership check ignores pending host target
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
<!-- done: 5 findings, files read: 14 -->
