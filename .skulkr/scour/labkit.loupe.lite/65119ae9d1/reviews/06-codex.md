## A themed portal inside paint containment can still clip the loupe
- where: packages/labkit/src/loupe/lite/liteSeat.ts:22 (unclippedHostOf)
- scenario: Put a themed wrapper with visible overflow inside a plain div with contain: paint, then use place to put the bubble outside that div. The wrapper passes the check and receives the fixed bubble, whose containing block and clip are still the paint-contained div. The portal should escape that clip.
- evidence: read
- severity: medium
- size: function
- cause: clipping check skips ancestors that are not portal hosts
- confidence: sure

## The themed fallback walk stops at a shadow root
- where: packages/labkit/src/loupe/lite/liteSeat.ts:22 (unclippedHostOf)
- scenario: Inside a shadow root, make its top-level element a clipping portal host and put a LiteLoupe inside it. With an unclipped themed portal host outside the shadow root, the initial lookup reaches the inner host, but its parentElement is null, sending the bubble to the document body and losing the outer portal's styling. The fallback should find the outer portal host through the composed tree.
- evidence: read
- severity: low
- size: function
- cause: fallback walk uses parentElement instead of the composed parent
- confidence: sure

## A scaled portal changes the magnification of a raw canvas relative to its eyedropper
- where: packages/labkit/src/loupe/lite/LiteLoupe.tsx:163 (LiteLoupe)
- scenario: Use the raw canvas story's createPixelSource without a source host, inside a themed wrapper scaled to 50%. When that wrapper also seats the bubble, the request size and factor are in portal CSS pixels, but the source crops in client pixels. At factor 6 the displayed magnification is 3×, while a click within the bubble is mapped back at 6× and can pick a different stripe from the one shown.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLitePlacement.ts, packages/labkit/src/loupe/lite/useLiteSlot.ts, packages/labkit/src/loupe/sources/pixelSource.ts
- size: design
- cause: request mixes portal CSS pixels and client pixels without a scale conversion
- confidence: sure

## A re-rendered region can show one source and pick from another
- where: packages/labkit/src/loupe/lite/LiteLoupe.tsx:131 (LiteLoupe)
- scenario: Give a parent LensRegion and a smaller nested LensRegion distinct pixel sources, then aim near the nested region's edge. The lens renders through the nested source selected at the reticle. A click within the bubble whose mapped point lands in the parent region runs sample at that point, selecting the parent's source instead of sampling the nested source that painted the bubble.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/routedSource.ts, packages/labkit/src/loupe/lite/useLoupe.ts
- size: design
- cause: routed sampling performs a second hit test at the mapped sample point
- confidence: sure

## A shown lens can survive removal of its host
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:101 (useLitePlacement)
- scenario: Hover an enabled LiteLoupe with an external hostRef, then conditionally remove the host while leaving the loupe mounted. Removing the DOM element need not fire pointerleave. The hook still considers the pointer over the host, and the unchanged ref object and lens geometry leave the last portal placement in state. Even if a later measurement removes the bubble, onLens still has the old lens. Both should clear when the host goes away.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLoupe.ts, packages/labkit/src/loupe/lite/useHostMoves.ts
- size: function
- cause: visibility and placement do not track the committed host element's lifetime
- confidence: sure

## Changing the theme leaves a still loupe in its previous theme
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:106 (useLitePlacement)
- scenario: Keep a lens up over a clipping themed wrapper so it portals outward and carries the wrapper's mode. Toggle the wrapper from light to dark without changing any dimensions or moving the pointer. No placement dependency changes and the bubble keeps its copied light-mode attribute until a later move or resize.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/liteSeat.ts
- size: function
- cause: placement has no subscription to portal host and theme attributes
- confidence: sure

## Color subscribers keep the last color when the loupe closes
- where: packages/labkit/src/loupe/lite/useLoupe.ts:148 (useResampleWhileShown)
- scenario: Hover a red pixel, then leave the host or release the peek key. The hook stops the subscription and skips resample, so the last red color remains in LoupeState and no null is reported after the aim is gone. Returning directly to another red pixel also produces no fresh callback. The model already clears its color when resample is called while hidden.
- evidence: read
- severity: medium
- size: function
- cause: hidden transition bypasses the model's color reset
- confidence: sure

## Frame-driven color changes do not update LoupeState.color
- where: packages/labkit/src/loupe/lite/useLoupe.ts:149 (useResampleWhileShown)
- scenario: Render a swatch from useLoupe().color over an animating canvas, with subscribeResample set to the canvas source's subscription. Hold the aim still while a pixel changes from red to blue. The subscription resamples and the model saves blue, but its resample path does not call surface.changed, so the swatch keeps rendering red until an unrelated render. The public resample method has the same problem.
- evidence: read
- severity: medium
- size: function
- cause: a changed sample can mutate the model without scheduling a React update
- confidence: sure

## Programmatic picks accept points clipped out of the lens
- where: packages/labkit/src/loupe/lite/useLoupe.ts:282 (useLoupe)
- scenario: With a 200 px circular lens centered at (100,100), call the returned pick({ x: 10, y: 10 }). The point is outside the circle but inside its bounding box, so the model samples a magnified color and calls onPick. Public pick is documented to pick inside the lens, and the click path already checks the actual shape.
- evidence: read
- severity: low
- size: function
- cause: public pick bypasses the shape check used by gesture picks
- confidence: sure

## A hollow routed loupe can keep reporting the previous region after a layout change
- where: packages/labkit/src/loupe/lite/useHostMoves.ts:49 (useRoutedRemeasure)
- scenario: Keep the pointer still inside a hollow lab lens and scroll a different colored region beneath the aim while the lab body stays fixed. The scroll handler calls routed.remeasure, but hollow mode has no attached source cell, so the routed source emits nothing. Its region set and the source frames can both remain unchanged. The color should be sampled again when the region under the aim changes.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/LiteLoupe.tsx
- size: function
- cause: host movement refreshes attached cells only, leaving slotless sampling stale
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
packages/labkit/src/loupe/lite/useFollowed.ts
packages/labkit/src/loupe/lite/useHostMoves.ts
packages/labkit/src/loupe/lite/useLensDamage.ts
packages/labkit/src/loupe/lite/useLensReport.ts
packages/labkit/src/loupe/lite/useLitePlacement.ts
packages/labkit/src/loupe/lite/useLiteSlot.ts
packages/labkit/src/loupe/lite/useLoupe.ts

<!-- done: 10 findings, files read: 18 -->
