## Resolution widget's synthesized wheel event drops the target, so a targeted wheel binding never matches
- where: apps/draw/src/dev/resolutionInput.ts:117 (synthesizeInput, `case 'wheel'`)
- scenario: a tool or action binds `{ kind: 'wheel', target: 'selected-body' }` (or `affordance:<k>` / `kind:<k>`). `WheelSpec` declares `target?: TargetSpec`, and `matchSpec`'s wheel arm ends with `matchTarget(e.affordance, spec.target, e.bodyTarget, e.bodyKind)` (packages/gestures/src/ui/match.ts:236). The synthesized wheel event carries no `affordance`/`bodyTarget`/`bodyKind`, so `matchTarget` returns false for every string target, and the Resolution panel says "No binding matches this input" or lists only untargeted wheel bindings, where a real wheel over the selection fires the targeted one. The widget compounds it: `targetApplies` disables the target picker for `wheel` (ResolutionWidget.tsx:131), and its tooltip, plus the comment at resolutionInput.ts:115, claim wheel events carry no target. Should resolve the target for wheel like click/drag and leave the picker enabled.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/resolutionInput.ts, apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: function
- cause: wrong assumption that wheel specs never match on target
- confidence: sure

## Routes and Conflicts tables show the tools' bindings without the binding overrides the Resolution table applies
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:101 (useToolReflection, `routes` / `conflicts`)
- scenario: the user rebinds a tool binding (a `bindingOverrides` entry such as `pen#2 → { kind: 'key', key: 'x' }`). ToolkitBuilder hands `actionsRegistry.bindingOverrides()` to `ResolutionWidget`, which lays them over each tool with `overriddenBindings` before resolving. `useToolReflection` builds `routes` and `conflicts` from `toolList`'s raw `bindings`, so on the same page the Routes table still lists the old route, the Conflicts table reports (or misses) ties the live dispatcher doesn't have, and the Resolution table disagrees with both. One decision, which bindings are in force, is answered two ways. Should build routes/conflicts from the overridden bindings, through the one helper the Resolution widget uses.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/ToolkitBuilder.tsx
- size: function
- cause: overrides applied in one consumer only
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
