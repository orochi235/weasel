## Timeline setup errors leave the export session open
- where: packages/core/src/canvas/timelineFrames.ts:95 (renderTimelineFrames)
- scenario: A custom SteppedTimeline's checkpoint throws while snapshotting its state after pause succeeds → iteration rejects before entering cleanup, leaving the timeline paused and the session opened for the run undisposed. Setup failures should release the session and restore playback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: setup outside cleanup scope
- confidence: sure

## Timeline exports without checkpoint spend the same laps repeatedly
- where: packages/core/src/canvas/timelineFrames.ts:101 (renderTimelineFrames)
- scenario: Pass a SteppedTimeline wrapper forwarding the documented loop and setLoop methods but omitting checkpoint, with 1000 ms per lap and one repeat left. Export from 1100 ms at 10 fps → the first frame seeks to 100 ms of the repeat and spends it. The next seek to 1200 ms clamps to the end instead of drawing 200 ms of the repeat. Reset the available laps before each seek in the fallback path.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: loop budget restored only after iteration
- confidence: sure

## A camera misses its clamp when a controlled change handler arrives
- where: packages/core/src/canvas/useCanvasView.ts:191 (useCanvasView)
- scenario: A controlled camera with a measured surface and a view outside viewBounds mounts without onViewChange. Later supply onViewChange with identical bounds and dimensions → no clamped value is forwarded because the earlier unwritable attempt already recorded that key. The first writable commit should apply the pending clamp.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: records clamp before checking writability
- confidence: sure

## An older duplicate view can lose its place when two waiters rebuild
- where: packages/core/src/canvas/viewIdClaims.ts:63 (createViewIdClaims)
- scenario: Mount three CanvasViews with the same id, A holding it and B then C waiting. Change the labels of B and C in the same commit so both rebuild. Their effect cleanups each record queue position 0 as the queue shrinks, and their setups insert B then C at 0. When A unmounts, C takes the id even though B has waited longer.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: queue offsets recorded against a shrinking queue
- confidence: sure

## Changing a view label can bring the view in front of its sibling
- where: packages/core/src/canvas/viewRegistry.tsx:243 (ViewRegistryProvider)
- scenario: Mount overlapping CanvasView children A then B with the default order. Change only A's label → its registration is rebuilt and receives a fresh sequence number, putting it above B in both paint and routing. A presentation-only update should preserve the relative order of the mounted views.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/viewIdClaims.ts
- size: design
- cause: tie-break tracks registrations rather than mounted owners
- confidence: sure

## A marker drag can take control of a replacement marker
- where: packages/core/src/canvas/viewMarkers.ts:112 (createViewMarkerRegistry)
- scenario: Start dragging a marker for camera A with a second marker of the same id waiting in the same target frame for camera B. Unmount the first marker while the button is down, then move the pointer → the live lookup finds the replacement and writes the original drag's aim to camera B. The grab should become inert when its marker registration leaves.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drag resolves public id instead of registration identity
- confidence: sure

## A view shadowed by a registered layer still routes input as a viewport
- where: packages/core/src/canvas/viewRegistry.tsx:207 (ViewRegistryProvider)
- scenario: Give a view id "preview", register a layer with that same id, and include "preview" in the root layerOrder. The full paint stack picks the later registered layer for that id. The registry applies the gate to viewport layers alone, so it still returns the view from viewAt and routes to it when the registered layer has no hitTest. Both queries should exclude the viewport absent from the painted stack.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewRegistrySurface.ts
- size: design
- cause: resolves order against a partial layer stack
- confidence: sure

## Layer hit testing can select a slot replaced by a paint-only overlay
- where: packages/core/src/canvas/useExtraLayers.ts:93 (useExtraLayers)
- scenario: Give a custom slot layer a hitTest, use a top tool overlay with the same render-layer id, and list that id in layerOrder. The overlay wins the id in the full paint stack, but the canvas handle's hitTestExtras resolves the order over slots and registrations only. It reports a hit on the slot that was replaced. The actual stack should pick the winning object before hit eligibility is checked.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/Canvas.tsx
- size: function
- cause: layer id collisions resolved after dropping paint-only entries
- confidence: sure

## Host-drawn views can be occluded by an extra that lost its layer id
- where: packages/core/src/canvas/useViewRegistrySurface.ts:81 (useViewRegistrySurface)
- scenario: A host-drawn interactive view overlaps a registered layer with hitTest. Register a later painted debug layer with the same id via the debug overlay and use root layerOrder to pick that id. The root paints only the debug layer, but the fallback tests extras in isolation and lets the replaced layer claim input over the view. The fallback should use the registered entries from the actual painted stack.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/useExtraLayers.ts
- size: function
- cause: occlusion walk uses independently gated extras
- confidence: likely

## A view's layer order does not exclude its markers
- where: packages/core/src/canvas/useViewPicking.ts:71 (useViewPicking)
- scenario: Set a CanvasView's layerOrder to just ["scene:art"] and target a draggable marker at that view. The documented whole-list order excludes unlisted layers, but the marker is appended after the ordered stack is built and still paints and grabs presses. The view should apply its order to the stack containing the marker as well.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/CanvasView.tsx, packages/core/src/canvas/useViewNesting.ts
- size: function
- cause: markers appended outside the layer-order gate
- confidence: sure

## Hiding a view's selection overlay leaves invisible grab handles
- where: packages/core/src/canvas/useViewPicking.ts:77 (useViewPicking)
- scenario: Select a node in a SceneCanvas and set a second view's layerOrder to include the scene layer and omit the selection overlay. Press where the resize handle would have drawn in that view → the painted-stack walk finds no handle, but the unconditional fallback still supplies its resize affordance. The hidden handle should leave the press to the content beneath it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback chrome is independent of the rendered layer stack
- confidence: sure

## Subscribers never hear changes to an aim-held camera
- where: packages/core/src/canvas/useCanvasView.ts:163 (useCanvasView)
- scenario: Subscribe through a CanvasView's cameraRef, then replace its aim with a different rectangle. getView and paint use the new derived camera, but adoptControlled never flags a derived camera for notification, so a zoom indicator using subscribeView is stale. The public camera subscription promises notifications after view changes.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewAim.ts, packages/core/src/canvas/CanvasView.tsx
- size: design
- cause: derived cameras bypass subscriber notification
- confidence: sure

## A zero-sized canvas still returns ids from its former frame
- where: packages/core/src/canvas/useCanvasPaint.ts:112 (useCanvasPaint)
- scenario: Paint a non-tiled Canvas with pick ids, then set its explicit width to 0. The canvas's size attribute clears the buffer and paint exits before binding or replacing the last frame. readIds can still use the old commands and renderer dimensions to return prior ids. A zero-sized surface has no frame to pick.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: last id frame survives a zero-sized surface
- confidence: sure

## Files read

packages/core/src/canvas/timelineFrames.ts
packages/core/src/canvas/topmostOf.ts
packages/core/src/canvas/trimOverrides.ts
packages/core/src/canvas/useCanvasElements.ts
packages/core/src/canvas/useCanvasHandle.ts
packages/core/src/canvas/useCanvasPaint.ts
packages/core/src/canvas/useCanvasRenderer.ts
packages/core/src/canvas/useCanvasSurface.ts
packages/core/src/canvas/useCanvasView.ts
packages/core/src/canvas/useChromeColors.ts
packages/core/src/canvas/useClientToWorld.ts
packages/core/src/canvas/useExtraLayers.ts
packages/core/src/canvas/useFrameLoop.ts
packages/core/src/canvas/useHitObserver.ts
packages/core/src/canvas/useHostAnchor.ts
packages/core/src/canvas/useHudPointer.ts
packages/core/src/canvas/useIdReaders.ts
packages/core/src/canvas/useInFlightBounds.ts
packages/core/src/canvas/useLateContentRedraw.ts
packages/core/src/canvas/useLayerStack.ts
packages/core/src/canvas/usePaintedCursor.ts
packages/core/src/canvas/useRedrawOn.ts
packages/core/src/canvas/useSceneAdapter.ts
packages/core/src/canvas/useSceneLayersKey.ts
packages/core/src/canvas/useSurfaceInput.ts
packages/core/src/canvas/useSurfaceSize.ts
packages/core/src/canvas/useTiledAlphas.ts
packages/core/src/canvas/useToolCursor.ts
packages/core/src/canvas/useViewAim.ts
packages/core/src/canvas/useViewClientMaps.ts
packages/core/src/canvas/useViewDispatcher.ts
packages/core/src/canvas/useViewHelpers.ts
packages/core/src/canvas/useViewLayerGate.ts
packages/core/src/canvas/useViewNesting.ts
packages/core/src/canvas/useViewOwnDeps.ts
packages/core/src/canvas/useViewPicking.ts
packages/core/src/canvas/useViewRegistrySurface.ts
packages/core/src/canvas/viewIdClaims.ts
packages/core/src/canvas/viewInputs.tsx
packages/core/src/canvas/viewMarkers.ts
packages/core/src/canvas/viewRegistry.tsx
packages/core/src/canvas/viewSnap.ts
packages/core/src/canvas/warmRender.ts
packages/core/src/canvas/wrapNodeOutput.ts

<!-- done: 13 findings, files read: 44 -->
