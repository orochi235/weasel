## A failed redraw leaves the captured canvas marked as retained
- where: packages/labkit/src/loupe/sources/canvasHold.ts:34 (hold)
- scenario: A captured WebGL source uses the documented requestRedraw callback to redraw on demand. If the callback throws on the first read while a resource is unavailable, CanvasSource.retain rolls its reader count back. The hold still records that source with a placeholder release, so later samples or captures of the same source skip retaining it and its subsequent draws still produce no frames. A failed lens attach also leaves its increment in the cell count.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sources/pixelSource.ts
- size: function
- cause: failed acquisition leaves provisional state committed
- confidence: sure

## A hidden source wins resolution over an available Live source
- where: packages/labkit/src/loupe/sources/pixelSource.ts:106 (createPixelSource)
- scenario: A LensRegion supplies both render and a connected canvas source, then hides the canvas with display:none. A lens set to Pixels still resolves to it because status only checks for a canvas object. Its cell clears and capture returns NOT_SHOWN, while the available Live source is never selected as fallback.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: status ignores the source box
- confidence: sure

## Adding a listener can silently switch the feed under existing listeners
- where: packages/labkit/src/loupe/sources/relay.ts:33 (createRelay)
- scenario: Subscribe to a pixel source whose getter returns captured canvas A. Change the getter to return B and add a second subscriber before the host refreshes. The second subscription binds B without emitting. The subsequent refresh sees B already bound and does not tell the first subscriber to reread, so it can keep A's result until B emits a frame.
- evidence: read
- severity: low
- fix:
- size: line
- cause: subscribe discards the feed-change signal
- confidence: sure

## A thrown stack layer paint leaks canvas state on every retry
- where: packages/labkit/src/loupe/sources/stackSource.ts:105 (createStackSource)
- scenario: A visible vector lens re-runs a layer whose render callback sets a clip and then throws while a resource is unavailable. drawCanvasLens has saved both the target and scratch contexts without finally blocks. The cell retries next frame, adding save entries each time, and the scratch clip can survive recovery and crop later layers and frames.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/canvasLens.ts
- size: function
- cause: unbalanced context saves on the lens paint error path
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

<!-- done: 4 findings, files read: 11 -->
