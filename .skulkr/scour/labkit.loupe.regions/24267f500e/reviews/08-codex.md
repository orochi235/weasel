## Removed shadow hosts stay watched until the entire loupe disconnects
- where: packages/labkit/src/loupe/shadowScrolls.ts:18 (watchShadowScrolls)
- scenario: A long-lived watched story replaces custom elements with open shadow roots as its content changes → each removed root and its subtree stay strongly reachable through the map, and a scroll in a removed root can still call the loupe's listener. The set of watched roots should shrink as hosts leave the watched subtree.
- evidence: read
- severity: medium
- size: function
- cause: Mutation observer only processes added nodes
- confidence: sure

## Removing a newer declaration leaves a still-mounted declaration missing
- where: packages/labkit/src/loupe/regions/lensRegions.ts:34 (createLensRegions)
- scenario: Two mounted hooks declare sources for the same element, such as a base declaration and a conditional override using the same ref → when the override unmounts, the element has no declaration and routes to an ancestor or fallback. The earlier mounted declaration should resume answering, or duplicate registrations should be rejected by the registry.
- evidence: read
- severity: low
- size: function
- cause: Each element stores only its most recent registration
- confidence: sure

## A fill canvas with a length object-position is sampled at the wrong point
- where: packages/labkit/src/loupe/placement.ts:125 (fittedRect)
- scenario: A canvas using the default fill fit sets `object-position: 12px 0px` → the browser shifts and clips the bitmap, but the loupe places its left edge at the content origin. The lens and eyedropper should read the shifted and clipped bitmap.
- evidence: read
- severity: medium
- size: line
- cause: Fill path skips position resolution
- confidence: sure

## Edge-offset object-position places the wrong bitmap crop
- where: packages/labkit/src/loupe/placement.ts:139 (fittedRect)
- scenario: A 100×100 canvas bitmap in a 200×200 content box uses `object-fit: none; object-position: right 12px bottom 8px` → the position splits into four tokens and the reader treats the first two as a centered x and a 12px y, so the lens and eyedropper miss the visible bitmap at (88, 92).
- evidence: read
- severity: medium
- size: function
- cause: Computed position is treated as two independent offsets
- confidence: sure

## A probe started inside a shadow root cannot find its enclosing lens layer
- where: packages/labkit/src/loupe/regions/probeUnderLens.ts:14 (layerOf)
- scenario: A host calls the exported probe with an element inside a web component rendered by a lens source and asks for an interior hit → closest stops at the shadow root and the probe runs with normal pointer rules, hitting the page or lens chrome instead of the source content. The layer containing the component should be marked for the probe.
- evidence: read
- severity: low
- size: function
- cause: DOM ancestor lookup stops at a shadow boundary
- confidence: sure

## A rotated canvas with its whole bitmap clipped can still claim to show pixels
- where: packages/labkit/src/loupe/placement.ts:282 (placementOf)
- scenario: A 100×100 bitmap in a 100×100 canvas uses `object-fit: none; object-position: 120px 0px; transform: rotate(45deg)` → the visible bitmap intersection is 0×100, but its rotated bounds have positive width and height. The pixel source reports itself available and can take the route from an ancestor even though it has no visible pixels.
- evidence: read
- severity: medium
- size: line
- cause: Axis-aligned bounds are taken before checking whether the clipped area is empty
- confidence: sure

## A canvas in a sibling iframe is placed in the wrong viewport
- where: packages/labkit/src/loupe/placement.ts:199 (outOfFrames)
- scenario: A loupe host in one same-origin iframe reads a canvas in another using the canvas source prop → the canvas maps up to the shared parent, then the host's iframe-local origin is subtracted as though it were in that parent. The same canvas pixel should be addressed whether the host is in the parent or in the sibling frame.
- evidence: read
- severity: low
- size: design
- cause: Frame mapping only walks up from the source document
- confidence: sure

## A region router ignores a delegate's availability at the reticle
- where: packages/labkit/src/loupe/regions/routedSource.ts:44 (chooseAt)
- scenario: A host offers a routed Pixels source from an inner registry as the Pixels source of one outer region. The inner registry has a canvas on only one side of the region. A lens on the other side → the outer router accepts the delegate because its global availability is true, so it bypasses the outer fallback and the inner router has nothing to show. Availability should be checked at that lens's actual aim.
- evidence: read
- severity: medium
- size: function
- cause: Delegate status is called without the lens sampler
- confidence: sure

## Closing a lens during a source change can leave the replacement attached
- where: packages/labkit/src/loupe/regions/routedSource.ts:106 (place)
- scenario: A host subscribes to the routed source and closes its cell when the previous delegate emits during detach, as a render source does synchronously. Moving the reticle into a different region → the close removes the routed cell while its handle is null; the interrupted placement then attaches the replacement to the closed slot and retains that attachment without a live routed handle to clean it up.
- evidence: read
- severity: medium
- size: function
- cause: Placement assumes the cell stays attached across synchronous delegate notifications
- confidence: sure

## A shadow root attached to an existing host is never discovered from its later mutations
- where: packages/labkit/src/loupe/shadowScrolls.ts:18 (watchShadowScrolls)
- scenario: The loupe starts watching a story containing an unupgraded custom element. Its lazy module later upgrades it, attaches an open shadow root and inserts a scrollable panel. Scrolling that panel → no listener hears the non-composed scroll, leaving a parked lens stale. The document observer sees neither attachShadow nor mutations inside the new root.
- evidence: read
- severity: medium
- size: design
- cause: Root discovery relies on observing insertion of a host that already has its root
- confidence: sure

## The LensRegion stories describe the F2 shortcut as a hover toggle
- where: packages/labkit/src/loupe/regions/LensRegion.stories.tsx:25 (story instructions)
- scenario: A reader presses and releases F2 before hovering the region, as the story comment suggests → F2 parks the lens at the release point, so hovering the region afterward does not aim it there. The keyboard instructions should say to hold F2 while moving over the region.
- evidence: read
- severity: low
- size: line
- cause: Shortcut instructions conflate a held key with the toolbar toggle
- confidence: sure

## Files read

packages/labkit/src/loupe/Loupe.less
packages/labkit/src/loupe/canvasLens.ts
packages/labkit/src/loupe/elementMap.ts
packages/labkit/src/loupe/index.ts
packages/labkit/src/loupe/loupe.stories.less
packages/labkit/src/loupe/loupeStories.fixture.tsx
packages/labkit/src/loupe/placement.ts
packages/labkit/src/loupe/presets.tsx
packages/labkit/src/loupe/regions/LensRegion.stories.tsx
packages/labkit/src/loupe/regions/LensRegion.tsx
packages/labkit/src/loupe/regions/lensRegionContext.ts
packages/labkit/src/loupe/regions/lensRegions.ts
packages/labkit/src/loupe/regions/probeUnderLens.ts
packages/labkit/src/loupe/regions/routedSource.ts
packages/labkit/src/loupe/shadowScrolls.ts
<!-- done: 11 findings, files read: 15 -->
