## The LiteLoupe mode documentation promises a source switch the option cannot make
- where: packages/labkit/src/loupe/lite/types.ts:62 (LoupeOptions)
- scenario: Give a lite lens `mode="pixel"` over a CanvasStack that offers both Live and Pixels → it still draws Live as specified by the lite source-routing guide, although the public option promises the presented pixels. The mode reaches the model, while source selection and slot requests never read it.
- evidence: read
- severity: medium
- fix: (same file)
- size: line
- cause: model option documentation describes source selection
- confidence: sure

## The Lite lab preset story eagerly imports the full loupe
- where: packages/labkit/src/loupe/lite/LiteLoupe.stories.tsx:3 (LabPreset)
- scenario: Open the preset story in the story runner → evaluating its module loads the full loupe through the statically imported loupe barrel, which re-exports LabLoupe and LensOverlay. The story explicitly promises the full module is never loaded.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/index.ts
- size: function
- cause: the raw canvas helper imports its frame scheduler from the full entry
- confidence: sure

## A portaled bubble uses host dimensions without converting them to its portal's scale
- where: packages/labkit/src/loupe/lite/LiteLoupe.tsx:171 (LiteLoupe)
- scenario: Wrap a hollow lens host in `transform: scale(0.5)` below an unscaled portal host → a 200 px host-drawn patch is 100 client px across, while the ring over it is 200 client px across. Solid lenses also disagree with the host-space pick bounds. Placement converts the center but passes the same dimensions directly to the bubble.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLitePlacement.ts
- size: function
- cause: portal conversion handles position only
- confidence: sure

## The bubble and source reticle become stale when the host moves under a still pointer
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:77 (useLitePlacement)
- scenario: Hover a raw canvas outside a lab, then shift it by expanding a sibling or programmatically scrolling an ancestor. The fixed bubble and source request retain the old client coordinates even after a React render with unchanged lens coordinates. They should be measured from the current host geometry.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLoupe.ts
- size: function
- cause: effect keys omit host geometry changes
- confidence: sure

## The lab-body portal is offset by a border or scroll on the body
- where: packages/labkit/src/loupe/lite/useLitePlacement.ts:42 (placementOf)
- scenario: Give a lab body an 8 px border → its Lite bubble sits 8 px down and right of its intended center. With a scrolling lab body the bubble also shifts by the scroll offset. Absolute positioning starts inside the border in the scrolled box, while placement measures from the border-box corner.
- evidence: read
- severity: low
- fix: (same file)
- size: line
- cause: wrong origin for absolute positioning
- confidence: sure

## A newly installed onLens callback misses the currently visible lens
- where: packages/labkit/src/loupe/lite/useLensReport.ts:23 (useLensReport)
- scenario: Hover with a hollow lens up, then supply an onLens painter that was absent, or swap to a painter for a new target. The new painter receives no current box until the lens changes. On hide the latest painter can receive null while the previous painter retains its last non-null box.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/useLensDamage.ts
- size: function
- cause: report deduplication ignores the recipient
- confidence: sure

## Unmounting a hollow loupe can strand its last drawing on a retained tiled surface
- where: packages/labkit/src/loupe/lite/useLensDamage.ts:59 (useLensDamage)
- scenario: A tile painter uses a hollow LiteLoupe with its default wrapper, and the caller removes the loupe while retaining the tile and surface. React has already cleared the wrapper ref when passive cleanup tries to invalidate the old box. The null report clears the painter's lens state but no damage schedules the tile to erase it.
- evidence: read
- severity: medium
- fix: (same file)
- size: function
- cause: cleanup needs geometry from a ref already detached
- confidence: sure

## The Lite eyedropper discards the click position and requires a previous hover
- where: packages/labkit/src/loupe/lite/useLoupe.ts:241 (useLoupe)
- scenario: Tap a raw canvas with dropping enabled on a touchscreen, without a pointer move first. The synthesized click carries client coordinates, but the loupe adapter discards them. With no hover stored, the eyedropper silently takes no sample. A release at a different point from the last hover can sample the old point instead.
- evidence: read
- severity: medium
- fix: packages/loupe/src/actions.ts, packages/labkit/src/loupe/lite/hostLoupe.ts
- size: function
- cause: click adapter drops the available release coordinates
- confidence: sure

## Replacing the host element behind a stable ref leaves the dispatcher on the old host
- where: packages/labkit/src/loupe/lite/LoupeGestures.tsx:48 (LoupeGestures)
- scenario: Pass an object ref to LiteLoupe and switch the keyed host element from one canvas to another while keeping the loupe mounted. The dispatcher attaches to the first element and keys its attachment on the ref object. The new canvas gets no hover, wheel, or peek handling, and the detached canvas can remain retained by the attachment until the loupe unmounts.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lite/LiteLoupe.tsx, packages/labkit/src/canvas/HostActions.tsx, packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
- size: design
- cause: dispatcher attachment tracks the ref object instead of the element
- confidence: sure

## Lab-region color sampling probes the wrong document for a lite loupe portaled into a popout
- where: packages/labkit/src/loupe/lite/LabLiteLoupe.tsx:31 (LabLiteLoupe)
- scenario: Render a lab through a React portal into a second same-origin window and use LOUPE_LITE over a registered pixel source there. The attached lens routes its slot through the popout document and can draw correctly. Its toolbar eyedropper and the lens's color callback sample with popout client coordinates against the opener's document, so they can report no color despite the visible artwork.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lite/LiteLoupe.tsx, packages/labkit/src/loupe/lite/liteSource.ts, packages/labkit/src/loupe/regions/routedSource.ts
- size: design
- cause: routed sampling loses the host's owner document
- confidence: sure

## Enabling the lens under a still pointer reports its old aim before the current one
- where: packages/labkit/src/loupe/lite/useLoupe.ts:212 (useLoupe)
- scenario: Move over an initially disabled host at (150, 100), then enable it through a toolbar or external control without another move. The first visible render computes the lens from the model's opening aim at (0, 0). The enable effect advances the model, but the report effect from that commit still delivers the origin box to the host painter before the next commit delivers the pointer box.
- evidence: read
- severity: low
- fix: (same file)
- size: function
- cause: visible state opens in render before the model is re-aimed in an effect
- confidence: sure

## Removing the active source can leave the last sampled color reported indefinitely
- where: packages/labkit/src/loupe/lite/useLoupe.ts:227 (useLoupe)
- scenario: With the pointer still over a visible standalone LiteLoupe, remove its source prop after it reported a color. The slot detaches and displays no source, but the resampling effect exits when the subscription becomes undefined. State and the color callback retain the old color until the next aim instead of reporting null when the source goes away.
- evidence: read
- severity: medium
- fix: (same file)
- size: function
- cause: initial resampling is gated on subscription availability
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

<!-- done: 12 findings, files read: 16 -->
