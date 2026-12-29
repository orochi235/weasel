## Pick HUD keeps the previous view's hits when the winning view changes at the same world point
- where: packages/core/src/canvas/SceneCanvas/DevHuds.tsx:90 (DevHuds)
- scenario: Enable the pick HUD and put two overlapping views at the same bounds and camera, with different layer gates. Change their stacking order under a stationary pointer. The HUD continues showing the previous view's hits until the pointer moves, even though a click now reaches the other view.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/useHudPointer.ts, packages/core/src/canvas/PickHud.tsx
- size: function
- cause: pick invalidation tracks world coordinates and scene version but omits the resolved view id
- confidence: sure

## A public drawnNow prop changes the root view's chrome but is ignored in declared views
- where: packages/core/src/canvas/SceneCanvas/canvasPassThrough.ts:8 (canvasPassThrough)
- scenario: Pass a typed drawnNow callback to SceneCanvas to suppress handles for a node in both the root and a declared CanvasView. The final spread overrides the root's computed drawnNow, but declared views still get the internal picking function through ViewInputs. Chrome such as plot handles can disappear in the root and remain visible for the same node in a declared view despite the callback supplying an answer for both.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/props.ts, packages/core/src/canvas/SceneCanvas.tsx
- size: design
- cause: a synthesized prop remains public and passes through only one of two consumers
- confidence: sure

## Adding a second frame contribution with the same callback may leave it waiting for an unrelated redraw
- where: packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts:77 (useContributionFrameHooks)
- scenario: On a settled, on-demand canvas, add a hook-only contribution with a new id and the same stable afterPaint callback as an existing contribution. The subscription stays installed and the callback set is unchanged, so the hook effect requests no frame. The new contribution gets no first invocation until an unrelated paint, although both entries would run on that paint.
- evidence: read
- severity: low
- size: function
- cause: freshness keys count callback identities rather than contribution registrations
- confidence: sure

## Frame hook error tracking retains every failed contribution id for the canvas lifetime
- where: packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts:51 (useContributionFrameHooks)
- scenario: Keep a canvas mounted while mounting and removing hook contributions for successive open documents or plugin registrations. Each unique id whose frame callback throws leaves a string in the error set after its contribution is removed. The retained set grows with the history of failed contributions rather than the live set.
- evidence: read
- severity: low
- size: function
- cause: error deduplication never expires removed contribution ids
- confidence: sure

## Coordinate traces give default rect and camera metadata for caller-defined mappings
- where: packages/core/src/canvas/SceneCanvas/coordTrace.ts:34 (traceConversion)
- scenario: Supply a clientToWorld override that compensates for an extra CSS transform, then inspect coordinates while using the canvas. The trace reports the default content rectangle and view alongside the custom result with fallback false, even though the override did not use that mapping. A reader trying to reproduce the conversion from the trace gets a different point.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useSceneGestureDispatcher.ts, packages/core/src/canvas/SceneCanvas/SceneCanvasInput.tsx
- size: design
- cause: the recorder reconstructs default conversion inputs after conversion without knowing its source
- confidence: sure

## Editing a fixed-pixel stroke's width changes it to a world-space stroke
- where: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:210 (STROKE_LEAF)
- scenario: Select a path whose stroke width is { px: 4 } and edit Width in the properties panel. The number field cannot display the stored object and writes a plain number. Entering 5 produces a 10-pixel stroke at 2× zoom instead of preserving the stroke's screen-space width mode.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/prefField.tsx
- size: design
- cause: the width schema edits a ScreenLength as a world-space scalar
- confidence: sure

## The standard stroke editor loses named dash styles on text width edits
- where: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:272 (shapePropertiesSchema)
- scenario: Select outlined text, choose Dashed at width 2, then set its width to 4. The shared Style control promises to keep a named style on width edits, but the text properties entry uses this schema with its own settleText only. The dash stays [6, 4] and the Style control reads Custom, whereas a path with the same edits gets [12, 8] and stays Dashed.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/node/properties.ts
- size: function
- cause: the public shape schema shares the controls without sharing their required settlement
- confidence: sure

## Click observers pick with the root view's rules inside a declared view
- where: packages/core/src/canvas/SceneCanvas/SceneCanvasInput.tsx:168 (SceneCanvasInput)
- scenario: Put a red node and a blue node at the same world bounds on different layers. In a declared CanvasView, hide the top red layer and click the visible blue node. The routed select action can select blue, but onClick and onDoubleClick use the root picker and can report red for the same click.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useHitObserver.ts, packages/core/src/canvas/SceneCanvas.tsx, packages/core/src/canvas/SceneCanvas/useSceneGestureDispatcher.ts, packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: design
- cause: the observer receives a routed world point without its view identity
- confidence: sure

## The eyedropper samples the root scene when invoked within a declared view
- where: packages/core/src/canvas/SceneCanvas/SceneCanvasInput.tsx:160 (SceneCanvasInput)
- scenario: Use the stock eyedropper inside a CanvasView that shows a blue layer and hides the root's red layer. The tool converts the press through the declared view's camera, but colorAt interprets that point against the root camera and root layer stack. It can report red or no color from a location visibly painted blue.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useSceneColorAt.ts, packages/core/src/canvas/useViewOwnDeps.ts
- size: design
- cause: color sampling is installed only for the root while actions get view-local coordinates
- confidence: sure

## The page-side color sampler drops the canvas's image minification setting
- where: packages/core/src/canvas/SceneCanvas/SceneCanvasInput.tsx:56 (SceneCanvasInputOptions)
- scenario: Set imageMinification to 'linear' and use the eyedropper on a strongly downscaled photo in a page-painted SceneCanvas. The canvas uses single-tap linear filtering, but its color sampler uses 'auto' and can sample a mipmap, so the picked color can differ from the visible pixel.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useSceneColorAt.ts
- size: line
- cause: the input wiring omits a renderer setting the color sampler supports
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

<!-- done: 10 findings, files read: 18 -->
