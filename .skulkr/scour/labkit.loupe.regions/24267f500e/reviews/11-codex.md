## Object positioning is ignored for a canvas using object-fit fill
- where: packages/labkit/src/loupe/placement.ts:118 (fittedRect)
- scenario: A canvas with the default object-fit and object-position: 20px 0px paints its bitmap 20 CSS pixels to the right, clipping the right edge. The lens reads pixels starting at the left edge and considers the entire bitmap visible.
- evidence: read
- severity: medium
- size: function
- cause: fill returns before resolving object-position
- confidence: sure

## Shadow scroll tracking retains every removed shadow tree until teardown
- where: packages/labkit/src/loupe/shadowScrolls.ts:31 (watchShadowScrolls)
- scenario: A lab that repeatedly mounts and removes a web component under its watched body keeps every old shadow root, observer and scroll listener alive while the loupe is mounted. Removing a host should retire its roots, including nested ones.
- evidence: read
- severity: medium
- size: function
- cause: mutation handling only adds roots to a strong map
- confidence: sure

## Quarter-turn mapping applies the measured scale on the wrong axes
- where: packages/labkit/src/loupe/elementMap.ts:50 (elementMapOf)
- scenario: Rotate a canvas or iframe with a fractional layout width and an integral height by 90 degrees. Its client height retains the fractional width while offsetWidth rounds it. The correction inferred from the client height is then applied to the local height, which maps to client width. The mapped corners no longer match the visible rectangle, shifting the bitmap under the lens and eyedropper.
- evidence: read
- severity: low
- size: function
- cause: output-axis scale applied as input-axis scale
- confidence: sure

## The lens shows canvas pixels clipped by an iframe viewport
- where: packages/labkit/src/loupe/placement.ts:227 (placementOf)
- scenario: Point a pixel lens near the right edge of a same-origin iframe containing a canvas wider than the iframe. The magnified patch includes canvas pixels past the iframe viewport, where the parent page actually shows the border or surrounding content. The frame chain maps coordinates but only the canvas's own content box clips the bitmap.
- evidence: read
- severity: medium
- size: design
- cause: frame viewport clips discarded during placement
- confidence: sure

## LensRegion accepts mode where it has no effect
- where: packages/labkit/src/loupe/regions/LensRegion.tsx:25 (LensRegionProps)
- scenario: Add mode="pixel" to the documented LensRegion render or sceneView example. The props type accepts the combination and changing mode rebuilds the sources, but the live lens still renders DOM or the scene at a magnified camera. The stack-only option should be unavailable on explicit source and renderer variants.
- evidence: read
- severity: low
- size: design
- cause: stack-only option shared by all prop variants
- confidence: sure

## A probe started inside a shadow tree never marks its lens layer
- where: packages/labkit/src/loupe/regions/probeUnderLens.ts:14 (layerOf)
- scenario: A renderer attaches a web component to a lens slot and calls probeUnderLens from an element inside the component's open shadow root. Element.closest stops at the shadow root, so an interior probe runs without enabling lens hit tests or lifting the inert copy. The same call from the component host does mark the layer.
- evidence: read
- severity: medium
- size: function
- cause: DOM ancestor search stops at the shadow boundary
- confidence: sure

## Removing a live region can attach its fallback twice and leak a routed cell
- where: packages/labkit/src/loupe/regions/routedSource.ts:164 (watch)
- scenario: Park a default Lab lens over a conditional LensRegion with render, then unmount that region while the trial remains. The registry callback calls placeAll while the old render source's status listener is still subscribed. Detaching the render source emits synchronously, and the listener detects that the offered list changed and enters placeAll again while the outer placement has cleared cell.chosen. Both placements attach the routed Pixels fallback with the same slot. The outer placement overwrites the first handle, leaving a fallback cell and its subscriptions behind even after closing the lens.
- evidence: read
- severity: medium
- size: function
- cause: placement reenters through stale status subscriptions
- confidence: sure

## A routed source ignores point-specific availability when choosing another router
- where: packages/labkit/src/loupe/regions/routedSource.ts:44 (chooseAt)
- scenario: Use the exported createRoutedSource as a region source via useLensRegion and register that inner router with one available subregion and no fallback. Aim at a different part of the outer region. The inner source returns true to status() because it can draw somewhere, so the outer router chooses it, reports available and skips its own fallback, although the inner router cannot draw at the actual reticle.
- evidence: read
- severity: medium
- size: function
- cause: global status used during point-specific routing
- confidence: sure

## One failed attachment prevents other parked lenses from updating
- where: packages/labkit/src/loupe/regions/routedSource.ts:123 (placeAll)
- scenario: Keep two lens cells attached, then change the layout under both reticles. The first lens routes to a source whose attach throws, as in routedSource.test.ts. Remeasure exits before re-routing the second lens, so it keeps displaying its old source. On a registry notification the same throw also skips rebuilding subscriptions and notifying the routed source's readers.
- evidence: read
- severity: medium
- size: function
- cause: cell placement errors escape the batch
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

<!-- done: 9 findings, files read: 15 -->
