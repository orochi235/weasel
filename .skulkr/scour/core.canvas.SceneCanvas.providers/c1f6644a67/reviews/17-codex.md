## The pick HUD can keep showing hits from a view the pointer is no longer over
- where: packages/core/src/canvas/SceneCanvas/DevHuds.tsx:54 (DevHuds)
- scenario: Leave the pointer over an interactive view whose camera and placement give it the same client-to-world mapping as the surface, with different visible layers. Disable the view's interactivity. The resolver now returns the surface and updates viewIdRef, but useHudPointer compares only the coordinates, canvas membership and supplied scene version. SceneCanvas supplies scene.getVersion. The pick HUD keeps the old list until pointer movement or an unrelated change. The routed view should also invalidate the pick list.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/useHudPointer.ts, packages/core/src/canvas/PickHud.tsx
- size: function
- cause: routed view identity omitted from HUD invalidation
- confidence: sure

## Frame hook error records accumulate after contributions are removed
- where: packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts:51 (useContributionFrameHooks)
- scenario: A long-lived editor mounts and removes document-specific contributions with distinct ids. Each whose beforePaint or afterPaint callback throws leaves a string in reported for the lifetime of the canvas. Repeated document changes grow the set with no bound even when only one contribution is active at a time. Retiring a contribution should retire its error bookkeeping.
- evidence: read
- severity: low
- fix:
- size: function
- cause: error deduplication set never pruned
- confidence: sure

## A new frame callback can force a second synchronous paint after it already ran
- where: packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts:81 (useContributionFrameHooks)
- scenario: On a visible syncPaint canvas with an existing afterPaint subscription, replace its callback. The commit triggers a synchronous paint in Canvas's layout effect, which calls the new callback through entriesRef. The later passive effect compares callback identities with the previous render and requests a second synchronous paint. The initial redraw should be skipped once a paint has already run the new callback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first-run bookkeeping tracks committed callbacks without checking execution
- confidence: sure

## Editing a screen-pixel stroke width converts it to world units
- where: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:210 (STROKE_LEAF)
- scenario: Use the property panel on a path with a screen-pixel width such as the { px: 2 } stroke in PanZoomDemo. The width leaf accepts only a world-unit number. Moving its slider to 3 replaces the object with 3 world units, so the line changes apparent width as the user zooms. The panel should preserve the stroke's unit when changing its magnitude or disable an edit it cannot represent.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: width leaf represents only one variant of Stroke.width
- confidence: sure

## The shared stroke schema promises dash rescaling to kinds that cannot do it
- where: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:221 (STROKE_LEAF)
- scenario: In a SelectionPanel using TEXT_PROPERTIES from text-tools, set a text node's 1-unit stroke to Dashed, then set its width to 4. The shared schema stores [3, 2] on the first edit and describes the second as rescaling the lengths. TEXT_PROPERTIES uses shapePropertiesSchema with a text-only settle function, so the dash stays [3, 2] and the Style control reads Custom. The same edit on a default path yields [12, 8] and still reads Dashed.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/node/properties.ts
- size: design
- cause: dash editing and its settle logic are exposed separately
- confidence: sure

## Coordinate tracing attributes custom mappings to the default rectangle and camera
- where: packages/core/src/canvas/SceneCanvas/coordTrace.ts:38 (traceConversion)
- scenario: Supply the documented clientToWorld override for a CSS-transformed canvas and inspect its coordinates. The override bypasses the default content-box and camera calculation, but the trace unconditionally reports the canvas's drawn rect and camera as the inputs to the conversion. An inspector should see that a custom mapping produced the point, without inferring the reported rect and scale explain it.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useSceneGestureDispatcher.ts, packages/devtools/src/views/CoordTable.tsx
- size: design
- cause: trace receives no conversion provenance
- confidence: sure

## A SceneCanvas drawnNow prop only overrides the main canvas
- where: packages/core/src/canvas/SceneCanvas/canvasPassThrough.ts:24 (canvasPassThrough)
- scenario: Give SceneCanvas a drawnNow reader returning a custom rung for a node on both the main canvas and a declared view. The inherited prop spreads over picking.drawnNow on Canvas and supplies the main canvas's chrome, but the declared view gets picking.drawnNow through ViewInputsProvider. The two paths query different readers for the same documented prop. Use one reader for both paths or remove the override from SceneCanvas's accepted props.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas.tsx, packages/core/src/canvas/SceneCanvas/props.ts
- size: design
- cause: internally wired chrome reader leaks through the final prop spread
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

<!-- done: 7 findings, files read: 18 -->
