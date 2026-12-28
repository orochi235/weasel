## Detached shadow roots remain watched until the lens closes
- where: packages/labkit/src/loupe/lens/shadowScrolls.ts:17 (watchShadowScrolls)
- scenario: A mounted trial repeatedly replaces a custom element with a fresh open shadow root. Each detached root stays in the map with its listener and observer, so retained trees grow for the lifetime of the open lens. Removing a host should detach its watches.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mutation processing only handles additions
- confidence: sure

## A square lens's split seam intercepts input outside the lens
- where: packages/labkit/src/loupe/lens/lensHitBoxes.ts:40 (seamBox)
- scenario: Insert a pinned square split lens with a comparison and `seam: 0` through `addLensOps`, whose settings allow 0 through 1. A press 2 px outside its left edge halfway down hits the seam box instead of the trial.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: square seam strip never intersects the body bounds
- confidence: sure

## The last pointer stays outside an iframe in an open shadow tree
- where: packages/labkit/src/loupe/lens/framePointers.ts:56 (trackFramePointers)
- scenario: Move directly into a same-origin iframe hosted in an open shadow root under the lab body, then move inside it and open the quick lens. The outer pointerover's target is retargeted to the shadow host, so the frame's pointermove listener is never attached and the lens opens at a stale pointer coordinate.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: checks the retargeted event target instead of the composed path
- confidence: sure

## Nested frame scales multiply along the wrong axes after a quarter turn
- where: packages/labkit/src/loupe/lens/intoFrames.ts:74 (frameViewAt), packages/labkit/src/loupe/lens/intoFrames.ts:103 (intoFrames)
- scenario: Put a frame turned 90 degrees inside an outer frame scaled 2× horizontally and 1× vertically. An inner horizontal CSS pixel travels vertically and measures 1 outer pixel, yet the returned x scale is 2, and the y scale has the inverse error. The live frame copy uses those dimensions for magnification.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: reduces each transform to axis lengths before composing frames
- confidence: sure

## Mirrored frames sample the right point but display its neighborhood backwards
- where: packages/labkit/src/loupe/lens/intoFrames.ts:37 (intoFrameBox)
- scenario: Inspect text inside an iframe styled with scaleX(-1). The inverse transform locates the correct reticle point, but the Live clone draws readable, unmirrored text and swaps which side of the reticle each neighboring letter appears on.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/cloneSource.ts
- size: design
- cause: the copy view keeps positive axis lengths and discards orientation
- confidence: sure

## A transformed clipping ancestor cuts off a copied top-layer popover
- where: packages/labkit/src/loupe/lens/topLayerCopy.ts:121 (TopLayerCopies.mirror)
- scenario: Open a popover inside a transformed card with overflow hidden, with half the popover outside the card. The browser's top layer shows the whole popover, but the fixed-position copy remains a descendant of the transformed clipping ancestor. The lens clips it at the card edge even if the measured rectangles match.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed positioning and z-index cannot escape the ancestor's clip
- confidence: sure

## The mounted lens API keeps stale host refs after a prop replacement
- where: packages/labkit/src/loupe/lens/useLensApi.ts:12 (useLensApi)
- scenario: Rerender a host with the same lens scene and a different attachment or replacement sources ref. The existing API still projects client coordinates through the old camera and checks availability through the old sources. The overlay can already be using the new props.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/lensApi.ts
- size: design
- cause: latest refs are only used when recreating the API
- confidence: sure

## Canceling an interleaved zoom leaves history that can resurrect its canceled factor
- where: packages/labkit/src/loupe/lens/zoomWrites.ts:57 (createZoomWrites.cancel)
- scenario: Start a zoom at 4×, drag to 8×, record an edit on another lens, then cancel. The visible factor returns to 4× as a new recorded edit. The next Undo takes the first lens back to 8× instead of undoing the other lens's edit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cancellation records a compensating edit and retains the original zoom entries
- confidence: sure

## A vertical writing-mode scroller loses its sideways wheel under the lens
- where: packages/labkit/src/loupe/lens/scrollByWheel.ts:43 (endsAtOrigin)
- scenario: Wheel left over a lens covering an overflowing vertical-rl story scroller at scrollLeft 0. Its content extends left into negative scroll offsets, but with direction:ltr the helper treats 0 as the left end and sends that delta outward instead of scrolling the story.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scroll origin inference ignores writing-mode
- confidence: sure

## An overflow-hidden scroll container's overscroll rule is ignored
- where: packages/labkit/src/loupe/lens/scrollByWheel.ts:66 (holdsChain)
- scenario: Wheel over a lens covering a story panel with overflow:hidden and overscroll-behavior:contain. The hidden panel is a scroll container at its scroll boundary and should stop chaining. The helper skips its overscroll rule and scrolls an outer container.
- evidence: read
- severity: low
- fix:
- size: function
- cause: chain stopping only checks user-scrollable overflow values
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

<!-- done: 10 findings, files read: 32 -->
