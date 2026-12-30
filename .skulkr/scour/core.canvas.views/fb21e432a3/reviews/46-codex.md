## Rotated canvas hosts place gesture refusal labels away from the pointer
- where: packages/core/src/canvas/GestureReason.tsx:129 (placeFixedAt)
- scenario: Put a SceneCanvas in a host rotated 30 degrees and trigger a refusal overlay. The diagonal probe mixes both axes, and the placement then divides client x and y independently. The label lands away from the pointer because the client-to-local calculation omits rotation.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/GestureReason.tsx
- size: function
- cause: diagonal probe treated as independent axis scales
- confidence: sure

## Dashed stroke picking caches geometry across changes to a painter's ink
- where: packages/core/src/canvas/NodeShape.ts:329 (strokeRegionIn)
- scenario: Call shapeStrokeRegions for the same node and pose with two NodeInk arguments, first a 2-unit stroke and then a 10-unit stroke, with the same options and silhouette. The second query returns the first stroke's region. The cache compares the silhouette, inherited paint and dash scale and ignores the explicit stroke geometry argument.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts
- size: function
- cause: stroke omitted from region cache key
- confidence: sure

## A second pointer can move another gesture's refusal label
- where: packages/core/src/canvas/GestureReason.tsx:58 (GestureReason)
- scenario: On a SceneCanvas with a custom clientToWorld, hold a touch drag over a target that refuses it. Touch elsewhere with another finger, then let a canvas frame paint. The active drag's reason is drawn beside the second finger because every document pointer event overwrites the one point used to place all reasons.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/GestureReason.tsx
- size: function
- cause: refusal position shared across pointer IDs
- confidence: sure

## Pick HUD keeps old results when a view's layer visibility changes under a still pointer
- where: packages/core/src/canvas/PickHud.tsx:63 (PickHud)
- scenario: With SceneCanvas's pick HUD open, hover a node and hide its layer through the canvas layerVisibility prop without editing the scene or moving the pointer. The pick result changes, but useHudPointer sees the same coordinates and scene version, so the label can show the hidden node until the next pointer move.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/DevHuds.tsx, packages/core/src/canvas/useHudPointer.ts
- size: function
- cause: pick invalidation only tracks coordinates and scene version
- confidence: sure

## Painter selection stays cached after a pose change that changes which painter matches
- where: packages/core/src/canvas/NodeShape.ts:107 (findNodeShape)
- scenario: Register a high-priority painter whose matches selects wide rectangular nodes, and a second painter for the other rectangles. Resize a narrow rectangle wider while keeping its data and kind. The first selection remains cached because both poses are rectangular, so the wide painter never gets a chance to match.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts
- size: function
- cause: painter memo ignores pose changes within one pose category
- confidence: sure

## Canvas chrome stays stale when a theme uses an ignored attribute selector
- where: packages/core/src/canvas/accentColor.ts:39 (themeChanged)
- scenario: Give a canvas host a CSS rule such as [aria-expanded="true"] { --wzl-accent: red } and change aria-expanded while the canvas is idle. The observer explicitly discards the ARIA mutation so it never requests a frame for the new chrome color.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: line
- cause: attributes usable in theme selectors treated as inert
- confidence: sure

## Flat scene layers jump between detail rungs with a fade configured
- where: packages/core/src/canvas/buildSceneLayer.ts:233 (buildSceneLayer)
- scenario: Supply the scene slot's objects list with a node that switches between a box and full detail, and set lod.fadeMs. Zoom across the threshold. The walk can calculate a fade, but the flat paint branch emits only the destination rung and can even skip it entirely for a transition to none. The corresponding adapter-tree path draws both rungs during the fade.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/buildSceneLayer.ts, packages/core/src/canvas/buildSceneTree.ts
- size: function
- cause: flat paint branch ignores the rung transition
- confidence: sure

## Replacing a canvas helpers ref leaves the old ref populated
- where: packages/core/src/canvas/Canvas.tsx:215 (usePublishedRefs)
- scenario: Mount SceneCanvas with helpersRef A, then rerender with helpersRef B. The new insertion effect stores the new helpers in lastRef before React cleans up the old layout effect. The old cleanup compares A's old helpers against the new object and skips clearing A. Code that kept A can continue invoking stale helpers after the canvas is gone.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/Canvas.tsx
- size: function
- cause: cleanup checks a publication record already overwritten by the next commit
- confidence: sure

## A bare adapter can pick nodes on layers its paint walk omits
- where: packages/core/src/canvas/adapterPickSource.ts:88 (adapterPickSource)
- scenario: Use a bare adapter for a two-layer document and change getLayers to report only the active layer while getChildren and getNode still expose both layers' nodes. buildSceneTree has no paint bucket for the omitted layer. The pick source only checks explicitly hidden layers and puts nodes on the omitted layer after the painted layers in its candidate order, so an omitted node can win a click over a visible one.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/adapterPickSource.ts
- size: function
- cause: an unlisted layer passes the adapter pick layer gate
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

<!-- done: 9 findings, files read: 23 -->
