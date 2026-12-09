# Findings: apps.draw.src.dev_2

## Routes and Conflicts widgets list tool bindings without the binding overrides that the Resolution widget applies
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:101 (useToolReflection: `routes`, `conflicts`)
- scenario: The user rebinds a tool binding, for example `pen#2` to key `x`, through the actions registry's binding overrides. ResolutionWidget lays the overrides over each tool's bindings (`overriddenBindings(t.bindings, t.id, bindingOverrides)`, ResolutionWidget.tsx:88) and the dispatcher reads them through `ctx.bindingOverrides`. But `buildRouteRegistry(toolList)` and `findConflicts(toolList)` read the raw `tool.bindings`. So on the same page, Routes and Conflicts still show the old spec, and they report conflicts the override has removed (or miss ones it adds), while Resolution shows the live routing. One question, "which bindings does this tool have now", gets two answers.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/ToolkitBuilder.tsx, apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: function
- cause: overrides applied in one widget only
- confidence: sure

## The Actions widget's Binding column shows an empty cell instead of a dash for an action whose bindings were all overridden away
- where: apps/draw/src/dev/toolkit/ActionsWidget.tsx:52 (renderBinding)
- scenario: An action has a `defaultBinding`, and a binding override unbinds every one of its bindings. `actionBindings(action)` then returns `[]`, but the guard checks `action.defaultBinding` and not the resolved list. The cell renders an empty `<span>` rather than the "—" every other unbound row shows. The fix is to guard on `actionBindings(action).length === 0`.
- evidence: read
- severity: low
- size: line
- cause: guard on the declared binding, not the resolved list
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
