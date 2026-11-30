## Resolution widget's target picker ignores targets that only action `defaultBinding`s name
- where: apps/draw/src/dev/toolkit/ResolutionWidget.tsx:107 (ResolutionWidget, affordanceKinds/nodeKinds memo)
- scenario: `resolveAll` walks action default bindings as well as tool bindings (`packages/routing/src/interactions/dispatcher/walk.ts:56`), and the key picker beside it already reads both (`keyNames` at :99 spreads `actions.flatMap(actionBindings)`). The target options, though, come from `buildRouteRegistry(tools)` only. An action bound to e.g. `{ kind: 'doubleClick', target: 'kind:text' }` or `{ kind: 'contextMenu', target: 'affordance:handle' }` with no tool binding that target cannot be picked, so the panel can never show that binding resolving. The options should be collected from the tools' and the actions' specs alike, as the keys are.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: function
- cause: target list built from tools only
- confidence: likely

## Registry probe never re-reads the actions registry when only actions change
- where: apps/draw/src/dev/registryProbe.tsx:69 (RegistryProbe)
- scenario: `actionsList` is `reg.list()` read during render, and the probe re-renders only when its tool-slot signature changes (`setToolsRegistrySig`); `useActionsRegistry` is a bare `useContext` of a stable registry (`packages/routing/src/interactions/actions/ActionsProvider.tsx:371`), and the probe never calls `reg.subscribe`. An action that registers or unregisters in a later commit without the tool set changing (a command whose `useCommand` re-runs, a feature that registers after mount) never reaches `onSnapshot`, though the docstring promises a snapshot "on every change". The Bundle Inspector then lists a stale action set. Subscribing to the registry (or a `useSyncExternalStore` over `reg.subscribe`) and folding its version into the render would fix it.
- evidence: read
- severity: low
- size: function
- cause: no subscription to the actions registry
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
