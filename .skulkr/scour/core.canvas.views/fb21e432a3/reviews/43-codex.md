## Replacing an output ref can leave the old ref populated
- where: packages/core/src/canvas/Canvas.tsx:220 (usePublishedRefs)
- scenario: Mount SceneCanvas with helpersRef A, then replace it with B or omit it. The insertion effect replaces lastRef with the new helpers object before the old layout cleanup compares A against it. A keeps the old helpers indefinitely, including after unmount. The same happens to debugSinkRef when it is removed in the same commit that disables debug.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cleanup compares against the next commit's value
- confidence: sure

## Gesture refusal labels use the opener's viewport for edge placement
- where: packages/core/src/canvas/GestureReason.tsx:133 (placeFixedAt)
- scenario: Mount the canvas in a same-origin popout as in popout.test.tsx, and drag near the right edge of a popout narrower than its opener. The label fits within the opener width used by the test in beside, so it stays to the right of the pointer and gets clipped. It should flip to the left using its own document's width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: viewport globals from the wrong document
- confidence: sure

## A rotated ancestor displaces the gesture refusal label from the pointer
- where: packages/core/src/canvas/GestureReason.tsx:129 (placeFixedAt)
- scenario: Put the canvas and label under a CSS-rotated wrapper and drag over a target that refuses the gesture. The diagonal placement probe mixes the X and Y axes, then beside applies independent scale and offset on each axis. The resulting client position drifts away from the pointer as it moves. A fixed label under a transformed ancestor needs the full coordinate conversion, or placement outside that containing block.
- evidence: read
- severity: low
- fix:
- size: function
- cause: axis-aligned inverse applied to a rotated coordinate frame
- confidence: sure

## Theme changes in a popout stylesheet leave canvas chrome stale
- where: packages/core/src/canvas/accentColor.ts:104 (watchThemeOf)
- scenario: Mount a canvas in a same-origin popout and edit the text of its head stylesheet to switch --wzl-accent. The canvas watches the opener's head for stylesheet changes, while it watches only attributes on the popout canvas's ancestors. An idle canvas keeps the previous color until something else requests a frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stylesheet observer attached to the ambient document
- confidence: sure

## Painter selection stays stale when a pose edit changes a custom predicate
- where: packages/core/src/canvas/NodeShape.ts:107 (findNodeShape)
- scenario: Register a high-priority painter whose matches uses node.pose.width to switch wide marks to a different visual. Resize a mark across the threshold with a pose edit. Both widths land in the same rect slot, and data and kind stay unchanged, so the old painter keeps drawing and supplying hit geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: painter memo key omits the pose read by matches
- confidence: sure

## A stretched solid stroke can be visible where point picking misses it
- where: packages/core/src/canvas/NodeShape.ts:295 (shapeCoversPoint)
- scenario: Give an unfilled rect a centered solid 10-world-unit stroke and a pose transform [2, 0, 0, 1]. The renderer scales the stroke's horizontal reach on a vertical side to 10 world units outside the transformed silhouette. A point 8 units outside that side is on the stroke, but the solid branch passes the unscaled 5-unit reach to inkCovers. The dashed branch builds the region through the pose frame, and area picking also builds a transformed stroke region.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/pickOutline.ts
- size: function
- cause: local stroke reach compared with world distance
- confidence: sure

## Shared adapter metadata collapses distinct node IDs into the same pick candidate
- where: packages/core/src/canvas/adapterPickSource.ts:60 (candidateOf)
- scenario: A bare SelectAdapter keeps poses by ID and returns the same constant node metadata object from getNode for two sibling IDs with distinct poses. The second visit rewrites the candidate already appended for the first sibling, so the order contains two entries for the second ID and the first sibling cannot be picked at its own pose.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: candidate identity keyed only by the adapter's metadata object
- confidence: sure

## Pick HUD stays stale after hiding a layer under a still pointer
- where: packages/core/src/canvas/SceneCanvas.tsx:176 (SceneCanvasInner)
- scenario: Enable pickHud, leave the pointer over a mark, and toggle its layer off through layerVisibility. Picking uses the new layer gate, but useHudPointer only reruns the HUD pick when the point or supplied version changes. The scene version remains the same on a layerVisibility prop change, so the HUD keeps listing the hidden mark until the pointer moves.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/DevHuds.tsx, packages/core/src/canvas/useHudPointer.ts
- size: function
- cause: HUD invalidation tracks scene version but omits view pick state
- confidence: sure

## Read-only views lose their level-of-detail record for tiled layers
- where: packages/core/src/canvas/SceneViewCanvas.tsx:219 (PageSceneView)
- scenario: Give SceneViewCanvas one visible layer, tile it, and put a collapsible group on it. Pass the documented lodState to the view and to scenePickSource. With no untiled layer, buildSceneTree skips the main walk entirely. The tile path receives no lodState, so a group can paint as a box while picking still reaches its full-detail children.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewTiles.ts
- size: design
- cause: the tiled path does not publish its displayed rungs
- confidence: sure

## Flat object lists ignore level-of-detail crossfades
- where: packages/core/src/canvas/buildSceneLayer.ts:232 (buildSceneLayer)
- scenario: Use a SceneCanvas scene slot with objects and a node whose ladder fades between a box and full paint. Zoom across the rung threshold. lod.pick returns the old and new rung plus blend progress, but the flat loop paints only the new rung, or immediately skips when that rung is none. The hierarchy branch blends the two representations over the configured time.
- evidence: read
- severity: low
- fix:
- size: function
- cause: flat paint ignores the fade carried by the rung choice
- confidence: sure

## A second pointer can move the refusal label away from the refused drag
- where: packages/core/src/canvas/GestureReason.tsx:58 (GestureReason)
- scenario: On a custom clientToWorld surface, drag with one finger over a refusal target, then touch or move a second finger without ending the first action. The capture listener stores the second finger's client point. A frame or dispatcher update reads the first drag's reason and displays it at the second finger. The position should belong to the pointer that owns the refused action.
- evidence: read
- severity: low
- fix:
- size: design
- cause: a single document-wide pointer position serves every active handle
- confidence: sure

## Files read

packages/core/src/canvas/Canvas.tsx
packages/core/src/canvas/CanvasView.tsx
packages/core/src/canvas/CursorCoordsHud.tsx
packages/core/src/canvas/DrawCanvas.tsx
packages/core/src/canvas/GestureReason.module.css
packages/core/src/canvas/GestureReason.tsx
packages/core/src/canvas/ModalityHud.tsx
packages/core/src/canvas/NodeShape.ts
packages/core/src/canvas/PickHud.tsx
packages/core/src/canvas/SceneCanvas.tsx
packages/core/src/canvas/SceneViewCanvas.tsx
packages/core/src/canvas/SurfaceCanvas.tsx
packages/core/src/canvas/ViewMarker.tsx
packages/core/src/canvas/accentColor.ts
packages/core/src/canvas/adapterDerivedPath.ts
packages/core/src/canvas/adapterPickSource.ts
packages/core/src/canvas/adapterWorldPose.ts
packages/core/src/canvas/affordanceAt.ts
packages/core/src/canvas/alphaChanges.ts
packages/core/src/canvas/ambientContributions.tsx
packages/core/src/canvas/bestHitPicker.ts
packages/core/src/canvas/boxScene.fixture.ts
packages/core/src/canvas/buildSceneLayer.ts

<!-- done: 11 findings, files read: 23 -->
