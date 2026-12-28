## An iframe inside an open shadow root leaves the last pointer position stale
- where: packages/labkit/src/loupe/lens/framePointers.ts:59 (trackFramePointers)
- scenario: Put a same-origin iframe in a web component's open shadow root and move within the frame. A lab host that opens a lens programmatically at the remembered pointer then uses the last outer point, because the outside pointerover was retargeted to the host and tracking never attached to the frame document.
- evidence: read
- severity: medium
- size: line
- cause: retargeted event target
- confidence: sure

## Nested rotated frames give the wrong per-axis magnification
- where: packages/labkit/src/loupe/lens/intoFrames.ts:74 (frameViewAt)
- scenario: Put a frame rotated 90 degrees inside an outer iframe scaled 2× horizontally and 1× vertically → the inner horizontal axis runs along the outer vertical axis, but the view reports 2× horizontal and 1× vertical instead of 1× horizontal and 2× vertical. The same calculation also affects intoFrames.
- evidence: read
- severity: medium
- size: function
- cause: multiplying axis lengths before composing transforms
- confidence: sure

## Difference downsamples the finer axis of an anisotropic capture
- where: packages/labkit/src/loupe/lens/difference.ts:128 (paintDifference)
- scenario: Compare a canvas displayed at half scale vertically with its baseline, with capture density 1 horizontally and 2 vertically as supported by createPixelSource. Change a single backing row that nearest-neighbor downsampling discards → Difference can report zero changed pixels because it takes the maximum of the horizontal densities and uses it for both axes.
- evidence: read
- severity: medium
- size: function
- cause: scalar comparison density
- confidence: sure

## A square lens seam captures presses outside the lens edge
- where: packages/labkit/src/loupe/lens/lensHitBoxes.ts:45 (seamBox)
- scenario: Shrink a square Split lens to 60 px and drag the divider to its 5% stop → the divider is 3 px from the edge and its 4 px grab strip extends outside the body, stealing trial input there.
- evidence: read
- severity: low
- size: line
- cause: square seam strip is not clipped to the body
- confidence: sure

## Detached shadow trees accumulate scroll listeners for the life of the overlay
- where: packages/labkit/src/loupe/lens/shadowScrolls.ts:17 (watchShadowScrolls)
- scenario: Repeatedly replace a trial's web component with a fresh open-shadow component while the lab stays mounted → every removed root and its observer remain in the map until the whole watcher detaches. The map can grow with the number of replacements.
- evidence: read
- severity: medium
- size: function
- cause: additions tracked without removals
- confidence: sure

## A copied popover under a quarter-turned ancestor is scaled on the wrong axes
- where: packages/labkit/src/loupe/lens/topLayerCopy.ts:79 (place)
- scenario: Open a 100×50 popover inside a transformed ancestor that rotates descendants 90 degrees. The source top layer escapes that transform, but the fixed copy under that ancestor initially measures 50×100. Multiplying its local X scale by 2 and its local Y scale by 0.5 makes its client bounds 25×200 rather than 100×50.
- evidence: read
- severity: low
- size: function
- cause: client size ratios applied directly to rotated local axes
- confidence: sure

## The API hook keeps the first attachment and readout configuration
- where: packages/labkit/src/loupe/lens/useLensApi.ts:12 (useLensApi)
- scenario: Keep the same lens scene and replace the attachment when a host switches cameras, or enable host readouts after mount → the overlay uses its current props while the API keeps the first attachment and readout flag. Following projects through the old camera and newly enabled readout actions remain disabled.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/lensApi.ts
- size: function
- cause: render-time options captured at API construction
- confidence: sure

## Canceling a zoom loses the redo path that existed before the drag
- where: packages/labkit/src/loupe/lens/zoomWrites.ts:46 (createZoomWrites.write)
- scenario: Undo a lens edit, start dragging the rim zoom, then press Escape → the first zoom write retires the existing redo stack. Cancel undoes the zoom and drops its redo, but never restores the earlier redo path.
- evidence: read
- severity: medium
- size: design
- cause: previews recorded on the committed history
- confidence: sure

## Canceling a zoom can overwrite an intervening zoom action
- where: packages/labkit/src/loupe/lens/zoomWrites.ts:64 (createZoomWrites.cancel)
- scenario: Begin a rim drag from 4×, drag to 8×, and invoke a zoom action on the same lens to reach 12× while the drag is open. Cancel the drag → the fallback writes 4× as a new history entry, overwriting the intervening action even though the slider promises to preserve other scene edits.
- evidence: read
- severity: medium
- size: design
- cause: rollback writes a stale factor after another edit
- confidence: sure

## Forwarded wheels can scroll the lens's own ancestors
- where: packages/labkit/src/loupe/lens/useWheelPassThrough.ts:39 (useWheelPassThrough)
- scenario: Place a lens over a fixed trial while the overlay is hosted under a separate scrolling ancestor. When the trial has nowhere to scroll and no wheel listener cancels, the synthetic dispatch spends nothing and the trusted original scrolls the overlay's ancestor instead.
- evidence: read
- severity: medium
- size: line
- cause: original default action retained after forwarding
- confidence: sure

## Difference moves the displayed pixels when the reticle sits between pixel boundaries
- where: packages/labkit/src/loupe/lens/difference.ts:157 (paintDifference)
- scenario: With two 1× captures whose reticle sits 4.25 px from their left edge, switch from Pixels to Difference at 8× zoom. Pixels places the first boundary 34 screen px left of center, while Difference uses the rounded alignment offset and places it 32 px left of center. The image jumps although the reticle and capture grid stayed put.
- evidence: read
- severity: medium
- size: function
- cause: integer comparison offset reused for display placement
- confidence: sure

## Unfollowing a Glass lens can leave its pose override installed
- where: packages/labkit/src/loupe/lens/lensApi.ts:232 (createFollowHolds.release)
- scenario: Hold a resize preview on a Glass lens's body; call the public follow method on it, which copies the previewed body dimensions into its own hold; then drop the resize preview and call unfollow. Dropping the follow hold synchronously runs refresh while the hold is still in the map. Refresh sees the stored body size again and republishes a pose before release forgets the hold, leaving an override the API can no longer remove.
- evidence: read
- severity: medium
- size: line
- cause: synchronous notification before removing the released hold from the map
- confidence: sure

## Open popovers can appear in reversed stacking order in the lens
- where: packages/labkit/src/loupe/lens/topLayerCopy.ts:26 (LIFTED, applied by TopLayerCopies.mirror)
- scenario: Give two overlapping manual popovers the same parent and open the later DOM sibling first, then the earlier sibling. The source puts the most recently opened one on top; the lens gives both copies the same z-index and the later DOM sibling paints on top instead.
- evidence: read
- severity: medium
- size: design
- cause: DOM stacking order substituted for top-layer order
- confidence: sure

## Forwarded wheels bypass containment on an overflow-hidden scroller
- where: packages/labkit/src/loupe/lens/scrollByWheel.ts:69 (holdsChain)
- scenario: Wheel over a clipped carousel with overflow hidden and overscroll-behavior contain inside a scrollable trial. A browser treats the carousel as a scroll container at its wheel boundary and ends the chain there; the forwarded wheel skips the carousel's containment and moves the trial.
- evidence: read
- severity: medium
- size: line
- cause: wheel-scrollable and scroll-container overflow values conflated
- confidence: sure

## A late-mounted loupe misses movement in the iframe the pointer already occupies
- where: packages/labkit/src/loupe/lens/framePointers.ts:62 (trackFramePointers)
- scenario: Keep moving the pointer inside a loaded same-origin story iframe while the lazy lab loupe mounts. Tracking subscribes only to future outer pointerover events, so moves entirely inside the already-entered frame never update the remembered point until the pointer leaves and enters again.
- evidence: read
- severity: low
- size: function
- cause: frame discovery depends exclusively on a future boundary crossing
- confidence: sure

## Files read

packages/labkit/src/loupe/lens/difference.ts
packages/labkit/src/loupe/lens/frameCopy.ts
packages/labkit/src/loupe/lens/framePointers.ts
packages/labkit/src/loupe/lens/intoFrames.ts
packages/labkit/src/loupe/lens/lensActionDefs.ts
packages/labkit/src/loupe/lens/lensActionFactory.ts
packages/labkit/src/loupe/lens/lensApi.fixture.ts
packages/labkit/src/loupe/lens/lensApi.ts
packages/labkit/src/loupe/lens/lensBoxStyle.ts
packages/labkit/src/loupe/lens/lensCells.ts
packages/labkit/src/loupe/lens/lensHitBoxes.ts
packages/labkit/src/loupe/lens/lensScene.ts
packages/labkit/src/loupe/lens/lensShapes.ts
packages/labkit/src/loupe/lens/lensTypes.ts
packages/labkit/src/loupe/lens/lensZoomTrack.ts
packages/labkit/src/loupe/lens/pixelGrid.ts
packages/labkit/src/loupe/lens/reticleFollower.ts
packages/labkit/src/loupe/lens/scrollByWheel.ts
packages/labkit/src/loupe/lens/shadowScrolls.ts
packages/labkit/src/loupe/lens/topLayerCopy.ts
packages/labkit/src/loupe/lens/useCaptureDelay.ts
packages/labkit/src/loupe/lens/useCaptures.ts
packages/labkit/src/loupe/lens/useFocusReports.ts
packages/labkit/src/loupe/lens/useLabBody.ts
packages/labkit/src/loupe/lens/useLabSwitch.ts
packages/labkit/src/loupe/lens/useLensApi.ts
packages/labkit/src/loupe/lens/useLensCanvasTarget.ts
packages/labkit/src/loupe/lens/useLensRemeasure.ts
packages/labkit/src/loupe/lens/useLensShapes.ts
packages/labkit/src/loupe/lens/useWheelPassThrough.ts
packages/labkit/src/loupe/lens/watchMoves.ts
packages/labkit/src/loupe/lens/zoomWrites.ts

<!-- done: 15 findings, files read: 32 -->
