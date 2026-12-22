## A failed redraw leaves the canvas hold unable to retain the same source again
- where: packages/labkit/src/loupe/sources/canvasHold.ts:34 (hold)
- scenario: A captured WebGL source uses the documented requestRedraw callback to render on demand. The renderer throws on the first retain and subsequently recovers. createCanvasSource rolls back its reader count, but the hold still records that source with a no-op release. Subsequent resolves for the same source skip retain, so even successful draws cannot supply frames while that hold remains active.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: provisional hold survives a failed retain
- confidence: sure

## A failed pixel-lens attach leaves a phantom canvas reader
- where: packages/labkit/src/loupe/sources/pixelSource.ts:118 (createPixelSource.attach)
- scenario: The first attach to an on-demand captured source triggers requestRedraw, which throws. No detach handle is returned, but count(1) has already incremented the reader count. If the getter later names another captured canvas, that canvas is held even without any attached lenses, and detaching a later successful attachment cannot clear the phantom reader.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sources/canvasHold.ts
- size: function
- cause: failed attach does not roll back its reader
- confidence: sure

## The reported pixel density can describe a newer backing store than the frame on display
- where: packages/labkit/src/loupe/sources/pixelSource.ts:50 (densityOf)
- scenario: A captured canvas has a 200 px frame across a 100 CSS px box. Its backing width changes to 300 before the next capture. The live lens and capture use the 200 px frame across that box, while the label immediately says Pixels 3× instead of Pixels 2×.
- evidence: read
- severity: low
- fix:
- size: function
- cause: label uses canvas width instead of frame width
- confidence: sure

## Adding a subscriber can silently consume a change of upstream source
- where: packages/labkit/src/loupe/sources/relay.ts:33 (subscribe)
- scenario: A pixel source with an existing listener has its canvas getter switch from one canvas to another. A second listener subscribes before the host refreshes. Subscribe binds the new canvas without notifying the first listener, and the subsequent refresh sees the new owner already bound. With ordinary directly read 2D canvases there is no capture event to wake the first listener, so its previous readout can persist.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscribe ignores the result of rebinding
- confidence: sure

## A mounted but hidden canvas still wins source selection
- where: packages/labkit/src/loupe/sources/pixelSource.ts:106 (createPixelSource.status)
- scenario: A lens offers Pixels and Live, and the selected Pixels canvas stays mounted when its panel is switched to display:none. Pixels still reports available, so the lens keeps the empty pixel cell instead of falling back to Live. The same pixel source already recognizes this zero-area box as NOT_SHOWN when asked to capture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: status checks canvas identity without checking its box
- confidence: sure

## A followed scene can disappear while its lens still shows the old scene
- where: packages/labkit/src/loupe/sources/sceneSource.tsx:108 (follow)
- scenario: Use a live spec getter with a camera thunk, attach a lens, let it paint, then change the getter's result to null outside React, as the scene-source test does. Frames continue, but follow only resets seen and neither invalidates the portal nor notifies source listeners. The last scene remains displayed until some other render or refresh, even though status now returns NO_SCENE. Switching directly to a fixed View likewise leaves the previous camera displayed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame follower only publishes changes when the new view is a thunk
- confidence: sure

## Hiding a static stack layer can leave a subscribed color readout stale
- where: packages/labkit/src/loupe/sources/stackSource.ts:69 (createStackSource)
- scenario: A listener samples opaque red from a static overlay over blue. The stack hides or removes the red layer while the reticle stays still. The layer scheduler emits no paint when there is nothing visible to repaint, and the source refresh sees the same paints subscription identity. The listener receives no invalidation even though sampling now returns blue.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CanvasStack.tsx, packages/labkit/src/canvas/useLayerScheduler.ts
- size: function
- cause: subscriptions track paint events and feed identity but miss presentation changes
- confidence: sure

## A failed vector layer can leave the lens canvas clipped even after rendering recovers
- where: packages/labkit/src/loupe/sources/stackSource.ts:105 (createStackSource.attach)
- scenario: A stack layer applies a clip and then throws once during vector lens rendering. The frame cell schedules a retry, but drawCanvasLens skipped restoring its reusable scratch context. The next frame clears and renders through the old clip, and restores to the same clipped state. The lens stays clipped until its backing size changes, while the original stack's paintLayer restores its context in a finally block.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/canvasLens.ts
- size: function
- cause: vector lens rendering does not restore canvas state on failure
- confidence: sure

## Files read

packages/labkit/src/loupe/sources/canvasHold.ts
packages/labkit/src/loupe/sources/captureRect.ts
packages/labkit/src/loupe/sources/frameCell.ts
packages/labkit/src/loupe/sources/lensSource.ts
packages/labkit/src/loupe/sources/pixelSource.ts
packages/labkit/src/loupe/sources/relay.ts
packages/labkit/src/loupe/sources/renderSource.tsx
packages/labkit/src/loupe/sources/sampling.ts
packages/labkit/src/loupe/sources/sceneSource.tsx
packages/labkit/src/loupe/sources/stackSource.ts
packages/labkit/src/loupe/sources/useFrameSchedule.ts

<!-- done: 8 findings, files read: 11 -->
