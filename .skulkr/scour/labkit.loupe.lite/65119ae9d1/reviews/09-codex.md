## A dismissed hover reopens over a host that has moved away
- where: packages/labkit/src/loupe/lite/useFollowHost.ts:37 (useFollowHost)
- scenario: Move over a lite loupe with its toggle off, then scroll with the keyboard so the same host element moves out from under the stationary pointer. When the toggle is next enabled without a new pointer event, the stored hover can open the lens at the old client point. The hook watches movement only while visible, and the enable path converts the saved point without hit-testing it. The lens should stay down when the host is no longer under the pointer.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLoupe.ts
- size: function
- cause: cached hover survives host movement while hidden
- confidence: sure

## A non-sampling Live region masks readable pixels in the lab eyedropper
- where: packages/labkit/src/loupe/lite/LabLiteLoupe.tsx:30 (LabLiteLoupe)
- scenario: Put a Live-only DOM LensRegion inside an outer region that offers readable canvas pixels, and click there with the LOUPE_LITE toolbar Eyedropper on. The mounted sampler selects the Live source by render status, then returns null because that source has no sample method. The full lab switch tries Pixels when the Live sample returns null, so the same click can read the canvas there.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/liteSource.ts
- size: function
- cause: color fallback uses render availability instead of sample availability
- confidence: sure

## A portaled lens loses the density of its clipped themed host
- where: packages/labkit/src/loupe/lite/liteSeat.ts:69 (liteSeatOf)
- scenario: Put a raw canvas under a compact themed portal host with paint containment and a comfortable outer portal host. The lens escapes clipping and copies the inner theme and mode, but inherits comfortable density from the outer seat. Density-dependent tokens and Live source layout inside the lens can differ from the compact host they magnify.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/useLiteSlot.ts, packages/gestures/src/ui/fixedSeat.ts
- size: function
- cause: carried theme and portal-host watcher omit density
- confidence: sure

## A still lens misses scrolling inside a shadow root
- where: packages/labkit/src/loupe/lite/useHostMoves.ts:25 (useHostMoves)
- scenario: Put a LiteLoupe over a canvas inside a scrollable shadow tree. While the pointer stays over the canvas, scroll an element in that tree. Its scroll event does not cross the shadow root to the window listener, and the canvas need not resize. The reported host-local aim and the source request can stay stale until the next pointer move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll subscription only watches the window
- confidence: sure

## A square lens tests its corners at the wrong scale
- where: packages/labkit/src/loupe/lite/useLoupe.ts:173 (useLensPick)
- scenario: Set shape to square over a host scaled to half size and seat the lens in the unscaled body. The bubble is half as wide in body CSS pixels but its CSS corner radius is still in body CSS pixels. The pick test uses that numeric radius as host pixels, so part of a clipped corner is treated as magnified content and returns a different color from the host pixel visible there.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/LiteLoupe.tsx, packages/labkit/src/loupe/lite/useLitePlacement.ts, packages/labkit/src/loupe/lite/LoupeBubble.tsx
- size: design
- cause: hit test reads the host token without converting the bubble's actual radius
- confidence: sure

## Reflected portal seats can show and pick opposite sides of the reticle
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:81 (placementOf)
- scenario: Put a raw canvas with differently colored swatches inside a themed portal ancestor with scaleX(-1), using createPixelSource without its optional host, as the raw canvas story does. The source draws the patch in client orientation because it measures the canvas in client space. The slot's own reflection then flips that patch again, while the pick maps the clicked offset to the corresponding client-side source point. A displayed swatch and the picked swatch can differ.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sources/lensAim.ts, packages/labkit/src/loupe/sources/pixelSource.ts
- size: design
- cause: render request preserves scale magnitude but loses orientation
- confidence: sure

## A visible lens can stay behind when layout moves its host without resizing it
- where: packages/labkit/src/loupe/lite/useHostMoves.ts:26 (useHostMoves)
- scenario: Animate a canvas wrapper's translation while its size stays fixed and the pointer stays inside the canvas. There is no scroll, window resize, or host ResizeObserver notification. The portal can keep its previous placement and the model keeps the old host-local aim even though different content lies under the pointer. The open lens should follow the current host position.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: position changes are inferred from scroll and size events alone
- confidence: sure

## Files read

packages/labkit/src/loupe/lite/LabLiteLoupe.tsx
packages/labkit/src/loupe/lite/LiteLoupe.stories.tsx
packages/labkit/src/loupe/lite/LiteLoupe.tsx
packages/labkit/src/loupe/lite/LoupeBubble.tsx
packages/labkit/src/loupe/lite/LoupeGestures.tsx
packages/labkit/src/loupe/lite/hostLoupe.ts
packages/labkit/src/loupe/lite/index.ts
packages/labkit/src/loupe/lite/liteSeat.ts
packages/labkit/src/loupe/lite/liteSource.ts
packages/labkit/src/loupe/lite/secondLoupe.ts
packages/labkit/src/loupe/lite/types.ts
packages/labkit/src/loupe/lite/useFollowHost.ts
packages/labkit/src/loupe/lite/useFollowed.ts
packages/labkit/src/loupe/lite/useHostMoves.ts
packages/labkit/src/loupe/lite/useLensDamage.ts
packages/labkit/src/loupe/lite/useLensReport.ts
packages/labkit/src/loupe/lite/useLitePlacement.ts
packages/labkit/src/loupe/lite/useLiteSlot.ts
packages/labkit/src/loupe/lite/useLoupe.ts

<!-- done: 7 findings, files read: 19 -->
