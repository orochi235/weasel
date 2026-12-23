## A parked grid disappears on a continuously redrawing canvas
- where: packages/labkit/src/loupe/lens/GridCanvas.tsx:90 (GridCanvas)
- scenario: Turn Grid on for a parked Pixels lens over an animated CanvasStack at 8×. Stack repaint notifications invalidate the current grid and restart the capture timeout. At animation frame cadence the quiet interval never arrives, so the stationary grid disappears and stays absent despite being readable.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: source repaints share the reticle-settling debounce
- confidence: sure

## The fallback reason and host readout occupy the same line
- where: packages/labkit/src/loupe/lens/Lens.less:183 (.lk-lens-readouts)
- scenario: In a round lens with a host Token readout enabled, request an unavailable source that falls back to a render with a valid token. The readout and the source failure message both start at 14% and overlap across the middle of the lens, so one obscures the other.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: independent overlays use the same position
- confidence: sure

## The Foreign WebGL story opens on the blank clone path
- where: packages/labkit/src/loupe/lens/LensOverlay.stories.tsx:148 (ForeignGl)
- scenario: Follow OverForeignWebGl's instructions and open a lens with F2 or the toolbar over the stripes. Both open with Live selected. The region only supplies Pixels, so Live uses a DOM clone of the WebGL canvas after its drawing buffer has been discarded. The lens shows blank until the user explicitly switches to Pixels.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the example registers only the source its instructions never select
- confidence: sure

## A standalone lens keeps sampling its old client coordinates after scrolling
- where: packages/labkit/src/loupe/lens/LensOverlay.tsx:344 (LensOverlay)
- scenario: Open WithoutALab and scroll its containing page so the host moves in the viewport while its size stays constant. The canvas and lens travel together, but the capture request still carries the old client reticle. The pixel source measures the canvas's current client box when drawing, so the lens magnifies the wrong patch until another overlay render recomputes the reticle.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: reticle client coordinates update only on React renders
- confidence: sure

## Parked lenses bypass the eight-lens limit
- where: packages/labkit/src/loupe/lens/LabLoupe.tsx:53 (createParkedScene)
- scenario: Pass nine distinct parked lenses to createFullLoupe. All nine mount, although adding a ninth through the loupe actions is rejected and the loupe guide promises a maximum of eight.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: initial population bypasses the capacity check
- confidence: sure

## Difference can freeze its previous result under continuous source updates
- where: packages/labkit/src/loupe/lens/LensSlot.tsx:225 (LensDifference)
- scenario: A host uses a continuously repainted CanvasStack as its Pixels source in Difference and moves the reticle after the initial capture. Even after the reticle stops, each source paint invalidates the pending capture and restarts the 250 ms timeout. The old comparison can remain on screen indefinitely.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: paint notifications restart the aim-settling timer
- confidence: sure

## The DOM copy breaks ID-dependent styling and graphics
- where: packages/labkit/src/loupe/lens/cloneSource.ts:146 (stillCopy)
- scenario: Magnify a plain DOM trial containing an element styled by an ID selector or inline SVG using a local gradient referenced by ID. Removing every ID eliminates the copy's ID styling and can make its SVG reference resolve to the original definition outside the copy. The lens should preserve the rendered appearance while isolating the trial's ID lookups.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: sanitizing clone identities also removes presentation dependencies
- confidence: sure

## The DOM copy drops ordinary open shadow trees
- where: packages/labkit/src/loupe/lens/cloneSource.ts:298 (CloneCell.recopy)
- scenario: Magnify a plain DOM trial containing an open shadow host built with attachShadow({ mode: 'open' }), as in the repository's shadow scrolling fixtures. cloneNode(true) omits a default non-clonable shadow root, so its rendered text and controls disappear in the lens. The mutation observer on the light-DOM root also cannot observe updates inside that tree.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: copying and observing stop at shadow boundaries
- confidence: sure

## A failed grid bitmap read escapes the capture error handler
- where: packages/labkit/src/loupe/lens/GridCanvas.tsx:108 (GridCanvas)
- scenario: Point a Pixels grid lens at a canvas that draws a cross-origin image without CORS. The source can return an ImageBitmap of the tainted canvas, but getImageData throws when the grid tries to read its colors for the mask. That happens inside the fulfillment handler, so the sibling rejection handler never sees it and the discarded promise rejects unhandled.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: bitmap processing is outside the handled rejection path
- confidence: sure

## A source-free overlay still lets an invisible split seam claim drags
- where: packages/labkit/src/loupe/lens/LensOverlay.tsx:315 (LensOverlay)
- scenario: Keep a scene with a Split comparison and remove the optional sources prop while the source recovers. The interior and visible divider disappear, but the seam hit box and claiming layer remain. A drag through the middle of the visible lens rim moves the invisible divider instead of moving the lens body.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/compare.ts, packages/labkit/src/loupe/lens/lensHitBoxes.ts
- size: function
- cause: seam visibility and seam input use different conditions
- confidence: sure

## A failed grid capture is reported as insufficient zoom
- where: packages/labkit/src/loupe/lens/LensChrome.tsx:136 (LensChrome)
- scenario: A Forge Pixels lens at 16× and DPR 1 has Grid enabled, then its capture is refused while the Pixels service remains available. GridCanvas drops the capture and publishes false, so the chrome tells the user that Grid needs a higher per-pixel zoom even though the lens already meets the threshold. The capture error and a real density shortfall should produce different feedback.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lens/GridCanvas.tsx, packages/labkit/src/loupe/lens/lensCells.ts
- size: design
- cause: capture success and pixel density share a single fit flag
- confidence: sure

## Files read

packages/labkit/src/loupe/lens/GridCanvas.tsx
packages/labkit/src/loupe/lens/LabLoupe.tsx
packages/labkit/src/loupe/lens/Lens.less
packages/labkit/src/loupe/lens/LensActions.tsx
packages/labkit/src/loupe/lens/LensChrome.tsx
packages/labkit/src/loupe/lens/LensOverlay.stories.tsx
packages/labkit/src/loupe/lens/LensOverlay.tsx
packages/labkit/src/loupe/lens/LensSlot.tsx
packages/labkit/src/loupe/lens/LensZoom.tsx
packages/labkit/src/loupe/lens/ScopeOf.tsx
packages/labkit/src/loupe/lens/cloneSource.ts
packages/labkit/src/loupe/lens/compare.ts
<!-- done: 11 findings, files read: 12 -->
