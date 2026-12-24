## The split seam is shifted in right-to-left labs
- where: packages/labkit/src/loupe/lens/Lens.less:131 (.lk-lens-seam)
- scenario: Open a Split lens in an RTL lab. The clip boundary and hit strip use a physical x coordinate, but the visible 2px rule applies its negative margin on the right. The rule starts at the boundary instead of being centered over it.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lens/Lens.less
- size: line
- cause: physical position combined with logical margin
- confidence: sure

## Grid chrome reports eligibility using a different density from the grid painter
- where: packages/labkit/src/loupe/lens/LensChrome.tsx:62 (LensChrome)
- scenario: At 8×, use a Pixels source that captures a 2× backing store even when the request asks for 1×. The chrome reports Grid as usable because 8 ÷ 1 meets the threshold. GridCanvas measures 2 captured pixels per host pixel, and drawPixelGrid suppresses the grid because 8 ÷ 2 is below the threshold.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lens/LensChrome.tsx, packages/labkit/src/loupe/lens/GridCanvas.tsx
- size: design
- cause: requested density and measured capture density drive separate decisions
- confidence: sure

## Two overlays on a shared lab surface collide during registration
- where: packages/labkit/src/loupe/lens/LensOverlay.tsx:199 (useLensTile)
- scenario: Render two LensOverlay instances with different scenes under the same surface, for example an independently mounted inspection overlay alongside the built-in loupe. Each registers the same tile and painter ID, and the surface throws for duplicate live registrations.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LensOverlay.tsx
- size: function
- cause: shared constant used as instance registration key
- confidence: sure

## A copied canvas root stays blank
- where: packages/labkit/src/loupe/lens/cloneSource.ts:44 (copyCanvases)
- scenario: Set createCloneSource's root selector to a 2D canvas and aim at a drawing. cloneNode copies the canvas element without its backing pixels, and both the copy routine and the frame predicate search only descendants, so the root canvas never receives the original's pixels.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/cloneSource.ts
- size: function
- cause: descendant-only canvas discovery
- confidence: sure

## A secondary click on Zoom hands keyboard focus to the lens canvas
- where: packages/labkit/src/loupe/lens/LensZoom.tsx:64 (watchPress)
- scenario: Tab to the Zoom thumb and right-click it. The capture handler watches the secondary press too, so on release it activates the lens canvas and moves focus there. The next arrow key no longer operates the focused Zoom thumb.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lens/LensZoom.tsx
- size: line
- cause: release watcher accepts secondary presses
- confidence: sure

## A directly copied form control retains its external form association
- where: packages/labkit/src/loupe/lens/cloneSource.ts:116 (stillCopy)
- scenario: Use the root option to copy an input or button that has a form attribute referring to a form elsewhere in the document. The clone retains that attribute because the removal only visits descendants, so the cloned control still appears in the original form's elements collection and can affect form validation.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/cloneSource.ts
- size: line
- cause: form disassociation excludes the copy root
- confidence: sure

## Setting a new value on a plain DOM control can leave the Live copy stale
- where: packages/labkit/src/loupe/lens/cloneSource.ts:103 (STATE_EVENTS)
- scenario: A trial uses a Reset button handler to set a text input's value through its DOM property. That changes neither markup nor the input/change event stream. With the reticle parked, the copy continues to display the previous value because no observer marks the control state dirty.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/cloneSource.ts
- size: design
- cause: property state sampled only after mutation or selected events
- confidence: sure

## Dragging from the edge of the seam's hit strip jumps the divider
- where: packages/labkit/src/loupe/lens/compare.ts:163 (seamAction)
- scenario: On a 160px Split lens, grab 4px to the right of the seam and drag a few pixels. The preview relocates the seam directly to the pointer and includes the initial 4px offset in the movement. A drag should preserve the grab point's offset within the strip.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lens/compare.ts
- size: function
- cause: absolute pointer mapping discards grab offset
- confidence: sure

## A canceled zoom can leave its preview factor committed
- where: packages/labkit/src/loupe/lens/LensZoom.tsx:108 (LensZoom)
- scenario: Drag through a new zoom factor, allow another edit to the same scene to enter history, then cancel the drag. LensZoom delegates cancellation to zoomWrites, which returns without restoring anything when the history version changed. The preview factor remains even though the zoom was canceled.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/zoomWrites.ts
- size: design
- cause: cancellation depends on an uncontested history tip
- confidence: sure

## Split chrome skips the request for its base side
- where: packages/labkit/src/loupe/lens/LensChrome.tsx:52 (LensChrome)
- scenario: Use a source whose label reflects its request conditions, such as a preset renderer that labels the active preset. Split attaches a null-conditions base cell and a compared cell, while the chrome queries only the compared request. The source label omits the active preset even though that cell is displayed.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lens/LensChrome.tsx, packages/labkit/src/loupe/lens/LensSlot.tsx
- size: function
- cause: chrome and slot derive different request lists
- confidence: sure

## Clone source ignores the root selector over a same-origin frame
- where: packages/labkit/src/loupe/lens/cloneSource.ts:36 (rootAt)
- scenario: Configure createCloneSource to copy the nearest ancestor matching a custom selector. Aim inside a same-origin frame containing that selector. The frame branch returns its document root before checking the selector, magnifying the whole document instead of the matching element.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lens/cloneSource.ts, packages/labkit/src/loupe/lens/frameCopy.ts
- size: function
- cause: framed root resolution bypasses the selector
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
