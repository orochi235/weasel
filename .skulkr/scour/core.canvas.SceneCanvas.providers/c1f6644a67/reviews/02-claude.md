# Findings: core.canvas.SceneCanvas.part1_1

## `inferredNodeProperties` gives a plain group the shape schema, with Fill and Stroke editors that paint nothing
- where: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:296 (inferredNodeProperties / shapeEntry)
- scenario: a canvas with `routing` unset routes a `kind: 'group'` node as `'group'` (`groupNodeRouting`). `SelectionPanel` defaults to `inferredNodeProperties`, so the group gets `shapeEntry('group')`: the standard schema with Appearance's `data.fill` / `data.stroke` leaves. Selecting a Cmd+G group shows Fill and Stroke controls, and editing them writes `data.fill` / `data.stroke` onto the group node, which has no shape painter (`defaultNodeRouting`'s own doc: "'group' has no shape painter"). The edit is undoable and persists, but nothing on screen changes. The group's properties should be Layout only (plus whatever a group really owns), not the painted-shape schema. Only `boolean` groups, which consume their children, paint a fill.
- evidence: read (shapeEntry maps every inferred routing name to the same `shapeSchema`; `boolean` alone gets a different section)
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts
- size: function
- cause: one schema for every inferred kind
- confidence: likely

## A view id that already ends in `#<n>` collides with the key made for a repeated id
- where: packages/core/src/canvas/SceneCanvas/SurfaceDeclarations.tsx:7 (keysFor)
- scenario: `views={[{ id: 'a' }, { id: 'a' }, { id: 'a#1' }]}` gives keys `prop:a`, `prop:a#1`, `prop:a#1`. React warns about the duplicate key and may drop or mix up one of the two `<CanvasView>`s, so the registry never sees every declaration (the point of `keysFor`). The suffix needs a separator an id cannot produce, or the key needs escaping.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/SurfaceDeclarations.tsx
- size: line
- cause: unescaped suffix in key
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

<!-- done: 2 findings, files read: 17 -->
