## LiteLoupe's pixel mode still displays the live source
- where: packages/labkit/src/loupe/lite/LiteLoupe.tsx:127 (LiteLoupe)
- scenario: Set mode="pixel" over a region with both a live renderer and a pixel source. The lens still tries the live renderer first, so it re-renders the content instead of magnifying the instrument's pixels as documented.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/liteSource.ts
- size: function
- cause: source selection ignores mode
- confidence: sure

## Canvas zoom takes the wheel before the lab-wide lite loupe can magnify
- where: packages/labkit/src/loupe/lite/LabLiteLoupe.tsx:39 (LabLiteLoupe)
- scenario: Turn on the LabPreset loupe, hover a trial canvas with wheel zoom, and roll the wheel. The loupe is registered on the enclosing lab body, whose dispatcher defers nested wheels to the bubble phase. The canvas dispatcher claims the wheel in capture and stops propagation, so the canvas zooms and the lens factor stays unchanged.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/LoupeGestures.tsx, packages/labkit/src/canvas/HostActions.tsx
- size: design
- cause: magnify registered behind the nested camera wheel handler
- confidence: sure

## Replacing the element behind a stable host ref strands the input dispatcher
- where: packages/labkit/src/loupe/lite/LoupeGestures.tsx:48 (LoupeGestures)
- scenario: Keep LiteLoupe mounted with the same hostRef object while conditionally replacing its keyed canvas. The host dispatcher effect depends on the ref object's identity and keeps listening on the removed canvas, so moving or wheeling over the replacement stops driving the lens.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/HostActions.tsx, packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
- size: function
- cause: registration keyed by ref object instead of element
- confidence: sure

## A stationary lite lens keeps stale placement after its host moves
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:77 (useLitePlacement)
- scenario: Keep an enabled raw-canvas lens open while scrolling its page a short distance with the pointer still within the canvas. The fixed bubble and client-space source reticle stay cached. Even a subsequent React render with the same host ref, lens geometry and DPR skips measurement, leaving the drawing and sampling out of sync with the host until an aim changes.
- evidence: read
- severity: medium
- size: function
- cause: placement cache ignores host layout changes
- confidence: sure

## A scaled host's hollow outline has the wrong size
- where: packages/labkit/src/loupe/lite/LiteLoupe.tsx:170 (LiteLoupe)
- scenario: Scale a host to 50% with CSS, leave its portal seat unscaled and draw a hollow lens using the 200px host-space box reported by onLens. The backing drawing appears 100px wide, but the portaled outline stays 200px wide because only its center is converted to portal coordinates.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLitePlacement.ts
- size: function
- cause: dimensions stay in host coordinates when portaled
- confidence: sure

## Unmounting a hollow lens can leave its tiled magnification painted
- where: packages/labkit/src/loupe/lite/useLensDamage.ts:50 (useLensDamage)
- scenario: Remove a hollow LiteLoupe and its wrapped DOM host while keeping the tiled surface mounted. React clears the wrapper's ref before passive cleanup. The null report and effect cleanup both try to invalidate through that now-null ref, so tiles that drew the lens keep those pixels until another redraw.
- evidence: read
- severity: medium
- size: function
- cause: teardown depends on a live host ref
- confidence: sure

## Switching the onLens consumer leaves the new consumer without the current lens
- where: packages/labkit/src/loupe/lite/useLensReport.ts:16 (useLensReport)
- scenario: With a hollow lens held still, attach an onLens drawing callback after the lens is already visible, or switch to a callback for a different backing surface. The geometry was recorded even when there was no recipient, and the effect only follows geometry, so the new drawing consumer receives nothing until the lens moves.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/useLensDamage.ts
- size: function
- cause: report deduplication ignores the recipient
- confidence: sure

## The lite-only story statically imports the full loupe entry point
- where: packages/labkit/src/loupe/lite/LiteLoupe.stories.tsx:3 (LabPreset)
- scenario: Open the story in an unbundled development session. The runtime useFrameSchedule import evaluates the loupe barrel, which re-exports LabLoupe and LensOverlay. The full module is therefore loaded even when the story uses LOUPE_LITE as its only preset, contrary to its description.
- evidence: read
- severity: low
- size: line
- cause: shared frame helper imported through the full loupe barrel
- confidence: sure

## Removing a lite lens's source leaves its last sampled color active
- where: packages/labkit/src/loupe/lite/useLoupe.ts:227 (useLoupe)
- scenario: Hold the pointer over a visible raw-canvas lens until it reports a color, then remove its source without moving the pointer. LiteLoupe removes the sample subscription, but the visible-lens effect exits before resampling. The color remains the old hex and onColorChange never gets null until another aim.
- evidence: read
- severity: medium
- size: function
- cause: immediate sampling gated on a frame subscription
- confidence: sure

## The lab lite eyedropper hit-tests the parent document for an iframe trial
- where: packages/labkit/src/loupe/lite/LabLiteLoupe.tsx:31 (LabLiteLoupe)
- scenario: Mount a lab into a same-origin iframe with a React portal from the parent document, enable its eyedropper and click a colored canvas. The click's coordinates belong to the iframe, but the registered sampler calls the routed source without a slot or document. The router uses the parent module's document and cannot find the iframe's registered region, even though the attached lens routes through its slot's ownerDocument and displays it.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/liteSource.ts, packages/labkit/src/loupe/regions/routedSource.ts
- size: function
- cause: sampling drops the host document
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

<!-- done: 10 findings, files read: 16 -->
