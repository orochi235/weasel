## A rotated nested frame gets the wrong magnification inside a stretched parent frame
- where: packages/labkit/src/loupe/lens/intoFrames.ts:74 (frameViewAt)
- scenario: An outer iframe scales by 2 horizontally and 1 vertically, and an iframe inside it rotates by 90 degrees. The inner horizontal axis maps to the outer vertical axis and should have length 1 per local pixel, but the returned scale is 2. The same multiplication in intoFrames gives the same wrong scale for a live hit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: axis lengths multiplied before composing the transforms
- confidence: sure

## Pointer tracking misses frames inside open shadow roots
- where: packages/labkit/src/loupe/lens/framePointers.ts:59 (trackFramePointers)
- scenario: Move from the lab surface into a same-origin iframe inside a component's open shadow root. The outer pointerover listener sees the retargeted shadow host, never attaches the frame's document listener, and misses pointer moves inside the frame.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: retargeted event target used instead of the composed path
- confidence: sure

## Shadow scroll watchers retain removed component trees
- where: packages/labkit/src/loupe/lens/shadowScrolls.ts:17 (watchShadowScrolls)
- scenario: Keep a lens mounted while repeatedly switching trials that each create an open shadow root. Every removed root remains in the strong watched map with its observer and listener until the lens unmounts. The watcher should release roots when they leave the watched subtree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mutation callback processes only additions
- confidence: sure

## Top-layer size correction fails when a copied ancestor turns the element
- where: packages/labkit/src/loupe/lens/topLayerCopy.ts:79 (place)
- scenario: Open a popover under a 90-degree rotated ancestor. The real top-layer popover escapes the ancestor's transform, while the copy stays under it. For a 100 by 50 popover whose copy measures 50 by 100, multiplying the local x scale by 2 and y scale by 0.5 makes the copied bounds 25 by 200 at unit magnification. The subsequent translation can align the corner but cannot restore the intended size.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: client-space size correction applied along local axes
- confidence: sure

## Wheel pass-through rejects horizontal movement in vertical-rl scrollers
- where: packages/labkit/src/loupe/lens/scrollByWheel.ts:43 (endsAtOrigin)
- scenario: Wheel left over a vertical-rl overflow container through the lens. Its scrollLeft begins at zero and goes negative as it scrolls left, but the helper treats zero as the left edge because the writing mode is ignored. The wheel chains past the container although it has room.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: horizontal scroll origin inferred without writing mode
- confidence: sure

## Difference can discard captured rows before comparing them
- where: packages/labkit/src/loupe/lens/difference.ts:59 (pixelsOf)
- scenario: Compare two canvases from capturePixels whose backing buffers have one pixel per host pixel horizontally and two vertically. The capture reports the horizontal density in dpr and encodes the vertical density in bitmap.height / box.height. Difference downsamples each pair of rows to one, so a change confined to a discarded row can yield zero changed pixels. The GridCanvas path already derives both densities from the same capture fields.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: horizontal density used for both comparison axes
- confidence: sure

## Canceling a zoom drag destroys redo history from before the drag
- where: packages/labkit/src/loupe/lens/zoomWrites.ts:46 (createZoomWrites)
- scenario: Undo a lens edit, start dragging the rim zoom, and press Escape. The first zoom write retires the existing redo stack. Cancel undoes the zoom and drops its redo entry, but leaves the original edit unavailable via Redo even though the drag was canceled.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cancelable preview recorded directly into main history
- confidence: sure

## Wheel emulation ignores overscroll containment on overflow-hidden containers
- where: packages/labkit/src/loupe/lens/scrollByWheel.ts:69 (holdsChain)
- scenario: Wheel over a lens covering a panel with overflow: hidden and overscroll-behavior: contain inside a scrolling page. The panel is a scroll container at its wheel boundary, but holdsChain excludes it and the emulation scrolls the page. The same wheel directly over the panel respects its containment.
- evidence: read
- severity: low
- fix:
- size: line
- cause: scroll-container test excludes overflow hidden
- confidence: likely

## The lens API keeps using a replaced attachment
- where: packages/labkit/src/loupe/lens/useLensApi.ts:12 (useLensApi)
- scenario: Rerender a host with the same lens scene and a different attachment, passing that attachment to both the API hook and LensOverlay. The overlay draws through the new camera while the API still projects add and follow through the old camera and subscribes to the old attachment. The latest refs are read only when the API is recreated after disposal or a scene change.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/lensApi.ts
- size: function
- cause: API captures initial refs and attachment
- confidence: sure

## A reticle that loses its Follow hold mid-resize stops previewing its new size
- where: packages/labkit/src/loupe/lens/reticleFollower.ts:50 (reticleFollower)
- scenario: Start resizing a lens body while its Follow reticle is held. Pin it using the Loupe action before the resize ends. Pinning commits and releases the pointer hold, but the resize follower still skips that reticle because it was held at drag start. The reticle keeps its previous size through the remaining drag and jumps when the resize commits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview exclusion captured at drag start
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

<!-- done: 10 findings, files read: 32 -->
