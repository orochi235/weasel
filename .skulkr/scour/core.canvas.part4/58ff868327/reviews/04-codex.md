## HUD reports the pointer outside the canvas when the world override declines the point
- where: packages/core/src/canvas/useHudPointer.ts:82 (pointerAt)
- scenario: A custom conversion returns null over a region inside the input element. The HUD reports inCanvas false even though the client point is inside its layout box. The world answer should be null and containment should still reflect the layout box.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/useHudPointer.ts
- size: function
- cause: world conversion success gates client containment
- confidence: sure

## A nested view can pick a scene layer it omitted from its drawing
- where: packages/core/src/canvas/useViewNesting.ts:125 (layerIsPainted)
- scenario: Stack layers A and B on the surface. Let a parent view omit A, and let its child use a layers callback that takes the first scene layer it receives. The child paints B because it filters the parent's stack. Its gate runs the callback on the surface stack and picks A, after which the parent gate rejects A too. The visible nodes on B cannot be selected.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewNesting.ts
- size: function
- cause: picking and drawing filter different source stacks
- confidence: sure

## A marker hidden by layer settings still captures presses
- where: packages/core/src/canvas/viewMarkers.ts:94 (markerAt)
- scenario: Hide an interactive root marker with layerVisibility set to false for its view-marker layer id, and press where the outline would be. Drawing filters it out but markerAt walks all live registrations and can capture the gesture.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/viewMarkers.ts, packages/core/src/canvas/viewRegistry.tsx, packages/core/src/canvas/useViewPicking.ts
- size: design
- cause: marker picking bypasses the painted layer stack
- confidence: sure

## A read-only view's marker captures a drag that cannot move its source
- where: packages/core/src/canvas/viewMarkers.ts:103 (markerAt)
- scenario: Give the source CanvasView a controlled view without onViewChange and display its interactive marker in a second view. Pressing the marker captures a drag because grabViewMarker sees a registry writer for every string source. The source's setAim returns false on every move, leaving the camera stationary and blocking the gesture underneath.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/viewMarkers.ts, packages/core/src/canvas/viewRegistry.tsx, packages/core/src/canvas/useViewAim.ts, packages/core/src/domains/viewports/viewMarker.ts
- size: design
- cause: registry writer exists even for read-only sources
- confidence: sure

## A canvas skips resize notifications when a filling axis collapses and reopens
- where: packages/core/src/canvas/useSurfaceSize.ts:37 (useSurfaceSize)
- scenario: A 600 by 400 measured canvas sits in a collapsible panel. Collapse the panel to a zero-height content box and reopen it to 400 pixels. The collapse is treated as unmeasured and the original size is still the last reported one, so neither change reaches onResize.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useSurfaceSize.ts, packages/routing/src/viewport/useElementSize.ts
- size: design
- cause: genuine zero size doubles as the unmeasured sentinel
- confidence: sure

## A view slot can intercept a press through a marker painted over it
- where: packages/core/src/canvas/useViewPicking.ts:61 (useViewPicking)
- scenario: An interactive marker in a secondary view overlaps a custom slot with hitTest. CanvasView appends marker layers after the view's drawn slots, so the outline is on top. The picker asks the slot first and sends the press to the obscured affordance.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewPicking.ts
- size: function
- cause: affordance precedence reverses slot and marker paint order
- confidence: sure

## Swapping a marker's external source leaves redraw subscribed to the old source
- where: packages/core/src/canvas/viewMarkers.ts:88 (createViewMarkerRegistry)
- scenario: Replace a mounted marker's subscribable source object while keeping its id and target. ViewMarker requests a paint after the prop change and the line uses the new source once. The registered layer still has the old source's subscription, so later changes from the new source do not repaint the marker and the old source stays subscribed.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/viewMarkers.ts, packages/core/src/canvas/ViewMarker.tsx
- size: function
- cause: source replacement leaves the registration and subscription intact
- confidence: sure

## A detached canvas paints before its required input element exists
- where: packages/core/src/canvas/useCanvasPaint.ts:95 (useCanvasPaint)
- scenario: A detached pane supplies its width, height and a non-null paint target while its inputElement ref is still null. The frame binds and paints the tile even though paintInto documents that nothing renders without the input element.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/useCanvasPaint.ts
- size: line
- cause: paint readiness checks only the output element
- confidence: sure

## A failing redraw subscription leaks earlier subscriptions
- where: packages/core/src/canvas/useRedrawOn.ts:11 (useRedrawOn)
- scenario: Provide two redrawOn sources, the first a live store and the second a source whose subscription fails. The first listener is already installed when the effect throws and React never gets its cleanup. The repository's subscribeToSources helper explicitly handles this failure and also continues cleanup after a failing unsubscribe.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/useRedrawOn.ts
- size: function
- cause: subscription loop has no rollback
- confidence: sure

## A failing layer subscription leaks earlier subscriptions in the composed stack
- where: packages/core/src/canvas/useLayerStack.ts:94 (useComposedLayers)
- scenario: Place a subscribed layer before a custom layer whose subscribe throws. The canvas effect exits before returning cleanup, so the earlier layer retains its listener. A failing unsubscribe likewise prevents later layers from being released.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/useLayerStack.ts
- size: function
- cause: subscription loop has no rollback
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

<!-- done: 9 findings, files read: 42 -->
