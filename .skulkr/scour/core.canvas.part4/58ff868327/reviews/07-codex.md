## Timeline adapters without checkpoints spend extra laps during export
- where: packages/core/src/canvas/timelineFrames.ts:100 (renderTimelineFrames)
- scenario: A caller wraps an animator handle, forwarding the documented required methods and loop/setLoop but omitting the optional checkpoint. Export a 1000 ms timeline with one repeat through 2000 ms at 10 fps. Seeking to 1100 ms spends the repeat, then the 1200 ms seek starts from the depleted loop state and reaches the end pose instead of the 200 ms pose of the repeat.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/timelineFrames.ts
- size: function
- cause: Per-frame restoration only runs with a checkpoint
- confidence: sure

## A failed checkpoint leaves the timeline paused
- where: packages/core/src/canvas/timelineFrames.ts:95 (renderTimelineFrames)
- scenario: Supply a SteppedTimeline adapter whose checkpoint throws while saving its state. Export rejects after pausing the timeline, before the cleanup block starts, so playback stays paused and the owned raster session is never disposed.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/timelineFrames.ts
- size: function
- cause: Timeline setup occurs outside the cleanup block
- confidence: likely

## Adding a controlled camera handler can leave the camera outside its bounds
- where: packages/core/src/canvas/useCanvasView.ts:191 (reclamp)
- scenario: Mount a fixed controlled camera outside viewBounds with no onViewChange, then add the handler or remove the controlled view so the camera becomes writable. With the same size and bounds, the cached key suppresses reclamping even though the earlier pass could never move the camera.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useCanvasView.ts
- size: line
- cause: Clamp key recorded before checking writability
- confidence: sure

## A marker drag transfers to a replacement marker
- where: packages/core/src/canvas/viewMarkers.ts:112 (markerHit)
- scenario: Start dragging the first of two markers with the same id and target, then unmount it during the drag. The waiting marker becomes live. The next pointer move finds that replacement by id and target and sends it a write calculated from the old marker's starting aim. Removing the grabbed marker should end its writes.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/viewMarkers.ts
- size: line
- cause: Active drag tracks a reusable id instead of the grabbed layer
- confidence: sure

## Rebuilding two waiting views can reverse their claim priority
- where: packages/core/src/canvas/viewIdClaims.ts:56 (createViewIdClaims)
- scenario: A holds an id while B then C wait for it. B and C both rebuild in one React commit, with their old registrations cleaned up before either new registration mounts. B and C each vacate index 0. B rejoins at 0, then C rejoins at 0 ahead of B. Removing A now promotes C even though B waited first.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/viewIdClaims.ts
- size: function
- cause: Queue positions shift during batched cleanup
- confidence: sure

## Layer registration can report a layer as painted after a later stack entry replaces it
- where: packages/core/src/canvas/useExtraLayers.ts:82 (isLayerPainted)
- scenario: Configure an explicit layerOrder containing a view id and register a custom layer with that same id. The composed canvas stack keeps the later custom layer, yet the registry ranks only view layers and still resolves the view's rectangle for input. Conversely, register a layer with the painted cursor's id and include it in layerOrder. isLayerPainted reports true for the registered layer even though the later cursor entry owns that id in the actual paint stack.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useExtraLayers.ts, packages/core/src/canvas/useViewRegistrySurface.ts, packages/core/src/canvas/viewRegistry.tsx, packages/core/src/canvas/Canvas.tsx
- size: design
- cause: Layer membership is decided from different subsets of the paint stack
- confidence: sure

## Interleaved exports can leave a playing timeline paused and displaced
- where: packages/core/src/canvas/timelineFrames.ts:90 (renderTimelineFrames)
- scenario: Start exporting a playing timeline at 300 ms and let the iterator yield its first frame at 0 ms. Start a second export of the same timeline while the first consumer is encoding its image. Finish or close the first iterator, then close the second. The second restores the first export's 0 ms playhead and paused state, overwriting the original position and playback state that the first restored.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/timelineFrames.ts
- size: function
- cause: Overlapping export lifetimes share mutable playback state
- confidence: sure

## An id read in a before-paint callback can see an unpainted edit
- where: packages/core/src/canvas/useFrameLoop.ts:81 (runPaint)
- scenario: On a tiled canvas, leave the last frame's lazy id commands unread, then move a pickable node and request a redraw. A subscribeBeforePaint callback reads the ids. runPaint has already cleared contentPending, so the id reader builds commands from the edited scene before the new pixels land, and reports the new node position against the old picture.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useFrameLoop.ts, packages/core/src/canvas/useIdReaders.ts
- size: function
- cause: Content marked current before paint begins
- confidence: sure

## A derived view's camera subscribers never hear its camera move
- where: packages/core/src/canvas/useCanvasView.ts:165 (adoptControlled)
- scenario: Subscribe through the cameraRef of an aim-held view, then change its aim prop or resize its frame. getView and paint use the new derived camera, but adoptControlled skips thunks, so subscribeView receives no change. The same happens to a view derived from the outer camera when that camera pans.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useCanvasView.ts, packages/core/src/canvas/useViewAim.ts, packages/core/src/canvas/CanvasView.tsx
- size: design
- cause: Camera change notifications only track writes and literal controlled values
- confidence: sure

## Replacing a surface input element can strand layer hover state
- where: packages/core/src/canvas/useSurfaceInput.ts:39 (useSurfaceInput)
- scenario: A detached canvas's layer highlights an item in onUncapturedMove and clears it in onUncapturedLeave. Replace the input element while the highlighted layer stays in the paint stack. Detaching the old element removes its pointerleave listener without notifying the layer. With the pointer outside the replacement, the old highlight persists.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useSurfaceInput.ts, packages/core/src/canvas/layerHover.ts
- size: function
- cause: Input teardown drops listeners without ending hover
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

<!-- done: 10 findings, files read: 44 -->
