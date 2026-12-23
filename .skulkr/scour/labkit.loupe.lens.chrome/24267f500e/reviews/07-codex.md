## The chrome keeps old cell order when a host reorders DPRs
- where: packages/labkit/src/loupe/lens/LensChrome.tsx:80 (LensChrome)
- scenario: A Pixels lens showing 1× then 2× is updated to show 2× then 1×. The keyed cells move without reattaching, so the chrome still lists their labels in registration order while the images appear in the new order.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LensSlot.tsx, packages/labkit/src/loupe/lens/lensCells.ts
- size: design
- cause: cell labels track registration order
- confidence: sure

## Zoom controls on a lower lens intercept presses through a higher lens
- where: packages/labkit/src/loupe/lens/Lens.less:66 (.lk-lens-zoom)
- scenario: Move a second lens over the first lens's zoom band, then press the upper lens where they overlap. The lower slider has z-index 1 while the input boxes have auto stacking, so the press adjusts the lower lens instead of reaching the upper lens.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LensOverlay.tsx
- size: design
- cause: control stacking ignores lens paint order
- confidence: sure

## An interior probe can return the lens's own hit box
- where: packages/labkit/src/loupe/lens/Lens.less:77 (interior probe)
- scenario: A host hit-tests the center of a regular lens with probeUnderLens in interior mode to read the element shown there. The input element comes after the interior and its hit boxes keep pointer-events auto in that mode, so the hit box can win over the shown element.
- evidence: read
- severity: medium
- size: line
- cause: probe leaves input hit boxes active
- confidence: sure

## The clone breaks SVG definitions addressed by ID
- where: packages/labkit/src/loupe/lens/cloneSource.ts:145 (stillCopy)
- scenario: Aim a Live lens at a plain trial with an inline SVG whose fill references a gradient by ID. The clone drops the gradient's ID but keeps the reference, so the reference escapes to the original document definition or breaks after that definition is removed. The copy needs its own resolvable reference.
- evidence: read
- severity: medium
- size: design
- cause: IDs removed without rewriting local references
- confidence: sure

## A framed clone can keep showing the old patch after its viewport moves
- where: packages/labkit/src/loupe/lens/cloneSource.ts:182 (CloneCell)
- scenario: Resize a framed trial with a stationary reticle. The ResizeObserver calls position using the framed hit coordinates and scale saved by the last place call. If resizing moves the iframe's origin, the cloned patch stays centered on the old iframe coordinate until another operation places the cell again.
- evidence: read
- severity: medium
- size: function
- cause: resize uses cached frame hit geometry
- confidence: likely

## The pixel grid never settles on a continuously redrawn captured canvas
- where: packages/labkit/src/loupe/lens/GridCanvas.tsx:90 (GridCanvas)
- scenario: Leave an 8×-per-pixel lens with Grid enabled on an animating WebGL canvas registered with LensRegion and captured after each draw. Each frame notification invalidates the previous grid and postpones capture another 250 ms. Even with a stationary lens, the grid stays blank and the chrome tells the user to zoom in.
- evidence: read
- severity: medium
- size: function
- cause: frame notifications restart the interaction debounce
- confidence: sure

## Difference can stay frozen while the underlying scene animates
- where: packages/labkit/src/loupe/lens/LensSlot.tsx:161 (LensDifference)
- scenario: Park a Difference lens on a comparison whose Pixels source reports repaints while its scene animates. Each report cancels the pending timeout and starts a new 250 ms wait. The displayed difference stays at the last successful capture, or remains blank if the lens opened during animation.
- evidence: read
- severity: medium
- size: function
- cause: source updates restart the capture debounce
- confidence: sure

## An empty overlay still takes a keyboard tab stop
- where: packages/labkit/src/loupe/lens/LensOverlay.tsx:358 (LensOverlay)
- scenario: Open a default Lab with no lenses and tab through its controls. Focus lands on an invisible application called Lenses with an outline suppressed by CSS. There is no lens to operate. Keep the input available for programmatic focus and keyboard routing when a lens can be operated.
- evidence: read
- severity: low
- size: line
- cause: unconditional tabIndex
- confidence: sure

## A standalone overlay keeps sampling old client coordinates after scrolling
- where: packages/labkit/src/loupe/lens/LensOverlay.tsx:336 (LensOverlay)
- scenario: Put the WithoutALab story's host in a scrollable page and scroll while the parked lens is visible. The reticle moves with the host, while its source request retains the old client coordinates until some unrelated render. The Pixels source continues drawing around the old client point relative to the canvas's new position.
- evidence: read
- severity: medium
- size: function
- cause: client coordinates only refreshed on render
- confidence: sure

## Live DOM cloning omits ordinary shadow-root content
- where: packages/labkit/src/loupe/lens/cloneSource.ts:298 (CloneCell.recopy)
- scenario: Aim a plain lab lens at an element rendered by a web component that attaches an open shadow root with the default options. The trial clone omits that shadow tree, so the lens's patch is empty or shows light-DOM fallback where the reticle is over rendered content.
- evidence: read
- severity: medium
- size: design
- cause: deep cloning only copies light DOM by default
- confidence: sure

## A clone root selector can choose an SVG element the source cannot size
- where: packages/labkit/src/loupe/lens/cloneSource.ts:46 (rootAt)
- scenario: Configure the documented clone root selector to match an inline SVG and aim a lens at it. closest returns the SVG, while the placement code reads HTMLElement offsetWidth and offsetHeight from it. The wrapper receives invalid dimensions instead of showing the selected SVG at its measured size.
- evidence: read
- severity: low
- size: function
- cause: closest generic asserts an unchecked HTML element type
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
