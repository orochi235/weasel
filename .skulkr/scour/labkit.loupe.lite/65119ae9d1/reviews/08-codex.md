## A still pointer can open a lens after the host has scrolled away
- where: packages/labkit/src/loupe/lite/useFollowHost.ts:37 (useFollowHost)
- scenario: Hover with the loupe off, then scroll the host out from under the cursor using keyboard scrolling or programmatic scrolling that does not deliver a pointer leave. Turn the loupe on without moving the pointer. The host move listener was disabled while the lens was down and the open path trusts the recorded hover, so the lens can appear over another element until another event clears it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLoupe.ts
- size: function
- cause: hover validation gated on lens visibility
- confidence: sure

## Shadow-root scrolling leaves the lens at its old host position
- where: packages/labkit/src/loupe/lite/useHostMoves.ts:25 (useHostMoves)
- scenario: Mount a LiteLoupe on a canvas inside a scroll container in a shadow root, hover, and scroll that container under a still pointer. An element scroll event does not cross the shadow boundary. The listener on the window misses it and a pure scroll does not resize the host, so neither the aim nor the portal position follows the host.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll capture installed only on the window
- confidence: sure

## Square-lens picking uses a different corner radius from the drawn bubble
- where: packages/labkit/src/loupe/lite/useLoupe.ts:173 (useLensPick)
- scenario: Give a host a 2x CSS scale under an unscaled portal and use a square lens. The portal bubble's corner radius stays in portal pixels, whereas the pick test applies the host's full radius in host pixels. A click at a visible inner corner can therefore sample the unmagnified host. A host-local radius override can also differ from the portal's inherited radius.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/LiteLoupe.tsx, packages/labkit/src/loupe/lite/LoupeBubble.tsx
- size: design
- cause: hit test reads host styling and ignores portal-to-host scale
- confidence: sure

## A layout shift can leave the lens and its host-relative aim stale
- where: packages/labkit/src/loupe/lite/useFollowHost.ts:37 (useFollowHost)
- scenario: With a still pointer and an open loupe, collapse a toolbar above a fixed-size host so the host moves vertically without any scroll or resize. The host's ResizeObserver does not report a position-only change. Even if the parent re-renders, the default lens center and reticle values stay equal, so the placement effect also skips measurement. The host-local aim stays at the previous point and a hollow lens or an off-center placement can separate from its outline.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useHostMoves.ts, packages/labkit/src/loupe/lite/useLitePlacement.ts
- size: design
- cause: motion detection omits position-only layout changes
- confidence: sure

## Crossing out of a clipped theme drops its density
- where: packages/labkit/src/loupe/lite/liteSeat.ts:69 (liteSeatOf)
- scenario: Put the host under a compact ThemeProvider that also establishes a fixed containing block and clips its overflow. When the lens escapes to an outer seat, it carries the theme and mode but loses the compact density from the same provider, so density-dependent tokens resolve from the outer seat. An otherwise identical host whose provider does not clip retains that density by inheritance.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/useLiteSlot.ts
- size: function
- cause: carried theme attributes omit density
- confidence: sure

## A reflected portal can display the opposite side of the patch from the eyedropper pick
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:81 (placementOf)
- scenario: Put the canvas and its lite loupe under a themed portal host with scaleX(-1). Use an offset placement with different colors immediately to either side of the reticle. With both canvas and slot reflected, the corresponding sides agree. If that portal also clips and the bubble moves to the unreflected body, the slot and source now have opposite orientation. The positive-only scale path keeps drawing source pixels in their local order, so clicking to the right of the bubble center samples the client-right side of the reticle while displaying pixels from its client-left side.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sources/lensAim.ts, packages/labkit/src/loupe/sources/pixelSource.ts
- size: design
- cause: request and renderer discard orientation when mapping slot offsets
- confidence: sure

## Clearing a story's pending flag can leave a still lite lens routed to the old content
- where: packages/labkit/src/loupe/lite/useHostMoves.ts:54 (useRoutedRemeasure)
- scenario: A story host containing a mounted region is pending and skipped by hit testing. Open or move the lens over that spot while it is pending, then clear data-pending without moving the pointer or changing the dimensions or trials. The old fallback or empty route persists because neither portal-host observation nor source-status observation responds to the flag. The full loupe explicitly remeasures on this transition.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: routed remeasurement misses hit-test changes when a story becomes ready
- confidence: likely

## Hollow-lens damage can miss the previous tiles when the host moves over a fixed surface
- where: packages/labkit/src/loupe/lite/useLensDamage.ts:37 (invalidate)
- scenario: On a fixed tiled surface, use a separately positioned host and a hollow lens that the surface paints into its tiles. Move the host to another tile while it remains connected, then hide the lens or move its aim. Invalidation projects the old lens geometry through the host's new origin and never marks the tile where the old pixels were drawn. The stored previous client box is used only after the host disconnects.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the previous damage box is projected through a moved host
- confidence: sure

## A themed canvas can swallow the lens as fallback content
- where: packages/labkit/src/loupe/lite/liteSeat.ts:67 (liteSeatOf)
- scenario: Use a canvas as the explicit hostRef and put data-wzl-theme or data-wzl-portal-host directly on that canvas. The nearest portal host is the canvas itself. The bubble is appended as canvas fallback content, which a canvas-capable browser does not draw. The same host can show a lens when the portal seat is a drawable ancestor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: portal host selection accepts elements that cannot draw the bubble as a child
- confidence: sure

## A clipped portal host can cut off a lens placed outside it
- where: packages/labkit/src/loupe/lite/liteSeat.ts:33 (isClipped)
- scenario: Mark a card as a portal host, round its visible bounds with clip-path, and use place to position a LiteLoupe beside the card. CSS clip-path clips the fixed descendant, but the seat search checks only paint containment and overflow so it keeps the bubble inside that clip.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clipping detection omits clip-path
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

<!-- done: 10 findings, files read: 19 -->
