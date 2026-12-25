## Tiled ID reads can observe scene edits that have not been painted
- where: packages/core/src/canvas/useCanvasPaint.ts:159 (useCanvasPaint)
- scenario: Enable tile caching, paint a shape, then move it and call readIdsSync before the scheduled redraw. The first read runs drawLayers lazily against the live scene and can report the shape at its new location while the displayed frame still has it at its old location. The ID read should represent the last painted frame.
- evidence: read
- severity: medium
- size: design
- cause: lazy regeneration from mutable frame inputs
- confidence: sure

## A null coordinate override makes the HUD report an inside pointer as outside
- where: packages/core/src/canvas/useHudPointer.ts:82 (pointerAt)
- scenario: Supply a clientToWorld override that returns null over an unmapped area of the canvas. The HUD reports inCanvas false even when the point is within the measured content box. The documented geometric containment and the availability of a world point should be independent.
- evidence: read
- severity: low
- size: line
- cause: world conversion gates containment
- confidence: sure

## A fill-sized canvas skips resize notification when it collapses to zero
- where: packages/core/src/canvas/useSurfaceSize.ts:40 (useSurfaceSize)
- scenario: A parent collapses a measured 400 px fill axis to zero, then reopens it at 400 px. onResize hears neither transition because the measured zero is treated as unmeasured and the reopened size is compared with the old report.
- evidence: read
- severity: medium
- fix: packages/routing/src/viewport/useElementSize.ts
- size: design
- cause: measured zero doubles as the unmeasured sentinel
- confidence: sure

## Nested bounds and camera thunks lose their frame's device pixel ratio
- where: packages/core/src/canvas/useViewNesting.ts:54 (useViewNesting)
- scenario: On a DPR 2 paint, a nested bounds thunk that uses dims.dpr to reserve a fixed number of device pixels receives only its parent's rect and falls back to DPR 1. The same thunk on a top-level view receives the paint density.
- evidence: read
- severity: low
- size: line
- cause: rect substituted for dimensions
- confidence: sure

## A hidden view marker can still grab a press
- where: packages/core/src/canvas/viewMarkers.ts:94 (createViewMarkerRegistry)
- scenario: Hide a root marker with layerVisibility using its view-marker:<id> layer ID, while marker dragging is enabled. The marker disappears, but pressing its former outline still returns its drag affordance. Picking should use the painted marker stack.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/viewRegistry.tsx
- size: function
- cause: marker picking ignores layer gating
- confidence: sure

## A controlled root camera reports a successful aim write without a handler
- where: packages/core/src/canvas/viewRegistry.tsx:259 (ViewRegistryProvider)
- scenario: Mount SceneCanvas with a controlled view and no onViewChange, then call setAim(null, rectAim(...)). The always-installed surface writer discards the update and the registry returns true. The documented return is false when the write has nowhere to go.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewRegistrySurface.ts, packages/core/src/canvas/Canvas.tsx, packages/core/src/canvas/useCanvasView.ts
- size: design
- cause: surface writer exposes no acceptance result
- confidence: sure

## A density-sensitive top-level view can paint and route input in different rectangles
- where: packages/core/src/canvas/useViewRegistrySurface.ts:43 (useViewRegistrySurface)
- scenario: Give a top-level CanvasView a bounds thunk that divides a device-pixel inset by dims.dpr, defaulting to 1, and paint on a DPR 2 surface. Paint calls the thunk with DPR 2, but the registry publishes Canvas's width-and-height-only dimsRef, so input routes using the DPR 1 inset. The same view should resolve to the same rectangle on both paths.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/Canvas.tsx
- size: function
- cause: surface frame omits the paint density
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

<!-- done: 7 findings, files read: 42 -->
