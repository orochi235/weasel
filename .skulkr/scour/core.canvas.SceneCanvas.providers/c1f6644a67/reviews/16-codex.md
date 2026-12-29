## A pick HUD keeps the old view's hits when the view changes under a stationary pointer
- where: packages/core/src/canvas/SceneCanvas/DevHuds.tsx:53 (DevHuds)
- scenario: Show the pick HUD over a declared view with the same client-to-world mapping as the base view but a different layer gate. Hide or remove the declared view while the pointer stays still. The resolver changes the view id, but the HUD receives the same world point and scene version, so it keeps the old hit list and bolded item until the pointer moves.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/useHudPointer.ts, packages/core/src/canvas/PickHud.tsx
- size: function
- cause: view id omitted from the HUD's change detection
- confidence: sure

## Coordinate traces present custom conversions as if they used the canvas camera
- where: packages/core/src/canvas/SceneCanvas/coordTrace.ts:32 (traceConversion)
- scenario: Supply a clientToWorld override that halves coordinates relative to the input element, as in Canvas.clientToWorld.test.tsx. With coordinate recording enabled, the trace pairs the override's world point with the DOM rect and the ordinary camera scale, even though the override did not use that camera. The record should indicate which conversion produced the world point so the displayed inputs can explain the result.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useSceneGestureDispatcher.ts
- size: function
- cause: conversion inputs inferred independently of the converter
- confidence: sure

## A contribution can arrive with a frame hook and receive no initial paint
- where: packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts:76 (useContributionFrameHooks)
- scenario: On an idle canvas replace an ambient contribution with a different id using the same exported afterPaint callback, with no other roles that need a redraw. The phase stays subscribed and the function is already in the previous set, so the newcomer does not request a frame and waits for an unrelated redraw. The new contribution should get its first frame on arrival.
- evidence: read
- severity: low
- fix:
- size: function
- cause: freshness tracks callback identity without contribution identity
- confidence: sure

## Failed frame hooks retain every departed contribution id for the life of the canvas
- where: packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts:51 (useContributionFrameHooks)
- scenario: Keep a canvas mounted while opening and closing documents with document-scoped contributions, each using its own id. If a hook fails once in each document, the error suppression set holds all their ids after those contributions leave, growing with the number of documents. Removing an entry should release its error bookkeeping.
- evidence: read
- severity: low
- fix:
- size: function
- cause: error report keys have no eviction on entry removal
- confidence: sure

## The width control loses the units of a non-scaling stroke
- where: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:210 (STROKE_LEAF width)
- scenario: Inspect a node whose stroke has width { px: 2 }, as produced by SVG non-scaling stroke import and used by PanZoomDemo. The number field cannot display the object as 2 and writing 3 stores a world-unit width. The stroke now changes thickness when zooming. The editor should display the stored screen width and preserve screen units when editing its magnitude.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: a scalar field edits a width with two unit representations
- confidence: sure

## The shared shape schema offers text stroke controls that cannot affect glyphs
- where: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:294 (shapeSchema)
- scenario: Select a stroked text node with textTools.text active and set an end marker or move the trim slider. TEXT_PROPERTIES uses shapePropertiesSchema, so it offers both controls and saves their values. Glyph stroke resolution removes trim and all three markers before rendering, so the controls promise changes the text cannot show.
- evidence: read
- severity: low
- fix: packages/text-tools/src/node/properties.ts
- size: design
- cause: shape stroke schema reused without glyph capability filtering
- confidence: sure

## Reordering contributed views leaves their overlap in the old paint and hit order
- where: packages/core/src/canvas/SceneCanvas/SurfaceDeclarations.tsx:36 (SurfaceDeclarations)
- scenario: A contribution declares two overlapping views without explicit order, then reverses its views array while keeping the two view objects. The stable keys keep the CanvasViews mounted, and both have the same default Infinity order. Their registrations retain the original insertion order, so the formerly top view still paints and takes presses first. Contribution views are documented as taking the same declarations as the views prop, whose array order controls precedence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: contributed views leave order to registration time
- confidence: sure

## A SceneCanvas drawnNow prop can split the chrome's LOD from the picker
- where: packages/core/src/canvas/SceneCanvas/canvasPassThrough.ts:7 (OWN_PROPS)
- scenario: Supply the inherited Canvas drawnNow callback on SceneCanvas and return a different rung than the scene picker settled on in a layered view. The final spread replaces SceneCanvas's own drawnNow callback for the base Canvas chrome inputs, while SceneCanvas picking and its declared views still use the internal callback. Chrome rules and picking can then answer from different rungs for the same node.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/props.ts
- size: line
- cause: a wired prop remains in the public input and final spread
- confidence: sure

## A child-consuming group routes as an ordinary group
- where: packages/core/src/canvas/SceneCanvas/defaultNodeRouting.ts:50 (inferredNodeRouting)
- scenario: Add a node with kind 'group' and consumesChildren: true, the form exercised in selectAll.test.ts and pathSnapSource.test.ts. The boolean classifier accepts it, but the ordinary group classifier wins first. It gets the plain group property schema, so the Boolean operation control is absent even though consumers treat it as child-consuming. The default routing should give this form the same boolean kind as a child-consuming mark.
- evidence: read
- severity: low
- fix:
- size: line
- cause: broad group classifier shadows the consuming-group classifier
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
