## Resolution widget puts a doubleClick / contextMenu chrome hit in `target`, but the matcher reads `affordance`, so no `affordance:` binding ever matches
- where: apps/draw/src/dev/resolutionInput.ts:126 (synthesizeInput, `doubleClick` and `contextMenu` arms; also the header comment at line 20)
- scenario: pick gesture `doubleClick` (or `contextMenu`) and target `chrome: <kind>` for a tool that binds `{ kind: 'doubleClick', target: 'affordance:<kind>' }`. The synthesizer builds `{ kind: 'doubleclick', target: { kind }, ... }` with no `affordance`. `matchSpec` (packages/gestures/src/ui/matchTarget via match.ts:260 and :270) calls `matchTarget(e.affordance, ...)`, and `DoubleClickEvent` / `ContextMenuEvent` both declare `affordance` (inputEvent.ts:218, :234). So the hit is invisible: the widget reports "No binding matches this input" for a binding that fires on the live canvas, and `kindOf` predicate rows see `undefined`. Should set `affordance: hit` as the click/drag arms do. The file header's "those event shapes have no `affordance` field" is wrong too.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/resolutionInput.ts
- size: line
- cause: synthesizer follows a stale event shape
- confidence: sure

## Wheel bindings with a target never match in the Resolution widget, and its target picker is disabled for wheel
- where: apps/draw/src/dev/resolutionInput.ts:113 (synthesizeInput, `wheel` arm); apps/draw/src/dev/toolkit/ResolutionWidget.tsx:142 (`targetApplies`)
- scenario: the matcher's `wheel` case ends `matchTarget(e.affordance, spec.target, e.bodyTarget, e.bodyKind)` (packages/gestures/src/ui/match.ts:236), and `WheelEvent` carries `affordance`/`bodyTarget`/`bodyKind`. The synthesizer's comment says "Wheel specs never match on target" and builds a wheel event with none of them; the widget disables the target picker for `wheel` with the tooltip "it carries no target for the matcher to read". So any targeted wheel binding — e.g. the HUD's `{ kind: 'wheel', target: { kindOf: hudHitClaiming('wheel') } }` (packages/hud/src/tool.ts:247), or one on `'empty'` — is absent from the resolution list, and the user cannot pick a target to make it appear. Should resolve the target for wheel and enable the picker for it.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/resolutionInput.ts, apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: function
- cause: stale assumption that wheel ignores target
- confidence: sure

## Routes and Conflicts widgets show the tools' authored bindings while Resolution shows them with binding overrides applied
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:103 (useToolReflection `routes` / `conflicts`)
- scenario: with a user binding override in force (`actionsRegistry.bindingOverrides()`, e.g. rebinding `pen#2` to key `x`), ResolutionWidget lays it over each tool's bindings (`overriddenBindings`, ResolutionWidget.tsx:89) and the live dispatcher does the same, but `buildRouteRegistry(toolList)` and `findConflicts(toolList)` run on the raw `tool.bindings`. The Routes table lists the old route, and Conflicts reports (or misses) ties that no longer exist (or now do) — one page answering "what does this tool bind" two ways. ToolkitBuilder.tsx:112/119/124 pass the overrides to Resolution only.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/ToolkitBuilder.tsx
- size: function
- cause: overrides applied in one widget only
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
