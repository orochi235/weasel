## Escaping a clipped themed host loses its density
- where: packages/labkit/src/loupe/lite/liteSeat.ts:69 (liteSeatOf)
- scenario: Apply a compact theme to a transformed panel with overflow hidden. A lite lens over it moves to an outer portal and carries the theme and mode, but inherits the outer density. The documented density of the nearest themed ancestor is lost exactly when the lens leaves that ancestor.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLiteSlot.ts, packages/gestures/src/ui/fixedSeat.ts
- size: function
- cause: incomplete theme attributes and change subscription
- confidence: sure

## A clip path can cut off a lens placed outside its host
- where: packages/labkit/src/loupe/lite/liteSeat.ts:36 (isClipped)
- scenario: Put a lite loupe in a themed panel with a CSS `clip-path: inset(0 round 12px)` and use `place` to put its bubble beside the panel. The clip applies to the panel's fixed descendants, but the seat check only considers containment and overflow, so it keeps the bubble inside the clipped subtree.
- evidence: read
- severity: medium
- size: function
- cause: incomplete check for ancestor clipping
- confidence: sure

## A reflected host can show the opposite side of the reticle from the side a pick reads
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:81 (placementOf)
- scenario: Mirror a canvas horizontally with `scaleX(-1)` below an unreflected portal host and magnify it using its Live render source. The lens uses positive slot and source scale magnitudes, so it draws increasing source x to the right. A pick on the right maps through the signed host transform and samples decreasing source x. With different colors either side of the aim, the picked color disagrees with the displayed one.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sources/lensAim.ts, packages/labkit/src/loupe/sources/renderSource.tsx
- size: design
- cause: direction discarded from source-to-slot mapping
- confidence: sure

## The lite lab's toolbar eyedropper bypasses the magnified view
- where: packages/labkit/src/loupe/lite/LabLiteLoupe.tsx:31 (LabLiteLoupe)
- scenario: In the LabPreset story, turn on Loupe and Eyedropper and click near a color boundary inside the visible lens. The trial calls the mounted lab sampler, which samples the unmagnified click point with no lens context. The preset is mounted outside the trial's switch provider, so its own LiteLoupe never takes the pick through the displayed lens. A click can pick the neighboring color instead of the one shown.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/LiteLoupe.tsx, packages/labkit/src/trial/dropperPick.ts
- size: design
- cause: lab sampler bypasses the lite lens geometry
- confidence: sure

## Scrolling inside a shadow root leaves a visible lens at its old aim
- where: packages/labkit/src/loupe/lite/useHostMoves.ts:26 (useHostMoves)
- scenario: Mount an enabled lite loupe over a tall canvas inside an overflow scroller in a shadow root. With the pointer still over the canvas, scroll the ancestor using its keyboard controls. The scroller's scroll event stays inside the shadow root, and the canvas's size is unchanged. The window capture listener and ResizeObserver miss the movement, so the lens keeps the old reticle instead of following the content now under the pointer.
- evidence: read
- severity: medium
- size: function
- cause: scroll listener outside the event's root
- confidence: sure

## A position-only layout shift leaves a still lens sampling its previous aim
- where: packages/labkit/src/loupe/lite/useHostMoves.ts:28 (useHostMoves)
- scenario: An enabled lite loupe tracks a fixed-size canvas below an expanding header. The header moves the canvas down while the cursor remains inside it. The canvas's size stays the same, there is no scroll or window resize, and the hit target never changes. The loupe never converts the still pointer's client position to its new host coordinates, so it keeps magnifying the previous content point.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useFollowHost.ts, packages/labkit/src/loupe/lite/useLitePlacement.ts
- size: design
- cause: layout position changes have no observation path
- confidence: sure

## Scaled square lenses test their corners in the wrong coordinate space
- where: packages/labkit/src/loupe/lite/useLoupe.ts:173 (useLensPick)
- scenario: A square lite lens tracks a host scaled down to half size and portals into an unscaled themed ancestor. A 3 px radius on the drawn bubble spans 6 px in host coordinates, but the pick test uses the host's raw 3 px token. A click in a clipped corner can sample the magnified source instead of taking the direct eyedropper path.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/LiteLoupe.tsx, packages/labkit/src/loupe/lite/LoupeBubble.tsx
- size: function
- cause: portal corner radius used as a host-space radius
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
