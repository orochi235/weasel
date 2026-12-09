## Routes and Conflicts tables ignore binding overrides that the Resolution widget lays over the same tools
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:101 (useToolReflection: `routes`, `conflicts`)
- scenario: on the Toolkit Builder, rebind a tool binding (an entry in the actions registry's `bindingOverrides()`, e.g. `pen#2` → key `x`). ResolutionWidget runs `overriddenBindings` over `t.bindings` (ResolutionWidget.tsx:88) and shows the rebound key, but RoutesWidget and ConflictsWidget read `buildRouteRegistry(toolList)` / `findConflicts(toolList)` built from the raw `t.bindings`. They still list the old gesture and report conflicts the live dispatcher no longer has, or miss ones it now has. The page gives two answers to "what does this tool bind".
- evidence: read (ToolkitBuilder.tsx:107-124 passes overrides only to ResolutionWidget)
- severity: medium
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/ToolkitBuilder.tsx, apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: function
- cause: overrides applied in one widget, not in the shared reflection
- confidence: likely

## Bundle Inspector's tool routes ignore binding overrides as well
- where: apps/draw/src/dev/registryProbe.tsx:173 (collectDeclaredRoutes)
- scenario: the probe formats `t.bindings ?? def.bindings` directly, and no `overriddenBindings` pass runs. So with a binding override in force in the surrounding ActionsProvider, a tool's `routes` / `declaredRoutes` and its `surface.gestures` (summarizeSurface, line 228) still describe the default gesture. The gesture-catalog badge counts (registryData.countForEntry) inherit the stale data. This is the same disagreement as the Toolkit Builder finding, on the inspector page.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/registryProbe.tsx
- size: function
- cause: overrides not applied before reflection
- confidence: likely

## A tool with bindings but no `def` gets no routes in the inspector
- where: apps/draw/src/dev/registryProbe.tsx:84 (RegistryProbe toolEntries)
- scenario: the docstring says `collectDeclaredRoutes` reads bindings "off the runtime `Tool`, not off `def`, because a hook is free to attach bindings to the returned Tool". Even so, `declaredRoutes` is `[]` whenever `t.def` is undefined, so a hook-built Tool with no def but with `bindings` lists zero routes. Its `surface` (computed from `t.bindings`) still says it binds those gestures, so the row contradicts itself.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/registryProbe.tsx
- size: line
- cause: route collection gated on def, not on bindings
- confidence: likely

## ToolsWidget omits def-less tools that the slot counts include
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:89 (toolDefs) / apps/draw/src/dev/toolkit/ToolsWidget.tsx:20
- scenario: `toolDefs` drops every Tool without `def`, and ToolsWidget builds its rows and its `Tools · N` title from defs only. Meanwhile `slots` (and the canvas hint "N registry, M ambient") counts every mounted tool. So a hook-built or ambient tool with no def shows in the slot counts and in RoutesWidget (built from `toolList`), but never in the Tools table.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/ToolsWidget.tsx, apps/draw/src/dev/toolkit/useToolReflection.ts
- size: function
- cause: table keyed on defs instead of tools
- confidence: likely

## Resolution key picker lists case variants of one key as separate keys
- where: apps/draw/src/dev/resolutionInput.ts:156 (keyNamesOf)
- scenario: KeySpec.key matches case-insensitively (packages/gestures/src/ui/spec.ts:96). If one binding names `'z'` and another names `'Z'`, the picker offers both. Each choice produces the same match set, so the list holds a duplicate that looks like a distinct key.
- evidence: read
- severity: low
- size: line
- cause: dedupe not case-folded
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

<!-- done: 5 findings, files read: 18 -->
