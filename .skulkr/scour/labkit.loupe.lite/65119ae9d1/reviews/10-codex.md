## A lite lens that falls back between Live and Pixels can keep drawing the previous region
- where: packages/labkit/src/loupe/lite/liteSource.ts:12 (liteSourcesOf)
- scenario: Keep a vector-mode lens up over adjacent pixel-only regions covered by a scrolling container. Scroll so a different region is under the same client reticle. The outer Live router still delegates to the same Pixels router, whose last request is unchanged, and only the outer router is remeasured. The lens can stay attached to the previous region while direct sampling reads the new one. Pixel mode has the same problem when it falls back to Live. Remeasure should reach the fallback's attached cells too.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/routedSource.ts
- size: function
- cause: remeasurement stops at the first routing layer
- confidence: sure

## Enabling the lens or peeking after a scroll can reopen it over a host the pointer has left
- where: packages/labkit/src/loupe/lite/useFollowHost.ts:37 (useFollowHost)
- scenario: Hover a host with the lens off and scroll its containing pane so the host moves away from the stationary pointer. When the hover state has not received a leave, toggling the loupe on uses the saved client point and shows a bubble over the unrelated content now there. The movement listeners are off until the lens is already up, and the opening aim does not check the hit target. The lens should stay down whenever that spot no longer hits the host.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLoupe.ts
- size: function
- cause: hidden hover is reused without validating its hit target
- confidence: sure

## A clipping themed body can be picked again after the seat search rejects it
- where: packages/labkit/src/loupe/lite/liteSeat.ts:68 (liteSeatOf)
- scenario: Put the host under a themed body inside a themed root and use paint containment on the root. The walk rejects the themed seats for clipping, then calls fixedSeat with the body, which searches for a portal host again and can take the rejected seat. An outside placement can still be clipped after the fallback. The fallback needs an explicit mount outside the rejected containment or a way to represent that no unclipped seat exists.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/fixedSeat.ts
- size: function
- cause: fallback repeats portal host selection
- confidence: likely

## Scrolling inside a shadow root leaves the lens at its old aim
- where: packages/labkit/src/loupe/lite/useHostMoves.ts:25 (useHostMoves)
- scenario: Put the lite host inside an overflow scroller in a web component's shadow root. With the lens up and the pointer stationary, scroll the pane with the keyboard. The scroller's scroll event stays inside the shadow root, and the host moves without resizing. The window listener does not re-aim, re-place or reroute the lens. The lens should follow the pointer or close if the host has moved away.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll observation stops outside the shadow tree
- confidence: sure

## A translated host can move beneath a visible lens without updating its aim
- where: packages/labkit/src/loupe/lite/useHostMoves.ts:24 (useHostMoves)
- scenario: While the user holds the pointer still over an enabled lens, an opening sidebar translates the host 40 px with CSS while keeping the pointer inside. No scroll, window resize, host size change or pointer boundary crossing occurs. The aim remains in the old host coordinates, and a later placement measurement can move the lens with the host rather than keep it under the pointer. The follow logic needs a position-change signal for this case.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useFollowHost.ts, packages/labkit/src/loupe/lite/useLitePlacement.ts
- size: design
- cause: movement is inferred from size changes and scroll
- confidence: sure

## A square lens uses the host's radius to decide which color to pick
- where: packages/labkit/src/loupe/lite/useLoupe.ts:173 (useLensPick)
- scenario: Put a square lens over a host scaled by 2 inside the lab's unscaled portal body. The lens box is enlarged in the portal, but its CSS corner radius is applied in portal pixels. The pick test uses the host's radius in host pixels, doubling the excluded corner in client pixels. A click in a visible magnified corner can sample the unmagnified content underneath. Different themes on the host and the portal can also make the tested and painted corners disagree.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/LiteLoupe.tsx, packages/labkit/src/loupe/lite/useLitePlacement.ts, packages/labkit/src/loupe/lite/LoupeBubble.tsx
- size: function
- cause: hit testing resolves the corner in the wrong element and coordinate space
- confidence: sure

## A reflected portal can reverse the picture relative to the eyedropper
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:81 (placementOf)
- scenario: In the raw canvas usage, put the canvas and lens under a themed portal host with a horizontal reflection. The default pixel source measures the canvas in client space, where its placement already accounts for the reflection. The slot reports only the magnitude of its scale, so the source paints the client-oriented patch and the reflected slot reverses it again. A pick off center then reads the opposite side from the color visible at that point.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sources/lensAim.ts, packages/labkit/src/loupe/sources/pixelSource.ts
- size: design
- cause: the slot transform loses its orientation at the source boundary
- confidence: sure

## A lens that escapes clipping loses the host's density-specific theme values
- where: packages/labkit/src/loupe/lite/liteSeat.ts:69 (liteSeatOf)
- scenario: Apply a theme at compact density to an ancestor that uses paint containment. The lens escapes into the outer portal and carries the theme and mode only. Theme CSS emitted for the combined theme, mode and density selector no longer matches there, so the lens falls back to the outer density's values. It should retain the effective theme selection from its host.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/useLiteSlot.ts, packages/gestures/src/ui/fixedSeat.ts
- size: function
- cause: carried theme omits density
- confidence: sure

## Changing a portal ancestor's clipping can leave the visible lens in the rejected seat
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:112 (useLitePlacement)
- scenario: Hold a lens open beside its host and turn on paint containment on the surrounding themed portal by changing its class. With the host size, aim and theme attributes unchanged, the layout effect does not rerun, even if the owner rerenders. The bubble is clipped in the old seat until the aim changes. The same placement should move to the outer portal immediately, as it would if opened after containment was enabled.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/fixedSeat.ts
- size: function
- cause: the placement cache omits clipping changes
- confidence: sure

## A moving hollow-lens host can leave the old magnified tiles painted
- where: packages/labkit/src/loupe/lite/useLensDamage.ts:37 (invalidate)
- scenario: Use a hollow lens whose tracking element is a movable overlay over a stationary tiled surface. Move the tracking element sideways and then close or move the lens. The old box is recomputed in the overlay's new position because the overlay is still connected, so tiles at the old painted position can miss invalidation and retain the magnified content. The damage must include where those pixels were painted on the surface.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: old damage geometry is projected through the current host transform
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
