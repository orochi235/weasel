## A newly writable controlled camera can stay outside its bounds
- where: packages/core/src/canvas/useCanvasView.ts:191 (reclamp)
- scenario: Mount a controlled view outside a measured viewBounds with no onViewChange, then add the handler without changing the bounds or dimensions → the first commit records the clamp key despite having no way to apply the clamp, and the second commit skips the clamp request to the newly available handler.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: clamp key recorded before checking writability
- confidence: sure

## Timeline export can leave playback paused if checkpoint setup throws
- where: packages/core/src/canvas/timelineFrames.ts:94 (renderTimelineFrames)
- scenario: Supply a SteppedTimeline adapter whose checkpoint throws when its backing player is no longer available → export has already paused the timeline, and the exception bypasses the finally block that restores playback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: timeline setup precedes cleanup scope
- confidence: likely

## Two waiting views rebuilding in one commit can swap queue positions
- where: packages/core/src/canvas/viewIdClaims.ts:51 (createViewIdClaims)
- scenario: A holds an id while B and C wait in that order. B and C both rebuild their registrations in one commit, with cleanups in B/C order and setups in B/C order → both vacate index zero and C reinserts ahead of B. When A leaves, C takes the id despite B arriving first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: saved array indexes shift as other waiters leave
- confidence: sure

## A marker drag can transfer to a different marker that takes the same id
- where: packages/core/src/canvas/viewMarkers.ts:111 (markerHit)
- scenario: Start dragging the active marker, then unmount it while a second marker with the same id and target is waiting → the next move resolves the waiting marker by id and target, so the in-flight drag can write to the replacement using the first marker's grab.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drag continuation reidentifies its marker by a reusable id
- confidence: likely

## A finite looping export without checkpoint spends the same lap on consecutive frames
- where: packages/core/src/canvas/timelineFrames.ts:101 (renderTimelineFrames)
- scenario: Pass an animator handle through the supported stepped adapter that forwards seek, loop and setLoop but omits checkpoint. Export a 1000 ms two-pass timeline from 1250 to 1750 ms at 4 fps → seeking 1250 spends the final lap, so the next seek at 1500 lands at 1000 instead of 500. The saved loop allowance is used only on exit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: per-frame restoration only handles checkpoints
- confidence: sure

## A detached input element can leave hover state behind when replaced
- where: packages/core/src/canvas/useSurfaceInput.ts:39 (useSurfaceInput)
- scenario: Hover a layer on a paintInto canvas, then replace its inputElement while the pointer stays still → the old listeners are detached without calling onLeave, and the unchanged painted stack leaves its hover state set until another pointer event reaches the new element.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: input detachment silently removes the leave listener
- confidence: sure

## Root layer hits can resolve a slot that the full stack replaced
- where: packages/core/src/canvas/useExtraLayers.ts:90 (hitTestExtrasIn)
- scenario: Give a hit-testable custom slot an id also used by a later CanvasView and name it in layerOrder → paint chooses the later viewport layer, but CanvasExtensionApi.hitTestExtras builds a stack without views and can return the invisible slot's hit.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/Canvas.tsx
- size: function
- cause: hit testing projects away layers before resolving order and id collisions
- confidence: sure

## A layer shadowed by a later overlay can still report that it paints
- where: packages/core/src/canvas/useExtraLayers.ts:83 (isLayerPainted)
- scenario: Register a layer with the same id as a later debug or cursor layer and include that id in layerOrder → the full stack paints the later layer, but isLayerPainted checks only slots and registrations and tells the registered layer's owner it can take keys.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/Canvas.tsx
- size: function
- cause: membership checked against an incomplete paint stack
- confidence: sure

## An overwritten viewport still participates in view lookup
- where: packages/core/src/canvas/viewRegistry.tsx:207 (onScreen)
- scenario: Register a hitless extra layer with the id of an interactive CanvasView and include that id in root layerOrder → the extra paints in its place, but viewAt can still report the view, and input can resolve into its dispatcher because claimsAbove finds no hit on the replacement.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewRegistrySurface.ts
- size: function
- cause: viewport membership checked against only viewport layers
- confidence: sure

## Rebuilding one child view can move it in front of its peers
- where: packages/core/src/canvas/viewRegistry.tsx:242 (ViewRegistryProvider register callback)
- scenario: Mount two overlapping child CanvasViews at their default order and change the first view's label → CanvasView rebuilds its registration, and the registry gives it a fresh sequence number. The first child now paints and receives input above the second despite their unchanged order and mount positions.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/viewIdClaims.ts
- size: function
- cause: paint tiebreak keyed to registration rebuilds instead of owner
- confidence: sure

## View bounds functions receive a different density at paint and hit time
- where: packages/core/src/canvas/useViewRegistrySurface.ts:64 (useViewRegistrySurface)
- scenario: Use a CanvasView bounds function to size a panel at 200 device pixels via width = 200 / (dims.dpr ?? 1) on a DPR 2 canvas → paint passes DPR 2 and draws a 100 CSS-pixel panel, but registry resolution reads dimsRef with only width and height and routes a 200 CSS-pixel panel.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/Canvas.tsx
- size: function
- cause: surface frame drops the density supplied to paint
- confidence: sure

## Nested bounds functions lose density even while painting
- where: packages/core/src/canvas/useViewNesting.ts:57 (frameIn)
- scenario: Nest a view whose bounds uses dims.dpr to keep a fixed physical-pixel size → even during paint with DPR 2 the nested view receives the parent's plain rect, so the same bounds function produces a panel twice as wide in device pixels when nested.
- evidence: read
- severity: low
- fix:
- size: line
- cause: parent rect replaces dimensions without carrying density
- confidence: sure

## A before-paint id read can rebuild the previous tiled frame from edited content
- where: packages/core/src/canvas/useFrameLoop.ts:81 (runPaint)
- scenario: Paint a tiled scene without reading its ids, move a node, then read ids from subscribeBeforePaint on the pending redraw → runPaint has cleared the content flag before the subscriber runs, so useIdReaders rebuilds the previous frame's deferred commands from the edited scene. The result can name a node at its new position while the old pixels are still on screen.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useIdReaders.ts
- size: function
- cause: pending content cleared before observers of the old frame run
- confidence: sure

## A receiver-dependent depth method throws during hit ranking
- where: packages/core/src/canvas/topmostOf.ts:64 (pickHighestZ)
- scenario: Pass a typed adapter with compareZ(a, b) implemented as a class method that reads its instance's layer order → two unrelated hits cause an unbound call and throw when the method reads this. getZIndex has the same problem.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: adapter methods extracted and invoked without their receiver
- confidence: sure

## Overlapping exports can restore the same timeline to the wrong position and pause state
- where: packages/core/src/canvas/timelineFrames.ts:95 (renderTimelineFrames)
- scenario: Advance export A through its first yielded frame, advance export B on the same playing timeline through a frame, then close A before B → A restores playback while B still holds the timeline, and B later restores A's sampled playhead instead of the original playhead.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: overlapping iterators independently checkpoint and restore shared playback
- confidence: sure

## A view whose frame grows during an outer camera move stays outside its bounds
- where: packages/core/src/canvas/useViewAim.ts:98 (useViewAim)
- scenario: Give an uncontrolled CanvasView viewBounds and a bounds function that widens the viewport as the outer camera zooms. Pan the inner camera against its right limit, then zoom the outer camera imperatively → the viewport paints wider and exposes world outside viewBounds. The only automatic reclamp is an effect on a CanvasView commit, while the outer camera writes and repaints without a React commit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: live frame changes do not drive the bounds clamp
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

<!-- done: 16 findings, files read: 44 -->
