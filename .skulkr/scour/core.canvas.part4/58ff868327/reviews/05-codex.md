## A thunk-controlled camera skips resize clamping
- where: packages/core/src/canvas/useCanvasView.ts:165 (reclamp)
- scenario: A CanvasView supplies a camera thunk, viewBounds, and onViewChange. Resize its frame so the computed camera exposes space beyond those bounds. useViewAim calls reclamp after the commit, but reclamp exits for derived cameras without forwarding a correction to onViewChange.
- evidence: read
- severity: medium
- size: function
- cause: derived cameras bypass resize clamping
- confidence: sure

## The HUD reports a pointer outside the canvas when a mapping override declines it
- where: packages/core/src/canvas/useHudPointer.ts:82 (pointerAt)
- scenario: A clientToWorld override returns null over a masked region inside the canvas. The HUD should report inCanvas from the layout box and world as null. It reports both a missing world point and inCanvas false.
- evidence: read
- severity: low
- size: line
- cause: occupancy depends on successful world mapping
- confidence: sure

## A fill-sized surface suppresses resize notifications when it collapses
- where: packages/core/src/canvas/useSurfaceSize.ts:40 (useSurfaceSize)
- scenario: Collapse a measured full-width canvas from 400px to 0px and reopen it to 400px. onResize skips the measured zero and then compares the restored width to the old report, suppressing that notification too.
- evidence: read
- severity: medium
- fix: packages/routing/src/viewport/useElementSize.ts
- size: design
- cause: zero doubles as the unmeasured sentinel
- confidence: sure

## A nested view can select content its layer filter removed
- where: packages/core/src/canvas/useViewNesting.ts:125 (layerIsPainted)
- scenario: A parent paints just scene:B from a surface stack of scene:A and scene:B. Its child uses layers={stack => stack.filter((_, index) => index > 0)} to drop the first available layer. The child paints nothing, but its pick gate applies that filter to the full surface stack and then asks the parent about B. B passes both checks and remains selectable.
- evidence: read
- severity: medium
- size: function
- cause: pick filter runs against a different stack from paint
- confidence: sure

## Hidden view markers still capture drags
- where: packages/core/src/canvas/viewMarkers.ts:94 (markerAt)
- scenario: Keep marker drag bindings enabled and omit view-marker:overview from the root layerOrder. Rendering drops the marker, but a press on its former outline still returns the marker affordance and can move the source view.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/viewRegistry.tsx, packages/core/src/canvas/CanvasView.tsx
- size: design
- cause: marker hit order ignores the painted stack
- confidence: sure

## Setting the root aim reports success for a read-only camera
- where: packages/core/src/canvas/viewRegistry.tsx:255 (setAim)
- scenario: Mount SceneCanvas with a controlled view and no onViewChange. Ask its registry to set a new root aim, as marker interactions do. Canvas always attaches setViewFromInput, which drops the write with no callback, yet the registry returns true as though the camera accepted it.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/Canvas.tsx, packages/core/src/canvas/useViewRegistrySurface.ts
- size: design
- cause: write capability inferred from an always-present callback
- confidence: sure

## A slot layer painted over a view cannot occlude its gestures
- where: packages/core/src/canvas/useExtraLayers.ts:67 (paintedExtras)
- scenario: Use layerOrder to put a custom slot with a hitTest above an interactive CanvasView. A press where the slot covers the view still routes into the view, because claimsAbove checks registered extras only and never considers the slot in its above-view stack.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewRegistrySurface.ts
- size: function
- cause: occlusion only orders externally registered layers
- confidence: sure

## Tiled ID reads can include edits that have never painted
- where: packages/core/src/canvas/useCanvasPaint.ts:157 (useCanvasPaint)
- scenario: Paint a tiled scene, move a node, and call readIdsSync before the requested repaint. If this is the first ID read of that frame, its on-demand draw walks the live scene after the move using the old frame's camera, so IDs can describe pixels that are still absent. The ordinary command path reads the commands captured when painting.
- evidence: read
- severity: medium
- size: design
- cause: deferred command generation reads mutable scene state
- confidence: sure

## Files read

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
<!-- done: 8 findings, files read: 42 -->
