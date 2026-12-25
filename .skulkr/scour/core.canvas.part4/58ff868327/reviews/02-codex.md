## A null world conversion makes the HUD report an inside pointer as outside
- where: packages/core/src/canvas/useHudPointer.ts:82 (pointerAt)
- scenario: A client-to-world override returns null over a noninteractive portion of the canvas. The pointer still lies inside the measurable canvas layout box, but the HUD reports inCanvas false instead of reporting inCanvas true with a null world point.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: layout containment depends on world conversion
- confidence: sure

## A new duplicate can displace the view that just inherited its id
- where: packages/core/src/canvas/viewIdClaims.ts:22 (createViewIdClaims)
- scenario: A holds an id and B is waiting. In a single React commit A unmounts and a new C registers that id. Cleanup promotes B, but C takes it from B before the microtask runs. The first waiting view should keep the id when the former owner leaves.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/CanvasView.tsx
- size: design
- cause: handoff recovery has no owner identity
- confidence: sure

## Hidden root markers can still grab input
- where: packages/core/src/canvas/viewMarkers.ts:94 (markerAt)
- scenario: A SceneCanvas hides a root marker via layerVisibility or omits its render-layer id from layerOrder. The marker disappears, but pressing its former outline still starts a marker drag because markerAt checks every registered marker for that target.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewRegistrySurface.ts, packages/core/src/canvas/useViewPicking.ts
- size: function
- cause: marker picking bypasses the paint gate
- confidence: sure

## Nested views can draw a scene layer that their pick gate rejects
- where: packages/core/src/canvas/useViewNesting.ts:125 (layerIsPainted)
- scenario: The root stack contains a background and two scene layers. A parent view keeps just the scene layers, and its child uses layers={layers => layers.slice(1)} to skip the first layer offered by its parent. The child draws the second scene layer only, but its pick gate applies slice(1) to the root stack and separately checks the parent. Both checks accept the first scene layer, so an invisible node can be selected.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the pick gate narrows a different stack from paint
- confidence: sure

## A slot layer painted above a view cannot claim input over it
- where: packages/core/src/canvas/useExtraLayers.ts:66 (paintedExtras)
- scenario: Give a custom slot layer a hitTest and use the surface layerOrder to paint it above an interactive picture-in-picture view. The slot draws over the view, but claimsAbove checks only registered extras and the view receives the press through the visible slot.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/Canvas.tsx, packages/core/src/canvas/useViewRegistrySurface.ts
- size: function
- cause: occlusion excludes slot layers
- confidence: sure

## Changing camera bounds at a fixed canvas size leaves the view outside the new bounds
- where: packages/core/src/canvas/useCanvasView.ts:179 (useReclampOnResize)
- scenario: Pan an uncontrolled SceneCanvas and replace its viewBounds with a smaller rectangle while keeping the same canvas dimensions. The commit can repaint the old camera beyond the newly supplied limits. The reclamp effect depends on dimensions and a stable callback, so the new bounds take effect only after a camera write or resize.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/Canvas.tsx, packages/core/src/canvas/SceneCanvas/useCanvasCamera.ts
- size: function
- cause: clamp scheduling omits bounds changes
- confidence: sure

## Warming one render waits for image requests from unrelated renders
- where: packages/core/src/canvas/warmRender.ts:93 (settleImages)
- scenario: A canvas starts a slow image request and an export then calls warmRender for text-only commands. The export waits for the unrelated image, potentially indefinitely, although its own render needs no pictures.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: function
- cause: image settling snapshots the global cache
- confidence: sure

## A measured canvas collapse is suppressed as though measurement had never happened
- where: packages/core/src/canvas/useSurfaceSize.ts:37 (useSurfaceSize)
- scenario: An auto-sized canvas reports 600 by 400, then its panel collapses to zero width and later opens at the same size. The documented resize callback never receives the collapsed size, and reopening is deduplicated against the pre-collapse report.
- evidence: read
- severity: low
- fix: packages/routing/src/viewport/useElementSize.ts
- size: function
- cause: zero size doubles as the unmeasured sentinel
- confidence: sure

## A layer selector can stay stale when its inputs change
- where: packages/core/src/canvas/useViewNesting.ts:126 (layerIsPainted)
- scenario: A view keeps the same layers callback and reads a mutable preference from it to choose between two scene layers, then requests a redraw after changing the preference. Paint calls the selector again and shows the new layer, but the memoized pick gate keeps the layer set it captured before the change.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneLayerPaint.ts
- size: function
- cause: layer membership cache keys on selector identity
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
