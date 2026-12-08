## The mode option promises pixel magnification that LiteLoupe does not select
- where: packages/labkit/src/loupe/lite/types.ts:64 (LoupeOptions)
- scenario: In a lab region that offers both Live and Pixels, render a standalone lite lens with mode="pixel". It still attaches the Live source. The public option promises magnification of the presented pixels, while the guide and component both specify Live-first routing independent of mode.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/LiteLoupe.tsx, packages/labkit/src/loupe/lite/liteSource.ts
- size: design
- cause: model option exposed as a rendering option
- confidence: sure

## A portaled lens changes physical size relative to a scaled host
- where: packages/labkit/src/loupe/lite/LiteLoupe.tsx:171 (LiteLoupe)
- scenario: Put an external host in a transform: scale(0.5) wrapper with no portal-host marker and show a 200px hollow lens. The host draws a 200-host-pixel magnified region, visible at 100 client pixels, while the portaled outline measures 200 client pixels. Placement converts the center but the portal uses the original width and height. Solid lenses also disagree with the host-space box used for picking.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLitePlacement.ts
- size: design
- cause: missing dimension conversion between host and portal
- confidence: sure

## Scrolling beneath a still pointer leaves the lite lens on stale geometry
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:77 (useLitePlacement)
- scenario: Hover an enabled raw-canvas lens, then use a keyboard scroll to move the page slightly while the pointer stays inside the canvas. The fixed bubble uses its old client reticle, and the pixel source maps that against the newly scrolled canvas while the model still reports the old host-space aim. A scroll that changes the host-to-portal offset can also move the content away from a custom placement. A scroll or a parent render with identical lens coordinates does not remeasure either mapping.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLoupe.ts
- size: design
- cause: placement and host-space aim only updated on input or selected React changes
- confidence: sure

## A bordered lab body offsets the portaled bubble from its requested center
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:42 (placementOf)
- scenario: Give the positioned lab body a 4px border and hover the lite lens. The conversion measures from the lab body's outer border edge, but the absolute bubble is laid out from its padding edge, putting it 4px right and down from the requested center. A scrolling lab body likewise needs its scroll offsets included in the conversion.
- evidence: read
- severity: low
- fix:
- size: function
- cause: border-box origin used for an absolute-position containing block
- confidence: sure

## A still lite lens keeps showing an old region after the content under it changes
- where: packages/labkit/src/loupe/lite/LiteLoupe.tsx:155 (LiteLoupe)
- scenario: Keep the lens up while a splitter or panel transition moves one registered region away and another under its reticle, without mounting either region again. The routed source picks again on a request update, region registry notification or explicit remeasure. LiteLoupe sends no new request and never calls remeasure, so the lens keeps drawing the old region until the next aim even if that region is now elsewhere.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/liteSource.ts, packages/labkit/src/loupe/lite/useLitePlacement.ts
- size: design
- cause: no routed-source remeasure for geometry or hit-target changes
- confidence: sure

## Replacing onLens while the lens is up strands the previous drawing owner
- where: packages/labkit/src/loupe/lite/useLensReport.ts:17 (useLensReport)
- scenario: While a hollow lens is up, switch from one stable host painter to another while keeping the same lens geometry. The new painter receives no current lens because the geometry key is unchanged. When the lens hides, only the new painter gets null, leaving the previous painter's magnified pixels in place if its drawing surface survives.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLensDamage.ts
- size: function
- cause: report deduplication ignores callback ownership
- confidence: sure

## Hollow damage can invalidate the new host instead of clearing the old one
- where: packages/labkit/src/loupe/lite/useLensDamage.ts:50 (useLensDamage)
- scenario: Draw a hollow lens over host A on a shared tiled surface, then redirect hostRef to a different element B while A stays mounted. On the next lens report, both the previous box and the new box are converted using B. If A and B cover different tiles, the magnified image can remain painted on A because its tiles were never dirtied.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: previous box lacks its originating host
- confidence: sure

## The lite preset story eagerly imports the full loupe entry
- where: packages/labkit/src/loupe/lite/LiteLoupe.stories.tsx:3 (LabPreset)
- scenario: Open LabPreset in the development story runner. The story module's runtime import of useFrameSchedule loads the full loupe barrel, which statically re-exports LabLoupe and LensOverlay. The story's claim that the full loupe module is never loaded fails before the Lab preset even mounts.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/index.ts
- size: function
- cause: runtime helper imported through the full loupe barrel
- confidence: sure

## An initially absent or replaced host never receives lite-loupe input
- where: packages/labkit/src/loupe/lite/LiteLoupe.tsx:160 (LiteLoupe)
- scenario: Keep a LiteLoupe mounted with a stable hostRef while an asynchronously loaded canvas mounts later or React replaces the canvas after a key change. HostActions passes that ref to a dispatcher whose attachment effect depends on ref identity. With no host at first the listener never attaches, and with a replacement the input remains attached to the old element. Hovering the current host does not aim the lens.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/HostActions.tsx, packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
- size: design
- cause: dispatcher attachment keyed by ref object instead of resolved element
- confidence: sure

## Region-backed sampling can hit the wrong document in an iframe portal
- where: packages/labkit/src/loupe/lite/liteSource.ts:13 (liteSourceOf)
- scenario: Render a lab and its registered canvas region into a same-origin iframe with a React portal from the outer document. The lite lens draws correctly because attach routes using the slot's ownerDocument. The sample path instead calls choose with a null slot, so routedSource hit-tests the outer document with iframe-local coordinates. The lab eyedropper and onColorChange miss the registered region even though it is being magnified.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/LabLiteLoupe.tsx, packages/labkit/src/loupe/lite/LiteLoupe.tsx, packages/labkit/src/loupe/regions/routedSource.ts
- size: design
- cause: slotless sampler falls back to the ambient document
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
