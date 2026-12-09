## useCreateOutlinesAdapter's doc promises a silent no-op outside a DepRegistryProvider, but it throws
- where: packages/path-tools/src/outlines/useCreateOutlinesAdapter.ts:5 (useCreateOutlinesAdapter)
- scenario: a consumer mounts a component calling `useCreateOutlinesAdapter(adapter)` outside any `<DepRegistryProvider>`, relying on the docstring's "Silently does nothing outside a `<DepRegistryProvider>`". `useDepSource` calls `useDepRegistry()` (packages/routing/src/interactions/actions/depRegistry.tsx:24), which throws `useDepRegistry: no DepRegistryProvider in scope`, so the render crashes instead of doing nothing.
- evidence: read
- severity: low
- fix: packages/path-tools/src/outlines/useCreateOutlinesAdapter.ts
- size: line
- cause: stale docstring (or should use the optional registry)
- confidence: sure

## Files read
packages/path-tools/src/knead/useKneadTool.ts
packages/path-tools/src/outlines/createOutlines.ts
packages/path-tools/src/outlines/createOutlinesAction.tsx
packages/path-tools/src/outlines/outlineStroke.ts
packages/path-tools/src/outlines/outlineStrokeAction.tsx
packages/path-tools/src/outlines/replaceWithPaths.ts
packages/path-tools/src/outlines/useCreateOutlinesAdapter.ts
packages/path-tools/src/overlays/showOverlay.ts
packages/path-tools/src/pathCommands/cutJoin.ts
packages/path-tools/src/pathCommands/joinAnchorData.ts
packages/path-tools/src/pathCommands/livePathEdit.ts
packages/path-tools/src/pathCommands/pieceOrigins.ts
packages/path-tools/src/pathCommands/simplifyOffset.ts
packages/path-tools/src/pathEffects/actions.ts
packages/path-tools/src/pathEffects/effectForms.ts
packages/path-tools/src/pathEffects/hiding.ts
packages/path-tools/src/pathEffects/params.ts

<!-- done: 1 findings, files read: 17 -->
