## Adding a view-change handler leaves the camera outside its bounds
- where: packages/core/src/canvas/useCanvasView.ts:193 (useCanvasView.reclamp)
- scenario: Mount a controlled camera outside fixed viewBounds without onViewChange, then install the handler at the same size and bounds. The first commit records the clamp key before checking writability, so the second commit never sends the newly actionable correction.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: clamp key recorded before writability check
- confidence: sure

## HUD world coordinates discard a successful custom conversion
- where: packages/core/src/canvas/useHudPointer.ts:83 (pointerAt)
- scenario: Supply clientToWorld for a CSS-transformed surface whose content box cannot be inverted. The canvas handle uses the custom answer, but the HUD replaces a successful answer with null when its independent layout conversion fails. The layout failure should only make inCanvas false.
- evidence: read
- severity: low
- fix:
- size: line
- cause: layout hit test overrides custom world conversion
- confidence: sure

## A marker drag transfers to a different marker that takes the same ID
- where: packages/core/src/canvas/viewMarkers.ts:111 (createViewMarkerRegistry.markerHit)
- scenario: Mount two markers with the same ID and target but different writable sources. Start dragging the visible marker and unmount it. The waiting marker becomes visible, and the next move writes the old marker's panned aim to the replacement's source. The removed marker's drag should stop writing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drag re-resolves ID without checking registration identity
- confidence: sure

## Two waiting views can reverse priority when they rebuild together
- where: packages/core/src/canvas/viewIdClaims.ts:56 (createViewIdClaims)
- scenario: Mount holder A and waiters B then C for the same view ID. Change B and C's backgrounds in one commit, rebuilding both registrations. React cleans up B and then C, leaving both with saved queue index zero. When B then C register again, C inserts ahead of B and is promoted first on A's later unmount.
- evidence: read
- severity: low
- fix:
- size: function
- cause: queue indices shift during batched cleanups
- confidence: sure

## Rebuilding an overlapping view can change its stacking order
- where: packages/core/src/canvas/viewRegistry.tsx:244 (ViewRegistryProvider)
- scenario: Mount overlapping CanvasView children A then B with default order, and later change only A's background. CanvasView rebuilds A's registration. The registry assigns a fresh sequence, putting A above B and changing the receiver of presses in the overlap even though neither view moved or changed its order.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/viewIdClaims.ts
- size: function
- cause: paint position follows registration lifetime
- confidence: sure

## An ordered layer can replace a viewport's pixels while the viewport keeps routing input
- where: packages/core/src/canvas/viewRegistry.tsx:207 (ViewRegistryProvider.onScreen)
- scenario: Give a viewport and a later registered overlay the same ID and include it in the surface's layerOrder. The paint stack draws only the last layer with that ID. Routing gates a stack containing just viewports, so the viewport still claims input and viewAt still reports it under the overlay. This also occurs when the replacement has no hitTest.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewRegistrySurface.ts
- size: function
- cause: routing gates a subset of the paint stack
- confidence: sure

## Nested-view layer hit tests receive different view data from their draws
- where: packages/core/src/canvas/useViewPicking.ts:73 (useViewPicking)
- scenario: Add a custom layer that uses CanvasHelpers.viewId to paint and hit-test a control only in one CanvasView. The viewport's draw supplies viewId and the surface helpers, but pressIn receives the view-only helper object. The visible control misses because hitTest sees no viewId.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/CanvasView.tsx
- size: function
- cause: hit path omits the surface half of the draw envelope
- confidence: sure

## A before-paint subscriber can read fresh IDs from an old tiled frame
- where: packages/core/src/canvas/useFrameLoop.ts:80 (useFrameLoop.runPaint)
- scenario: Paint a tiled scene without reading its IDs, then edit a node and request redraw. A subscribeBeforePaint callback calls readIdsSync at the old frame. The loop has already cleared contentPending, so useIdReaders builds commands from the edited scene and reports IDs for pixels that have yet to land. It should return null while the required repaint is in flight.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useIdReaders.ts
- size: function
- cause: content marked current before before-paint callbacks
- confidence: sure

## Stepping a looping timeline spends the same lap on successive frames
- where: packages/core/src/canvas/timelineFrames.ts:101 (renderTimelineFrames)
- scenario: Wrap an animator timeline in the declared SteppedTimeline interface, forwarding loop and setLoop but omitting the optional checkpoint. Export times 110 ms and 120 ms on a 100 ms timeline with one extra lap. The first seek lands at 10 ms and spends the extra lap. The second runs out of laps and lands at 100 ms instead of 20 ms, although the API measures both frames from the initial loop budget.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback loop restoration runs only after export
- confidence: sure

## Derived and aim-held cameras never notify camera subscribers
- where: packages/core/src/canvas/useCanvasView.ts:162 (useCanvasView.adoptControlled)
- scenario: Subscribe through a CanvasView cameraRef and change its controlled aim to a different rectangle. The viewport repaints and getView returns the new camera, but the camera subscriber used by a zoom readout never fires. The aim enters this hook as a thunk and the notification path only tracks concrete view props. A derived camera following the outer camera also changes silently.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/CanvasView.tsx, packages/core/src/canvas/useViewAim.ts
- size: design
- cause: view-change announcements exclude derived cameras
- confidence: sure

## A nested view drops layers its parent explicitly made visible
- where: packages/core/src/canvas/useViewNesting.ts:122 (useViewNesting.drawnLayers)
- scenario: Create a custom layer with defaultVisible false, turn it on in a parent CanvasView's layerVisibility, and give the child no visibility or layer overrides. The child starts with the parent's already-visible stack but re-runs layer defaults and drops the layer. A following view hits the same problem on the followed branch.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/CanvasView.tsx, packages/core/src/canvas/useViewPicking.ts, packages/core/src/canvas/sceneLayerPaint.ts
- size: design
- cause: default visibility reapplied to an already gated stack
- confidence: sure

## A canvas coordinate override sends nested view menus to the wrong client point
- where: packages/core/src/canvas/useViewClientMaps.ts:51 (useViewClientMaps.toClient)
- scenario: Supply a clientToWorld override that subtracts a CSS-pixel offset, then open a menu from an object in a CanvasView. Input reaches the offset-adjusted world point, but the view's worldToClient dep uses the surface's standard DOM conversion, which never inverts the override. The menu is offset from the press. The conversion contract needs an inverse for callers using this override.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/canvasProps.ts, packages/core/src/canvas/deps/surface.ts
- size: design
- cause: forward mapping is customizable and reverse mapping is fixed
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

<!-- done: 12 findings, files read: 44 -->
