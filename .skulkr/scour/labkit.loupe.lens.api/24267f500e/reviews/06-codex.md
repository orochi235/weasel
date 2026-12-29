## Frame pointer tracking misses iframes inside open shadow roots
- where: packages/labkit/src/loupe/lens/framePointers.ts:59 (trackFramePointers)
- scenario: Hover within an iframe inside an open shadow root without clicking it, then use the lab's Add Lens shortcut. The outer pointerover targets the shadow host, so the tracker never subscribes to the frame document and the new lens uses the last point recorded outside the frame. The composed event path exposes the iframe.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: retargeted event target
- confidence: sure

## Removed shadow roots accumulate scroll listeners and observers
- where: packages/labkit/src/loupe/lens/shadowScrolls.ts:17 (watchShadowScrolls)
- scenario: With the lab mounted, repeatedly add and remove a trial containing a custom element with an open shadow root. Each addition registers the root, while removal leaves it, its observer and its listener in the map until the whole lab stops watching.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: added-only shadow root tracking
- confidence: sure

## Nested frame scale is wrong when an inner frame turns under an anisotropic outer scale
- where: packages/labkit/src/loupe/lens/intoFrames.ts:74 (frameViewAt), packages/labkit/src/loupe/lens/intoFrames.ts:103 (intoFrames)
- scenario: Put a frame turned 90 degrees inside an outer frame scaled 2× horizontally. A horizontal pixel of the inner frame maps to a vertical pixel at 1×, but both paths report 2× for its horizontal axis. The point itself maps correctly, while the frame copy's sizing uses the wrong scale.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: multiplying axis lengths before composing transforms
- confidence: sure

## Difference can miss changes in a denser vertical pixel grid
- where: packages/labkit/src/loupe/lens/difference.ts:128 (paintDifference)
- scenario: Compare captures from a source canvas whose backing store is 1 pixel per host px horizontally and 2 vertically. The pixel source reports the horizontal density in `dpr` and preserves both densities in the bitmap and box dimensions. Difference uses the horizontal density for both axes, so nearest-neighbor resampling drops every other source row and can report zero changes when only a discarded row differs.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: scalar comparison density for anisotropic bitmaps
- confidence: sure

## An open popover can still be clipped by its copied ancestors
- where: packages/labkit/src/loupe/lens/topLayerCopy.ts:105 (TopLayerCopies)
- scenario: Open a popover in a cloned trial under an ancestor with `transform: translateZ(0)` and `overflow: hidden`. The browser's top layer lets the original escape. The fixed-position copy remains a descendant of that transformed clipping ancestor, so the protruding portion stays invisible even at maximum z-index.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/cloneSource.ts, packages/labkit/src/loupe/lens/copyState.ts
- size: design
- cause: CSS stacking cannot escape ancestor clipping
- confidence: sure

## Wheel pass-through scrolls outside a hidden container that contains overscroll
- where: packages/labkit/src/loupe/lens/scrollByWheel.ts:69 (holdsChain)
- scenario: Wheel over a lens above a horizontal carousel with `overflow: hidden` and `overscroll-behavior: contain`. The carousel is a scroll container even though the user cannot scroll it directly. At its boundary the fallback skips its containment and scrolls an outer scroller, where the native chain would stop.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: shared filter for scrollability and scroll containment
- confidence: sure

## Switching lens API refs leaves the API using the original inputs
- where: packages/labkit/src/loupe/lens/useLensApi.ts:12 (useLensApi)
- scenario: A host keeps the same lens scene across a render but changes the attachment supplied to its overlay and hook, for example when switching from viewport attachment to a zoomed canvas target. The API keeps the original attachment and its subscription. Adding or following converts the pointer through the old view and lands away from where the overlay draws it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/lensApi.ts
- size: design
- cause: creation-time ref bundle cached for the scene lifetime
- confidence: sure

## A replaced scene with no selection can inherit focus from the old scene
- where: packages/labkit/src/loupe/lens/useFocusReports.ts:46 (useFocusReports)
- scenario: Focus the first of two lenses, then give the mounted overlay a new scene with no selection and the same two lens IDs. The new scene sends no initial focus report, so the host keeps the first ID and actions still target it. With no focused or selected lens they should target the last lens.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: initial empty selection is never reported
- confidence: sure

## Follow stops at same-origin iframe boundaries
- where: packages/labkit/src/loupe/lens/useLabBody.ts:41 (useLabBody)
- scenario: Latch the toolbar's Glass lens and move from the lab body into a same-origin trial iframe. The frame listener maps subsequent pointer moves into the lab but only writes the point to a ref. The Follow dispatcher listens on the outer body, where these moves never arrive, so the lens stays at the iframe boundary while the pointer moves inside.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LensActions.tsx, packages/labkit/src/loupe/lens/LabLoupe.tsx
- size: design
- cause: frame moves bypass the Follow action
- confidence: sure

## Canceling a zoom drag loses the previous redo steps
- where: packages/labkit/src/loupe/lens/zoomWrites.ts:46 (createZoomWrites)
- scenario: Zoom a lens, undo that zoom, then begin a new rim drag and press Escape. The first live write retires the existing redo stack. Cancel undoes the new write and drops its redo, leaving the original zoom unavailable to redo even though the drag was canceled.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LensZoom.tsx
- size: design
- cause: preview writes enter history before the edit commits
- confidence: sure

## A square split seam can intercept input outside its lens
- where: packages/labkit/src/loupe/lens/lensHitBoxes.ts:40 (seamBox)
- scenario: Resize a square split lens to 40 px wide and drag its divider to 5%. Its seam is at 2 px with 4 px of grab on each side, so the seam box steals a strip of trial input 2 px beyond the lens. The ellipse clip protects round lenses from the corresponding overhang.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: unclipped square seam width
- confidence: sure

## A superseded capture can still paint after the new request commits
- where: packages/labkit/src/loupe/lens/useCaptures.ts:63 (useCaptures)
- scenario: A Difference capture is pending when a pointer update commits a new reticle position. If the earlier promise resolves before passive effect cleanup, its live check still passes and it paints the old patch. That image can remain visible while the new request waits out the capture delay.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: request invalidation waits for passive cleanup
- confidence: likely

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

<!-- done: 12 findings, files read: 32 -->
