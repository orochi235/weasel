## Resolution widget walks a different entry set than the live canvas: preset contributions are missing and a registry/ambient id clash resolves the other way
- where: apps/draw/src/dev/toolkit/ResolutionWidget.tsx:144 (ResolutionWidget, `entriesById: new Map(tools.map(...))`)
- scenario: the live canvas builds `entriesById` from `tools.registry`, then the canvas's `contributions` (preset-built `SurfaceContribution`s, `useCanvasTools`), then `tools.ambient`, with later entries overwriting earlier ones (packages/core/src/canvas/SceneCanvas/useSceneGestureDispatcher.ts:229-239). The widget's map holds only `reflection.tools` (from `slottedTools`, which keeps the registry entry when an id sits in both slots). So a preset contribution's bindings never appear as candidates even though they fire on the canvas beside it, and an id mounted in both slots is resolved through its registry entry where the canvas uses its ambient one. The panel then names the wrong winner, or reports "No binding matches this input" for an input the canvas handles.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/toolkit/ResolutionWidget.tsx, apps/draw/src/dev/toolkit/useToolReflection.ts
- size: function
- cause: the entry map is rebuilt by hand instead of the way the canvas builds it
- confidence: likely

## Routes and Conflicts widgets ignore binding overrides that the Resolution widget applies
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:104 (useToolReflection, `routes` / `conflicts`)
- scenario: a user rebinds a tool's gesture in preferences (`actionsRegistry.bindingOverrides()`). ToolkitBuilder hands the overrides to ResolutionWidget, which lays them over the tools' bindings (`overriddenBindings`) and passes them to `resolveAll`. `buildRouteRegistry(toolList)` and `findConflicts(toolList)` use the raw declared bindings. On the same page the Routes table still lists the old route, and the Conflicts panel still reports a tie the override removed (or misses one it created), while Resolution shows the overridden behavior.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/ToolkitBuilder.tsx
- size: function
- cause: overrides applied on one path only
- confidence: likely

## Actions table shows "—" for an action disabled by eligibility when it has no `enabled` predicate
- where: apps/draw/src/dev/toolkit/ActionsWidget.tsx:97 (renderEnabled)
- scenario: `useActionStates` returns `{ disabled: true }` for an action that fails `eligibleNow` against the `ruleCtx` dep, whether or not it declares `enabled` (packages/ui/src/components/ActionBar/useActionStates.ts:32). `renderEnabled` returns the dash whenever `!action.enabled`, before it reads `state`. So an action gated only by eligibility shows as unconditional ("—") while the chrome shows it disabled. The `'ineligible'` fallback text is reachable only for actions that also have a predicate.
- evidence: read
- severity: low
- size: line
- cause: early return on `action.enabled` ignores state.disabled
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
