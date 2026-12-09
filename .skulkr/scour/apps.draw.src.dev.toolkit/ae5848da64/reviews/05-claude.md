## Routes and Conflicts tables ignore binding overrides that the Resolution table (and the live dispatcher) apply
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:103 (useToolReflection: `routes`, `conflicts`)
- scenario: the user has rebound a tool's binding through the actions registry's binding overrides (a persisted prefs override), then opens the Toolkit Builder. `ResolutionWidget` lays `bindingOverrides` over each tool's bindings (`overriddenBindings(t.bindings, t.id, bindingOverrides)`), as the live dispatcher's walk does, but `buildRouteRegistry(toolList)` and `findConflicts(toolList)` read the tools' raw `bindings`. So the Routes table lists the overridden route under its old gesture/mods, the Conflicts table reports (or misses) ties that no longer (or now do) exist, and the Resolution table beside them disagrees with both. They should all read the bindings in force.
- evidence: read (ToolkitBuilder.tsx:108-124 passes `bindingOverrides` only to ResolutionWidget; walk.ts:48 applies `ctx.bindingOverrides` live)
- severity: medium
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/ToolkitBuilder.tsx, apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: function
- cause: overrides applied in one widget, not in the shared reflection
- confidence: likely

## Actions table drops the key of a `keyHeld` binding and the target of `doubleClick`/`contextMenu` bindings
- where: apps/draw/src/dev/toolkit/ActionsWidget.tsx:64 (renderSpec)
- scenario: an action whose `defaultBinding` is `{ kind: 'keyHeld', key: ' ' }` (press-and-hold) is not a `key` spec, so `keySpecShortcut` returns undefined and the cell shows bare `keyHeld` with no key; a `doubleClick` or `contextMenu` binding with a string target shows bare `doubleClick` / `contextMenu`, since only `click` and `drag` get `(${target})`. Two bindings of one action differing only in key or target render identically. The label should carry the key / target for every spec kind that has one.
- evidence: read
- severity: low
- size: function
- cause: per-kind label switch covers click/drag/multiTouch only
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
