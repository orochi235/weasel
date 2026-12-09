## Routes and Conflicts widgets show tool bindings without the binding overrides in force, unlike the Resolution widget beside them
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:101 (useToolReflection: `routes`, `conflicts`)
- scenario: the user rebinds a tool binding through `bindingOverrides` (e.g. `pen#2` → key `x`, as `ResolutionWidget.test.tsx:173` does). ResolutionWidget lays the overrides over `t.bindings` (`overriddenBindings`, ResolutionWidget.tsx:89) and resolves the rebound key. `useToolReflection` builds `routes` and `conflicts` from raw `toolList` bindings (`buildRouteRegistry(toolList)`, `findConflicts(toolList)`), so the Routes table on the same page still lists the old route, and Conflicts reports (or misses) ties against bindings the live dispatcher no longer has. The page answers "what does this tool bind" two ways.
- evidence: read (ToolkitBuilder.tsx:107-124 passes `actionsRegistry?.bindingOverrides()` only to ResolutionWidget; buildRouteRegistry reads `owner.bindings` as given)
- severity: medium
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/ToolkitBuilder.tsx, apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: function
- cause: overrides applied in one consumer, not at the reflection source
- confidence: sure

## Actions widget shows "—" for an ineligible action with no `enabled` predicate, and "ineligible" for a disabled one whose predicate gave no reason
- where: apps/draw/src/dev/toolkit/ActionsWidget.tsx:97 (renderEnabled)
- scenario: `useActionStates` returns `{ disabled: true }` with no `disabledReason` when the action's eligibility rule fails (useActionStates.ts:32), whether or not it has `enabled`. renderEnabled returns `—` first when `!action.enabled`, so an action that is ineligible now but has no predicate reads as unconditional. Conversely, an action whose `enabled()` returns `false` with no reason (checkEnabled then gives `reason` undefined) is labeled `ineligible`, which is the wrong cause.
- evidence: read
- severity: low
- size: function
- cause: column keyed on presence of `enabled` instead of the state's own cause
- confidence: likely

## Bundle Inspector's action "enabled" snapshot skips the eligibility gate the chrome applies
- where: apps/draw/src/dev/registryProbe.tsx:220 (snapshotEnabled)
- scenario: `snapshotEnabled` returns `undefined` for any action without `enabled` and otherwise only runs `checkEnabled`. Chrome (`useActionStates`, used by the Toolkit Builder's Actions widget) first checks `eligibleNow(action, ruleCtx)` and reports disabled when the rule fails. An action that is ineligible at probe time therefore shows enabled in the inspector and disabled in the Toolkit Builder — the doc comment claims "as chrome asks it". Two answers to one question.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/registryProbe.tsx
- size: function
- cause: duplicated enabled computation missing eligibility step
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
