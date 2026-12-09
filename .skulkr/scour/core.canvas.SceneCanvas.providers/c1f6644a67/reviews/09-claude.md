## SurfaceDeclarations' dedup keys can collide with a real id that ends in `#N`
- where: packages/core/src/canvas/SceneCanvas/SurfaceDeclarations.tsx:7 (keysFor)
- scenario: `views={[{id:'a'},{id:'a'},{id:'a#1'}]}` → keys `prop:a`, `prop:a#1`, `prop:a#1`. React sees two siblings with the same key, warns, and may drop or reuse one `<CanvasView>`, so the declaration the comment promises "every declaration mounts" does not mount. It should yield distinct keys, for example by numbering with a separator ids cannot hold or by keying on index for repeats.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/SurfaceDeclarations.tsx
- size: function
- cause: suffix namespace shared with user ids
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
