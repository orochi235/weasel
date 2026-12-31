## Replacing an output ref leaves the previous ref populated
- where: packages/core/src/canvas/Canvas.tsx:214 (usePublishedRefs)
- scenario: Rerender a canvas with a new helpersRef after publishing helpers to the old one. The insertion effect updates lastRef to the new helpers before the old layout effect cleans up. The old ref still holds the previous helpers, so the comparison fails and it retains the stale canvas API. The old ref should be cleared when released.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cleanup compares against the next commit's value
- confidence: sure

## Refusal tags drift away from the pointer on rotated canvases
- where: packages/core/src/canvas/GestureReason.tsx:126 (placeFixedAt)
- scenario: Put the canvas and its reason overlay inside a wrapper rotated 90 degrees, then drag over a target that refuses the gesture. Moving both probe coordinates together cannot distinguish cross-axis movement. The computed CSS left and top therefore put the tag away from the mapped pointer instead of beside it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: diagonal probe assumes an axis-aligned containing block
- confidence: sure

## The read-only view leaves tiled layers out of its LOD record
- where: packages/core/src/canvas/SceneViewCanvas.tsx:219 (PageSceneView)
- scenario: Give a SceneViewCanvas both tiles for a layer and a lodState shared with its host's picker. When a group in that layer draws as a collapsed representation, the main walk leaves the layer to the tiled walk, and the tiled walk receives no lodState. The picker has no record that the group's children were replaced and can pick a child the view no longer shows.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewTiles.ts
- size: design
- cause: tiled paint bypasses the view's LOD bookkeeping
- confidence: likely

## A second pointer can move the first pointer's refusal tag
- where: packages/core/src/canvas/GestureReason.tsx:58 (GestureReason)
- scenario: With a clientToWorld override, drag with one touch until a target shows a refusal. Move a second finger elsewhere while the first stays over the target. The capture listener overwrites the one shared point, and the next frame places the first touch's refusal beside the second finger. The tag should follow the pointer that owns the gesture.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pointer position is shared across pointer IDs
- confidence: sure

## Strict Mode clears published canvas refs on mount
- where: packages/core/src/canvas/Canvas.tsx:219 (usePublishedRefs)
- scenario: Mount a SceneCanvas with a helpersRef under React Strict Mode in development. The layout effect's simulated teardown clears the ref. React replays the layout effect, which only installs cleanup, while the insertion effect that wrote the ref is not replayed. Consumers read null until another render commits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: publication and teardown use different effect lifecycles
- confidence: sure

## Point picking treats solid stroke widths as world distances after stretching the outline
- where: packages/core/src/canvas/NodeShape.ts:295 (shapeCoversPoint)
- scenario: Give an unfilled rectangle a solid 10-unit centered stroke and a pose transform that doubles x. Halfway down a vertical edge, a point 8 world units outside the transformed outline is in the painted stroke. Point picking with zero tolerance rejects it because inkCovers compares the world distance against the original 5-unit reach. The dashed branch already tests transformed stroke geometry.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/pickOutline.ts
- size: function
- cause: world-space outline tested with local-space stroke widths
- confidence: sure

## Bare-adapter picking breaks node accessors that depend on the original receiver
- where: packages/core/src/canvas/adapterPickSource.ts:62 (candidateOf)
- scenario: Implement a bare adapter whose getNode returns a class instance with a data getter backed by an ECMAScript private field. The painter reads data successfully from that instance. During shape picking, nodeMemo reads data from an Object.create wrapper, so the accessor runs with the wrapper as its receiver and throws on private-field access. The getter should run on the adapter's node.
- evidence: read
- severity: low
- fix:
- size: function
- cause: prototype delegation changes the accessor receiver
- confidence: sure

## A pose edit can leave the previous painter selected
- where: packages/core/src/canvas/NodeShape.ts:96 (findNodeShape)
- scenario: Register a high-priority painter whose matches method claims rectangles wider than 100 units. Draw an 80-unit rectangle, then resize it to 120 through a pose edit. The node, data, kind and rect category are unchanged, so the cached painter still wins even though matches now selects the high-priority painter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: painter lookup keys on pose category rather than the pose predicates read
- confidence: sure

## Derived geometry is dropped when the point picker asks the painter for ink
- where: packages/core/src/canvas/NodeShape.ts:284 (shapeCoversPoint)
- scenario: Register a painter for derived nodes that uses NodeInkCtx.derivedPath to report whether its current derived polygon is filled or only stroked. Pick inside a filled polygon supplied as opts.derivedPath. The outline and the scene picker's prefilter receive the path, but the narrow ink check receives undefined and can reject the visible interior.
- evidence: read
- severity: low
- fix:
- size: line
- cause: derivedPath omitted from the ink context
- confidence: sure

## Canvas theme changes in an iframe do not request a repaint
- where: packages/core/src/canvas/accentColor.ts:79 (watchThemeOf)
- scenario: Portal a canvas into a same-origin iframe from the outer React app, let the view settle, then toggle the theme class on the iframe document's root. themeScopeOf stops at the first cross-realm parent because it tests against the outer window's Element constructor, and watchThemeOf observes the outer document for stylesheet changes. A static canvas keeps its old chrome colors until another event requests a frame.
- evidence: read
- severity: low
- fix:
- size: function
- cause: theme observation uses the caller's realm and document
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

<!-- done: 10 findings, files read: 23 -->
