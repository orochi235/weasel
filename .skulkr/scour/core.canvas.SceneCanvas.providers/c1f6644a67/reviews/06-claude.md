## A view id containing `#<n>` collides with the numbered key of a repeated id, so two declarations share a React key
- where: packages/core/src/canvas/SceneCanvas/SurfaceDeclarations.tsx:7 (keysFor)
- scenario: `views={[{ id: 'a' }, { id: 'a' }, { id: 'a#1' }]}` → keys `prop:a`, `prop:a#1`, `prop:a#1`; React warns on the duplicate key and may drop or reuse one `<CanvasView>`, so one declaration never mounts and the registry never sees it, against the function's stated aim that every declaration mounts
- evidence: read
- severity: low
- size: line
- cause: suffix scheme not injective over ids that already contain `#`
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
