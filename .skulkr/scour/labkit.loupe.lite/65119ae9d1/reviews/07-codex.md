## Scrolling moves an open hover lens away from its stationary pointer
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:94 (useLitePlacement)
- scenario: Hover over an enabled standalone loupe and scroll a containing panel while the mouse stays still and inside the host. The move watcher recomputes the portal coordinates from the old host-local aim, so the bubble and its sampled reticle move with the host content. The default hover lens should stay centered on the pointer and show the newly exposed content there.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLoupe.ts
- size: function
- cause: layout movement reprojects the previous local aim instead of recomputing it from the saved client point
- confidence: sure

## A clipped themed body can be selected again by the body fallback
- where: packages/labkit/src/loupe/lite/liteSeat.ts:34 (liteSeatOf)
- scenario: Put a standalone loupe inside a clipped themed panel and apply the page theme to an overflow-hidden body. The search skips both as clipping portal hosts, then fixedSeat(body) selects the same themed body again. With a transformed body establishing the fixed containing block, a lens placed past the body edge is clipped despite the clipping-host search.
- evidence: read
- severity: low
- size: function
- cause: fallback re-enters the themed portal lookup
- confidence: likely

## Picking from a displaced lens without a point samples the pointer
- where: packages/labkit/src/loupe/lite/useLoupe.ts:282 (useLoupe)
- scenario: Return a placement with shows different from aim and call the returned pick() to sample the image. The exposed model method samples model.aim when the point is omitted, returning and emitting the pointer color instead of the displayed center color.
- evidence: read
- severity: medium
- size: line
- cause: default pick bypasses the resolved lens center
- confidence: sure

## Changing the sampling callback leaves the old color under a still lens
- where: packages/labkit/src/loupe/lite/useLoupe.ts:253 (useLoupe)
- scenario: A useLoupe caller passes sample for a static canvas without subscribeResample, then changes the callback to read a replacement canvas while the lens remains visible. The new callback commits to the ref, but the effect's dependencies stay the same. The readout retains the previous canvas's color until pointer movement or explicit resampling.
- evidence: read
- severity: medium
- size: function
- cause: resampling tracks subscription identity but ignores sampler identity
- confidence: sure

## Closing the lens leaves its last sampled color published
- where: packages/labkit/src/loupe/lite/useLoupe.ts:148 (useResampleWhileShown)
- scenario: Hover over a colored canvas and move outside the host. The leave clears the tracked client position and hides the lens, but the color remains the previous hex and onColorChange never receives null. The underlying model clears the published color on a hidden resample, which the effect skips.
- evidence: read
- severity: low
- size: function
- cause: the transition to hidden only unsubscribes
- confidence: sure

## Replacing a tracked element preserves hover from the removed element
- where: packages/labkit/src/loupe/lite/useLoupe.ts:247 (useLoupe)
- scenario: Keep a LiteLoupe mounted with an explicit hostRef and replace the element behind that ref while it is hovered, for example when switching between canvas implementations. Removing the hovered DOM node does not dispatch a leave to it. The old pointer.over and model aim survive the switch, so the loupe can remain visible over an element the pointer never entered.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLitePlacement.ts
- size: function
- cause: hover state follows the hook lifetime instead of the tracked element
- confidence: sure

## A stationary lens misses changes to its carried theme
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:108 (useLitePlacement)
- scenario: Keep a standalone lens open with the pointer stationary and switch the theme on the clipped theme provider it has portaled outside. With unchanged geometry the measured placement still carries the old theme, even if React renders the loupe again, because the effect keys are unchanged.
- evidence: read
- severity: low
- size: function
- cause: placement is cached without watching portal-host attributes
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

<!-- done: 7 findings, files read: 18 -->
