## A rejected anchor edit reports that it committed
- where: packages/core/src/canvas/deps/editAnchors.ts:261 (applyEdit)
- scenario: A path-edit extension produces a related write that the scene rejects. The scene adapter returns false from applyBatch, but applyEdit returns true, so an action can proceed as though the path and selection batch landed. The dep's contract calls for false when nothing committed.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: adapter rejection discarded
- confidence: sure

## An abandoned entered-group store stays subscribed to its scene
- where: packages/core/src/canvas/deps/enteredGroup.ts:72 (createEnteredGroup)
- scenario: A component supplies its own createEnteredGroup(scene) store to SceneCanvas, enters a group, then unmounts while the shared scene stays open. The dep source removes its last listener, but chain stays nonempty, keeping onScene attached and retaining the discarded store. Reopening the component with fresh stores accumulates listeners on the scene.
- evidence: read
- severity: low
- fix:
- size: design
- cause: scene subscription has no disposal path for an active store
- confidence: sure

## A lasso can select a rectangle through its clipped-away portion
- where: packages/core/src/canvas/deps/hitTestArea.ts:175 (regionPickQuery)
- scenario: In intersect mode, lasso the triangle with vertices (0,0), (100,0), and (0,100) around a filled 100×100 child at the origin whose parent clip reveals only the square from (80,80) to (100,100). The outline hits the triangle and the clip hits its bounding box, so the child is selected even though the triangle misses all of the child's visible paint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clip tested against region bounds instead of region geometry
- confidence: sure

## A marquee can select an angled path through completely clipped ink
- where: packages/core/src/canvas/deps/hitTestArea.ts:175 (regionPickQuery)
- scenario: A clipping group reveals x >= 60. Its child is a thin diagonal stroke from (0,0) to (100,100). Marquee x=30–70, y=25–45. The stroke and marquee meet near (35,35), outside the clip. The clip meets the marquee in the empty corner x=60–70, so the child is selected even though no visible stroke crosses the marquee.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clip tested against the node extent instead of its silhouette and stroke
- confidence: sure

## Anchor clicks use the surface zoom inside an independently zoomed view
- where: packages/core/src/canvas/deps/editAnchors.ts:164 (anchorUnder)
- scenario: Leave the SceneCanvas camera at 1× and zoom a CanvasView to 4×. Click 20 CSS pixels from the edited path's anchor in that view. The view dispatch uses its own camera, but anchorUnder reads the surface registry's camera, measures the distance as 5 pixels, and selects the anchor outside the default 10-pixel radius.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewOwnDeps.ts, packages/path-tools/src/pathEdit/anchorEditing.ts
- size: function
- cause: anchor hit radius uses the publishing view instead of the dispatching view
- confidence: sure

## An unstorable path edit can still commit edits to other nodes
- where: packages/core/src/canvas/deps/editAnchors.ts:216 (frameOps)
- scenario: A caller supplies a held edit after the target's parent becomes singular. A path-edit extension returns the finished path plus a data write to a related node. reshapeOps returns no primary write, but frameOps keeps the related write and applyEdit commits it. editedShapes rejects the same edit when it finds no primary write, and the edit should decline as a whole.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: related ops accepted without a primary reshape
- confidence: sure

## The eyedropper samples the surface when a CanvasView casts the click
- where: packages/core/src/canvas/deps/colorAt.ts:54 (useColorAtDepSource)
- scenario: Pan a CanvasView so a red shape is under the eyedropper while the same CSS coordinates in the SceneCanvas surface show blue. The eyedropper computes a point in the view's screen space, but the view's dep overrides leave colorAt inherited. The inherited dep samples using the surface's camera and layers, returning blue instead of red.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewOwnDeps.ts, packages/core/src/canvas/CanvasView.tsx
- size: design
- cause: only the surface supplies a color sampling dep
- confidence: sure

## Group factories accept commit options and a rejection result that Group ignores
- where: packages/core/src/canvas/deps/insertFactories.ts:46 (InsertNodeFactories)
- scenario: A custom group factory returns null to reject grouping a set of members, as the factory contract permits. Group creates the group with empty data anyway. Returning a pose override or inserted callback also typechecks, even though Group reads only data. A group-specific return type should express the data-only contract.
- evidence: read
- severity: low
- fix: packages/editing/src/deps/insert.ts
- size: design
- cause: one factory return type serves both inserts and grouping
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

<!-- done: 8 findings, files read: 14 -->
