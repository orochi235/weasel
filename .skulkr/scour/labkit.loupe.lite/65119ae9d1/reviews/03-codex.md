## LiteLoupe's pixel mode keeps drawing the live source
- where: packages/labkit/src/loupe/lite/LiteLoupe.tsx:127 (LiteLoupe)
- scenario: Give a LiteLoupe over a CanvasStack `mode="pixel"` → it keeps re-running the stack's layers through the live source even though LoupeOptions promises to enlarge the presented pixels.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/liteSource.ts, packages/labkit/src/loupe/lite/types.ts
- size: function
- cause: model mode never reaches source selection
- confidence: sure

## Portaling across scales changes the lens's size and breaks hollow alignment
- where: packages/labkit/src/loupe/lite/LiteLoupe.tsx:171 (LiteLoupe)
- scenario: Place a 200px hollow lens on a host inside a child scaled to 0.5, with the portal seat outside that transform → the host draws into a 100-client-pixel box and the ring spans 200 client pixels around it. A solid lens also draws a different-sized box than its host-space hit test uses.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLitePlacement.ts
- size: function
- cause: portal conversion maps the center but leaves dimensions in host pixels
- confidence: sure

## DOM content in the bubble can intercept input and take keyboard focus
- where: packages/labkit/src/loupe/lite/LoupeBubble.tsx:61 (LoupeBubble)
- scenario: Magnify a LensRegion whose render output includes a button → Tab can focus the portaled copy despite the bubble being aria-hidden. A copied control with `pointer-events: auto` can also intercept a click intended for the original content.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: aria-hidden and inherited pointer-events do not make descendants inert
- confidence: sure

## A stationary lens keeps stale client geometry when the host moves
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:77 (useLitePlacement)
- scenario: Hover a large canvas, then scroll its ancestor with the keyboard while the pointer stays within the canvas → the fixed lens retains its old client reticle and magnifies a different part of the canvas than the point now under the pointer. Even a parent re-render with unchanged host-space center and reticle skips the measurement.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLoupe.ts
- size: design
- cause: no layout or scroll invalidation for the retained pointer and placement
- confidence: sure

## A themed, paint-contained host clips the lens that should extend past it
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:45 (placementOf)
- scenario: Point hostRef at an element with `data-wzl-theme` and `contain: paint`, and place the lens 30px beyond its edge → fixedSeat chooses the host itself as both the portal and fixed containing block, so its paint containment clips the bubble.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/fixedSeat.ts
- size: design
- cause: the seat may be the same clipping element the portal needs to escape
- confidence: sure

## An external ref that acquires its host after mount never starts tracking it
- where: packages/labkit/src/loupe/lite/LiteLoupe.tsx:59 (useLiteHost)
- scenario: Keep LiteLoupe mounted while a tab or loading state conditionally mounts the element assigned to its hostRef → the standalone dispatcher attached against null and keeps the same effect dependencies when the element appears. Hovering the new host never opens the lens.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/HostActions.tsx, packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
- size: design
- cause: event registration watches the ref object instead of its resolved node
- confidence: sure

## Removing a hollow lens and its host can leave stale paint in surviving tiles
- where: packages/labkit/src/loupe/lite/useLensDamage.ts:59 (useLensDamage)
- scenario: A tile painter uses onLens to draw a hollow lens onto a tiled surface that outlives LiteLoupe. Unmount an active LiteLoupe with its own host wrapper → React clears the host ref before passive cleanup, so neither cleanup invalidates the previous area even though onLens gets null. The magnified paint remains until the tile is dirtied by another event.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: teardown needs a detached host to reconstruct old damage
- confidence: sure

## Installing an onLens handler while the lens is up skips its current geometry
- where: packages/labkit/src/loupe/lite/useLensReport.ts:24 (useLensReport)
- scenario: Render a visible hollow LiteLoupe and install onLens when the host renderer becomes ready, without moving the pointer → the renderer never receives the lens box and the hollow bubble stays empty. If the lens is then hidden, the new handler receives null as its first report.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLensDamage.ts
- size: function
- cause: report deduplication tracks geometry independently of the receiving callback
- confidence: sure

## A followed camera can remain stuck on a view between frames
- where: packages/labkit/src/loupe/lite/useFollowed.ts:19 (useFollowed)
- scenario: The RAF loop observes camera A. The camera moves to B and a parent render commits B before the next RAF. If the camera returns to A before that RAF, the comparison to the last RAF value suppresses the render and LensRegion's copied view stays at B until another change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: comparison uses the last frame observation instead of the last committed value
- confidence: sure

## Routed sources in a popout draw from one document and sample another
- where: packages/labkit/src/loupe/lite/liteSource.ts:13 (liteSourceOf)
- scenario: Mount a LiteLoupe with a registered pixel region in a same-origin popout → attachment routes through the slot's ownerDocument and magnifies the right canvas, but color sampling routes through the global document at the same numeric client coordinates and returns null or an unrelated region's color.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/LiteLoupe.tsx, packages/labkit/src/loupe/lite/LabLiteLoupe.tsx, packages/labkit/src/loupe/regions/routedSource.ts
- size: design
- cause: slotless routing discards the host document
- confidence: sure

## Eyedropper treats clipped square corners as magnified content
- where: packages/labkit/src/loupe/lite/useLoupe.ts:72 (insideLens)
- scenario: Put a square lens over a host with visibly rounded small-radius corners and click just inside the bounding box's corner where the underlying host shows through → the pick maps through the lens and returns a different source point instead of the visible host color.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/LoupeBubble.tsx, packages/labkit/src/loupe/Loupe.less
- size: function
- cause: square hit test ignores the bubble's rounded clipping
- confidence: sure

## Turning on the loupe reports the old aim before the pointer's position
- where: packages/labkit/src/loupe/lite/useLoupe.ts:220 (useLoupe)
- scenario: Hover at (400, 250) with enabled false, then enable the loupe under the stationary pointer → the first visible render builds a lens from the model's initial (0, 0). The enabling effect moves the model but useLensReport still emits that render's stale lens before the queued render reports (400, 250), so a hollow renderer or place callback receives a spurious first location.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: render opens the lens before the effect synchronizes its aim
- confidence: sure

## A bordered lab body offsets the lens ring from its reticle
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:42 (placementOf)
- scenario: Give the positioned lab body a 4px border → the bubble's absolute positioning starts inside that border, but placement subtracts the border-box origin. The ring is therefore 4px right and down from the client point it magnifies.
- evidence: read
- severity: low
- fix:
- size: line
- cause: border-box coordinates used for an absolute-positioned padding-box origin
- confidence: sure

## Files read

packages/labkit/src/loupe/lite/LabLiteLoupe.tsx
packages/labkit/src/loupe/lite/LiteLoupe.stories.tsx
packages/labkit/src/loupe/lite/LiteLoupe.tsx
packages/labkit/src/loupe/lite/LoupeBubble.tsx
packages/labkit/src/loupe/lite/LoupeGestures.tsx
packages/labkit/src/loupe/lite/hostLoupe.ts
packages/labkit/src/loupe/lite/index.ts
packages/labkit/src/loupe/lite/liteSource.ts
packages/labkit/src/loupe/lite/secondLoupe.ts
packages/labkit/src/loupe/lite/types.ts
packages/labkit/src/loupe/lite/useFollowed.ts
packages/labkit/src/loupe/lite/useLensDamage.ts
packages/labkit/src/loupe/lite/useLensReport.ts
packages/labkit/src/loupe/lite/useLitePlacement.ts
packages/labkit/src/loupe/lite/useLiteSlot.ts
packages/labkit/src/loupe/lite/useLoupe.ts

<!-- done: 13 findings, files read: 16 -->
