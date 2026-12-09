## Bundle Inspector drops every route of a mounted tool that has no `def`, though it reads bindings off the Tool
- where: apps/draw/src/dev/registryProbe.tsx:81 (RegistryProbe, toolEntries memo)
- scenario: a hook returns a `Tool` (or an ambient `Contribution`, whose `def` is optional per `packages/routing/src/contributions/types.ts:124`) carrying `bindings` but no `def`. `declaredRoutes` is `def ? collectDeclaredRoutes(def, t.bindings, …) : []`, so the row shows no routes and `routes: []`. But `collectDeclaredRoutes`' own doc says bindings come off the runtime Tool exactly because a hook may attach them there instead of the def, and `summarizeSurface` on the same row (read off `t`) does report the gesture kinds as bound. The row contradicts itself: the surface says it binds `drag`, while the routes list is empty. It should call `bindingRouteRefs(t.bindings)` whether or not a def exists.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/registryProbe.tsx
- size: line
- cause: route collection gated on `def` when only bindings are needed
- confidence: likely

## The Resolution widget's key picker lists one key twice when bindings differ only in case
- where: apps/draw/src/dev/resolutionInput.ts:156 (keyNamesOf)
- scenario: a `key` spec matches case-insensitively (`packages/gestures/src/ui/spec.ts:96`), but `keyNamesOf` dedupes on the exact string. If one binding names `'z'` and another `'Z'`, the picker offers both, and both synthesize the same match set. Lower-casing before the set (or deduping case-insensitively) gives one entry per key the matcher can tell apart.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/resolutionInput.ts
- size: line
- cause: dedupe is case-sensitive while matching is case-insensitive
- confidence: likely

## Files read
apps/draw/src/dev/devRoutes.ts
apps/draw/src/dev/drawAssetSet.ts
apps/draw/src/dev/drawPresets.ts
apps/draw/src/dev/registryData.ts
apps/draw/src/dev/registryEntries.ts
apps/draw/src/dev/registryProbe.tsx
apps/draw/src/dev/resolutionInput.ts
apps/draw/src/dev/sourceIndex.types.ts
apps/draw/src/dev/sourceLookup.ts
apps/draw/src/dev/toolkit/ActionsWidget.tsx
apps/draw/src/dev/toolkit/ConflictsWidget.tsx
apps/draw/src/dev/toolkit/DispatchTraceWidget.tsx
apps/draw/src/dev/toolkit/ResolutionWidget.tsx
apps/draw/src/dev/toolkit/RoutesWidget.tsx
apps/draw/src/dev/toolkit/ToolsWidget.tsx
apps/draw/src/dev/toolkit/gridCells.tsx
apps/draw/src/dev/toolkit/useToolReflection.ts
apps/draw/src/dev/traitSchemas.types.ts

<!-- done: 2 findings, files read: 18 -->
