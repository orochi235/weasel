## DOM copies lose their own SVG definitions
- where: packages/labkit/src/loupe/lens/cloneSource.ts:145 (stillCopy)
- scenario: A trial draws inline SVG using a gradient, clip path, or symbol referenced by a fragment ID. The lens strips the copied definition's ID while keeping the reference. The reference can resolve to the original definition or fail, so the supposedly independent magnified drawing can lose its paint or geometry.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fragment references are left behind when IDs are removed
- confidence: sure

## A dialog shown as a popover disappears in the lens
- where: packages/labkit/src/loupe/lens/cloneSource.ts:103 (mirrorState)
- scenario: Show a trial's `<dialog popover>` with `showPopover()` and aim a Live lens at it. The clone loses the popover attribute and has no `open` attribute. The user agent's closed-dialog rule takes precedence over the zero-specificity marker rule, so the visible dialog disappears from the copy.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lens/Lens.less
- size: function
- cause: popover state mirroring leaves a closed dialog
- confidence: likely

## A large lens's toolbar intercepts presses on overlapping lenses
- where: packages/labkit/src/loupe/lens/Lens.less:226 (.lk-lens-chrome)
- scenario: Arrange two lenses so the second body's center overlaps the first body's toolbar. The toolbar's positive stacking order puts it above the entire hit-box layer, so pressing the visibly overlapping second lens can toggle the first lens instead of picking the second body.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LensOverlay.tsx
- size: design
- cause: toolbar and body input use separate stacking orders
- confidence: sure

## Chrome captures the pointer even while its Glass lens is latched
- where: packages/labkit/src/loupe/lens/LensOverlay.tsx:318 (LensOverlay)
- scenario: Latch a Glass lens and move the pointer just past a control you want to press, so the riding lens's toolbar lies over the control. The rider filter removes body/reticle/seam boxes only. The toolbar still accepts the press and the control underneath cannot receive it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/Lens.less
- size: function
- cause: riding state applies only to dispatcher hit boxes
- confidence: sure

## A mirrored camera reverses split-seam drags
- where: packages/labkit/src/loupe/lens/compare.ts:174 (seamAction)
- scenario: Attach a Split lens to a pane whose camera has a negative horizontal scale and drag the seam right. The world X delta is negative, so the seam fraction shrinks. The seam is placed left-to-right in the normalized screen rectangle, so it travels left instead of following the pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: world-space delta updates a screen-space fraction
- confidence: sure

## Grid lines round to a different origin than the pixels below them
- where: packages/labkit/src/loupe/lens/GridCanvas.tsx:156 (GridCanvas)
- scenario: At 8× over a 1× canvas, move the reticle a fractional source pixel, as browser pointer coordinates can after scaling. The Pixels cell draws the fractional source crop across its output buffer. The grid instead snaps the enlarged capture origin to screen device pixels even when the cell renders at another DPR, so its lines and tint can fall on the neighboring displayed pixels.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sourceLens.ts
- size: function
- cause: source rendering and grid use independent pixel alignment
- confidence: likely

## Grid capture readback errors escape as unhandled rejections
- where: packages/labkit/src/loupe/lens/GridCanvas.tsx:108 (GridCanvas)
- scenario: An embedder's Pixels source supplies a bitmap from a canvas that has drawn a cross-origin image. Its capture can resolve and the bitmap can be painted, but reading the bitmap for the edge mask throws a SecurityError. The rejection handler on the same then handles only capture failures, so the lens emits an unhandled rejection instead of falling back to an untinted grid or clearing it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mask readback runs outside the rejection handler
- confidence: sure

## Difference captures run concurrently on the same source
- where: packages/labkit/src/loupe/lens/LensSlot.tsx:193 (LensDifference)
- scenario: A host implements capture by applying the requested conditions to its renderer, awaiting the rendered frame, then taking a bitmap. Switch to Difference. The compared request can change the renderer before the base request takes its snapshot, so both captures can contain the comparison and report no change. The LensSource interface provides no requirement that simultaneous captures can safely overlap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: two condition-specific reads are started before either completes
- confidence: likely

## A padded iframe is copied at the wrong viewport size
- where: packages/labkit/src/loupe/lens/cloneSource.ts:170 (framedView)
- scenario: Aim the lens into a same-origin iframe styled with 16px of padding. Hit testing subtracts the padding to find the reticle in the frame's document, but framedView sizes the copy using clientWidth and clientHeight, which include the padding. Responsive content wraps or lays out against a wider viewport in the lens, so the reticle can land over a different item.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: iframe padding box used as document viewport
- confidence: sure

## A stationary lens keeps an obsolete aim when its iframe moves
- where: packages/labkit/src/loupe/lens/cloneSource.ts:189 (CloneCell)
- scenario: A responsive trial moves a same-origin iframe sideways when a local sidebar opens, and the stationary reticle is still inside the frame. Even if the frame also resizes, the resize observer calls position with the saved framed.at and scale from the previous hit test. The lens resizes around the old frame-local point until the host remeasures or the reticle moves.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resize callback reuses frame-local coordinates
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

<!-- done: 10 findings, files read: 12 -->
