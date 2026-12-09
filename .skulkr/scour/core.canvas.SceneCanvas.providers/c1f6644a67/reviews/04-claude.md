## SurfaceDeclarations' keys collide when an id already ends in `#<n>`
- where: packages/core/src/canvas/SceneCanvas/SurfaceDeclarations.tsx:7 (keysFor)
- scenario: `views={[{ id: 'a' }, { id: 'a' }, { id: 'a#1' }]}` gives the keys `prop:a`, `prop:a#1`, `prop:a#1`. React sees a duplicate key, warns, and can drop or mix up one of the two `<CanvasView>`s. The comment says every declaration mounts so the registry decides who holds the id; here one of them may not. The suffix should be one an id can't produce, or the numbering should continue until the key is unused.
- evidence: read
- severity: low
- size: function
- cause: numbered suffix shares the id namespace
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

<!-- done: 1 findings, files read: 17 -->
