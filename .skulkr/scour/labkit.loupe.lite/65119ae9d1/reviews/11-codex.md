## Portaling past a clipping theme drops its density
- where: packages/labkit/src/loupe/lite/liteSeat.ts:69 (liteSeatOf)
- scenario: Put a raw-canvas loupe in a compact themed panel with a transform and overflow hidden, inside a comfortable-density theme. The lens correctly escapes the panel, but it inherits the outer theme's density because the carried attributes only include theme and mode. The lite loupe guide says density comes from the nearest themed ancestor.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/useLiteSlot.ts
- size: function
- cause: incomplete carried theme attributes
- confidence: sure

## A hidden loupe can peek at a host that has scrolled away
- where: packages/labkit/src/loupe/lite/useFollowHost.ts:37 (useFollowHost)
- scenario: Hover an off loupe, scroll its host out from under the stationary pointer with the keyboard, then turn it on or press the peek key before moving the mouse. On a scroll that produces no new hover event, the hook leaves pointer.over set because its move watcher is off. The first activation can show and sample at an out-of-host coordinate. The host should be checked before using the remembered hover.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLoupe.ts
- size: function
- cause: cached hover is trusted when raising the lens
- confidence: likely

## Square lens picking uses the host's corner radius instead of the bubble's
- where: packages/labkit/src/loupe/lite/useLoupe.ts:173 (useLensPick)
- scenario: Use a square lens over a scaled canvas whose themed portal sits outside the scale, or override the radius token on the canvas host alone. A click near a rounded corner is classified using the host's token in host px. CSS clips the corner using the bubble's token in portal px, so picking can sample through a clipped corner or reject a visible corner.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/LiteLoupe.tsx, packages/labkit/src/loupe/lite/LoupeBubble.tsx
- size: design
- cause: hit testing uses a different radius and coordinate space from drawing
- confidence: sure

## A position-only layout change leaves the lens at its old aim
- where: packages/labkit/src/loupe/lite/useHostMoves.ts:27 (useHostMoves)
- scenario: While a lens is visible over a fixed-size canvas, expand a sibling above it so the canvas moves down without resizing or scrolling. Keep the pointer within both the old and new canvas bounds. The window listeners and ResizeObserver get no event for this translation. A fixed bubble may keep its old reticle and magnify the wrong portion of the canvas until the next pointer move. The aim should be converted again from the stationary client point.
- evidence: read
- severity: medium
- size: function
- cause: resize observation cannot detect translation
- confidence: sure

## A reflected portal draws the opposite side of the reticle from the side picking reads
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:81 (placementOf)
- scenario: Put a raw-canvas loupe inside a themed portal host with scaleX(-1) and visible overflow over an image with different colors to each side of the aim. The pixel source paints the client-space patch in upright order using positive slotScale. The portal then flips it. Picking to the left of the bubble center still samples left of the reticle in client space, so it returns the opposite color from the one shown.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/LiteLoupe.tsx, packages/labkit/src/loupe/sources/lensAim.ts, packages/labkit/src/loupe/sources/pixelSource.ts
- size: design
- cause: the source request loses the slot's axis direction
- confidence: sure

## A visible lens keeps its old portal when an ancestor starts clipping
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:112 (useLitePlacement)
- scenario: Open a lens placed outside a themed panel's bounds. Set overflow hidden on that same transformed panel through a class or inline style change while keeping its bounds and the pointer still. Neither the host resize watcher nor the portal-host attribute watcher fires. The bubble stays clipped until another placement dependency changes, although a fresh liteSeatOf call would move it to the outer portal.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/liteSeat.ts
- size: function
- cause: portal placement invalidation observes host attributes but misses clipping changes
- confidence: sure

## Hollow lens damage can miss the tiles where it last painted
- where: packages/labkit/src/loupe/lite/useLensDamage.ts:37 (invalidate)
- scenario: Draw a hollow loupe across a tile boundary on a tiled surface, then translate its still-connected host independently of the surface and turn off the lens. The pixels from the previous paint are still in the shared surface buffer. Cleanup invalidates only the old lens geometry converted through the host's new position. A tile overlapping only the original painted box can keep its old lens pixels.
- evidence: read
- severity: medium
- size: function
- cause: damage uses the current host transform in place of the previous paint position
- confidence: sure

## The raw-canvas story tracks blank space next to the canvas
- where: packages/labkit/src/loupe/lite/LiteLoupe.stories.tsx:43 (RawCanvas)
- scenario: Open OnARawCanvas on a story panel wider than 640 px and move from the canvas into the blank space to its right. LiteLoupe tracks a block wrapper spanning the available width while its canvas child is fixed at 640 px. The lens remains up, samples outside the canvas, and continues to claim the wheel. This example is meant to magnify only over the raw canvas.
- evidence: read
- severity: low
- size: line
- cause: the example uses the wrapper as its input host instead of the canvas
- confidence: sure

## Scrolling inside a shadow root does not refresh the lite lens
- where: packages/labkit/src/loupe/lite/useHostMoves.ts:25 (useHostMoves)
- scenario: Mount a LiteLoupe and fixed-size canvas inside a scroll pane in a web component's shadow root. Scroll that pane beneath a stationary pointer. An element scroll event does not cross the shadow boundary, so the window capture listener never sees it and the unchanged host size supplies no resize notification. The lens can keep its stale aim and route until the pointer moves.
- evidence: read
- severity: medium
- size: function
- cause: scroll subscription stops at the window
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

<!-- done: 9 findings, files read: 19 -->
