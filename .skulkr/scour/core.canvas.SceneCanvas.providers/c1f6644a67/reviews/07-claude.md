## keysFor's `#n` suffix can collide with a real id, giving two declarations the same React key
- where: packages/core/src/canvas/SceneCanvas/SurfaceDeclarations.tsx:7 (keysFor)
- scenario: `views={[{ id: 'a' }, { id: 'a' }, { id: 'a#1' }]}` → keys `prop:a`, `prop:a#1`, `prop:a#1`. React warns about a duplicate key and reconciles the two `#1` siblings as one identity, so one declaration can unmount or swap state with the other, and the surface registry never sees every declaration. That contradicts the function's stated aim that "every declaration mounts". The keys should be unique for any id list, for example by escaping `#` in the id or by checking that a minted key is not already taken.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/SurfaceDeclarations.tsx
- size: line
- cause: suffix namespace shared with raw ids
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
