## Difference chrome omits the base capture from its source label
- where: packages/labkit/src/loupe/lens/LensChrome.tsx:66 (LensChrome)
- scenario: Supply a Pixels source whose label depends on the request conditions, such as labels for light and dark renders, then compare dark in Difference → the chrome labels only the compared capture because requestsOf returns one request with the comparison conditions, while the image compares both the base and compared captures.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Difference labels reuse a single cell request
- confidence: sure

## Earlier lens controls can capture presses through a later lens body
- where: packages/labkit/src/loupe/lens/Lens.less:60 (.lk-lens-zoom)
- scenario: Drag a later lens over the earlier lens's zoom band or chrome → the earlier controls have z-index 1 in the shared layer and stay above the later body and its hit box, so a press on the later body can edit the earlier lens.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LensOverlay.tsx
- size: design
- cause: controls stack globally above body hit boxes
- confidence: sure

## Cloning an inline SVG breaks local paint and symbol references
- where: packages/labkit/src/loupe/lens/cloneSource.ts:145 (stillCopy)
- scenario: Aim the default Live DOM lens at a trial containing an inline SVG with a gradient fill or a use element → the clone strips the referenced IDs but keeps the references, so they resolve to the original trial or fail, rather than resolving within the copy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: copied references are left pointing at IDs removed from the clone
- confidence: sure

## Removing IDs and names drops ordinary selector-based styling in Live copies
- where: packages/labkit/src/loupe/lens/cloneSource.ts:145 (stillCopy)
- scenario: Inspect a trial with a DOM control styled by its ID or by input[name] → the cloned element no longer matches the rule, so the lens shows a differently styled control.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: sanitization removes selector attributes without preserving their visual effect
- confidence: sure

## Continuous frame notifications starve the Pixel grid capture
- where: packages/labkit/src/loupe/lens/GridCanvas.tsx:89 (GridCanvas)
- scenario: Enable Grid at a sufficient factor over a captured canvas that republishes every animation frame → every frame bumps tick, invalidates the grid and restarts the capture delay. After the initial capture the grid can stay blank for the entire animation, even with a stationary reticle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame notifications share the movement debounce
- confidence: sure

## Difference freezes while its source keeps publishing frames
- where: packages/labkit/src/loupe/lens/LensSlot.tsx:221 (LensDifference)
- scenario: Compare a continuously redrawn Pixels source in Difference → source frame notifications repeatedly cancel and reschedule the delayed capture, so the view keeps the initial image or stays blank until the source stops.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source frame notifications restart the settle timer
- confidence: sure

## A cloned frame keeps showing the previous selection after content moves beneath the reticle
- where: packages/labkit/src/loupe/lens/cloneSource.ts:332 (CloneCell.frame)
- scenario: Use the root selector for an element inside a same-origin frame and insert a sibling above it → the DOM mutation schedules a recopy, but when a mutation moves the selected element away from the reticle without changing its size, the recopy still clips to the old selected element at its new position. The view should resolve which element is now under the reticle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mutation refresh rebuilds the old placement without probing again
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

<!-- done: 7 findings, files read: 12 -->
