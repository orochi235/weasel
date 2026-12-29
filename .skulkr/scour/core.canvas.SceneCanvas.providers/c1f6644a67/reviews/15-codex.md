## A contribution joining with a shared frame callback can miss its first paint
- where: packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts:77 (useContributionFrameHooks)
- scenario: On an idle canvas, add a second contribution whose beforePaint is the same stable function used by the first. The phase remains subscribed and the function set is identical, so the new entry gets no initial call until something else requests a paint. On that next paint the loop invokes the function once per entry, which is also what the initial paint should do.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: redraw detection keys on callback identity alone
- confidence: sure

## Error reporting retains removed contribution IDs for the canvas lifetime
- where: packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts:51 (useContributionFrameHooks)
- scenario: A long-lived editor switches among documents or plugin instances that contribute frame hooks under distinct IDs. If those hooks throw, each removed entry leaves its ID in the reporting set indefinitely. Reusing an ID for a newly installed instance also suppresses its first error. Reporting state should follow live registrations.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: error deduplication set has no removal path
- confidence: sure

## Paste can use the press view after the pointer is released over another view
- where: packages/core/src/canvas/SceneCanvas/PointerProviderIfRoot.tsx:34 (usePointerPublisher)
- scenario: Drag from a declared view into another view on the same canvas, release there, and paste without moving the mouse again. The pointer arbiter republishes the release on document capture before the dispatcher's session ends its view pin. The publisher resolves with the pinned pointer ID, and clearing the dispatcher's pin leaves that stored world point and view ID in place. After release the pointer store should describe the view under the cursor.
- evidence: read
- severity: medium
- fix: packages/core/src/input/usePublishPointer.ts, packages/core/src/input/pointerArbiter.ts
- size: function
- cause: release publication uses the in-flight view pin
- confidence: sure

## The pick HUD can keep another view's results under a stationary pointer
- where: packages/core/src/canvas/SceneCanvas/DevHuds.tsx:85 (DevHuds)
- scenario: Switch which of two overlapping views is on top while the pointer stays still. Give both views identical rectangles and cameras and different visible layers. The conversion updates the view ID but returns identical world coordinates, and the scene version stays fixed. The HUD's pointer deduplication therefore skips the re-pick and displays the previous view's hits until the pointer moves or something else invalidates them.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/useHudPointer.ts, packages/core/src/canvas/PickHud.tsx
- size: function
- cause: pick invalidation omits the resolved view
- confidence: sure

## The root chrome's drawing-state reader can diverge from declared views
- where: packages/core/src/canvas/SceneCanvas/canvasPassThrough.ts:7 (OWN_PROPS)
- scenario: Pass the documented, type-accepted drawnNow prop to SceneCanvas to report how its chrome's nodes draw in each view. The final Canvas prop spread replaces the synthesized reader on the root canvas only. CanvasView still reads the synthesized answer from the view inputs, so the same node can have inconsistent chrome across otherwise equivalent views. SceneCanvas should either own this reader for all views and omit the prop from its API, or honor the supplied reader in all views.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/props.ts, packages/core/src/canvas/SceneCanvas.tsx
- size: design
- cause: an inherited prop shadows one half of synthesized view wiring
- confidence: sure

## Coordinate traces attribute custom conversions to the default rectangle and camera
- where: packages/core/src/canvas/SceneCanvas/coordTrace.ts:33 (traceConversion)
- scenario: Inspect a canvas whose clientToWorld override maps coordinates through an offset supplied by the host. The dispatcher forwards the override's result but the trace labels it with the element's default content rect and camera as if those values produced it. The recorded inputs cannot explain the result. Trace entries need to identify an override and distinguish the default inputs from those the conversion actually used.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useSceneGestureDispatcher.ts
- size: function
- cause: trace infers conversion provenance from element and view presence
- confidence: sure

## The width slider loses the units of imported non-scaling strokes
- where: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:210 (STROKE_LEAF)
- scenario: Select an imported SVG path with stroke-width="2" and vector-effect="non-scaling-stroke". The stored width is { px: 2 }. The plain number field cannot show that as 2, and writing 3 replaces the object with a world-space width, so the stroke begins changing screen thickness with zoom. A width edit should preserve the stored units or require an explicit unit change.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: number-only schema for a screen-or-world length
- confidence: sure

## Trim exposes a pace setting that cannot affect either edge
- where: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:230 (STROKE_LEAF)
- scenario: Select a path trimmed from { length: 10 } to { length: 40 }. Both fraction sliders are disabled, but the Pace toggle shows and writes a new value. The trim resolver uses pace exclusively for fraction edges, so neither edge moves. Pace should be unavailable when neither edge has an editable fraction.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: pace visibility tests presence instead of edge representation
- confidence: sure

## Changing brush size repaints the entire past sweep at the new size
- where: packages/core/src/canvas/SceneCanvas/brushOverlay.ts:28 (brushOverlayCommands)
- scenario: Use the sand action with a live radius parameter, drag with a wide brush, then narrow it and continue the same drag. The action records radius per sample and keeps the anchors already gathered by the wide part. The overlay receives only the current radius and redraws the whole polyline at that width, so the early strip now understates what will be committed. The sweep should retain its earlier widths while the rim shows the current width.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/actions/overlay.ts, packages/core/src/interactions/actions/resolveOverlays.ts, packages/core/src/canvas/SceneCanvas/useDispatcherOverlayLayer.ts, packages/path-tools/src/sand/sand.ts
- size: design
- cause: swept geometry uses one current radius for all samples
- confidence: sure

## Files read

packages/core/src/canvas/SceneCanvas/ActionsProviderIfRoot.tsx
packages/core/src/canvas/SceneCanvas/CanvasKitProviders.tsx
packages/core/src/canvas/SceneCanvas/DepRegistryProviderIfRoot.tsx
packages/core/src/canvas/SceneCanvas/DevHuds.tsx
packages/core/src/canvas/SceneCanvas/PointerProviderIfRoot.tsx
packages/core/src/canvas/SceneCanvas/PresetComponents.tsx
packages/core/src/canvas/SceneCanvas/SceneCanvasInput.tsx
packages/core/src/canvas/SceneCanvas/SurfaceDeclarations.tsx
packages/core/src/canvas/SceneCanvas/actionProps.ts
packages/core/src/canvas/SceneCanvas/brushOverlay.ts
packages/core/src/canvas/SceneCanvas/builtinToolSets.ts
packages/core/src/canvas/SceneCanvas/canvasPassThrough.ts
packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts
packages/core/src/canvas/SceneCanvas/coordTrace.ts
packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts
packages/core/src/canvas/SceneCanvas/defaultNodeRouting.ts
packages/core/src/canvas/SceneCanvas/describePresets.ts
packages/core/src/canvas/SceneCanvas/devProps.ts

<!-- done: 9 findings, files read: 18 -->
