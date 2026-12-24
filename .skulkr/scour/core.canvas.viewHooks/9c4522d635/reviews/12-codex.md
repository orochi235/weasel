# core.canvas.part3

**SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Independent defensive review of consistency across retries and ordinary state transitions. All 49 files matched the commit’s blobs. Source review only.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 5 | 5 |

## CANVAS-P3-001 — Timeline export spends loop laps on successive samples

**Path** `packages/core/src/canvas/timelineFrames.ts:96`  
**Severity** Medium

**Behavior.** Exporting across a loop boundary can render the wrong poses and change how far backward the timeline can play after export. A repeated export can also yield different poses.

**Evidence.** The export loop passes each absolute sample time to `timeline.seek`. The animator interprets a seek beyond one duration relative to the current lap. With a 1,000 ms duration and two laps left, seeking to 1,100 ms spends one lap and lands at 100 ms. The very next sample at 1,200 ms spends another lap, even though both samples belong to the same lap in the export span. The `finally` block restores the remaining loop budget and local playhead time, but the animator’s `setLoop` leaves the internal elapsed lap counter advanced. Reverse playback uses that counter when deciding how many laps it can traverse.

## CANVAS-P3-002 — Hidden or reordered views receive input in registry order

**Path** `packages/core/src/canvas/viewRegistry.tsx:199`  
**Severity** Medium

**Behavior.** A view omitted from the canvas’s `layerOrder` can still capture presses over visible content beneath it. When overlapping views are reordered through `layerOrder`, a press can go to the visually lower view.

**Evidence.** `useLayerStack.ts:75` inserts viewport layers into the canvas stack, and `useCanvasPaint.ts:139` passes the canvas’s visibility and order to the paint walk. The resolver at `viewRegistry.tsx:199` builds candidates in registration order and filters only on `interactive`. The resolver chooses the last containing candidate, so changing the paint order or removing a viewport from it leaves the input order unchanged.

## CANVAS-P3-003 — Deeply nested views escape their immediate parent’s clip

**Path** `packages/core/src/canvas/useViewNesting.ts:44`  
**Severity** Medium

**Behavior.** In a three-level view hierarchy, the deepest view can draw and capture input outside its immediate parent while still inside the outermost view.

**Evidence.** `frameIn` propagates `r.clip ?? r.rect`. A nested parent already has a `clip` inherited from its own parent. Its `resolvable` exposes that clip and its own `rect` separately, so the deepest view inherits the outer clip without intersecting it with the immediate parent’s rectangle. Each viewport is painted as a separate layer, and both the deepest viewport’s draw and its hit test use the resulting clip.

## CANVAS-P3-004 — Changing parallax leaves the scene layer’s tiling mode stale

**Path** `packages/core/src/canvas/useSceneLayersKey.ts:10`  
**Severity** Medium

**Behavior.** Enabling parallax on an existing tiled scene layer can leave it drawing through the world-space tile path. Clearing parallax on a layer built without tiles can leave it untiled until another change rebuilds the stack.

**Evidence.** `useSceneLayersKey` snapshots only the ordered layer IDs. `useSceneSlotLayers` uses that key to memoize the layers built from a stable adapter. The builder checks parallax at construction time and attaches tile options only to non-parallax layers. `setLayerParallax` changes the layer record without changing its ID, so the subscription fires with an identical snapshot and the existing layer keeps its previous tiling configuration.

## CANVAS-P3-005 — Two same-commit replacements can swap a view’s ID holder

**Path** `packages/core/src/canvas/viewIdClaims.ts:19`  
**Severity** Low

**Behavior.** When two mounted views that each have a waiting duplicate both rebuild their registrations in one commit, one can disappear and the waiting duplicate can take over its panel.

**Evidence.** The registry uses one `handedOn` slot for all IDs. If cleanup for view A promotes its waiter, then cleanup for view B promotes another waiter, the second cleanup overwrites the first promotion. When the replacement for A registers in the same commit, its holder no longer matches `handedOn`. The replacement goes into the waiting queue instead of reclaiming A.

## Files read

- `packages/core/src/canvas/useInFlightBounds.ts`
- `packages/core/src/canvas/selectRange.ts`
- `packages/core/src/canvas/useSurfaceSize.ts`
- `packages/core/src/canvas/useCanvasSurface.ts`
- `packages/core/src/canvas/useViewNesting.ts`
- `packages/core/src/canvas/useFrameLoop.ts`
- `packages/core/src/canvas/useClientToWorld.ts`
- `packages/core/src/canvas/useViewDispatcher.ts`
- `packages/core/src/canvas/wrapNodeOutput.ts`
- `packages/core/src/canvas/topmostOf.ts`
- `packages/core/src/canvas/useHitObserver.ts`
- `packages/core/src/canvas/useSceneLayersKey.ts`
- `packages/core/src/canvas/viewMarkers.ts`
- `packages/core/src/canvas/useViewHelpers.ts`
- `packages/core/src/canvas/useViewPicking.ts`
- `packages/core/src/canvas/useCanvasHandle.ts`
- `packages/core/src/canvas/sceneViewRender.ts`
- `packages/core/src/canvas/useLateContentRedraw.ts`
- `packages/core/src/canvas/viewRegistry.tsx`
- `packages/core/src/canvas/useViewRegistrySurface.ts`
- `packages/core/src/canvas/warmRender.ts`
- `packages/core/src/canvas/shownNodes.ts`
- `packages/core/src/canvas/testing/stubCanvasContext.ts`
- `packages/core/src/canvas/useCanvasPaint.ts`
- `packages/core/src/canvas/usePaintedCursor.ts`
- `packages/core/src/canvas/selectionChrome.ts`
- `packages/core/src/canvas/viewInputs.tsx`
- `packages/core/src/canvas/useCanvasRenderer.ts`
- `packages/core/src/canvas/useRedrawOn.ts`
- `packages/core/src/canvas/useHostAnchor.ts`
- `packages/core/src/canvas/slopsDebugLayer.ts`
- `packages/core/src/canvas/useHudPointer.ts`
- `packages/core/src/canvas/viewSnap.ts`
- `packages/core/src/canvas/useCanvasView.ts`
- `packages/core/src/canvas/useViewOwnDeps.ts`
- `packages/core/src/canvas/useCanvasElements.ts`
- `packages/core/src/canvas/trimOverrides.ts`
- `packages/core/src/canvas/useViewLayerGate.ts`
- `packages/core/src/canvas/viewIdClaims.ts`
- `packages/core/src/canvas/useSceneAdapter.ts`
- `packages/core/src/canvas/useViewAim.ts`
- `packages/core/src/canvas/useToolCursor.ts`
- `packages/core/src/canvas/useExtraLayers.ts`
- `packages/core/src/canvas/surfaceContribution.ts`
- `packages/core/src/canvas/useLayerStack.ts`
- `packages/core/src/canvas/tileHosts.ts`
- `packages/core/src/canvas/timelineFrames.ts`
- `packages/core/src/canvas/useViewClientMaps.ts`
- `packages/core/src/canvas/useSurfaceInput.ts`

<!-- done: 5 findings, files read: 49 -->
