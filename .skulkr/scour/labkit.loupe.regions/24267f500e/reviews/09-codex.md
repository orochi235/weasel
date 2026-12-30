## Edge-offset object positions send the lens to the wrong bitmap pixels
- where: packages/labkit/src/loupe/placement.ts:130 (fittedRect)
- scenario: Use a 100×100 canvas bitmap in a 200×200 content box with object-fit: none and object-position: right 10px bottom 20px. A browser can preserve the edge-offset form in the computed value. The lens interprets the first two tokens as x and y, placing the bitmap at (50, 10) instead of (90, 80). Both magnification and sampling use that incorrect placement.
- evidence: read
- severity: medium
- size: function
- cause: two-token parser for a four-token CSS value
- confidence: likely

## Shadow scroll tracking retains every removed shadow tree until teardown
- where: packages/labkit/src/loupe/shadowScrolls.ts:19 (watchShadowScrolls)
- scenario: Keep the loupe's scroll tracking mounted while switching content that mounts fresh open-shadow custom elements. Each inserted root is added to watched. Removing its host leaves the root, its listener and its observer in the map. Repeated swaps accumulate detached trees, and scrolls in a removed tree can still trigger remeasurement.
- evidence: read
- severity: medium
- size: function
- cause: mutation handling only adds registrations
- confidence: sure

## Routing accepts a region that refuses the specific lens
- where: packages/labkit/src/loupe/regions/routedSource.ts:44 (chooseAt)
- scenario: Register an inner source that answers status() globally because it can serve some reticles, but returns a reason from status(at) for a reticle outside its drawable patch. The routed source reports true at that reticle and attaches the inner source. It should walk out to the enclosing region or fallback that can answer this lens. The readiness watcher also checks only global status, so a per-reticle availability change can leave an attached lens on the wrong source after the source publishes.
- evidence: read
- severity: medium
- size: function
- cause: per-lens routing and readiness use global availability
- confidence: sure

## A failed delegate cleanup leaves the router subscribed after its last cell detaches
- where: packages/labkit/src/loupe/regions/routedSource.ts:250 (createRoutedSource)
- scenario: A custom source's detach removes its canvas and throws while releasing its renderer. Detaching the sole cell removes it from cells before calling that handle, and the exception skips watch(). The registry and source status subscriptions stay live even with zero listeners or cells. Retrying detach returns early because the cell has already been deleted.
- evidence: read
- severity: low
- size: line
- cause: subscription teardown is after a fallible delegate call
- confidence: sure

## One failed region attachment interrupts rerouting for every later lens
- where: packages/labkit/src/loupe/regions/routedSource.ts:162 (createRoutedSource)
- scenario: Park two lenses and mount a region under the first whose custom source refuses its first attachment by throwing, as the routed source's existing retry test models. The registry callback starts with placeAll(), so the second lens is never placed and the subscriber refresh is skipped. The registry emitter catches the exception outside the entire callback, so the new source can remain unwatched and the second lens can stay stale until another routing event.
- evidence: read
- severity: medium
- size: function
- cause: batch routing lets one delegate exception abort the notification
- confidence: sure

## An interior probe from a shadow descendant leaves the enclosing lens in ordinary hit-test mode
- where: packages/labkit/src/loupe/regions/probeUnderLens.ts:14 (layerOf)
- scenario: Call the public probe with an element in a custom element's open shadow root inside a lens copy. closest() stops at the shadow boundary. The callback runs without marking the actual lens layer or releasing the copy's inert state, so the hit passes through the intended interior.
- evidence: read
- severity: low
- size: function
- cause: DOM-only ancestor lookup for a composed-tree relationship
- confidence: sure

## LensRegion accepts mode and view where they cannot affect the lens
- where: packages/labkit/src/loupe/regions/LensRegion.tsx:25 (LensRegionProps)
- scenario: Both <LensRegion sceneView={spec} view={camera}> and <LensRegion render={draw} mode="pixel"> typecheck. The first always takes its camera from spec and the second always creates a DOM renderer. The types should reserve view for render and mode for the stack variant, matching the documented scope of each option.
- evidence: read
- severity: low
- size: design
- cause: renderer-specific options declared on all variants
- confidence: sure

## Updating a region's sources briefly unregisters the region and switches attached lenses away
- where: packages/labkit/src/loupe/regions/lensRegionContext.ts:30 (useLensRegion)
- scenario: A trial passes a fresh { live: source } object on each render while keeping the same ref and source. The hook undeclares the old entry first. Registry notifications are synchronous, so a parked lens detaches its source, attaches the fallback, then detaches the fallback and starts the original source again. Ordinary trial updates can reset a stateful portal or churn its canvas even though the delegate never changed.
- evidence: read
- severity: medium
- size: function
- cause: replacing a declaration publishes an intermediate missing entry
- confidence: sure

## Fill fitting ignores a canvas's length-based object position
- where: packages/labkit/src/loupe/placement.ts:125 (fittedRect)
- scenario: Use the default object-fit: fill and set object-position: 20px 0 on a canvas. The browser fits the bitmap to the content box and then offsets it by 20 CSS px, clipping the part beyond the content box. The lens maps the whole bitmap over the unshifted box, so it magnifies and samples pixels where the page shows a gap.
- evidence: read
- severity: medium
- size: function
- cause: fill branch returns before applying object position
- confidence: sure

## A rotated canvas with fractional CSS dimensions is mapped as a different rectangle
- where: packages/labkit/src/loupe/elementMap.ts:31 (elementMapOf)
- scenario: Rotate a borderless 100.49×50.51 CSS px canvas by 45 degrees in a fractional layout. The map treats it as 100×51 from offsetWidth and offsetHeight, then derives scale from the rotated bounding spans. At 45 degrees the two rectangles have the same bounding spans, but their corners differ. The inverse used for the lens and eyedropper is offset from the displayed bitmap and can cross a source-pixel boundary at ordinary backing densities.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/placement.ts
- size: function
- cause: rounded layout sizes in the affine and content-box calculations
- confidence: sure

## A shadow root attached after its host is inserted never gets a scroll watcher
- where: packages/labkit/src/loupe/shadowScrolls.ts:17 (watchShadowScrolls)
- scenario: Mount a custom element under a running loupe and define it later through a lazy import. The original insertion scan finds no root. When the upgrade calls attachShadow and populates it, neither operation creates a child-list record under the observed light DOM. Scrolling the new shadow tree can move content under a parked lens without notifying it.
- evidence: read
- severity: medium
- size: design
- cause: shadow discovery depends on light-DOM insertion records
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
