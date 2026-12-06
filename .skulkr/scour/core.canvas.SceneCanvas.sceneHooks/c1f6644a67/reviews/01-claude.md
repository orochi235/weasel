# Findings: core.canvas.SceneCanvas.part2_2

## `setPathEdit(null)` leaves a gated path's edit stored, so it reopens later
- where: packages/core/src/canvas/SceneCanvas/useSceneCanvasPathEdit.ts:43 (setPathEdit)
- scenario: the "writes only what differs" test compares against `pathEditState.getEditingId()`. That getter is gated (`pathEditState.ts:101-109`): it answers `''` while the stored id's node is not selected, or while the active mode lacks `edits-anchors`. The stored id (`ownId`, or `host.editingId()`) is still `'P'`. Here is a sequence that reaches it: path P is open in anchor edit; the user switches to a mode without `edits-anchors` (or P is deselected); the host calls `ref.setPathEdit(null)` to close it (a Reset with `defaultPathEdit` null, say). `'' === ''`, so nothing is written and the stored id stays `'P'`. When the mode returns, or P is selected again, P is back in anchor edit even though the host closed it. It should clear the stored id. The `editAnchors` dep's `setEditingId` (`canvas/deps/editAnchors.ts:112`) always writes, so the two close paths give different answers.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useSceneCanvasPathEdit.ts (compare against the stored id, or always write on close; the same holds for a host's `editingId()`)
- size: line
- cause: gated getter used as the "current value" for a write-skip
- confidence: likely

## `setPathEdit` switching paths keeps the previous path's selected mark and marquee
- where: packages/core/src/canvas/SceneCanvas/useSceneCanvasPathEdit.ts:42-46 (setPathEdit)
- scenario: path P is open with a mark selected (`setSelectedMark`) or an anchor marquee showing. The host calls `setPathEdit({ id: 'Q', anchors: [0] })`. The editing id and the anchors change, but `selectedMark` and `marquee` still hold P's. Q then opens with a mark or marquee that belongs to another path, and they paint and act on Q. The `editAnchors` dep's `setEditingId` clears anchors, mark and marquee on every id change (`canvas/deps/editAnchors.ts:107-110`, with the comment "Anchor indices only mean something relative to one path"). The handle's opener answers the same question differently.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useSceneCanvasPathEdit.ts (clear `setSelectedMark(null)` / `setMarquee(null)` when the id changes, or route through one shared "switch editing id" helper with the dep)
- size: function
- cause: two implementations of "open a path for anchor edit"
- confidence: likely

## A view id with no view registry is treated as a foreign view, losing pixel picking and LOD
- where: packages/core/src/canvas/SceneCanvas/useScenePickers.ts:363 (askedOwnView)
- scenario: the doc says "An id the canvas's view registry does not hold asks with the surface's". `askedBy` follows it and falls back to the surface camera for an unknown id. But `askedOwnView` returns false when `registry` is null and `view.viewId != null` (`!registry ||` short-circuits to true). So a `pickBestIn(world, 'v')` or `pickEveryIn` call on a canvas with no registry skips the `geometry.picking: 'pixels'` id-frame path, and it skips `lod`, even though the camera it asks with is exactly the surface's. The click then resolves against full-detail shapes instead of what was drawn. It should be answered as the surface's own view.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useScenePickers.ts (`registry?.get(view.viewId)` instead of `!registry || registry.get(...)`)
- size: line
- cause: null registry conflated with "registry holds the id"
- confidence: sure

## Files read
packages/core/src/canvas/SceneCanvas/useSceneCanvasLayers.ts
packages/core/src/canvas/SceneCanvas/useSceneCanvasPathEdit.ts
packages/core/src/canvas/SceneCanvas/useSceneCanvasTools.ts
packages/core/src/canvas/SceneCanvas/useSceneChrome.ts
packages/core/src/canvas/SceneCanvas/useSceneColorAt.ts
packages/core/src/canvas/SceneCanvas/useSceneGestureDispatcher.ts
packages/core/src/canvas/SceneCanvas/useScenePickers.ts
packages/core/src/canvas/SceneCanvas/useScenePicking.ts
packages/core/src/canvas/SceneCanvas/useSceneRedrawSources.ts
packages/core/src/canvas/SceneCanvas/useSceneSlotLayers.ts
packages/core/src/canvas/SceneCanvas/useSceneStandardActions.ts
packages/core/src/canvas/SceneCanvas/useSceneWorkerSurface.ts
packages/core/src/canvas/SceneCanvas/useSelectionOverlayLayer.ts
packages/core/src/canvas/SceneCanvas/useSurfaceRouting.ts
packages/core/src/canvas/SceneCanvas/useSurfaceViewInputs.ts
packages/core/src/canvas/SceneCanvas/useToolKeybindings.ts
packages/core/src/canvas/SceneCanvas/useViewportActions.ts
packages/core/src/canvas/SceneCanvas/useViewportWithoutView.ts
packages/core/src/canvas/SceneCanvas/viewportProp.ts
packages/core/src/canvas/SceneCanvas/workerProps.ts
packages/core/src/canvas/SceneCanvas/worldPointAt.ts

<!-- done: 3 findings, files read: 21 -->
