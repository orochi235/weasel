## Routes and Conflicts tables show tools' declared bindings, ignoring the binding overrides the Resolution table applies
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:106 (useToolReflection: `routes` / `conflicts`)
- scenario: the Toolkit Builder's actions registry carries a binding override (a user rebinding or disabling a tool's drag through `bindingOverrides`). `ResolutionWidget` lays it over each tool's bindings (`overriddenBindings(t.bindings, t.id, bindingOverrides)`) and passes it to `resolveAll`, so it shows the rebound or removed binding. `buildRouteRegistry(toolList)` and `findConflicts(toolList)` read `t.bindings` raw, so the Routes table still lists the old route, and Conflicts reports a tie that the override has already removed, or misses one it created. The same page gives two answers to "what does this tool bind".
- evidence: read (ToolkitBuilder.tsx:107-124 passes `bindingOverrides` only to ResolutionWidget)
- severity: medium
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/ToolkitBuilder.tsx, apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: function
- cause: overrides applied in one consumer only
- confidence: likely

## The Bundle Inspector's tool routes and gesture flags ignore binding overrides
- where: apps/draw/src/dev/registryProbe.tsx:79 (RegistryProbe `toolEntries`, `collectDeclaredRoutes`, `summarizeSurface`)
- scenario: when the surrounding ActionsProvider has binding overrides, the probe's `declaredRoutes`, `routes` and `surface.gestures` come from `t.bindings` as the tool declares them. The registry hands the actions to the probe with overrides applied (`useRegisteredActions`), so the action rows and tool rows in one snapshot disagree about which gestures are bound. For example, a tool drag rebound to a click still counts under `drag` in `countForEntry`.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/registryProbe.tsx
- size: function
- cause: overrides not laid over tool bindings
- confidence: likely

## ActionsWidget drops the target of every binding except click and drag
- where: apps/draw/src/dev/toolkit/ActionsWidget.tsx:72 (renderSpec)
- scenario: an action bound to `{ kind: 'pointerDown', target: 'empty' }`, `doubleClick` on `selected-body`, or `contextMenu` on a named target renders as a bare `pointerDown` / `doubleClick` / `contextMenu`. Two bindings with different targets look identical in the Binding column. The target is only formatted inside the `click || drag` branch, but those other spec kinds take a string target too.
- evidence: read
- severity: low
- size: line
- cause: target formatting limited to two kinds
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

<!-- done: 3 findings, files read: 18 -->
