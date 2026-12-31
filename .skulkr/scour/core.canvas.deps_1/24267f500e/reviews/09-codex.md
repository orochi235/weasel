## Anchor edits report success when the adapter refuses the batch
- where: packages/core/src/canvas/deps/editAnchors.ts:261 (applyEdit)
- scenario: A host supplies an OpsApplier that refuses writes after switching to read-only. A valid path edit still builds ops, and applyOps returns false. applyEdit returns true, so anchorEditing treats the command as committed although the path and anchor selection never changed.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: adapter result discarded
- confidence: sure

## An entered group leaves a scene listener behind after the last subscriber unmounts
- where: packages/core/src/canvas/deps/enteredGroup.ts:74 (syncWatch)
- scenario: Open a group in a canvas and unmount the canvas while keeping its scene in the host. The last unsubscribe calls syncWatch, but the saved chain is nonempty, so the scene keeps calling refresh on subsequent edits. Repeating this with independently created stores on the same retained scene accumulates listeners, and deleting the groups does not clear their chains.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: watching tied to remembered group even without observers or disposal
- confidence: sure

## Marquee can select a shape whose ink is entirely clipped out inside the marquee
- where: packages/core/src/canvas/deps/hitTestArea.ts:175 (regionPickQuery.clipAdmits)
- scenario: Put a filled circle and a rectangular clip in a group. Let the clip cut out a small square at the corner of the circle's bounding box, where the circle has no ink. A marquee covering the circle passes hits against its outline and clipAdmits against its bounds, so the circle is selected even though it is invisible. The clip, query, and actual ink need a common intersection.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: clip tested against silhouette AABB in place of the silhouette
- confidence: sure

## Rotated derived outlines can be rejected using their unrotated bounds
- where: packages/core/src/canvas/deps/hitTestArea.ts:159 (regionPickQuery.extentOf)
- scenario: Marquee the turned end of a long, narrow derived path with a rotated pose, outside the unrotated path's box. The derived painter returns the derived path as its local silhouette and findShapeSilhouette applies the pose frame, but extentOf boxes the raw path and findShapeOverflow provides no bounds for a derived path. The bounds rejection prevents the query from testing the visible outline.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: bounding path before applying its draw frame
- confidence: sure

## A retained color sampler uses stale renderer options and can reopen a disposed session
- where: packages/core/src/canvas/deps/colorAt.ts:54 (useColorAtDepSource)
- scenario: A custom action acquires colorAt at the start of a drag and samples with it while the host changes flattenTolerance. The old sampler is disposed by the effect but the held action callback still uses it. A subsequent sample reopens its raster session with the old tolerance while using the latest layers and view. That reopened session has no effect left to dispose it.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: held callback mixes captured sampler with live source
- confidence: sure

## Chrome rule lookup omits the built-in rules that the canvas applies
- where: packages/core/src/canvas/deps/chromeRules.ts:41 (useChromeRulesDep)
- scenario: A custom action reads chromeRules.get('selection.rotation-handle') on a canvas with no override for that id. The dep returns undefined, which its contract says means visible. The canvas's resolveVisibility applies the built-in focus, selection, gesture and capability rule, so the handle may be hidden.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: dep reads consumer rules before kit defaults are applied
- confidence: sure

## A held edit dep can resolve another path's selected mark against the original path
- where: packages/core/src/canvas/deps/editAnchors.ts:137 (selectedMark)
- scenario: A custom action retains the editAnchors dep while editing path A. Switch to path B and select an extension mark there, then read selectedMark on the retained dep. The getter reads B's mark from the shared state and validates it against A. A mark whose owner supplies no identity is returned directly, pairing B's index with A's editingId.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: live mark read paired with captured edit id without an ownership check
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

<!-- done: 7 findings, files read: 14 -->
