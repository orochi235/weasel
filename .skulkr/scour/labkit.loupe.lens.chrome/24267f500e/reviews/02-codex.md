## The standalone lens story displays source and grid controls that cannot change the lens
- where: packages/labkit/src/loupe/lens/LensOverlay.stories.tsx:175 (Surfaceless)
- scenario: Open Without a Lab and press Grid on the parked 8× Pixels lens. The chrome offers Grid because the Pixels source can capture, but the story mounts no action registry or loupe actions above the overlay. LensChrome's optional registry trigger does nothing. The isolated SceneCanvas provider is a sibling of LensChrome.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LensChrome.tsx, packages/labkit/src/loupe/lens/LensOverlay.tsx
- size: design
- cause: chrome depends on an ambient action registry absent from the standalone host
- confidence: sure

## A split seam jumps when grabbed off center
- where: packages/labkit/src/loupe/lens/compare.ts:163 (seamAction)
- scenario: Start a vertical drag 3 px to the right of a centered split seam. The press is inside its 4 px grab band, but the first move shifts the seam 3 px horizontally even though the pointer's x never changed. It should preserve the grab offset.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/compare.ts
- size: function
- cause: absolute pointer position replaces seam position
- confidence: sure

## The split seam ignores the release position after a move
- where: packages/labkit/src/loupe/lens/compare.ts:168 (seamAction)
- scenario: End a split drag with a pointerup that carries a newer x coordinate than the last delivered move. Since a preview exists, the end handler commits the previous move's x. The resulting seam should reflect the release.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lens/compare.ts
- size: line
- cause: cached preview takes precedence over the final pointer sample
- confidence: likely

## Live clones lose styles selected by element id
- where: packages/labkit/src/loupe/lens/cloneSource.ts:113 (stillCopy)
- scenario: Aim a Live lens at a plain DOM trial containing an inline SVG with a stylesheet rule such as `#needle { fill: red }` and a path with `id="needle"`. The original needle is red and its copy has the default fill because the copied rule still requires the removed id.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/cloneSource.ts
- size: design
- cause: id stripping without remapping internal references
- confidence: sure

## A clone can hide a popover that is open in the trial
- where: packages/labkit/src/loupe/lens/cloneSource.ts:83 (mirrorState)
- scenario: Open a plain DOM trial's popover with showPopover while the Live lens is parked on it. The toggle event triggers a state mirror and adds the open marker, but a popover normally keeps the UA's hidden display rule unless the active popover is showing. An author rule such as `[popover]:not(:popover-open) { display: none }` still matches the copy and overrides the zero-specificity marker rule. The open popover is visible in the trial and absent in the lens.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lens/cloneSource.ts, packages/labkit/src/loupe/lens/Lens.less
- size: design
- cause: visibility marker does not reproduce the open pseudo-class
- confidence: sure

## The chrome can keep the previous region's label after a reticle move
- where: packages/labkit/src/loupe/lens/LensChrome.tsx:53 (LensChrome)
- scenario: Move a parked Live lens's reticle across two already-registered regions with different source labels. Chrome reads the routed label during render, when the routed cell still points at the old region. LensCell updates the routed handle in a passive effect, and that update changes the chosen source without emitting. If the final reticle position produces no further render or remeasure, Chrome keeps the old label while the slot shows the new region.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/routedSource.ts
- size: function
- cause: request-driven routing changes are silent
- confidence: sure

## A pending grid capture leaves the old pixel boundaries on a new patch
- where: packages/labkit/src/loupe/lens/GridCanvas.tsx:29 (answers)
- scenario: With Grid enabled on a Pixels lens, drag its reticle from one pixel to the next or switch its comparison while keeping the same dimensions and zoom. GridCanvas continues showing the preceding patch's alignment and soft-edge tint while the new capture waits for the reticle to settle, including throughout a continuous drag. It should invalidate the old grid when the requested patch changes.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/GridCanvas.tsx
- size: function
- cause: validity check omits the requested reticle and comparison
- confidence: sure

## Canceling a zoom can leave its edited factor in the scene
- where: packages/labkit/src/loupe/lens/LensZoom.tsx:108 (LensZoom onCancel)
- scenario: Drag a lens zoom to a different stop, make another lens scene edit through a second input while the drag is open, then cancel the drag. ZoomWrites.cancel discards the session but declines to undo after the history version changes. The canceled factor stays applied along with the other edit.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/zoomWrites.ts
- size: design
- cause: cancellation depends on undoing the current history head
- confidence: sure

## A riding lens can intercept a drag through a parked lens's hit box
- where: packages/labkit/src/loupe/lens/LensOverlay.tsx:307 (LensOverlay)
- scenario: Latch a Glass lens over a parked lens and put the rider in Split with a comparison. If the rider's seam overlaps a pressable box of the parked lens, the DOM sends the press through the parked box, but seamHit rebuilds the unfiltered boxes and can claim the drag for the rider's seam. The rider should pass the press through consistently.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lens/LensOverlay.tsx, packages/labkit/src/loupe/lens/compare.ts
- size: function
- cause: DOM and seam-layer hit tests use different rider filters
- confidence: likely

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

<!-- done: 9 findings, files read: 12 -->
