## An unmappable HUD point is reported outside the canvas
- where: packages/core/src/canvas/useHudPointer.ts:82 (pointerAt)
- scenario: A custom conversion returns null over a gutter inside the canvas content box. The HUD reports inCanvas false even though the pointer is inside the box. It should report inCanvas true with world null.
- evidence: read
- severity: low
- size: line
- cause: world mapping gates box containment
- confidence: sure

## The tiled ID read can pick content added after the last paint
- where: packages/core/src/canvas/useCanvasPaint.ts:159 (useCanvasPaint)
- scenario: Paint a tiled scene, insert a node into it, then call readIdsSync before the next animation frame and before any ID read for the prior frame. The lazy draw walks the live scene after insertion and can return the new node's ID even though the last displayed frame never contained it. ID reads should use the content of the last painted frame.
- evidence: read
- severity: medium
- size: design
- cause: lazy command reconstruction reads mutable scene state
- confidence: sure

## A nested view can paint a layer that its picker rejects
- where: packages/core/src/canvas/useViewNesting.ts:126 (useViewNesting / layerIsPainted)
- scenario: A parent narrows its stack to one scene layer and its child uses layers={layers => layers.slice(0, 1)}. The child paints that scene layer because its callback receives the parent's stack. Picking runs the callback against the full surface stack, whose first entry can be a background layer, and rejects the visible nodes. Picking and painting should narrow the same input stack.
- evidence: read
- severity: medium
- size: function
- cause: pick gate starts from the surface stack
- confidence: sure

## Hidden view markers still intercept presses
- where: packages/core/src/canvas/viewMarkers.ts:99 (createViewMarkerRegistry / markerAt)
- scenario: Bind marker drag and hide a marker with layerVisibility set to false for its view-marker layer ID. The marker is absent from the painted frame, but markerAt walks the unfiltered registrations and still turns a press on its former outline into a marker drag. The press should reach the visible content.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/viewRegistry.tsx, packages/core/src/canvas/CanvasView.tsx
- size: design
- cause: marker hit testing bypasses the paint gate
- confidence: sure

## Marker hit order ignores the surface's explicit layer order
- where: packages/core/src/canvas/viewMarkers.ts:100 (createViewMarkerRegistry / markerAt)
- scenario: Two interactive root markers overlap and layerOrder places the earlier-mounted marker above the later-mounted one. A press on their shared outline starts dragging the later-mounted marker. The upper painted marker should get first refusal.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/viewRegistry.tsx
- size: function
- cause: hit testing reverses mount order
- confidence: sure

## Setting the root aim reports success for a read-only controlled camera
- where: packages/core/src/canvas/viewRegistry.tsx:259 (ViewRegistryProvider / setAim)
- scenario: A SceneCanvas holds a fixed controlled view without an onViewChange callback. A view marker targeting the root asks setAim to move it. The root's setViewFromInput has no recipient and leaves the camera unchanged, yet setAim reports true. The result should be false when the write has nowhere to go, as it is for a controlled child view.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewRegistrySurface.ts, packages/core/src/canvas/Canvas.tsx
- size: design
- cause: a present writer is treated as an accepted write
- confidence: sure

## A filling surface suppresses its zero-size resize notification
- where: packages/core/src/canvas/useSurfaceSize.ts:40 (useSurfaceSize)
- scenario: Collapse a measured workspace from 640 pixels wide to 0, then reopen it at 640. A consumer of onResize hears neither transition because the hook treats the measured zero as unmeasured and retains the old reported size. Both actual size changes should be reported.
- evidence: read
- severity: medium
- size: function
- cause: zero size doubles as the unmeasured sentinel
- confidence: sure

## Changing view bounds at a fixed canvas size leaves the root camera outside them
- where: packages/core/src/canvas/useCanvasView.ts:180 (useReclampOnResize)
- scenario: Replace viewBounds after switching to a smaller document in a fixed-size workspace. The uncontrolled root camera can keep showing its old position outside the new bounds until a resize or camera write. It should be constrained when the new bounds take effect.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/Canvas.tsx
- size: function
- cause: reclamp depends on size changes alone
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
