## Reclamping can miss a camera that gains a change handler
- where: packages/core/src/canvas/useCanvasView.ts:185 (reclamp)
- scenario: Mount a controlled camera outside explicit viewBounds without onViewChange, then install the handler with the same bounds and size. The read-only commit already recorded the clamp key. The next commit skips the clamp, so the newly writable camera stays outside the bounds until a resize or bounds change.
- evidence: read
- severity: low
- size: line
- cause: clamp key recorded before checking writability
- confidence: sure

## The HUD discards a valid custom world point on a flattened canvas
- where: packages/core/src/canvas/useHudPointer.ts:83 (pointerAt)
- scenario: A canvas under scaleX(0) supplies a custom clientToWorld projection that still returns a point, for instance using another element as its coordinate reference. The canvas handle returns that point, but the HUD clears it because the default content-box inverse failed. The HUD can report the override's world point with inCanvas false.
- evidence: read
- severity: low
- size: line
- cause: default box inversion gates the custom projection
- confidence: sure

## Timeline export spends finite loops across frames for adapters without checkpoints
- where: packages/core/src/canvas/timelineFrames.ts:99 (renderTimelineFrames)
- scenario: Pass a timeline wrapper exposing loop and setLoop but omitting the optional checkpoint. Export across two laps of a 1000 ms timeline with one repeat at 10 fps. The seek to 1100 ms spends the repeat. The 1200 ms seek then clamps to 1000 ms, where it should land at 200 ms in the repeat. The original loop count is only written back after the export.
- evidence: read
- severity: medium
- size: function
- cause: per-frame reset only handles checkpoints
- confidence: sure

## Before-paint ID reads can replay an edited scene against an old tiled frame
- where: packages/core/src/canvas/useFrameLoop.ts:81 (runPaint)
- scenario: Paint a tiled scene and leave its lazy ID commands unbuilt. Move a node and let the requested frame start. A subscribeBeforePaint callback calls readIdsSync. The content flag was cleared before the callback, so the read builds commands from the moved node while the old pixels are still on screen. The read should reject the stale replay while the new frame is in progress.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useIdReaders.ts
- size: function
- cause: content marked current before before-paint callbacks
- confidence: sure

## A lazy ID replay that throws is later treated as a frozen frame
- where: packages/core/src/canvas/useCanvasPaint.ts:170 (useCanvasPaint)
- scenario: A custom layer's draw succeeds in a tiled paint but throws during the first lazy ID replay, for example because its external data was temporarily unavailable. After the data recovers and schedules a redraw, a read before that redraw sees built true and skips repainting. The memo has no commands and retries against the changed data. The old frame should stay marked unbuilt until commands actually exist.
- evidence: read
- severity: low
- size: line
- cause: built flag set before successful command generation
- confidence: sure

## Rebuilding two waiting views can reverse their claim order
- where: packages/core/src/canvas/viewIdClaims.ts:55 (createViewIdClaims)
- scenario: A holds an ID while B and C wait in that order. Both waiting siblings rebuild their registrations in one React passive-effect flush. Cleaning up B then C saves queue index zero for both. Setting up B then C inserts C in front of B. When A unmounts, C takes the ID despite B arriving first.
- evidence: read
- severity: low
- size: function
- cause: saved queue indices shift during other cleanups
- confidence: sure

## An in-flight marker drag can take over a replacement marker
- where: packages/core/src/canvas/viewMarkers.ts:111 (createViewMarkerRegistry)
- scenario: Begin dragging a marker, then unmount it while another registered marker with the same ID and target is waiting. On the next move the old grab resolves to the newly promoted marker, and writes to its source using the first marker's start aim. Removing a marker should end its ability to write.
- evidence: read
- severity: medium
- size: line
- cause: drag tracks public ID instead of registration identity
- confidence: sure

## View lookup can return a viewport that the full layer stack suppresses
- where: packages/core/src/canvas/viewRegistry.tsx:207 (onScreen)
- scenario: Give a viewport an ID also used by a later registered layer, and list that ID in the surface layerOrder. The full paint stack keeps the later layer. The view-only stack keeps the viewport, so viewAt returns it and gestures can route to its invisible camera when the later layer has no hitTest. Visibility and routing should use the same winning layer as paint.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewRegistrySurface.ts
- size: function
- cause: resolving layer IDs against a view-only stack
- confidence: sure

## A registered layer can intercept pointers after a debug overlay replaces it
- where: packages/core/src/canvas/useExtraLayers.ts:93 (useExtraLayers)
- scenario: Register a layer with a hitTest under the debug-overlay ID, include that ID in layerOrder, and enable the built-in debug overlay. The full stack keeps the built-in overlay, which has no hitTest. The direct hitTestExtras path resolves the ID among slots and extras only, so the invisible registered layer still claims a press.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/Canvas.tsx
- size: function
- cause: resolving layer IDs against an incomplete paint stack
- confidence: sure

## Nested picking can hide the scene layer that the view actually paints
- where: packages/core/src/canvas/useViewNesting.ts:133 (layerIsPainted)
- scenario: Supply a custom scene carrier with the same scene:<id> as a slot carrier, placed after it in the surface stack. Name that render ID in a CanvasView layerOrder. The last carrier paints, but picking checks the first carrier by identity and rejects nodes of that scene layer.
- evidence: read
- severity: medium
- size: function
- cause: first-match lookup disagrees with last-match paint ordering
- confidence: sure

## A shared theme token can substitute another chrome role's fallback
- where: packages/core/src/canvas/useChromeColors.ts:26 (useChromeColors)
- scenario: Two custom layers use the same optional theme token and supply different fallback colors for their chrome roles. With the token unset, the first layer's fallback is cached by token and returned to the second role as well. Each role should get its own fallback when there is no theme value.
- evidence: read
- severity: low
- size: function
- cause: color cache omits the role fallback
- confidence: sure

## A view can grab resize handles on an omitted selection overlay
- where: packages/core/src/canvas/useViewPicking.ts:78 (useViewPicking)
- scenario: Select a rectangle and configure a CanvasView to draw the scene but omit the selection overlay via its layers selector. A press on the selected rectangle's handle position still reaches the unconditional chrome fallback after the painted stack misses. Dragging there can resize the rectangle even though the view drew no handle.
- evidence: read
- severity: medium
- size: function
- cause: chrome fallback bypasses the view's layer gate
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
