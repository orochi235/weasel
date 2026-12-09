# Findings: apps.draw.src.dev_2

## Toolkit Builder's Conflicts panel reports registry tools that take turns in the active slot as conflicts
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:105 (useToolReflection)
- scenario: Toolkit Builder with `tools:shape` mounts rect, ellipse and other registry tools that each bind `drag => empty`. `findConflicts(toolList)` puts every registry tool into one bucket, so the panel lists "rect, ellipse, …" as a tie. Only one registry tool is ever in the active slot, so these never collide. `findConflicts`'s own doc says "Feeding this a whole tool *registry* over-reports … see `findScopedConflicts`" (packages/routing/src/tools/routing/reflection/conflicts.ts:64). The panel should call `findScopedConflicts({ registry, ambient, actions, overrides })`, which also catches tool-vs-action ties and hotkey shadows that the current call never sees.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/ToolkitBuilder.tsx, apps/draw/src/dev/toolkit/ConflictsWidget.tsx
- size: function
- cause: unscoped conflict detector used over a whole registry
- confidence: sure

## Conflicts panel ignores binding overrides and registered actions
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:105 (useToolReflection)
- scenario: The user rebinds a tool's key through the actions registry's binding overrides. The Resolution widget shows the rebound key, because it gets `bindingOverrides`. The Conflicts panel still checks the declared bindings and never checks actions' `defaultBinding`s. So two widgets on the same page answer "which bindings are in force" differently: a tie created or removed by an override is missed or shown stale.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/ToolkitBuilder.tsx
- size: function
- cause: conflicts computed from declared tool bindings only
- confidence: sure

## ConflictsWidget shows a hotkey-action shadow as a plain tie
- where: apps/draw/src/dev/toolkit/ConflictsWidget.tsx:17 (ConflictsWidget)
- scenario: Once conflicts come from `findScopedConflicts` (the fix above), some entries carry `shadows: true`: a hotkey-tier action outranks a lower binding, which fires only when the action declines. The widget never reads `c.shadows`, so it lists these as exact-tuple ties ("No exact-tuple route conflicts" / "Claimed by"), unlike `reportRouteConflicts`, which words them separately.
- evidence: read
- severity: low
- size: line
- cause: `Conflict.shadows` dropped in the row mapping
- confidence: likely

## Resolution widget leaves the canvas's non-tool contributions out of the walk
- where: apps/draw/src/dev/toolkit/ResolutionWidget.tsx:150 (ResolutionWidget, `entriesById`)
- scenario: The live dispatcher's `entriesById` holds `tools.registry`, every canvas `contributions` entry and `tools.ambient` (packages/core/src/canvas/SceneCanvas/useSceneGestureDispatcher.ts:229-239). The widget builds it from `tools` alone (`useToolReflection` gets only the `ToolsApi`'s slots). A binding a mounted feature contributes as a contribution rather than a tool never shows up as a candidate. A binding that outranks a tool at runtime is missing, so the widget can mark the wrong row "fires". Its own header comment says it shows "every binding that matches".
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/ToolkitBuilder.tsx
- size: design
- cause: reflection sees ToolsApi slots only, not canvas contributions
- confidence: likely

## Tool reflection keeps stale Tool objects when only functions in them change
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:56 (toolSetSignature) / :86 (toolList memo)
- scenario: `toolList` is recomputed only when `toolSetSignature` changes, and the signature's replacer drops every function. A tool whose binding keeps its spec shape but changes a function (a `kindOf` predicate target, thunked `params`, `eligibility` predicate), or whose `eligibility` changes (not in the signature at all), keeps the first render's `Tool`. The Resolution widget then ranks and matches against the stale predicate or eligibility tier. The same stale `Tool` feeds Routes and Conflicts.
- evidence: read
- severity: low
- size: function
- cause: signature omits eligibility and function-valued members
- confidence: likely

## ActionsWidget's Binding column shows only `true`/`'optional'` modifiers, so a forbidden modifier reads as unconstrained
- where: apps/draw/src/dev/toolkit/ActionsWidget.tsx:68 (renderSpec)
- scenario: A binding `{ kind: 'drag', mods: { shift: false } }` (Shift must not be held) and one with no `mods` render the same: `drag`. The column hides the distinction that decides whether shift+drag reaches the action.
- evidence: read
- severity: low
- size: line
- cause: `held === false` branch missing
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

<!-- done: 6 findings, files read: 18 -->
